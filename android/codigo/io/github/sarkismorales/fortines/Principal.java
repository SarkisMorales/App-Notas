package io.github.sarkismorales.fortines;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.net.ConnectivityManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.speech.tts.TextToSpeech;
import android.view.Display;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.IOException;
import java.util.Collections;
import java.util.Locale;

/**
 * La app: el juego a pantalla completa, sin navegador.
 * El juego se guarda en el teléfono y se actualiza solo (de eso se encarga su sw.js), así que no hace falta
 * bajar una app nueva cada vez que cambia algo del juego.
 */
public class Principal extends Activity {
  private static final String DOMINIO = "sarkismorales.github.io";
  private static final String CARPETA = "/App-Notas/juego/";
  private static final String INICIO = "https://" + DOMINIO + CARPETA;

  private WebView web;
  private TextToSpeech voz;
  private long ultimaCaida;
  private volatile boolean vozLista;
  private volatile boolean guardado; // el juego ya quedó guardado en el teléfono

  @Override
  protected void onCreate(Bundle estado) {
    super.onCreate(estado);
    guardado = ajustes().getBoolean("guardado", false);
    pantallaCompleta();
    ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
      @Override
      public WebResourceResponse shouldInterceptRequest(WebResourceRequest r) { return deLaApp(r); }
    });
    armarWeb();
    if (webVieja()) return;
    web.loadUrl(destino(getIntent()));
    voz = new TextToSpeech(getApplicationContext(), (r) -> {
      if (r != TextToSpeech.SUCCESS || voz == null) return;
      for (Locale l : new Locale[] { new Locale("es", "AR"), new Locale("es", "US"), new Locale("es", "MX"), new Locale("es") }) {
        if (voz.setLanguage(l) >= TextToSpeech.LANG_AVAILABLE) { vozLista = true; return; }
      }
    });
  }

  // El juego corre sobre "Android System WebView", que se actualiza desde la Play Store. Con una muy vieja quedaría en negro.
  private boolean webVieja() {
    PackageInfo p = WebView.getCurrentWebViewPackage();
    int v = 999;
    try { if (p != null) v = Integer.parseInt(p.versionName.split("\\.")[0]); } catch (Exception e) { /* número raro: se intenta igual */ }
    if (v >= 90) return false;
    new AlertDialog.Builder(this)
        .setTitle("Falta una actualización")
        .setMessage("Para jugar, actualizá «" + p.applicationInfo.loadLabel(getPackageManager()) + "» en la Play Store y volvé a abrir Fortines.")
        .setPositiveButton("Actualizar", (d, b) -> {
          try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + p.packageName))); } catch (Exception e) { /* sin tienda */ }
          finish();
        })
        .setOnCancelListener((d) -> finish())
        .show();
    return true;
  }

  private SharedPreferences ajustes() { return getSharedPreferences("app", MODE_PRIVATE); }

  // Solo se abren links del propio juego; cualquier otra cosa arranca en la portada
  private static String destino(Intent i) {
    Uri u = i == null ? null : i.getData();
    if (u == null || !DOMINIO.equals(u.getHost()) || u.getPath() == null || !u.getPath().startsWith(CARPETA)) return INICIO;
    return u.getEncodedQuery() == null ? INICIO : INICIO + "?" + u.getEncodedQuery();
  }

  @SuppressLint("SetJavaScriptEnabled")
  private void armarWeb() {
    web = new WebView(this);
    web.setBackgroundColor(getColor(R.color.noche));
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setVerticalScrollBarEnabled(false);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setSupportZoom(false);
    s.setTextZoom(100); // la letra grande del teléfono desarmaría las pantallas
    web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true);
    web.addJavascriptInterface(new Puente(), "AppFortines");
    web.setWebViewClient(new WebViewClient() {
      @Override
      public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if ("https".equals(u.getScheme()) && DOMINIO.equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith(CARPETA)) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* no hay con qué abrirlo */ }
        return true;
      }

      @Override
      public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return deLaApp(r); }

      @Override
      public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
        // el teléfono se quedó sin memoria y cerró el juego: se abre de nuevo solo (salvo que se cierre a cada rato)
        ((ViewGroup) v.getParent()).removeView(v);
        v.destroy();
        long ahora = SystemClock.elapsedRealtime();
        boolean seguido = ultimaCaida > 0 && ahora - ultimaCaida < 20000;
        ultimaCaida = ahora;
        if (seguido) { web = null; finish(); return true; }
        armarWeb();
        web.loadUrl(INICIO);
        return true;
      }
    });
    setContentView(web);
  }

  // La primera vez, si no hay internet, el juego sale de la copia que vino con la app
  private WebResourceResponse deLaApp(WebResourceRequest r) {
    if (guardado || !"GET".equals(r.getMethod()) || hayInternet()) return null;
    Uri u = r.getUrl();
    String p = u.getPath();
    if (!DOMINIO.equals(u.getHost()) || p == null || !p.startsWith(CARPETA) || p.contains("..")) return null;
    String a = p.substring(CARPETA.length());
    if (a.isEmpty()) a = "index.html";
    try {
      return new WebResourceResponse(tipo(a), "utf-8", 200, "OK", Collections.singletonMap("Cache-Control", "no-store"), getAssets().open("juego/" + a));
    } catch (IOException e) {
      return null;
    }
  }

  private static String tipo(String a) {
    if (a.endsWith(".html")) return "text/html";
    if (a.endsWith(".js")) return "text/javascript";
    if (a.endsWith(".css")) return "text/css";
    if (a.endsWith(".png")) return "image/png";
    if (a.endsWith(".woff2")) return "font/woff2";
    if (a.endsWith(".webmanifest")) return "application/manifest+json";
    return "application/octet-stream";
  }

  private boolean hayInternet() {
    ConnectivityManager c = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
    return c != null && c.getActiveNetwork() != null;
  }

  // Sin barras, usando también los costados de la cámara, y con la pantalla a su velocidad máxima (90 o 120 Hz)
  private void pantallaCompleta() {
    WindowManager.LayoutParams lp = getWindow().getAttributes();
    if (Build.VERSION.SDK_INT >= 28) lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
    Display d = getWindowManager().getDefaultDisplay();
    Display.Mode hoy = d.getMode(), mejor = hoy;
    for (Display.Mode m : d.getSupportedModes()) {
      if (m.getPhysicalWidth() == hoy.getPhysicalWidth() && m.getPhysicalHeight() == hoy.getPhysicalHeight() && m.getRefreshRate() > mejor.getRefreshRate()) mejor = m;
    }
    lp.preferredDisplayModeId = mejor.getModeId();
    getWindow().setAttributes(lp);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  }

  private void esconderBarras() {
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      WindowInsetsController c = getWindow().getDecorView().getWindowInsetsController();
      if (c == null) return;
      c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
      c.hide(WindowInsets.Type.systemBars());
    } else {
      getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
          | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
  }

  @Override
  public void onWindowFocusChanged(boolean si) { super.onWindowFocusChanged(si); if (si) esconderBarras(); }

  @Override
  protected void onNewIntent(Intent i) {
    super.onNewIntent(i);
    String u = destino(i);
    if (!u.equals(INICIO)) web.loadUrl(u); // tocó un link de invitación con la app ya abierta
  }

  @Override
  protected void onResume() { super.onResume(); if (web != null) web.onResume(); }

  @Override
  protected void onPause() { if (voz != null) voz.stop(); if (web != null) web.onPause(); super.onPause(); }

  @Override
  protected void onDestroy() { if (voz != null) { voz.shutdown(); voz = null; } if (web != null) web.destroy(); super.onDestroy(); }

  // "Atrás" cierra la ventana que esté abierta en el juego; si no hay ninguna, sale sin perder nada
  @Override
  public void onBackPressed() {
    web.evaluateJavascript("!!(window.__atras && window.__atras())", (r) -> { if (!"true".equals(r)) moveTaskToBack(true); });
  }

  /** Lo que el juego le puede pedir al teléfono (ver js/app.js). */
  private class Puente {
    @JavascriptInterface
    public void hablar(String texto, float tono, float velocidad, float volumen) {
      TextToSpeech v = voz;
      if (!vozLista || v == null || texto == null || texto.length() > 200) return;
      Bundle b = new Bundle();
      b.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, Math.max(0f, Math.min(1f, volumen)));
      v.setPitch(Math.max(0.1f, tono));
      v.setSpeechRate(Math.max(0.1f, velocidad));
      v.speak(texto, TextToSpeech.QUEUE_FLUSH, b, "fortines");
    }

    @JavascriptInterface
    public void callar() { TextToSpeech v = voz; if (v != null) v.stop(); }

    @JavascriptInterface
    public void compartir(String texto) {
      runOnUiThread(() -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, texto), null)));
    }

    @JavascriptInterface
    public void copiar(String texto) {
      runOnUiThread(() -> ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Fortines", texto)));
    }

    @JavascriptInterface
    public void guardado() {
      if (guardado) return;
      guardado = true;
      ajustes().edit().putBoolean("guardado", true).apply();
    }
  }
}
