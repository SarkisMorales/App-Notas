/* Escala · lógica de la app */
(() => {
  'use strict';

  const C = window.ESCALA_CONTENIDO;
  const CATS = C.categorias;
  const TARJETAS = C.tarjetas;
  const POR_ID = Object.fromEntries(TARJETAS.map((t) => [t.id, t]));
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const menosMov = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const enMarco = (() => { try { return window.top !== window.self; } catch (e) { return true; } })();
  // Dentro del visor de Claude, las descargas pasan por su permiso «downloads». En la app instalada no existe y queda en null.
  const descargasP = (() => {
    try { return window.claude && typeof window.claude.use === 'function' ? Promise.resolve(window.claude.use('downloads')).catch(() => null) : Promise.resolve(null); } catch (e) { return Promise.resolve(null); }
  })();
  const reflow = (el) => void el.offsetWidth;
  const reanimar = (el, clase) => { if (!el) return; el.classList.remove(clase); reflow(el); el.classList.add(clase); };
  const GLOW = '#ffd28a';

  /* ---------- Guardado local (solo en este dispositivo) ---------- */
  const CLAVE = 'escala.v1';
  const estado = Object.assign(
    { guardadas: [], hechas: {}, diario: [], nacimiento: '', anios: 80, vioIntro: false, pregunta: null, borrador: null, escPista: false, cartaBorrador: '' },
    leer()
  );
  if (!Array.isArray(estado.guardadas)) estado.guardadas = [];
  if (!Array.isArray(estado.diario)) estado.diario = [];
  if (!estado.hechas || typeof estado.hechas !== 'object') estado.hechas = {};
  // Cada «Lo hice» con su fecha (para Tu cielo). Si no existe todavía, se arma con lo que ya había.
  if (!Array.isArray(estado.log)) estado.log = Object.entries(estado.hechas).filter(([, f]) => typeof f === 'string').map(([id, f]) => ({ f, id }));
  if (!Array.isArray(estado.cartas)) estado.cartas = [];
  // Última vez que viste cada tarjeta (para no repetirte las mismas). Arranca con lo que ya marcaste.
  if (!estado.vistas || typeof estado.vistas !== 'object') {
    estado.vistas = {};
    for (const e of estado.log) if (!(estado.vistas[e.id] >= e.f)) estado.vistas[e.id] = e.f;
  }
  let filtro = 'todo';
  function leer() {
    try {
      const v = JSON.parse(localStorage.getItem(CLAVE) || 'null');
      return v && typeof v === 'object' ? v : {};
    } catch (e) { return {}; }
  }
  function guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch (e) { /* sin almacenamiento: la app sigue andando */ }
  }

  /* ---------- Fechas y números ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const isoDe = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hoyISO = () => isoDe(new Date());
  const deISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const numDia = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const fechaLarga = (d) => {
    const s = d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
  const NUM = new Intl.NumberFormat('es-AR'); // uno solo: toLocaleString arma uno nuevo cada vez y es lento
  const fmt = (n) => NUM.format(Number(n));
  const SUP = '⁻⁰¹²³⁴⁵⁶⁷⁸⁹';
  const sup = (n) => String(n).replace(/[-0-9]/g, (ch) => SUP['-0123456789'.indexOf(ch)]);
  // Pasa los superíndices Unicode a <sup> (en la fuente mono se ven mejor así)
  const supHTML = (txt) => esc(txt).replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (run) => '<sup>' + run.replace(/./g, (ch) => '−0123456789'[SUP.indexOf(ch)]) + '</sup>');
  const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const hexA = (h, a) => { const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; };
  const easeOut3 = (k) => 1 - Math.pow(1 - k, 3);

  /* ---------- Azar con semilla (el orden cambia cada día) ---------- */
  function semilla(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function azar(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mezclar(arr, r) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* ---------- Íconos ---------- */
  const svg = (inner, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${inner}</svg>`;
  const ICON = {
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'stroke-width="2.4"'),
    guardar: svg('<path d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/>'),
    compartir: svg('<path d="M12 3.5v11M8 7.5l4-4 4 4"/><path d="M6 11v7.5a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V11"/>'),
    libro: svg('<path d="M3.5 5.5c2.8-1.3 5.6-1.3 8.5.5v13.5c-2.9-1.8-5.7-1.8-8.5-.5z"/><path d="M20.5 5.5c-2.8-1.3-5.6-1.3-8.5.5v13.5c2.9-1.8 5.7-1.8 8.5-.5z"/>'),
    flecha: svg('<path d="M12 19V5M6 11l6-6 6 6"/>'),
    copiar: svg('<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>'),
    info: svg('<circle cx="12" cy="12" r="1" fill="currentColor"/><path d="M12 16v-4"/>', 'stroke-width="2.4"'),
    borrar: svg('<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>', 'stroke-width="2.2"'),
    bajar: svg('<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19.5h14"/>'),
    guardarLleno: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>'
  };

  function espectro(cat) {
    const k = CATS[cat];
    if (!k.nm) return '<span class="espectro continuo" aria-hidden="true"></span>';
    const x = (((k.nm - 380) / (700 - 380)) * 100).toFixed(1);
    return `<span class="espectro" aria-hidden="true"><i style="left:${x}%"></i></span>`;
  }
  const esCita = (t) => t.c === 'filosofia' || t.c === 'verificado';

  /* ---------- Color de acento: el de lo que estás mirando ---------- */
  let acentoActual = GLOW;
  const PIEZAS = $$('.progreso, .tabs, .barra-tit, .esc-top, .esc-bottom, .ejemplo, .toast');
  // La luz de fondo se pinta en un lienzo de 64 px de ancho estirado a toda la pantalla: es un degradé, no se nota,
  // y cambiar de color cuesta casi nada.
  const Nebulosa = (() => {
    const cv = $('#nebulosa'), x = cv.getContext('2d');
    let desde = hexRgb(GLOW), hasta = desde, ahora = desde, t0 = 0, raf = 0;
    function luz(cx, cy, r, f) {
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r), c = ahora.map(Math.round).join(',');
      g.addColorStop(0, `rgba(${c},${0.3 * f})`); g.addColorStop(0.55, `rgba(${c},${0.09 * f})`); g.addColorStop(1, `rgba(${c},0)`);
      x.fillStyle = g; x.fillRect(0, 0, window.innerWidth, window.innerHeight);
    }
    function pintar() {
      const W = window.innerWidth || 1, H = window.innerHeight || 1, u = Math.max(W, H) / 100;
      const h = Math.max(1, Math.round(64 * H / W));
      if (cv.width !== 64 || cv.height !== h) { cv.width = 64; cv.height = h; }
      x.setTransform(64 / W, 0, 0, h / H, 0, 0);
      x.clearRect(0, 0, W, H);
      luz(W - 5 * u, -3 * u, 75 * u, 1);
      luz(-8.5 * u, H + 12.5 * u, 57.5 * u, 0.5);
    }
    function paso(t) {
      const k = Math.min(1, Math.max(0, (t - t0) / 1000)), e = k * k * (3 - 2 * k);
      ahora = desde.map((v, i) => v + (hasta[i] - v) * e);
      pintar();
      raf = k < 1 ? requestAnimationFrame(paso) : 0;
    }
    window.addEventListener('resize', pintar);
    pintar();
    return {
      color(hex) {
        desde = ahora; hasta = hexRgb(hex); t0 = performance.now();
        if (menosMov) { ahora = hasta; pintar(); } else if (!raf) raf = requestAnimationFrame(paso);
      }
    };
  })();
  function acento(hex) {
    if (!hex || hex === acentoActual) return;
    acentoActual = hex;
    // Solo en las piezas que lo usan: puesto en el body, cada cuadro del cambio de color recalculaba la página entera
    PIEZAS.forEach((el) => el.style.setProperty('--acento', hex));
    Nebulosa.color(hex);
  }

  /* ---------- Vibración corta (en iPhone usa el truco del interruptor de iOS 18) ---------- */
  const vibrar = (() => {
    let lab = null;
    return () => {
      try {
        if (navigator.vibrate) { navigator.vibrate(10); return; }
        if (!lab) {
          lab = document.createElement('label');
          lab.setAttribute('aria-hidden', 'true');
          lab.style.cssText = 'position:fixed;left:-200px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden';
          const inp = document.createElement('input');
          inp.type = 'checkbox'; inp.setAttribute('switch', ''); inp.tabIndex = -1;
          lab.appendChild(inp);
          document.body.appendChild(lab);
        }
        lab.click();
      } catch (e) { /* sin vibración */ }
    };
  })();

  /* ---------- Aviso breve (cae desde arriba) ---------- */
  let tAviso;
  function aviso(msg, tipo = 'ok') {
    const el = $('#toast');
    $('#toast-txt').textContent = msg;
    $('#toast-ico').innerHTML = tipo === 'guardar' ? ICON.guardar : tipo === 'borrar' ? ICON.borrar : tipo === 'info' ? ICON.info : ICON.check;
    el.classList.remove('ver'); reflow(el); el.classList.add('ver');
    clearTimeout(tAviso);
    tAviso = setTimeout(() => el.classList.remove('ver'), 2300);
  }

  /* ---------- Fondo detrás de un modal: no se puede tocar ni enfocar ---------- */
  function fondoInerte(on) {
    ['#app', '#tabs'].forEach((s) => { const el = $(s); if (!el) return; el.inert = on; if (on) el.setAttribute('aria-hidden', 'true'); else el.removeAttribute('aria-hidden'); });
  }

  /* ---------- Grano de película (evita las franjas en los degradés) ---------- */
  (function grano() {
    try {
      const n = 180, c = document.createElement('canvas');
      c.width = c.height = n;
      const g = c.getContext('2d');
      const im = g.createImageData(n, n);
      const r = azar(7);
      for (let i = 0; i < im.data.length; i += 4) {
        const v = r() < 0.5 ? 0 : 255;
        im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
        im.data[i + 3] = Math.floor(r() * 255);
      }
      g.putImageData(im, 0, 0);
      $('#grano').style.backgroundImage = `url(${c.toDataURL('image/png')})`;
    } catch (e) { /* sin grano */ }
  })();

  /* =====================================================================
     CIELO: estrellas que titilan, se mueven con el scroll y de vez en
     cuando cruza una estrella fugaz. La nebulosa de color es CSS.
     ===================================================================== */
  const Cielo = (() => {
    const cv = $('#cielo');
    const x = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, estrellas = [];
    let desp = 0, despObj = 0, brillo = 1, brilloObj = 1, flash = 0;
    let corriendo = false, tapado = false, ritmo = 42, toque = performance.now(), ultimo = 0, fugaz = null, proxFugaz = performance.now() + 6000, fugaces = true;
    const TINTES = ['#eef1fb', '#cfe0ff', '#ffe6c7'];

    const sprite = (() => {
      const s = document.createElement('canvas');
      s.width = s.height = 64;
      const g = s.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.18, 'rgba(255,246,230,0.35)'); gr.addColorStop(1, 'rgba(255,240,220,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      return s;
    })();

    function medir() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      if (!estrellas.length) {
        // Posiciones relativas (0 a 1): si cambia el alto (barra de Safari) no saltan
        const r = azar(42);
        const n = Math.max(90, Math.min(260, Math.round((W * H) / 2300)));
        estrellas = Array.from({ length: n }, () => {
          const t = r();
          return {
            x: r(), y: r(), z: 0.15 + r() * 0.85,
            rad: r() < 0.08 ? 1.1 + r() * 0.9 : 0.35 + r() * 0.75,
            tw: 0.4 + r() * 1.8, ph: r() * Math.PI * 2,
            tinte: t < 0.72 ? 0 : t < 0.86 ? 1 : 2
          };
        });
      }
      dibujar(performance.now());
    }

    function dibujar(ahora) {
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, W, H);
      const s = ahora / 1000;
      const base = 0.5 + 0.5 * brillo;
      for (let tinte = 0; tinte < 3; tinte++) {
        x.fillStyle = TINTES[tinte];
        for (const e of estrellas) {
          if (e.tinte !== tinte) continue;
          let y = (e.y * H - desp * e.z * 0.18) % H;
          if (y < 0) y += H;
          const px = e.x * W;
          const tw = menosMov ? 1 : 0.7 + 0.3 * Math.sin(s * e.tw + e.ph);
          const a = Math.min(1, (0.25 + 0.75 * e.z) * tw * base + flash * e.z * 0.6);
          if (e.rad > 1.05) {
            const g = e.rad * 5.5 * (1 + flash * 0.6);
            x.globalAlpha = a * 0.5;
            x.drawImage(sprite, px - g, y - g, g * 2, g * 2);
          }
          x.globalAlpha = a;
          x.beginPath(); x.arc(px, y, e.rad, 0, 6.2832); x.fill();
        }
      }
      if (fugaz) {
        const k = Math.min(1, (ahora - fugaz.t0) / fugaz.dur);
        const avance = easeOut3(k);
        const hx = fugaz.x + fugaz.dx * fugaz.dist * avance, hy = fugaz.y + fugaz.dy * fugaz.dist * avance;
        const largo = fugaz.largo * (0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, k * 1.4)));
        const tx = hx - fugaz.dx * largo, ty = hy - fugaz.dy * largo;
        const alfa = Math.sin(Math.PI * k);
        const gr = x.createLinearGradient(tx, ty, hx, hy);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, `rgba(255,244,226,${0.85 * alfa})`);
        x.globalAlpha = 1;
        x.strokeStyle = gr; x.lineWidth = 1.4; x.lineCap = 'round';
        x.beginPath(); x.moveTo(tx, ty); x.lineTo(hx, hy); x.stroke();
        x.globalAlpha = alfa * 0.8;
        x.drawImage(sprite, hx - 7, hy - 7, 14, 14);
        if (k >= 1) fugaz = null;
      }
      x.globalAlpha = 1;
    }

    function lanzarFugaz(ahora) {
      const ang = (200 + Math.random() * 25) * Math.PI / 180;
      fugaz = {
        t0: ahora, dur: 850 + Math.random() * 400,
        x: W * (0.35 + Math.random() * 0.65), y: H * (0.04 + Math.random() * 0.32),
        dx: Math.cos(ang), dy: Math.abs(Math.sin(ang)), // hacia la izquierda y hacia abajo
        dist: 180 + Math.random() * 160, largo: 90 + Math.random() * 70
      };
    }

    function bucle(ahora) {
      // Si no se ve, o si nadie toca la app en un minuto y medio, descansa (cuida la batería)
      if (document.hidden || tapado || performance.now() - toque > 90000) { corriendo = false; return; }
      requestAnimationFrame(bucle);
      const moviendo = Math.abs(despObj - desp) > 0.3 || Math.abs(brilloObj - brillo) > 0.01 || flash > 0.01 || fugaz;
      // Quieto, alcanza con ~24 cuadros por segundo para el titileo. En movimiento, todos.
      if (!moviendo && ahora - ultimo < ritmo) return;
      const dt = Math.min(3, (ahora - ultimo) / 16.7); // cuadros de 60 Hz que pasaron
      ultimo = ahora;
      desp += (despObj - desp) * (1 - Math.pow(0.7, dt));
      brillo += (brilloObj - brillo) * (1 - Math.pow(0.92, dt));
      flash *= Math.pow(0.93, dt);
      if (fugaces && !fugaz && ahora > proxFugaz) { lanzarFugaz(ahora); proxFugaz = ahora + 9000 + Math.random() * 12000; }
      dibujar(ahora);
    }
    function arrancar() {
      toque = performance.now();
      if (menosMov) { desp = despObj; brillo = brilloObj; flash = 0; dibujar(performance.now()); return; }
      if (!corriendo && !tapado) { corriendo = true; requestAnimationFrame(bucle); }
    }
    window.addEventListener('resize', medir);
    if (!menosMov) document.addEventListener('pointerdown', arrancar, { passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) arrancar(); });
    medir(); arrancar();
    return {
      desplazar(px) { if (px === despObj) return; despObj = px; arrancar(); },
      ritmo(ms) { ritmo = ms; },
      tapar(v) { tapado = v; if (!v) arrancar(); },
      brillo(v) { brilloObj = v; arrancar(); },
      fugaces(v) { fugaces = v; },
      pulso() { flash = 1; arrancar(); }
    };
  })();

  /* =====================================================================
     CHISPAS: festejo chiquito al marcar «Lo hice»
     ===================================================================== */
  function chispas(el, col) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    chispasEn(r.left + r.width / 2, r.top + r.height / 2, col);
  }
  function chispasEn(cx, cy, col) {
    if (menosMov || !Element.prototype.animate) return;
    const capa = $('#chispas');
    const N = 20;
    for (let i = 0; i < N; i++) {
      const s = document.createElement('i');
      s.className = 'chispa' + (i % 3 === 0 ? ' estrella' : '');
      s.style.setProperty('--c', i % 5 === 0 ? '#ffffff' : col);
      capa.appendChild(s);
      const ang = (i / N) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 38 + Math.random() * 76;
      const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist - 16;
      const rot = (Math.random() - 0.5) * 420;
      const anim = s.animate([
        { transform: `translate(${cx}px, ${cy}px) scale(0.3) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${cx + dx * 0.8}px, ${cy + dy * 0.8}px) scale(1) rotate(${rot * 0.6}deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${cx + dx}px, ${cy + dy + 34}px) scale(0.15) rotate(${rot}deg)`, opacity: 0 }
      ], { duration: 750 + Math.random() * 550, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });
      anim.onfinish = () => s.remove();
    }
  }

  /* =====================================================================
     HOJA inferior (Profundizar, Compartir). Se cierra tocando afuera,
     con el botón o arrastrándola hacia abajo.
     ===================================================================== */
  const Hoja = (() => {
    const fondo = $('#hoja-fondo');
    const cont = $('#hoja-cont');
    const panel = $('.hoja', fondo);
    const btnCerrar = $('.hoja-cerrar', fondo);
    const app = $('#app');
    let foco = null, alCerrar = null, tCierre = 0, pendiente = null;

    // Lo que tenía que pasar al terminar de cerrarse, pasa siempre (aunque abras otra hoja enseguida)
    function rematar() {
      clearTimeout(tCierre);
      const fn = pendiente; pendiente = null;
      if (fn) fn();
    }
    function soltarEstilos() { panel.style.transform = ''; app.style.transform = app.style.opacity = ''; fondo.style.backgroundColor = ''; }
    function abrir(html, cuandoCierre) {
      rematar();
      if (!fondo.classList.contains('abierto')) foco = document.activeElement;
      else if (alCerrar) { const fn = alCerrar; alCerrar = null; fn(); }
      alCerrar = cuandoCierre || null;
      cont.innerHTML = html;
      soltarEstilos();
      fondo.hidden = false;
      panel.scrollTop = 0;
      reflow(fondo);
      fondo.classList.add('abierto');
      document.body.classList.add('con-hoja');
      fondoInerte(true);
      panel.focus({ preventScroll: true });
    }
    function cerrar() {
      if (fondo.hidden || !fondo.classList.contains('abierto')) return;
      fondo.classList.remove('abierto');
      soltarEstilos();
      document.body.classList.remove('con-hoja');
      fondoInerte(false);
      pendiente = alCerrar; alCerrar = null;
      tCierre = setTimeout(() => { fondo.hidden = true; cont.innerHTML = ''; rematar(); }, menosMov ? 0 : 520);
      if (foco && foco.isConnected && foco.focus) foco.focus({ preventScroll: true });
    }

    // Arrastrar para cerrar
    let y0 = null, dy = 0, yAnt = 0, tAnt = 0, vel = 0, arrastrando = false, alto = 1;
    panel.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) { y0 = null; return; }
      if (!e.target.closest('.hoja-cab') && panel.scrollTop > 0) { y0 = null; return; }
      // Dentro de un texto largo, el dedo mueve el texto y no la hoja
      const ta = e.target.closest('textarea');
      if (ta && ta.scrollHeight > ta.clientHeight + 1) { y0 = null; return; }
      y0 = yAnt = e.touches[0].clientY; tAnt = performance.now(); dy = 0; vel = 0; arrastrando = false;
    }, { passive: true });
    panel.addEventListener('touchmove', (e) => {
      if (y0 === null) return;
      const y = e.touches[0].clientY;
      const d = y - y0;
      if (!arrastrando) {
        if (d > 6 && panel.scrollTop <= 0) { arrastrando = true; alto = panel.offsetHeight || 1; panel.classList.add('arrastrando'); document.body.classList.add('hoja-arrastre'); }
        else if (d < -6) { y0 = null; return; }
        else return;
      }
      e.preventDefault();
      const ahora = performance.now();
      vel = 0.7 * vel + 0.3 * ((y - yAnt) / Math.max(1, ahora - tAnt));
      yAnt = y; tAnt = ahora;
      dy = Math.max(0, d - 6);
      // Directo en cada pieza (una variable en el body obligaba a recalcular toda la página en cada movimiento)
      panel.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0)`;
      const prog = Math.min(1, dy / alto);
      fondo.style.backgroundColor = `rgba(2,3,8,${(0.5 * (1 - prog)).toFixed(3)})`;
      app.style.transform = `scale(${(0.93 + 0.07 * prog).toFixed(4)}) translateY(${(10 - 10 * prog).toFixed(2)}px)`;
      app.style.opacity = (0.45 + 0.55 * prog).toFixed(3);
    }, { passive: false });
    const soltar = () => {
      if (y0 === null) return;
      y0 = null;
      if (!arrastrando) return;
      arrastrando = false;
      panel.classList.remove('arrastrando');
      document.body.classList.remove('hoja-arrastre');
      if (dy > Math.min(150, alto * 0.28) || vel > 0.5) cerrar(); else soltarEstilos();
    };
    panel.addEventListener('touchend', soltar);
    panel.addEventListener('touchcancel', soltar);

    fondo.addEventListener('click', (e) => { if (e.target === fondo) cerrar(); });
    btnCerrar.addEventListener('click', cerrar);
    return { abrir, cerrar, cont, abierta: () => !fondo.hidden && fondo.classList.contains('abierto') };
  })();

  /* =====================================================================
     ASTRO: la Luna, el Sol y las estaciones, calculados en el teléfono.
     Fórmulas de baja precisión (J. Meeus y Almanaque Astronómico): error de minutos.
     ===================================================================== */
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  // Hemisferio: por la zona horaria del teléfono (cambia de qué lado se ilumina la Luna y el nombre de las estaciones)
  const SUR = (() => {
    let tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* nada */ }
    if (tz) return /^(Atlantic\/(Stanley|South_Georgia)|America\/(Argentina|Buenos_Aires|Cordoba|Catamarca|Jujuy|Mendoza|Rosario|Ushuaia|Santiago|Punta_Arenas|Montevideo|Asuncion|Sao_Paulo|Rio_Branco|Porto_Velho|Cuiaba|Campo_Grande|Bahia|Maceio|Recife|Araguaina|Belem|Fortaleza|Noronha|La_Paz|Lima)|Australia\/|Pacific\/(Auckland|Chatham|Fiji|Tongatapu|Apia|Noumea|Efate|Port_Moresby|Guadalcanal|Easter|Galapagos)|Africa\/(Johannesburg|Maputo|Harare|Lusaka|Windhoek|Gaborone|Maseru|Mbabane|Luanda|Lubumbashi|Blantyre|Kigali|Bujumbura|Dar_es_Salaam|Nairobi)|Indian\/(Mauritius|Reunion|Antananarivo|Mayotte|Comoro)|Antarctica\/)/.test(tz);
    return /-(AR|CL|UY|PY|BO|PE|AU|NZ|ZA)$/i.test(navigator.language || '');
  })();

  const Astro = (() => {
    const RAD = Math.PI / 180;
    const norm = (a) => ((a % 360) + 360) % 360;
    const dias = (t) => t / 864e5 - 10957.5; // días desde J2000
    function sol(t) {
      const d = dias(t);
      const g = (357.529 + 0.98560028 * d) * RAD;
      const L = norm(280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
      const r = 1.00014 - 0.01671 * Math.cos(g) - 0.00014 * Math.cos(2 * g); // en unidades astronómicas
      return { L, r };
    }
    // Elongación de la Luna: 0° nueva, 90° cuarto creciente, 180° llena, 270° cuarto menguante
    function elongacion(t) {
      const d = dias(t);
      const Ms = (357.529 + 0.98560028 * d) * RAD;
      const Mm = (134.963 + 13.064993 * d) * RAD;
      const D = (297.85 + 12.190749 * d) * RAD;
      const F = (93.272 + 13.22935 * d) * RAD;
      const lm = 218.316 + 13.176396 * d +
        6.289 * Math.sin(Mm) + 1.274 * Math.sin(2 * D - Mm) + 0.658 * Math.sin(2 * D) +
        0.214 * Math.sin(2 * Mm) - 0.186 * Math.sin(Ms) - 0.114 * Math.sin(2 * F);
      return norm(lm - sol(t).L);
    }
    // Próximo instante (desde t) en que f cruza cero subiendo; paso en ms
    function cruce(t, f, paso, max) {
      let a = t, fa = f(a);
      for (let i = 0; i < max; i++) {
        const b = a + paso, fb = f(b);
        if (fa < 0 && fb >= 0 && fb - fa < 90) {
          let lo = a, hi = b;
          for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; }
          return hi;
        }
        a = b; fa = fb;
      }
      return null;
    }
    const proxFase = (t, grados) => cruce(t, (x) => norm(elongacion(x) - grados + 180) - 180, 6 * 36e5, 140);
    function proxEstacion(t) {
      const lon = ((Math.floor(sol(t).L / 90) + 1) * 90) % 360;
      return { lon, t: cruce(t, (x) => norm(sol(x).L - lon + 180) - 180, 864e5, 100) };
    }
    function luna(t) {
      const e = elongacion(t);
      return { e, ilum: (1 - Math.cos(e * RAD)) / 2 };
    }
    return { sol, luna, proxFase, proxEstacion };
  })();

  const LUNA_FASES = [
    [6, 'Luna nueva', 'Está entre la Tierra y el Sol, y no se ve. Es la mejor noche del mes para mirar estrellas: el cielo está más oscuro.'],
    [84, 'Luna creciente', 'Se ve al atardecer, hacia el oeste, un rato después de que se pone el Sol.'],
    [96, 'Cuarto creciente', 'Sale cerca del mediodía y se pone cerca de la medianoche. Hoy también la podés ver de día.'],
    [174, 'Gibosa creciente', 'Sale a la tarde y a la noche está alta en el cielo.'],
    [186, 'Luna llena', 'Sale cuando se pone el Sol y está toda la noche. Es la misma Luna que miraron todos los que vinieron antes que vos.'],
    [264, 'Gibosa menguante', 'Sale ya de noche, después de que oscurece, y sigue en el cielo cuando amanece.'],
    [276, 'Cuarto menguante', 'Sale cerca de la medianoche y se queda hasta la mañana. Hoy también la podés ver de día.'],
    [354, 'Luna menguante', 'Sale de madrugada, poco antes que el Sol. Para verla hay que madrugar.'],
    [361, 'Luna nueva', 'Está entre la Tierra y el Sol, y no se ve. Es la mejor noche del mes para mirar estrellas: el cielo está más oscuro.']
  ];
  // Mares de la Luna, vistos desde el hemisferio norte (en el sur, la Luna se ve dada vuelta)
  const MARES = [[78, 66, 19, 15], [113, 70, 11, 10], [122, 92, 14, 11], [150, 78, 7, 6.5], [141, 112, 9, 12], [124, 120, 6, 6], [56, 98, 17, 27], [88, 128, 13, 9], [66, 127, 7, 7], [100, 46, 27, 5.5]]
    .map(([cx, cy, rx, ry]) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`).join('');

  function lunaSVG(e) {
    const R = 80, C = 100;
    const k = Math.cos(e * Math.PI / 180);
    const ilum = (1 - k) / 2;
    const rx = (Math.abs(k) * R).toFixed(2);
    let d = '';
    if (ilum > 0.996) d = `M${C} ${C - R}A${R} ${R} 0 1 1 ${C} ${C + R}A${R} ${R} 0 1 1 ${C} ${C - R}Z`;
    else if (ilum > 0.004) d = `M${C} ${C - R}A${R} ${R} 0 0 1 ${C} ${C + R}A${rx} ${R} 0 0 ${ilum > 0.5 ? 1 : 0} ${C} ${C - R}Z`;
    // Creciente: iluminada a la derecha (vista desde el norte). Menguante: a la izquierda.
    const espejo = e < 180 ? '' : ' transform="matrix(-1 0 0 1 200 0)"';
    return `
      <svg class="luna" viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <radialGradient id="lu-luz" cx="0.42" cy="0.36" r="0.78"><stop offset="0" stop-color="#fffdf6"/><stop offset="0.6" stop-color="#e9e3d3"/><stop offset="1" stop-color="#aaa294"/></radialGradient>
          <radialGradient id="lu-halo"><stop offset="0.4" stop-color="#cfe0ff" stop-opacity="${(0.06 + 0.26 * ilum).toFixed(3)}"/><stop offset="1" stop-color="#cfe0ff" stop-opacity="0"/></radialGradient>
          <filter id="lu-borr" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.8"/></filter>
          <clipPath id="lu-clip"><path d="${d}"${espejo}/></clipPath>
        </defs>
        <circle class="lu-halo" cx="100" cy="100" r="99" fill="url(#lu-halo)"/>
        <g${SUR ? ' transform="rotate(180 100 100)"' : ''}>
          <circle cx="100" cy="100" r="80" fill="#1b2136"/>
          <g fill="#0e1222" opacity=".55" filter="url(#lu-borr)">${MARES}</g>
          ${d ? `<g clip-path="url(#lu-clip)"><circle cx="100" cy="100" r="80" fill="url(#lu-luz)"/><g fill="#7b7884" opacity=".34" filter="url(#lu-borr)">${MARES}</g><circle cx="95" cy="156" r="3.2" fill="#fff" opacity=".45"/><circle cx="72" cy="96" r="2.6" fill="#fff" opacity=".3"/></g>` : ''}
          <circle cx="100" cy="100" r="80" fill="none" stroke="rgba(207,224,255,.2)" stroke-width="1"/>
        </g>
      </svg>`;
  }

  // «hoy», «mañana» o «el viernes 4 de diciembre»
  function cuando(t) {
    const d = new Date(t);
    const n = numDia(d) - numDia(new Date());
    if (n <= 0) return 'hoy';
    if (n === 1) return 'mañana';
    return 'el ' + d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
  }

  function cieloHTML() {
    const ahora = Date.now();
    const L = Astro.luna(ahora);
    const fase = LUNA_FASES.find((f) => L.e < f[0]);
    const pct = Math.round(L.ilum * 100);
    const esHoy = (t) => t && numDia(new Date(t)) === numDia(new Date());
    const llenaHoy = esHoy(Astro.proxFase(ahora - 1.5 * 864e5, 180));
    const nuevaHoy = esHoy(Astro.proxFase(ahora - 1.5 * 864e5, 0));
    const objetivo = L.e < 180 ? 180 : 0;
    const tProx = Astro.proxFase(ahora, objetivo);
    const titulo = llenaHoy ? 'Luna llena' : nuevaHoy ? 'Luna nueva' : fase[1];
    const dato = `Iluminada al ${pct}%. ` + (llenaHoy ? 'Hoy es luna llena.' : nuevaHoy ? 'Hoy es luna nueva.' : tProx ? `${objetivo === 180 ? 'Luna llena' : 'Luna nueva'} ${cuando(tProx)}.` : '');
    const S = Astro.sol(ahora);
    const seg = Math.round(S.r * 499.005);
    const dist = ((S.r * 149597870.7) / 1e6).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const est = Astro.proxEstacion(ahora);
    const NOMBRE = { 0: ['equinoccio de otoño', 'equinoccio de primavera'], 90: ['solsticio de invierno', 'solsticio de verano'], 180: ['equinoccio de primavera', 'equinoccio de otoño'], 270: ['solsticio de verano', 'solsticio de invierno'] };
    const evento = NOMBRE[est.lon][SUR ? 0 : 1];
    const nd = est.t ? numDia(new Date(est.t)) - numDia(new Date()) : 0;
    const n = titulo.split(/\s+/).length;
    const b = INICIO_PAL + 200 + n * PASO_PAL + 60;
    return `
    <article class="card cielo-card" data-col="#cfe0ff" style="--c:#cfe0ff" aria-label="El cielo de hoy">
      <div class="card-in">
        <div class="meta r" style="--t:0ms"><span class="cat">El cielo de hoy</span><span class="idx">Hemisferio ${SUR ? 'sur' : 'norte'}</span></div>
        <div class="luna-caja r" style="--t:60ms">${lunaSVG(L.e)}</div>
        <h2 class="titulo">${palabras(titulo, INICIO_PAL + 200)}</h2>
        <p class="dato r" style="--t:${b}ms">${dato}</p>
        <dl class="cielo-datos r" style="--t:${b + 80}ms">
          <div><dt>La luz del Sol tarda en llegarte</dt><dd>${Math.floor(seg / 60)} min ${seg % 60} s</dd></div>
          <div><dt>Distancia al Sol</dt><dd>${dist} millones de km</dd></div>
          <div><dt>${evento.charAt(0).toUpperCase() + evento.slice(1)}</dt><dd>${nd <= 0 ? 'hoy' : nd === 1 ? 'mañana' : `en ${nd} días`}</dd></div>
        </dl>
        <div class="vos r" style="--t:${b + 160}ms"><span class="lbl">Cuándo verla</span><p>${fase[2]}</p></div>
      </div>
      <footer class="acciones">
        <p class="fuente r" style="--t:${b + 220}ms">Calculado en tu teléfono con fórmulas astronómicas (J. Meeus, Astronomical Algorithms).</p>
      </footer>
    </article>`;
  }

  /* ---------- Un día como hoy ---------- */
  const EFEM = (C.efemerides || []).map((e) => {
    const [mes, dia] = e.f.split('-').map(Number);
    return { id: `ef-${e.f}-${e.a}`, ef: true, c: e.c, t: e.t, f: e.d, n: e.n, v: e.v, s: e.s, anio: e.a, mes, dia };
  });
  EFEM.forEach((e) => { POR_ID[e.id] = e; });
  const fechaEf = (e) => `${e.dia} de ${MESES[e.mes - 1]} de ${e.anio}`;
  const efEsHoy = (e) => { const h = new Date(); return h.getMonth() + 1 === e.mes && h.getDate() === e.dia; };

  // La de hoy; si no hay, la más cercana (hasta una semana). Si hay varias el mismo día, se alternan por año.
  function efemerideHoy() {
    if (!EFEM.length) return null;
    const hoy = new Date(), y = hoy.getFullYear(), nHoy = numDia(hoy);
    const cands = EFEM.map((e) => {
      let mejor = null;
      for (const yy of [y - 1, y, y + 1]) {
        const dd = numDia(new Date(yy, e.mes - 1, e.dia)) - nHoy;
        if (mejor === null || Math.abs(dd) < Math.abs(mejor)) mejor = dd;
      }
      return [e, mejor];
    });
    const min = Math.min(...cands.map(([, dd]) => Math.abs(dd)));
    if (min > 7) return null;
    let mejores = cands.filter(([, dd]) => Math.abs(dd) === min);
    if (mejores.some(([, dd]) => dd <= 0)) mejores = mejores.filter(([, dd]) => dd <= 0);
    const [e, dd] = mejores[y % mejores.length];
    return { e, exacta: dd === 0 };
  }

  function efemerideHTML(x) {
    const { e, exacta } = x;
    const k = CATS[e.c];
    const hace = new Date().getFullYear() - e.anio;
    const guardada = estado.guardadas.includes(e.id);
    const ini = INICIO_PAL + 150;
    const n = e.t.split(/\s+/).length;
    const b = ini + Math.min(n, 18) * PASO_PAL + 60;
    return `
    <article class="card efem" data-id="${e.id}" data-col="${k.col}" style="--c:${k.col}" aria-label="${exacta ? 'Un día como hoy' : 'Por estos días'}, ${e.anio}">
      <div class="card-in">
        <div class="meta r" style="--t:0ms"><span class="cat">${exacta ? 'Un día como hoy' : 'Por estos días'}</span><span class="linea">hace ${fmt(hace)} ${hace === 1 ? 'año' : 'años'}</span></div>
        <div class="efem-cuando r" style="--t:70ms"><span class="efem-fecha">${e.dia} de ${MESES[e.mes - 1]} de</span><span class="efem-anio">${e.anio}</span></div>
        <h2 class="titulo">${palabras(e.t, ini)}</h2>
        <p class="dato r" style="--t:${b}ms">${esc(e.f)}</p>
        <div class="vos r" style="--t:${b + 80}ms">${tipHTML(e)}</div>
      </div>
      <footer class="acciones">
        <p class="fuente r" style="--t:${b + 150}ms">${fuenteHTML(e.s)}</p>
        <div class="botones r" style="--t:${b + 190}ms">
          <button class="accion" type="button" data-acc="guardar" aria-pressed="${guardada}">${ICON.guardar}<span>${guardada ? 'Guardada' : 'Guardar'}</span></button>
          <button class="accion" type="button" data-acc="compartir">${ICON.compartir}<span>Compartir</span></button>
        </div>
      </footer>
    </article>`;
  }

  /* ---------- Final del recorrido ---------- */
  function finHoyTxt() {
    const n = estado.log.filter((e) => e.f === hoyISO()).length;
    return n
      ? `Hoy hiciste <b>${n} ${n === 1 ? 'acción' : 'acciones'}</b>. ${n === 1 ? 'Sumó una estrella' : `Sumaron ${n} estrellas`} a tu cielo.`
      : 'Todavía no marcaste ninguna acción hoy. Con una sola alcanza.';
  }
  function finHTML() {
    const cat = filtro !== 'todo' ? CATS[filtro] : null;
    const titulo = cat ? `Viste todas las de ${cat.n}.` : 'Llegaste al final.';
    const b = INICIO_PAL + 260 + titulo.split(/\s+/).length * PASO_PAL + 60;
    return `
    <article class="card fin" data-col="${GLOW}" style="--c:${GLOW}" aria-label="Final">
      <div class="card-in">
        <svg class="fin-aros r" style="--t:0ms" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" stroke="#a790ff" pathLength="100"/><circle cx="60" cy="60" r="33" stroke="#ffb44d" pathLength="100"/><circle cx="60" cy="60" r="16" stroke="#5cc4ff" pathLength="100"/><circle class="nucleo" cx="60" cy="60" r="4.5"/></svg>
        <h2 class="titulo">${palabras(titulo, INICIO_PAL + 260)}</h2>
        <p class="dato r" style="--t:${b}ms">${cat ? 'Hay mucho más en las otras categorías.' : nuevasHoy ? 'Mañana arrancás por las que todavía no viste.' : 'Ya las leíste todas. Desde mañana vuelven primero las que hace más tiempo no ves.'}</p>
        <p class="fin-hoy r" style="--t:${b + 80}ms" id="fin-hoy">${finHoyTxt()}</p>
        <div class="fila r" style="--t:${b + 160}ms">
          <button class="primario" type="button" data-acc="arriba">${ICON.flecha}<span>Volver arriba</span></button>
          ${cat ? '<button class="secundario" type="button" data-acc="ver-todo">Ver todas</button>' : '<button class="secundario" type="button" data-acc="ir-cielo">Ver tu cielo</button>'}
        </div>
      </div>
    </article>`;
  }

  /* =====================================================================
     HOY: el feed de tarjetas
     ===================================================================== */
  const feed = $('#feed');
  let obs = null, tarjetaActiva = null, nuevasHoy = TARJETAS.length;

  // Mezcla alternando categorías, para que no salgan dos seguidas iguales
  function intercalar(tarjetas, r, ultima = null) {
    const grupos = {};
    for (const t of tarjetas) (grupos[t.c] = grupos[t.c] || []).push(t);
    const colas = Object.keys(grupos).map((k) => mezclar(grupos[k], r));
    const out = [];
    while (colas.some((c) => c.length)) {
      const distintas = colas.filter((c) => c.length && c[0].c !== ultima);
      const pool = distintas.length ? distintas : colas.filter((c) => c.length);
      const total = pool.reduce((s, c) => s + c.length, 0);
      let p = r() * total, elegida = pool[0];
      for (const c of pool) { p -= c.length; if (p <= 0) { elegida = c; break; } }
      const t = elegida.shift();
      out.push(t); ultima = t.c;
    }
    return out;
  }

  // Primero las que nunca viste (o descubriste hoy); después las vistas, de la más olvidada a la más reciente.
  // El orden se arma una vez por día y queda fijo hasta mañana.
  function ordenDelDia() {
    const hoy = hoyISO(), o = estado.orden;
    if (o && o.dia === hoy && Array.isArray(o.ids) && o.ids.length === TARJETAS.length && o.ids.every((id) => POR_ID[id])) {
      return { lista: o.ids.map((id) => POR_ID[id]), nuevas: new Set(o.nuevas || []) };
    }
    const r = azar(semilla('escala-' + hoy));
    const vistaAntes = (t) => typeof estado.vistas[t.id] === 'string' && estado.vistas[t.id] < hoy;
    const nuevas = TARJETAS.filter((t) => !vistaAntes(t));
    const porDia = {};
    for (const t of TARJETAS) if (vistaAntes(t)) (porDia[estado.vistas[t.id]] = porDia[estado.vistas[t.id]] || []).push(t);
    let lista = intercalar(nuevas, r);
    for (const dia of Object.keys(porDia).sort()) lista = lista.concat(intercalar(porDia[dia], r, lista.length ? lista[lista.length - 1].c : null));
    estado.orden = { dia: hoy, ids: lista.map((t) => t.id), nuevas: nuevas.map((t) => t.id) };
    guardar();
    return { lista, nuevas: new Set(estado.orden.nuevas) };
  }

  // Marca una tarjeta como vista cuando quedó un rato en pantalla
  let tVista = 0;
  function marcarVista(card) {
    clearTimeout(tVista);
    const id = card && card.dataset.id;
    if (!id || !POR_ID[id] || card.classList.contains('efem') || estado.vistas[id] === hoyISO()) return;
    tVista = setTimeout(() => {
      if (tarjetaActiva !== card || document.hidden || (vistaActual !== 'hoy' && vistaActual !== null)) return;
      estado.vistas[id] = hoyISO(); guardar();
    }, 1500);
  }

  // La fuente se puede tocar: abre la búsqueda para que la verifiques vos
  const fuenteHTML = (src) => `Fuente: <a href="https://www.google.com/search?q=${encodeURIComponent(src)}" target="_blank" rel="noopener" aria-label="Buscar la fuente: ${esc(src)}">${esc(src)}<span aria-hidden="true"> ↗</span></a>`;

  // Cada palabra del título aparece un poquito después que la anterior
  const PASO_PAL = 30, INICIO_PAL = 130;
  function palabras(txt, ini = INICIO_PAL) {
    return esc(txt).split(/\s+/).filter(Boolean)
      .map((w, i) => `<span class="w" style="--t:${ini + Math.min(i, 18) * PASO_PAL}ms">${w}</span>`).join(' ');
  }

  function introHTML() {
    const k = CATS;
    return `
    <article class="card intro" data-col="${GLOW}" style="--c:${GLOW}" aria-label="Bienvenida">
      <div class="card-in">
        <h2 class="r" style="--t:0ms">Escala</h2>
        <ol>
          <li class="r" style="--t:160ms;--c:${k.ciencia.col}"><i></i>Un dato real.</li>
          <li class="r" style="--t:260ms;--c:${k.filosofia.col}"><i></i>Un tip que sale de ese dato.</li>
          <li class="r" style="--t:360ms;--c:${k.avances.col}"><i></i>Cómo usarlo hoy.</li>
        </ol>
        <p class="nota r" style="--t:480ms">Cada dato tiene su fuente. Si una frase famosa es falsa, te lo decimos.</p>
        <span class="desliza r" style="--t:600ms">${ICON.flecha}Deslizá hacia arriba</span>
      </div>
    </article>`;
  }

  // El tip: un nombre para acordárselo y cómo se usa
  const tipHTML = (t) => `<span class="lbl">El tip</span><h3 class="tip-n">${esc(t.n)}</h3><p>${esc(t.v)}</p>`;

  function tarjetaHTML(t, i, total, primera, nueva) {
    const k = CATS[t.c];
    const guardada = estado.guardadas.includes(t.id);
    const hecha = estado.hechas[t.id] === hoyISO();
    const cita = esCita(t);
    const tt = cita ? `«${t.t}»` : t.t;
    const n = tt.split(/\s+/).filter(Boolean).length;
    const b = INICIO_PAL + Math.min(n, 18) * PASO_PAL + 60; // después del título
    return `
    <article class="card${cita ? ' cita' : ''}" data-id="${t.id}" data-i="${i}" data-col="${k.col}" style="--c:${k.col}" aria-label="${esc(k.n)}, ${i + 1} de ${total}">
      <div class="card-in">
        <div class="meta r" style="--t:0ms">${espectro(t.c)}<span class="cat">${k.n}</span><span class="linea">${k.sub}</span><span class="idx">${nueva ? '<b class="nueva">Nueva</b>' : ''}${i + 1}/${total}</span></div>
        ${primera ? '<p class="del-dia r" style="--t:70ms">Tarjeta de hoy</p>' : ''}
        ${t.c === 'verificado' ? `<p class="sello ${t.ver ? 'si' : 'no'}" style="--t:${b + 120}ms">${t.ver ? 'Sí lo dijo' : 'No lo dijo'}</p>` : ''}
        <h2 class="titulo">${palabras(tt)}</h2>
        ${t.a ? `<p class="autor r" style="--t:${b}ms">${esc(t.a)}</p>` : ''}
        <p class="dato r" style="--t:${b + 70}ms">${esc(t.f)}</p>
        <div class="vos r" style="--t:${b + 150}ms">${tipHTML(t)}</div>
        <div class="hoy-box r${hecha ? ' hecha' : ''}" style="--t:${b + 230}ms">
          <div><span class="lbl">Hacelo hoy <span class="ya">· hecho</span></span><p>${esc(t.h)}</p></div>
          <button class="check" type="button" data-acc="hecho" aria-pressed="${hecha}" aria-label="Lo hice">${ICON.check}</button>
        </div>
      </div>
      <footer class="acciones">
        <p class="fuente r" style="--t:${b + 300}ms">${fuenteHTML(t.s)}</p>
        <div class="botones r" style="--t:${b + 340}ms">
          <button class="accion" type="button" data-acc="guardar" aria-pressed="${guardada}">${ICON.guardar}<span>${guardada ? 'Guardada' : 'Guardar'}</span></button>
          <button class="accion" type="button" data-acc="compartir">${ICON.compartir}<span>Compartir</span></button>
          <button class="accion" type="button" data-acc="mas">${ICON.libro}<span>Profundizar</span></button>
        </div>
      </footer>
    </article>`;
  }

  function renderFiltros() {
    const items = [['todo', 'Todo', GLOW]].concat(Object.entries(CATS).map(([key, v]) => [key, v.n, v.col]));
    $('#filtros').innerHTML = items
      .map(([key, n, col]) => `<button class="chip" type="button" data-f="${key}" style="--c:${col}" aria-pressed="${filtro === key}">${key === 'todo' ? '' : '<span class="pto" aria-hidden="true"></span>'}${n}</button>`)
      .join('');
  }

  // Si el texto no entra en la pantalla, la tarjeta se compacta de a poco (c1 → c5). El dato no se esconde nunca: sin él, el tip no se entiende. En c5 se va «Hacelo hoy», que sigue en Profundizar
  function sobra(card) {
    const ci = card.firstElementChild;
    if (!ci || !ci.clientHeight) return false;
    const gap = parseFloat(getComputedStyle(ci).rowGap) || 0;
    let h = 0, n = 0;
    for (const el of ci.children) { if (!el.offsetHeight) continue; h += el.offsetHeight; n++; }
    return h + gap * Math.max(0, n - 1) > ci.clientHeight + 1;
  }
  // El alto real del encabezado (cambia con el ancho y la fuente) define dónde empieza cada tarjeta
  const hoyTop = $('.hoy-top');
  function medirEncabezado() {
    if (hoyTop.offsetHeight) feed.style.setProperty('--hdr', (hoyTop.offsetHeight + 14) + 'px');
  }
  function ajustarTodas() { medirEncabezado(); ajustar($$('.card', feed).filter((c) => c._armada)); }
  function ajustar(pend) {
    pend.forEach((c) => c.classList.remove('c1', 'c2', 'c3', 'c4', 'c5'));
    for (const cls of ['c1', 'c2', 'c3', 'c4', 'c5']) {
      pend = pend.filter(sobra);          // primero se mide todo…
      pend.forEach((c) => c.classList.add(cls)); // …después se cambia (un solo recálculo por ronda)
      if (!pend.length) break;
    }
  }

  /* Solo están armadas las tarjetas que podés alcanzar con un par de deslizadas; las demás son un marco vacío.
     Con las 130 armadas, el teléfono sostenía más de mil capas de dibujo a la vez. */
  let fabrica = [];
  function armar(i) {
    const c = feed.children[i];
    if (!c || c._armada) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = fabrica[i]();
    c.append(...tmp.firstElementChild.childNodes);
    c._armada = true;
    if (feed.clientHeight) ajustar([c]);
  }
  function vaciar(c) {
    if (!c._armada) return;
    c.textContent = ''; c._armada = false;
    c.classList.remove('c1', 'c2', 'c3', 'c4', 'c5');
  }
  function ventana() {
    const H = feed.clientHeight;
    if (!H) return;
    const i0 = Math.round(feed.scrollTop / H);
    for (let k = i0 - 1; k <= i0 + 2; k++) armar(k);
    Array.from(feed.children).forEach((c, k) => { if (k < i0 - 3 || k > i0 + 4) vaciar(c); });
    paralaje();
  }
  // Volver al principio: si estás lejos, salta cerca y desliza el último tramo (no hace pasar cien tarjetas)
  function feedArriba() {
    const H = feed.clientHeight;
    if (!menosMov && feed.scrollTop > 3 * H) { feed.scrollTop = 2 * H; for (let k = 0; k < 4; k++) armar(k); paralaje(); }
    feed.scrollTo({ top: 0, behavior: menosMov ? 'auto' : 'smooth' });
  }

  function renderFeed() {
    const orden = ordenDelDia();
    let lista = orden.lista;
    if (filtro !== 'todo') lista = lista.filter((t) => t.c === filtro);
    const todo = filtro === 'todo';
    const conIntro = !estado.vioIntro && todo;
    // Si todavía hay tarjetas sin ver, se marcan; si ya viste todas, nada dice «Nueva»
    const partes = lista.map((t, i) => () => tarjetaHTML(t, i, lista.length, i === 0 && todo, orden.nuevas.has(t.id) && orden.nuevas.size < TARJETAS.length));
    nuevasHoy = orden.nuevas.size;
    // Lo que cambia cada día: la efeméride va segunda y el cielo, un poco después
    if (todo) {
      const ef = efemerideHoy();
      if (ef) partes.splice(1, 0, () => efemerideHTML(ef));
      partes.splice(Math.min(partes.length, ef ? 4 : 3), 0, cieloHTML);
    }
    partes.push(finHTML);
    if (conIntro) partes.unshift(introHTML);
    fabrica = partes;
    feed.innerHTML = partes.map((f) => f().match(/<article[^>]*>/)[0] + '</article>').join('');
    for (let k = 0; k < 3; k++) armar(k);
    feed.scrollTop = 0; ultScroll = 0;
    tarjetaActiva = null;
    Cielo.desplazar(0);
    if (feed.clientHeight) ajustarTodas(); else ajustePendiente = true;
    if (obs) obs.disconnect();
    if ('IntersectionObserver' in window) {
      obs = new IntersectionObserver((entradas) => {
        for (const e of entradas) {
          const c = e.target;
          // Se arma apenas asoma (así nunca llega vacía) y, una vez vista, queda armada.
          // Si Hoy está oculta, no se toca nada: al volver, todo sigue como lo dejaste.
          if (vistaActual !== 'hoy' && vistaActual !== null) continue;
          if (e.intersectionRatio >= 0.12) c.classList.add('activa', 'revelada');
          else if (!e.isIntersecting) c.classList.remove('activa');
          if (e.intersectionRatio >= 0.6) activarTarjeta(c);
        }
      }, { root: feed, threshold: [0, 0.12, 0.6] });
      $$('.card', feed).forEach((c) => obs.observe(c));
    } else {
      $$('.card', feed).forEach((c) => c.classList.add('activa', 'revelada'));
    }
    activarTarjeta(feed.firstElementChild);
    paralaje();
  }

  function activarTarjeta(card) {
    if (!card || card === tarjetaActiva) return;
    tarjetaActiva = card;
    marcarVista(card);
    if (vistaActual === 'hoy' || vistaActual === null) acento(card.dataset.col || GLOW);
    const hijos = feed.children;
    const conIntro = !!(hijos[0] && hijos[0].classList.contains('intro'));
    const total = Math.max(1, hijos.length - (conIntro ? 1 : 0));
    const i = Array.prototype.indexOf.call(hijos, card) + (conIntro ? 0 : 1);
    $('#progreso').style.transform = `scaleX(${(Math.max(0, i) / total).toFixed(4)})`;
    if (!card.classList.contains('intro') && !estado.vioIntro) { estado.vioIntro = true; guardar(); }
  }

  // Profundidad: el contenido se mueve un poco más lento que la tarjeta
  let rafScroll = 0, tVentana = 0, tSig = 0, ultScroll = 0;
  function paralaje() {
    rafScroll = 0;
    const H = feed.clientHeight, st = feed.scrollTop;
    if (!H) return;
    ultScroll = st;
    Cielo.desplazar(st);
    const i0 = Math.floor(st / H);
    armar(i0); if (st > i0 * H + 1) armar(i0 + 1);
    // La que sigue se prepara apenas termina este cuadro, por si venís deslizando rápido
    const sig = feed.children[i0 + 2];
    if (sig && !sig._armada && !tSig) tSig = setTimeout(() => { tSig = 0; armar(i0 + 2); }, 0);
    if (menosMov) return;
    // Primero se lee todo, después se escribe (así el navegador calcula una sola vez)
    const cerca = [];
    for (let k = i0 - 1; k <= i0 + 2; k++) {
      const c = feed.children[k];
      if (c && c._armada) cerca.push([c, Math.max(-1, Math.min(1, (c.offsetTop - st) / H))]);
    }
    for (const [c, p] of cerca) {
      const q = Math.abs(p), quieta = q < 0.002;
      const tr = quieta ? '' : `translate(0, ${(p * -56).toFixed(2)}px) scale(${(1 - q * 0.05).toFixed(4)})`;
      for (const el of c.children) { el.style.transform = tr; el.style.opacity = quieta ? '' : (1 - q * 0.75).toFixed(3); }
    }
  }
  feed.addEventListener('scroll', () => {
    if (!rafScroll) rafScroll = requestAnimationFrame(paralaje);
    // Las vecinas se preparan cuando la pantalla ya frenó, para no robarle cuadros a la deslizada
    clearTimeout(tVentana); tVentana = setTimeout(ventana, 110);
  }, { passive: true });

  function alternarGuardada(id, boton) {
    const i = estado.guardadas.indexOf(id);
    if (i >= 0) estado.guardadas.splice(i, 1); else estado.guardadas.unshift(id);
    guardar();
    const on = i < 0;
    $$(`[data-id="${id}"] [data-acc="guardar"]`).forEach((b) => {
      b.setAttribute('aria-pressed', on);
      const s = $('span', b); if (s) s.textContent = on ? 'Guardada' : 'Guardar';
    });
    if (on) { reanimar(boton, 'pop'); vibrar(); }
    aviso(on ? 'Guardada en tu colección' : 'Quitada de guardados', on ? 'guardar' : 'info');
    if (vistaActual === 'guardados') Guardados.render();
  }

  function alternarHecho(id, boton) {
    const on = estado.hechas[id] !== hoyISO();
    if (on) { estado.hechas[id] = hoyISO(); estado.log.push({ f: hoyISO(), id }); } else {
      delete estado.hechas[id];
      for (let k = estado.log.length - 1; k >= 0; k--) if (estado.log[k].id === id && estado.log[k].f === hoyISO()) { estado.log.splice(k, 1); break; }
    }
    guardar();
    const fh = $('#fin-hoy'); if (fh) fh.innerHTML = finHoyTxt();
    $$(`[data-id="${id}"] [data-acc="hecho"]`).forEach((b) => b.setAttribute('aria-pressed', on));
    $$(`[data-id="${id}"] .hoy-box`).forEach((b) => b.classList.toggle('hecha', on));
    if (on) {
      reanimar(boton, 'pop');
      chispas(boton, CATS[POR_ID[id].c].col);
      Cielo.pulso();
      vibrar();
      aviso('Hecho. Eso cuenta.');
    }
  }

  function detalleHTML(t) {
    const k = CATS[t.c];
    const guardada = estado.guardadas.includes(t.id);
    const hecha = estado.hechas[t.id] === hoyISO();
    return `
    <div class="det${esCita(t) ? ' cita' : ''}" data-id="${t.id}" style="--c:${k.col}">
      <div class="meta">${espectro(t.c)}<span class="cat">${t.ef ? 'En la historia' : k.n}</span><span class="linea">${esc(t.ef ? fechaEf(t) : k.sub)}</span></div>
      ${t.c === 'verificado' ? `<p class="sello ${t.ver ? 'si' : 'no'}">${t.ver ? 'Sí lo dijo' : 'No lo dijo'}</p>` : ''}
      <h3 class="det-t">${esc(t.t)}</h3>
      ${t.a ? `<p class="autor">${esc(t.a)}</p>` : ''}
      <p class="det-f">${esc(t.f)}</p>
      ${t.d ? `<div class="bloque"><span class="lbl">Profundizar</span><p class="det-d">${esc(t.d)}</p></div>` : ''}
      <div class="vos">${tipHTML(t)}</div>
      ${t.h ? `<div class="hoy-box${hecha ? ' hecha' : ''}">
        <div><span class="lbl">Hacelo hoy <span class="ya">· hecho</span></span><p>${esc(t.h)}</p></div>
        <button class="check" type="button" data-acc="hecho" aria-pressed="${hecha}" aria-label="Lo hice">${ICON.check}</button>
      </div>` : ''}
      ${t.p ? `<div class="bloque"><span class="lbl">De dónde sale el tip</span><p class="det-d">${esc(t.p)}</p></div>` : ''}
      <p class="fuente">${fuenteHTML(t.s)}</p>
      <div class="botones">
        <button class="accion" type="button" data-acc="guardar" aria-pressed="${guardada}">${ICON.guardar}<span>${guardada ? 'Guardada' : 'Guardar'}</span></button>
        <button class="accion" type="button" data-acc="compartir">${ICON.compartir}<span>Compartir</span></button>
      </div>
    </div>`;
  }

  function manejarAccion(e) {
    const b = e.target.closest('[data-acc]');
    if (!b) return;
    const caja = b.closest('[data-id]');
    const t = caja && POR_ID[caja.dataset.id];
    const acc = b.dataset.acc;
    if (acc === 'share-nativo') return Compartir.nativo();
    if (acc === 'copiar') return Compartir.copiar(b);
    if (acc === 'guardar-img') return Compartir.guardarImg();
    if (acc === 'arriba') { feedArriba(); return; }
    if (acc === 'ver-todo') { const chip = $('#filtros [data-f="todo"]'); if (chip) chip.click(); return; }
    if (acc === 'ir-cielo') { irA('guardados'); return; }
    if (acc === 'cerrar-hoja') { Hoja.cerrar(); return; }
    if (!t) return;
    if (acc === 'guardar') alternarGuardada(t.id, b);
    else if (acc === 'hecho') alternarHecho(t.id, b);
    else if (acc === 'compartir') Compartir.abrir(t);
    else if (acc === 'mas') Hoja.abrir(detalleHTML(t));
  }
  feed.addEventListener('click', manejarAccion);
  Hoja.cont.addEventListener('click', manejarAccion);

  // Doble toque en una tarjeta: la guarda, como un «me gusta»
  (() => {
    let t0 = 0, x0 = 0, y0 = 0, abajo = null;
    feed.addEventListener('pointerdown', (e) => { abajo = { x: e.clientX, y: e.clientY, t: performance.now() }; }, { passive: true });
    feed.addEventListener('pointercancel', () => { abajo = null; t0 = 0; });
    feed.addEventListener('pointerup', (e) => {
      const a = abajo; abajo = null;
      const card = e.target.closest('.card[data-id]');
      if (!a || !card || e.target.closest('button, a, input, textarea') || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 12 || performance.now() - a.t > 450) { t0 = 0; return; }
      const ahora = performance.now();
      if (ahora - t0 < 340 && Math.hypot(e.clientX - x0, e.clientY - y0) < 40) { t0 = 0; dobleToque(card, e.clientX, e.clientY); }
      else { t0 = ahora; x0 = e.clientX; y0 = e.clientY; }
    });
  })();
  function dobleToque(card, x, y) {
    const t = POR_ID[card.dataset.id];
    if (!t) return;
    try { const sel = window.getSelection(); if (sel && !sel.isCollapsed) sel.removeAllRanges(); } catch (e) { /* nada */ }
    if (!estado.guardadas.includes(t.id)) alternarGuardada(t.id, $('[data-acc="guardar"]', card));
    else vibrar();
    if (menosMov || !Element.prototype.animate) return;
    const col = CATS[t.c].col;
    const m = document.createElement('i');
    m.className = 'marca-toque';
    m.style.setProperty('--c', col);
    m.innerHTML = ICON.guardarLleno;
    $('#chispas').appendChild(m);
    const an = m.animate([
      { transform: `translate(${x}px, ${y}px) scale(0.2) rotate(-16deg)`, opacity: 0, easing: 'cubic-bezier(.34,1.56,.64,1)' },
      { transform: `translate(${x}px, ${y}px) scale(1.12) rotate(4deg)`, opacity: 1, offset: 0.24, easing: 'ease-out' },
      { transform: `translate(${x}px, ${y}px) scale(1) rotate(0deg)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${x}px, ${y}px) scale(1) rotate(0deg)`, opacity: 1, offset: 0.66, easing: 'cubic-bezier(.5,0,.75,0)' },
      { transform: `translate(${x}px, ${y - 90}px) scale(0.82) rotate(0deg)`, opacity: 0 }
    ], { duration: 1250, easing: 'linear', fill: 'forwards' });
    an.onfinish = () => { if (m.parentNode) m.parentNode.removeChild(m); };
    chispasEn(x, y, col);
  }

  let tFiltro = 0;
  $('#filtros').addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    try { b.scrollIntoView({ behavior: menosMov ? 'auto' : 'smooth', block: 'nearest', inline: 'center' }); } catch (err) { /* nada */ }
    if (b.dataset.f === filtro) { feedArriba(); return; }
    filtro = b.dataset.f;
    vibrar();
    $$('#filtros .chip').forEach((c) => c.setAttribute('aria-pressed', c.dataset.f === filtro));
    clearTimeout(tFiltro);
    if (menosMov) { renderFeed(); return; }
    feed.classList.add('cambiando');
    tFiltro = setTimeout(() => { renderFeed(); requestAnimationFrame(() => feed.classList.remove('cambiando')); }, 200);
  });

  /* =====================================================================
     COMPARTIR: arma una imagen vertical para historias
     ===================================================================== */
  const Compartir = (() => {
    let url = null, archivo = null, tarjeta = null;

    function partir(x, texto, ancho) {
      const palabras = texto.split(/\s+/);
      const lineas = [];
      let linea = '';
      for (const p of palabras) {
        const prueba = linea ? linea + ' ' + p : p;
        if (x.measureText(prueba).width > ancho && linea) { lineas.push(linea); linea = p; } else linea = prueba;
      }
      if (linea) lineas.push(linea);
      return lineas;
    }

    async function fuentesListas() {
      if (!document.fonts || !document.fonts.load) return;
      try {
        await Promise.race([
          Promise.all([
            document.fonts.load('500 80px "Newsreader"'),
            document.fonts.load('italic 400 80px "Newsreader"'),
            document.fonts.load('italic 500 66px "Newsreader"'),
            document.fonts.load('500 44px "Figtree"'),
            document.fonts.load('500 28px "IBM Plex Mono"')
          ]),
          new Promise((res) => setTimeout(res, 1500))
        ]);
      } catch (e) { /* se usan las fuentes de respaldo */ }
    }

    async function dibujar(t) {
      await fuentesListas();
      const W = 1080, H = 1920, M = 96;
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const x = cv.getContext('2d');
      const k = CATS[t.c];
      const serif = '"Newsreader", Georgia, serif';
      const sans = '"Figtree", -apple-system, system-ui, sans-serif';
      const mono = '"IBM Plex Mono", ui-monospace, Menlo, monospace';

      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#080b1b'); g.addColorStop(1, '#04050b');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      let n = x.createRadialGradient(W * 0.85, H * 0.12, 0, W * 0.85, H * 0.12, W * 1.05);
      n.addColorStop(0, hexA(k.col, 0.3)); n.addColorStop(0.5, hexA(k.col, 0.08)); n.addColorStop(1, hexA(k.col, 0));
      x.fillStyle = n; x.fillRect(0, 0, W, H);
      n = x.createRadialGradient(W * 0.05, H * 0.95, 0, W * 0.05, H * 0.95, W * 0.9);
      n.addColorStop(0, hexA(k.col, 0.12)); n.addColorStop(1, hexA(k.col, 0));
      x.fillStyle = n; x.fillRect(0, 0, W, H);
      const r = azar(semilla(t.id));
      x.fillStyle = '#eef1fb';
      for (let i = 0; i < 420; i++) {
        x.globalAlpha = 0.2 + r() * 0.7;
        x.beginPath(); x.arc(r() * W, r() * H, r() < 0.05 ? 1.8 + r() * 1.6 : 0.6 + r() * 1.1, 0, 6.2832); x.fill();
      }
      x.globalAlpha = 1;

      // Etiqueta con su línea del espectro
      let y = 230;
      const sw = 132, sh = 16;
      const sg = x.createLinearGradient(M, 0, M + sw, 0);
      [['#3b0f66', 0], ['#5a2ee0', 0.12], ['#2463ff', 0.26], ['#12b8ea', 0.34], ['#19d873', 0.45], ['#a9e512', 0.56], ['#ffe513', 0.63], ['#ff9b12', 0.7], ['#ff3b12', 0.83], ['#8c0b0b', 1]].forEach(([c, p]) => sg.addColorStop(p, c));
      x.fillStyle = sg; x.fillRect(M, y - sh, sw, sh);
      x.fillStyle = k.nm ? 'rgba(5,7,15,0.66)' : 'rgba(5,7,15,0.08)'; x.fillRect(M, y - sh, sw, sh);
      if (k.nm) {
        const lx = M + ((k.nm - 380) / 320) * sw;
        x.shadowColor = k.col; x.shadowBlur = 12; x.fillStyle = '#fff'; x.fillRect(lx - 2, y - sh - 4, 4, sh + 8); x.shadowBlur = 0;
      }
      x.textBaseline = 'alphabetic';
      x.font = `500 30px ${mono}`;
      x.fillStyle = k.col;
      const cat = t.ef ? (efEsHoy(t) ? 'UN DÍA COMO HOY' : 'EN LA HISTORIA') : k.n.toUpperCase();
      x.fillText(cat, M + sw + 28, y);
      x.fillStyle = '#8d96b2';
      x.fillText(t.ef ? fechaEf(t) : k.sub, M + sw + 28 + x.measureText(cat).width + 26, y);

      // Medir primero para centrar el bloque de texto en el alto disponible
      const cita = esCita(t);
      const largo = t.t.length;
      const tam = largo > 95 ? 66 : largo > 70 ? 76 : largo > 45 ? 86 : 96;
      const fTitulo = `${cita ? 'italic 400' : '500'} ${tam}px ${serif}`;
      x.font = fTitulo;
      const lTitulo = partir(x, cita ? `«${t.t}»` : t.t, W - 2 * M);
      x.font = `500 32px ${mono}`;
      const lAutor = t.a ? partir(x, t.a, W - 2 * M) : [];
      x.font = `500 44px ${sans}`;
      const lVos = partir(x, t.v, W - 2 * M);
      x.font = `500 54px ${serif}`;
      const lTip = partir(x, t.n, W - 2 * M);
      const alto = (t.c === 'verificado' ? 130 : 0) + (t.ef ? 170 : 0) + lTitulo.length * tam * 1.13 + (lAutor.length ? 70 + (lAutor.length - 1) * 44 : 0) + 130 + lTip.length * 60 + lVos.length * 62;
      const disponible = H - 360 - (y + 60);
      y += 60 + Math.max(0, (disponible - alto) * 0.42);

      // Sello de Verificado
      if (t.c === 'verificado') {
        x.save();
        x.translate(M, y + 70); x.rotate(-0.05);
        x.font = `600 34px ${mono}`;
        const txt = t.ver ? 'SÍ LO DIJO' : 'NO LO DIJO';
        const tw = x.measureText(txt).width + 48;
        x.strokeStyle = x.fillStyle = t.ver ? '#7cefa6' : '#ff6f61';
        x.lineWidth = 4; x.strokeRect(0, -52, tw, 74);
        x.fillText(txt, 24, 0);
        x.restore();
        y += 130;
      }

      // Efeméride: el año, grande
      if (t.ef) {
        x.save();
        x.font = `400 150px ${serif}`; x.fillStyle = '#eef1fb';
        x.shadowColor = k.col; x.shadowBlur = 46;
        x.fillText(String(t.anio), M - 6, y + 128);
        x.restore();
        y += 170;
      }

      // Título o frase
      x.font = fTitulo;
      x.fillStyle = '#eef1fb';
      for (const l of lTitulo) { y += tam * 1.13; x.fillText(l, M, y); }
      if (lAutor.length) {
        y += 70;
        x.font = `500 32px ${mono}`; x.fillStyle = k.col;
        lAutor.forEach((l, i) => { if (i) y += 44; x.fillText(l, M, y); });
      }

      // El tip
      y += 110;
      x.font = `500 26px ${mono}`; x.fillStyle = '#8d96b2';
      x.fillText('EL TIP', M, y);
      y += 12;
      x.font = `500 54px ${serif}`; x.fillStyle = k.col;
      for (const l of lTip) { y += 60; x.fillText(l, M, y); }
      x.font = `500 44px ${sans}`; x.fillStyle = '#c2c9dc';
      y += 8;
      for (const l of lVos) { y += 62; x.fillText(l, M, y); }

      // Pie: fuente, logo (los tres anillos) y nombre
      x.font = `400 25px ${mono}`; x.fillStyle = '#5d6684';
      const fl = partir(x, 'Fuente: ' + t.s, W - 2 * M).slice(0, 3);
      let fy = H - 262 - (fl.length - 1) * 36;
      for (const l of fl) { x.fillText(l, M, fy); fy += 36; }
      const lx = M + 30, ly = H - 170;
      x.lineWidth = 3.4;
      [[30, '#a790ff'], [18, '#ffb44d'], [8.5, '#5cc4ff']].forEach(([rr, c]) => { x.strokeStyle = c; x.beginPath(); x.arc(lx, ly, rr, 0, 6.2832); x.stroke(); });
      const halo = x.createRadialGradient(lx, ly, 0, lx, ly, 14);
      halo.addColorStop(0, 'rgba(255,243,220,1)'); halo.addColorStop(0.35, 'rgba(255,210,138,0.6)'); halo.addColorStop(1, 'rgba(255,210,138,0)');
      x.fillStyle = halo; x.beginPath(); x.arc(lx, ly, 14, 0, 6.2832); x.fill();
      x.font = `italic 500 66px ${serif}`; x.fillStyle = '#eef1fb';
      x.fillText('Escala', M + 80, H - 150);
      x.font = `400 25px ${mono}`; x.fillStyle = '#8d96b2';
      x.fillText('Un dato real. Un tip para usarlo hoy.', M, H - 96);

      return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('sin imagen'))), 'image/png'));
    }

    function textoDe(t) {
      const cab = (t.ef ? fechaEf(t) + '\n' : '') + (esCita(t) ? `«${t.t}»\n${t.a || ''}` : t.t);
      return `${cab}\n\n${t.f}\n\n${t.n}: ${t.v}${t.h ? `\n\nPara hoy: ${t.h}` : ''}\n\nFuente: ${t.s}\n\nEscala`;
    }

    async function abrir(t) {
      Hoja.abrir(`
        <div class="compartir" data-id="${t.id}">
          <span class="lbl">Compartir</span>
          <div class="comp-img cargando"><p class="comp-ayuda">Armando la imagen…</p></div>
          <p class="comp-ayuda">Mantené apretada la imagen para guardarla en Fotos o mandarla.</p>
          <div class="botones">
            <button class="accion" type="button" data-acc="share-nativo" hidden>${ICON.compartir}<span>Compartir imagen</span></button>
            <button class="accion" type="button" data-acc="guardar-img" hidden>${ICON.bajar}<span>Guardar imagen</span></button>
            <button class="accion" type="button" data-acc="copiar">${ICON.copiar}<span>Copiar texto</span></button>
          </div>
        </div>`, limpiar);
      tarjeta = t;
      try {
        const blob = await dibujar(t);
        if (tarjeta !== t) return;
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(blob);
        archivo = new File([blob], `escala-${t.id}.png`, { type: 'image/png' });
        const caja = $('.comp-img', Hoja.cont);
        if (!caja) return;
        caja.classList.remove('cargando');
        caja.innerHTML = `<img src="${url}" alt="Imagen para compartir: ${esc(t.t)}">`;
        const btn = $('[data-acc="share-nativo"]', Hoja.cont);
        try { if (btn && !enMarco && navigator.canShare && navigator.canShare({ files: [archivo] })) btn.hidden = false; } catch (e) { /* sin compartir nativo */ }
        descargasP.then((d) => { const g = $('[data-acc="guardar-img"]', Hoja.cont); if (d && g && tarjeta === t) g.hidden = false; });
      } catch (e) {
        const caja = $('.comp-img', Hoja.cont);
        if (caja) { caja.classList.remove('cargando'); caja.innerHTML = '<p class="comp-ayuda">No se pudo armar la imagen. Podés copiar el texto.</p>'; }
      }
    }

    function limpiar() {
      if (url) URL.revokeObjectURL(url);
      url = null; archivo = null; tarjeta = null;
    }

    async function nativo() {
      if (!archivo) return;
      try {
        await navigator.share({ files: [archivo], title: 'Escala' });
      } catch (e) {
        if (!e || e.name !== 'AbortError') aviso('Mantené apretada la imagen para guardarla', 'info');
      }
    }

    function copiar(boton) {
      if (!tarjeta) return;
      const txt = textoDe(tarjeta);
      const mostrar = () => {
        const caja = boton.closest('.compartir');
        if (!caja || $('.comp-texto', caja)) return;
        const ta = document.createElement('textarea');
        ta.className = 'comp-texto'; ta.readOnly = true; ta.value = txt; ta.id = 'comp-texto';
        ta.setAttribute('aria-label', 'Texto para copiar');
        caja.appendChild(ta); ta.focus(); ta.select();
        aviso('Seleccioná el texto y copialo', 'info');
      };
      try {
        navigator.clipboard.writeText(txt).then(() => { aviso('Texto copiado'); vibrar(); }, mostrar);
      } catch (e) { mostrar(); }
    }

    async function guardarImg() {
      const d = await descargasP;
      if (!d || !archivo) return;
      try {
        const r = await d.save({ filename: archivo.name, data: archivo });
        if (r && r.status === 'saved') aviso('Imagen guardada');
      } catch (e) {
        if (e && e.code === 'declined') return;
        aviso(e && e.code === 'rate_limited' ? 'Esperá un momento y probá de nuevo' : 'No se pudo guardar la imagen', 'info');
      }
    }

    return { abrir, nativo, copiar, guardarImg };
  })();

  /* =====================================================================
     ESCALA: zoom desde la longitud de Planck hasta el universo observable
     ===================================================================== */
  const Escala = (() => {
    const cv = $('#escala-cv');
    const x = cv.getContext('2d');
    const OBJ = C.escala.map((o) => Object.assign({}, o, { l: Math.log10(o.s) }));
    const DIB = window.ESCALA_DIBUJOS || {};
    const MIN = Math.floor(OBJ[0].l) - 1;
    const MAX = Math.ceil(OBJ[OBJ.length - 1].l) + 1;
    const VOS = OBJ.find((o) => o.n === 'Vos').l;
    const COL = { micro: '#5cc4ff', humano: '#ffb44d', planeta: '#7cefa6', cosmos: '#a790ff' };
    const GRUPO = { micro: 'Lo invisible', humano: 'Escala humana', planeta: 'Escala planetaria', cosmos: 'Escala cósmica' };
    const rango = $('#esc-rango');
    const chips = $('#esc-objs');
    const btnTour = $('#esc-tour');
    let z = VOS, zDibujado = VOS, W = 0, H = 0, dpr = 1, activa = false, pend = false, animId = 0, tour = false, ultimoIdx = -1, ultimoTitulo = '';
    let vel = 0, tMov = 0, zona = { cy: 300, R: 100, arriba: 130, abajo: 500 };
    let tCv = 0, conDedo = false; // conDedo: el dedo está moviendo la escala (para el «clic» al pasar por un objeto)

    // Polvo que se acerca o se aleja con el zoom: da la sensación de viajar
    const polvo = Array.from({ length: 80 }, () => ({ a: Math.random() * Math.PI * 2, r: 0, s: 0.5 + Math.random() * 1.1, v: Math.random() }));
    let polvoListo = false;

    rango.min = MIN; rango.max = MAX; rango.step = 0.01; rango.value = z;
    $('#esc-marca-vos').style.setProperty('--pos', ((VOS - MIN) / (MAX - MIN)).toFixed(4));
    chips.innerHTML = OBJ.map((o, i) => `<button class="esc-obj" type="button" data-i="${i}" style="--c:${COL[o.g]}" aria-pressed="false">${esc(o.n)}</button>`).join('');
    if (estado.escPista) $('#esc-pista').classList.add('oculta');

    const DEC = [0, 1, 2].map((p) => new Intl.NumberFormat('es-AR', { maximumFractionDigits: p }));
    function medida(m) {
      const sig = (v) => { const p = v >= 100 ? 0 : v >= 10 ? 1 : 2; return DEC[p].format(Number(v.toFixed(p))); };
      const sig3 = (v) => (v >= 1000 ? fmt(Number(v.toPrecision(3))) : sig(v));
      const con = (v, u, uSing) => {
        if (v >= 1e12) return `${sig3(v / 1e12)} billones de ${u}`;
        if (v >= 1e6) return `${sig3(v / 1e6)} millones de ${u}`;
        if (v >= 1000) return `${sig3(v)} ${u}`;
        const s = sig(v);
        return `${s} ${s === '1' && uSing ? uSing : u}`;
      };
      const AL = 9.461e15;
      if (m >= AL * 0.95) return con(m / AL, 'años luz', 'año luz');
      if (m >= 1e3) return con(m / 1e3, 'km');
      if (m >= 1) return `${sig(m)} m`;
      if (m >= 1e-2) return `${sig(m * 100)} cm`;
      if (m >= 1e-3) return `${sig(m * 1e3)} mm`;
      if (m >= 1e-5) return `${DEC[2].format(m * 1e3)} mm`;
      // Sin micrómetros ni nanómetros: en milésimas, millonésimas… de milímetro se entiende
      if (m >= 1e-6) return con(m * 1e6, 'milésimas de mm', 'milésima de mm');
      if (m >= 1e-9) return con(m * 1e9, 'millonésimas de mm', 'millonésima de mm');
      if (m >= 1e-12) return con(m * 1e12, 'milmillonésimas de mm', 'milmillonésima de mm');
      if (m >= 1e-15) return con(m * 1e15, 'billonésimas de mm', 'billonésima de mm');
      const e = Math.floor(Math.log10(m));
      return `${(m / Math.pow(10, e)).toFixed(1).replace('.', ',')} × 10${sup(e)} m`;
    }

    // «62», «7,5 millones de», «14.000 trillones de»
    function cantidad(n) {
      const dec = (v) => (v < 10 ? v.toFixed(1).replace('.', ',').replace(/,0$/, '') : fmt(Math.round(v)));
      if (n < 1000) return dec(n);
      if (n < 1e6) return fmt(Number(n.toPrecision(2)));
      if (n < 1e9) { const v = dec(n / 1e6); return v === '1' ? '1 millón de' : `${v} millones de`; }
      if (n < 1e12) return `${dec(n / 1e9)} mil millones de`;
      if (n < 1e15) { const v = dec(n / 1e12); return v === '1' ? '1 billón de' : `${v} billones de`; }
      const [base, uno, varios] = n < 1e18 ? [1e12, '', 'billones'] : n < 1e24 ? [1e18, 'trillón', 'trillones'] : n < 1e30 ? [1e24, 'cuatrillón', 'cuatrillones'] : [1e30, 'quintillón', 'quintillones'];
      const v = dec(Number((n / base).toPrecision(2)));
      return `${v} ${v === '1' ? uno : varios} de`;
    }
    // Todo comparado con vos
    function vecesVos(s) {
      const r = s / 1.7;
      if (Math.abs(Math.log10(r)) < 0.02) return 'Esto sos vos';
      return r > 1 ? `${cantidad(r)} veces vos` : `Vos sos ${cantidad(1 / r)} veces más grande`;
    }

    function medir() {
      dpr = Math.min(2, window.devicePixelRatio || 1) * calidad;
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      if (!polvoListo) { const lim = Math.hypot(W, H) / 2; polvo.forEach((p) => { p.r = 6 + Math.random() * lim; }); polvoListo = true; }
      // Los anillos van centrados en el espacio libre entre el número y el texto
      const info = $('#esc-info');
      const arriba = $('.esc-top').getBoundingClientRect().bottom;
      const abajo = rango.getBoundingClientRect().top - 8 - (parseFloat(getComputedStyle(info).minHeight) || 0);
      const alto = Math.max(80, abajo - arriba);
      zona = { arriba, abajo, cy: arriba + alto / 2, R: Math.max(36, Math.min(W * 0.26, alto * 0.36)) };
      pedir();
    }
    function pedir() {
      if (!enMarcha) arrancar(); else ultimoMov = performance.now();
      if (pend || !activa || enMarcha) return;
      pend = true;
      requestAnimationFrame(() => { pend = false; dibujar(); });
    }
    function fijar(nz, desdeRango) {
      z = Math.max(MIN, Math.min(MAX, nz));
      if (!desdeRango) rango.value = z;
      rango.style.setProperty('--pct', (((z - MIN) / (MAX - MIN)) * 100).toFixed(2) + '%');
      hud(); pedir();
    }
    function cercano() {
      let idx = 0, dmin = Infinity;
      OBJ.forEach((o, i) => { const d = Math.abs(o.l - z); if (d < dmin) { dmin = d; idx = i; } });
      return { idx, dmin };
    }

    // Cuánto se ve cada objeto según la distancia (en potencias de diez) a la escala actual.
    // Lo que queda chico se apaga despacio; lo que se agranda se va rápido para dejar lugar.
    const suave = (e0, e1, v) => { const k = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return k * k * (3 - 2 * k); };
    const pesoDe = (d) => (d <= 0 ? 1 - suave(0.15, 1.0, -d) : 1 - suave(0.08, 0.38, d));
    let maxVisto = 0;

    // Regla con la medida del objeto: deja claro qué se está midiendo
    function regla(cx, cy, r, [x1, y1, x2, y2], txt, col, a) {
      const ax = cx + x1 * r, ay = cy + y1 * r, bx = cx + x2 * r, by = cy + y2 * r;
      const L = Math.hypot(bx - ax, by - ay);
      if (L < 28 || a <= 0.02) return;
      const ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux, tk = 4.5;
      x.lineCap = 'round';
      x.strokeStyle = 'rgba(5,7,16,0.55)'; x.lineWidth = 3;
      x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
      x.strokeStyle = hexA(col, 0.8 * a); x.lineWidth = 1.2;
      x.beginPath();
      x.moveTo(ax + nx * tk, ay + ny * tk); x.lineTo(ax - nx * tk, ay - ny * tk);
      x.moveTo(bx + nx * tk, by + ny * tk); x.lineTo(bx - nx * tk, by - ny * tk);
      x.moveTo(ax, ay); x.lineTo(bx, by);
      x.stroke();
      x.lineCap = 'butt';
      x.font = '500 10px "IBM Plex Mono", ui-monospace, monospace';
      x.textBaseline = 'middle';
      let tx, ty;
      if (Math.abs(uy) > 0.7) { x.textAlign = 'left'; tx = (ax + bx) / 2 + 9; ty = (ay + by) / 2; }
      else { x.textAlign = 'center'; tx = (ax + bx) / 2; ty = (ay + by) / 2 + 11; }
      x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = `rgba(5,7,16,${(0.8 * a).toFixed(3)})`; x.strokeText(txt, tx, ty);
      x.fillStyle = hexA(col, 0.95 * a); x.fillText(txt, tx, ty);
      x.textBaseline = 'alphabetic';
    }

    function dibujar(ahora) {
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, W, H);
      const cx = W / 2, cy = zona.cy, R = zona.R;
      const lim = Math.hypot(W, H) * 0.62;
      const dz = z - zDibujado;
      zDibujado = z;
      const t = menosMov ? 40 : (ahora || performance.now()) / 1000;
      const calma = 1 - 0.6 * maxVisto;

      // Polvo: se escala igual que todo lo demás (10 elevado a la diferencia)
      if (!menosMov) {
        const f = Math.pow(10, -dz);
        const rapidez = Math.min(1, Math.abs(dz) * 6);
        x.lineCap = 'round';
        for (const p of polvo) {
          const r0 = p.r;
          p.r *= f;
          if (p.r < 4) p.r = lim * (0.55 + Math.random() * 0.45);
          else if (p.r > lim) p.r = 4 + Math.random() * 50;
          const c = Math.cos(p.a), s = Math.sin(p.a);
          const al = (0.07 + 0.18 * p.v + rapidez * 0.3) * calma;
          x.strokeStyle = `rgba(214,222,255,${al.toFixed(3)})`;
          x.lineWidth = p.s;
          const dr = Math.abs(r0 - p.r);
          const r1 = dr > 0.5 && dr < 160 ? p.r + Math.sign(r0 - p.r) * Math.min(dr, 70) : p.r + 0.01;
          x.beginPath(); x.moveTo(cx + c * r1, cy + s * r1); x.lineTo(cx + c * p.r, cy + s * p.r); x.stroke();
        }
        x.lineCap = 'butt';
      }

      // Regla de fondo: un anillo punteado por cada potencia de diez
      x.textAlign = 'center';
      x.setLineDash([2, 6]);
      x.lineWidth = 1;
      const etq = 0.5 * (1 - suave(0.15, 0.6, maxVisto));
      for (let e = Math.ceil(z - 2.4); e <= Math.floor(z + 1.3); e++) {
        const r = R * Math.pow(10, e - z);
        if (r < 8 || r > lim * 1.6) continue;
        x.strokeStyle = `rgba(141,150,178,${(0.14 * calma).toFixed(3)})`;
        x.beginPath(); x.arc(cx, cy, r, 0, 6.2832); x.stroke();
        const a = Math.PI * 0.25;
        const lx = cx + r * Math.cos(a), ly = cy + r * Math.sin(a);
        if (etq > 0.02 && lx < W - 30 && ly < zona.abajo) {
          x.font = '500 10px "IBM Plex Mono", ui-monospace, monospace';
          x.fillStyle = `rgba(141,150,178,${etq.toFixed(3)})`;
          x.fillText(`10${sup(e)} m`, lx + 18, ly + 4);
        }
      }
      x.setLineDash([]);

      // Objetos: del más grande al más chico. Uno grande que entra en escena tapa a los chicos.
      const pesos = OBJ.map((o) => pesoDe(o.l - z));
      let tapa = 0, visto = 0;
      for (let i = OBJ.length - 1; i >= 0; i--) {
        const o = OBJ[i];
        const al = pesos[i] * (1 - tapa);
        tapa = Math.max(tapa, pesos[i]);
        if (al < 0.01) continue;
        visto = Math.max(visto, al);
        const r = R * Math.pow(10, o.l - z);
        const d = DIB[o.n];
        x.save();
        if (d) {
          try { d.dib(x, { cx, cy, r, t, a: al, top: zona.arriba, bot: zona.abajo }); } catch (err) { /* un dibujo roto no frena la app */ }
        } else {
          const col = COL[o.g];
          x.strokeStyle = hexA(col, 0.9 * al); x.lineWidth = 2;
          x.beginPath(); x.arc(cx, cy, r, 0, 6.2832); x.stroke();
        }
        x.restore();
        if (d && d.regla && al > 0.55) regla(cx, cy, r, d.regla, medida(o.s), COL[o.g], (al - 0.55) / 0.45);
      }
      maxVisto = visto;

      // Centro: se ve solo entre un objeto y otro
      const ac = 1 - visto;
      if (ac > 0.02) {
        const gc = x.createRadialGradient(cx, cy, 0, cx, cy, 9);
        gc.addColorStop(0, `rgba(255,246,230,${(0.95 * ac).toFixed(3)})`); gc.addColorStop(0.3, `rgba(255,210,138,${(0.35 * ac).toFixed(3)})`); gc.addColorStop(1, 'rgba(255,210,138,0)');
        x.fillStyle = gc; x.beginPath(); x.arc(cx, cy, 9, 0, 6.2832); x.fill();
      }
    }

    // Mientras la pestaña está a la vista, los dibujos se mueven solos.
    // Para cuidar la batería: quieta va a 30 cuadros por segundo, y si nadie la toca
    // en un minuto y medio se queda en la última imagen hasta el próximo toque.
    const QUIETA = 2500, DORMIR = 90000;
    let enMarcha = false, ultimoMov = 0, ultimoCuadro = 0;
    // Si el teléfono no llega a dibujar a tiempo, baja un poco la resolución (en movimiento no se nota).
    // Si bajarla no ayuda (por ejemplo, en ahorro de batería), vuelve a la nitidez completa y no insiste.
    let calidad = 1, muestras = [], antesDe = 0, fija = false, rafAnt = 0;
    function vigilar(ahora) {
      const d = ahora - rafAnt; rafAnt = ahora;
      if (fija || performance.now() - ultimoMov > 60 || d > 120 || d <= 0) return;
      muestras.push(d);
      if (muestras.length < 24) return;
      const m = muestras.sort((a, b) => a - b)[12]; muestras = [];
      if (antesDe) {
        if (m > antesDe * 0.88) { calidad = Math.min(1, calidad / 0.75); fija = true; medir(); return; }
        antesDe = 0;
      }
      if (m > 23) { if (calidad > 0.6) { antesDe = m; calidad *= 0.75; medir(); } else fija = true; }
    }
    function bucle(ahora) {
      if (!activa || menosMov) { enMarcha = false; return; }
      vigilar(ahora);
      const quieta = performance.now() - ultimoMov;
      if (quieta > DORMIR) { enMarcha = false; return; }
      if (quieta < QUIETA || ahora - ultimoCuadro > 30) { ultimoCuadro = ahora; dibujar(ahora); }
      requestAnimationFrame(bucle);
    }
    function arrancar() {
      ultimoMov = performance.now();
      if (enMarcha || menosMov || !activa) return;
      enMarcha = true;
      requestAnimationFrame(bucle);
    }

    // Escribir el mismo texto otra vez igual obliga a recalcular la pantalla: solo si cambió
    const poner = (el, html) => { if (el._html !== html) { el._html = html; el.innerHTML = html; } };
    const eExp = $('#esc-exp'), eMed = $('#esc-med'), rel = $('#esc-rel'), botones = $$('.esc-obj', chips);
    // El número va grande y la unidad abajo, con todas las letras: «0,07» · «milímetros»
    const UNIDAD = { km: 'kilómetro', m: 'metro', cm: 'centímetro', mm: 'milímetro' };
    function hudMedida(m) {
      const [, num, uni] = medida(m).match(/^(\S+(?: × \S+)?) (.+)$/);
      poner(eExp, supHTML(num));
      poner(eMed, uni.replace(/(^| )(km|cm|mm|m)$/, (_, a, u) => a + UNIDAD[u] + (num === '1' || /ésimas? de $/.test(uni.slice(0, -u.length)) ? '' : 's')));
    }
    function hud() {
      const { idx, dmin } = cercano();
      const o = OBJ[idx];
      const primero = OBJ[0], ultimo = OBJ[OBJ.length - 1];
      let titulo, texto, grupo = GRUPO[o.g];
      if (dmin < 0.6) {
        hudMedida(o.s);
        poner(rel, supHTML(vecesVos(o.s)));
        rel.classList.add('ver');
        titulo = o.n; texto = o.txt;
      } else {
        hudMedida(Math.pow(10, z));
        rel.classList.remove('ver');
        if (z < primero.l) {
          titulo = 'Más chico que todo';
          texto = 'Tan abajo, la física que conocemos ya no sirve para describir nada.';
        } else if (z > ultimo.l) {
          titulo = 'Más allá de lo que se ve';
          texto = 'La luz de más lejos todavía no tuvo tiempo de llegarnos. Lo que haya ahí, no lo podemos ver.';
        } else {
          let prev = primero, next = ultimo;
          for (const p of OBJ) { if (p.l <= z) prev = p; }
          for (let i = OBJ.length - 1; i >= 0; i--) { if (OBJ[i].l >= z) next = OBJ[i]; }
          const salto = next.l - prev.l;
          titulo = `Entre «${prev.n}» y «${next.n}»`;
          if (prev === primero && salto > 8) {
            texto = 'Es una zona tan chica que ningún aparato llega a verla. Nadie sabe qué hay.';
          } else {
            const veces = Math.pow(10, salto);
            const v = veces >= 1000 ? fmt(Number(veces.toPrecision(2))) : fmt(Math.round(veces));
            texto = `De uno a otro, el tamaño se multiplica unas ${v} veces.`;
          }
        }
      }
      if (titulo !== ultimoTitulo) {
        ultimoTitulo = titulo;
        $('#esc-n').textContent = titulo;
        $('#esc-t').textContent = texto;
        $('#esc-grupo').textContent = grupo;
        if (!menosMov) reanimar($('#esc-info'), 'cambia');
      }
      if (vistaActual === 'escala') acento(COL[o.g]);
      const marcado = dmin < 0.6 ? idx : -1;
      if (marcado !== ultimoIdx) {
        if (marcado >= 0 && conDedo) vibrar();
        botones.forEach((b, i) => { if ((b.getAttribute('aria-pressed') === 'true') !== (i === marcado)) b.setAttribute('aria-pressed', i === marcado); });
        if (marcado >= 0) {
          const b = chips.children[marcado];
          const destino = b.offsetLeft - (chips.clientWidth - b.offsetWidth) / 2;
          try { chips.scrollTo({ left: destino, behavior: menosMov ? 'auto' : 'smooth' }); } catch (err) { chips.scrollLeft = destino; }
        }
        ultimoIdx = marcado;
      }
    }

    function marcarTour(on) {
      tour = on;
      btnTour.setAttribute('aria-pressed', on);
      $('span', btnTour).textContent = on ? 'Pausar' : 'Recorrer todo';
    }
    function parar() {
      animId++;
      if (tour) marcarTour(false);
    }
    function irA(destino, ms, esTour) {
      const id = ++animId;
      const desde = z;
      const dur = menosMov ? 0 : ms || Math.min(2600, 600 + Math.abs(destino - desde) * 130);
      if (!dur) { fijar(destino); if (esTour) marcarTour(false); return; }
      const t0 = performance.now();
      const paso = (ahora) => {
        if (id !== animId) return;
        const k = Math.min(1, (ahora - t0) / dur);
        const ez = esTour ? k * k * (3 - 2 * k) : k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        fijar(desde + (destino - desde) * ez);
        if (k < 1) requestAnimationFrame(paso);
        else if (esTour) marcarTour(false);
      };
      requestAnimationFrame(paso);
    }
    // Recorrido completo: baja hasta lo más chico y sube parando en cada objeto
    function viajar(destino, ms, id) {
      return new Promise((res) => {
        if (!ms) { fijar(destino); res(true); return; }
        const desde = z, t0 = performance.now();
        const paso = (ahora) => {
          if (id !== animId) { res(false); return; }
          const k = Math.min(1, (ahora - t0) / ms);
          fijar(desde + (destino - desde) * (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2));
          if (k < 1) requestAnimationFrame(paso); else res(true);
        };
        requestAnimationFrame(paso);
      });
    }
    function esperar(ms, id) {
      return new Promise((res) => {
        const t0 = performance.now();
        const paso = (ahora) => { if (id !== animId) res(false); else if (ahora - t0 >= ms) res(true); else requestAnimationFrame(paso); };
        requestAnimationFrame(paso);
      });
    }
    async function recorrer() {
      const id = ++animId;
      marcarTour(true);
      ocultarPista();
      for (let i = 0; i < OBJ.length; i++) {
        const ms = menosMov ? 0 : Math.min(2600, 700 + Math.abs(OBJ[i].l - z) * 260);
        if (!(await viajar(OBJ[i].l, ms, id))) return;
        if (!(await esperar(i === OBJ.length - 1 ? 2600 : 2100, id))) return;
      }
      if (id === animId) marcarTour(false);
    }

    // Al soltar el dedo, sigue un poco por inercia
    function inercia() {
      const id = ++animId;
      let v = vel, t = performance.now();
      const paso = (ahora) => {
        if (id !== animId) return;
        const dt = Math.min(40, ahora - t); t = ahora;
        fijar(z + v * dt);
        v *= Math.pow(0.945, dt / 16.7);
        if (Math.abs(v) > 0.00004 && z > MIN && z < MAX) requestAnimationFrame(paso);
      };
      requestAnimationFrame(paso);
    }
    function ocultarPista() {
      if (estado.escPista) return;
      estado.escPista = true; guardar();
      $('#esc-pista').classList.add('oculta');
    }

    // Gestos: un dedo arrastra, dos dedos pellizcan
    const ptrs = new Map();
    let distPrev = 0;
    const distancia = () => { const [a, b] = Array.from(ptrs.values()); return Math.hypot(a.x - b.x, a.y - b.y); };
    document.addEventListener('pointerdown', arrancar, { passive: true }); // cualquier toque la despierta
    cv.addEventListener('pointerdown', (e) => {
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      conDedo = true;
      parar();
      vel = 0; tMov = performance.now();
      distPrev = ptrs.size === 2 ? distancia() : 0;
      ocultarPista();
    });
    cv.addEventListener('pointermove', (e) => {
      const p = ptrs.get(e.pointerId);
      if (!p) return;
      const dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (ptrs.size === 1) {
        const ahora = performance.now();
        const d = -dy * 0.012;
        vel = 0.75 * vel + 0.25 * (d / Math.max(1, ahora - tMov));
        tMov = ahora;
        fijar(z + d);
      } else if (ptrs.size === 2) {
        const d = distancia();
        if (distPrev > 0 && d > 0) fijar(z - Math.log10(d / distPrev));
        distPrev = d; vel = 0;
      }
    });
    const soltar = (e) => {
      const habia = ptrs.size;
      ptrs.delete(e.pointerId);
      if (!ptrs.size) conDedo = false;
      distPrev = ptrs.size === 2 ? distancia() : 0;
      if (habia === 1 && ptrs.size === 0 && e.type === 'pointerup' && performance.now() - tMov < 90 && Math.abs(vel) > 0.0003 && !menosMov) inercia();
    };
    cv.addEventListener('pointerup', soltar);
    cv.addEventListener('pointercancel', soltar);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); parar(); ocultarPista(); fijar(z + e.deltaY * 0.004); }, { passive: false });

    rango.addEventListener('input', () => { parar(); ocultarPista(); fijar(Number(rango.value), true); });
    rango.addEventListener('pointerdown', () => { conDedo = true; });
    ['pointerup', 'pointercancel', 'change'].forEach((ev) => rango.addEventListener(ev, () => { conDedo = false; }));
    chips.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (b) { parar(); vibrar(); irA(OBJ[Number(b.dataset.i)].l); }
    });
    $('#esc-vos').addEventListener('click', () => { parar(); vibrar(); irA(VOS); });
    btnTour.addEventListener('click', () => {
      vibrar();
      if (tour) { parar(); return; }
      parar();
      recorrer();
    });
    window.addEventListener('resize', () => { if (activa) medir(); });
    // Al volver a la app, los dibujos arrancan de nuevo (quedaban congelados hasta el primer toque)
    document.addEventListener('visibilitychange', () => { if (!document.hidden && activa) { arrancar(); pedir(); } });

    return {
      activar() { clearTimeout(tCv); cv.classList.remove('sale'); activa = true; cv.hidden = false; medir(); ultimoTitulo = ''; fijar(z); arrancar(); },
      pausar() {
        activa = false; parar();
        if (menosMov || cv.hidden) { cv.hidden = true; return; }
        // Se apaga en un instante en vez de cortarse
        cv.classList.add('sale'); clearTimeout(tCv);
        tCv = setTimeout(() => { if (!activa) cv.hidden = true; cv.classList.remove('sale'); }, 230);
      }
    };
  })();

  /* =====================================================================
     SEMANAS: tu vida en una grilla de semanas
     ===================================================================== */
  function contar(el, hasta, sufijo = '') {
    const id = (el._cuenta = (el._cuenta || 0) + 1);
    if (menosMov) { el.textContent = fmt(hasta) + sufijo; return; }
    el.textContent = fmt(0) + sufijo;
    const t0 = performance.now(), dur = 1000;
    const paso = (ahora) => {
      if (el._cuenta !== id) return;
      const k = Math.min(1, (ahora - t0) / dur);
      el.textContent = fmt(Math.round(hasta * easeOut3(k))) + sufijo;
      if (k < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }
  function statsHTML(items) {
    return items.map(([n, suf, txt, k]) => `<div class="stat"${k ? ` style="--k:${k}"` : ''}><b data-n="${n}" data-suf="${suf}">${fmt(n)}${suf}</b><span>${txt}</span></div>`).join('');
  }
  function animarStats(cont, animar) {
    if (!animar) return;
    $$('b[data-n]', cont).forEach((b) => contar(b, Number(b.dataset.n), b.dataset.suf));
  }

  const Semanas = (() => {
    const nac = $('#nac'), anios = $('#anios'), out = $('#anios-out'), cv = $('#sem-cv'), pulso = $('#sem-pulso');
    const x = cv.getContext('2d');
    let animId = 0;
    nac.max = hoyISO(); nac.min = '1900-01-01';
    nac.addEventListener('change', () => {
      if (nac.value && nac.value < nac.min) {
        nac.value = estado.nacimiento || '';
        aviso('Revisá el año', 'info');
      } else if (nac.value && deISO(nac.value) <= new Date()) {
        estado.nacimiento = nac.value; guardar();
      } else if (!nac.value) {
        estado.nacimiento = ''; guardar();
      } else {
        nac.value = estado.nacimiento || '';
        aviso('Esa fecha todavía no llegó', 'info');
      }
      render(true);
    });
    let rafAnios = 0;
    anios.addEventListener('input', () => {
      estado.anios = Number(anios.value);
      if (!rafAnios) rafAnios = requestAnimationFrame(() => { rafAnios = 0; render(false); });
    });
    anios.addEventListener('change', guardar);
    let tRes = 0;
    window.addEventListener('resize', () => { clearTimeout(tRes); tRes = setTimeout(() => { if (vistaActual === 'semanas') render(false); }, 120); });

    function render(animar) {
      const ancho = cv.parentElement.clientWidth || 320; // se mide antes de escribir nada, para no forzar otro cálculo
      if (document.activeElement !== nac) nac.value = estado.nacimiento || '';
      $('#fecha-campo').classList.toggle('vacia', !nac.value);
      anios.value = estado.anios; out.textContent = estado.anios;
      anios.style.setProperty('--pct', (((estado.anios - 60) / 40) * 100).toFixed(1) + '%');
      const hoy = new Date();
      const ejemplo = !estado.nacimiento;
      const n = ejemplo ? new Date(hoy.getFullYear() - 30, hoy.getMonth(), hoy.getDate()) : deISO(estado.nacimiento);
      $('#sem-ejemplo').hidden = !ejemplo;

      const dias = numDia(hoy) - numDia(n);
      const vividas = Math.max(0, Math.floor(dias / 7));
      const total = Math.round((estado.anios * 365.25) / 7);
      let edad = hoy.getFullYear() - n.getFullYear();
      if (new Date(hoy.getFullYear(), n.getMonth(), n.getDate()) > hoy) edad--;
      edad = Math.max(0, edad);
      const ultimoCumple = new Date(n.getFullYear() + edad, n.getMonth(), n.getDate());
      const semAnio = Math.min(51, Math.max(0, Math.floor((numDia(hoy) - numDia(ultimoCumple)) / 7)));
      const idx = edad * 52 + semAnio;
      const quedan = Math.max(0, total - vividas);
      const pct = Math.min(100, (vividas / total) * 100);

      const cont = $('#sem-stats');
      cont.innerHTML = statsHTML([
        [vividas, '', 'semanas vividas', '#eef1fb'],
        [quedan, '', `por delante si llegás a los ${estado.anios}`, GLOW],
        [Math.round(pct), '%', 'del camino', '#a790ff']
      ]);
      animarStats(cont, animar);

      $('#sem-extra').textContent = edad >= estado.anios
        ? `Ya pasaste los ${estado.anios}. Cada semana de acá en adelante es un regalo.`
        : `Eso es más o menos ${fmt(estado.anios - edad)} veranos y ${fmt(quedan)} fines de semana. No es para asustarte: es para que elijas.`;

      dibujarGrilla(idx, estado.anios, animar, ancho);
      nacido = new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12).getTime();
      $('#vv-dias').textContent = fmt(Math.max(0, dias));
      vivo();
    }

    // Ahora mismo: contadores que corren en vivo mientras mirás la pantalla
    const NF = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
    const NF4 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
    const vv = { sol: $('#vv-sol'), lat: $('#vv-lat'), gal: $('#vv-gal'), vuel: $('#vv-vuel'), txt: $('#vv-txt') };
    let nacido = 0, rafVivo = 0, vueltaAnt = -1, tVivo = 0, aLaVista = true;
    if ('IntersectionObserver' in window) new IntersectionObserver((es) => { aLaVista = es[es.length - 1].isIntersecting; if (aLaVista) vivo(); }, { root: $('#v-semanas') }).observe($('#sem-vivo'));
    // Corre a 15 cuadros por segundo (a la vista es igual de vivo) y solo cuando está en pantalla
    function cuadroVivo(t) {
      rafVivo = 0;
      if (vistaActual === 'semanas' && !document.hidden && aLaVista) rafVivo = requestAnimationFrame(cuadroVivo);
      if (t && t - tVivo < 62) return;
      tVivo = t || 0;
      const seg = Math.max(0, (Date.now() - nacido) / 1000);
      vv.sol.textContent = NF.format(seg * 29.78);
      vv.lat.textContent = NF.format(seg * 70 / 60);
      vv.gal.textContent = NF.format(seg * 230);
      const vueltas = seg / 31557600;
      vv.vuel.textContent = NF4.format(vueltas);
      const n = Math.floor(vueltas) + 1;
      if (n !== vueltaAnt) { vueltaAnt = n; vv.txt.textContent = `recorriste con la Tierra alrededor del Sol desde que naciste. Vas por tu vuelta número ${fmt(n)}.`; }
    }
    function vivo() { if (!rafVivo && nacido) cuadroVivo(); }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && vistaActual === 'semanas') vivo(); });

    function dibujarGrilla(idx, filas, animar, ancho) {
      const etiqueta = 24, cols = 52;
      const paso = (ancho - etiqueta) / cols;
      const gap = paso > 8 ? 1.6 : 1;
      const lado = Math.max(1, paso - gap);
      const alto = Math.ceil(filas * paso);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(ancho * dpr); cv.height = Math.round(alto * dpr);
      cv.style.height = alto + 'px';
      const id = ++animId;

      // Las semanas vividas van del violeta de la infancia al cálido de ahora
      const filaHoy = Math.max(1, Math.floor(idx / cols));
      const colorFila = Array.from({ length: filas }, (_, f) => {
        const k = Math.min(1, f / filaHoy);
        return `rgba(${Math.round(167 + 88 * k)},${Math.round(144 + 82 * k)},${Math.round(255 - 75 * k)},${(0.5 + 0.42 * k).toFixed(3)})`;
      });
      // Mientras se llena, solo se repintan los cuadraditos que cambian (son más de 4.000)
      const avanzar = (de, hasta) => {
        for (let i = Math.max(0, de - 31); i < hasta; i++) {
          const f = Math.floor(i / cols), px = etiqueta + (i % cols) * paso, py = f * paso;
          x.clearRect(px, py, lado, lado);
          x.fillStyle = i >= hasta - 30 ? 'rgba(255,236,200,0.98)' : colorFila[f];
          x.fillRect(px, py, lado, lado);
        }
      };
      const pintar = (hasta) => {
        x.setTransform(dpr, 0, 0, dpr, 0, 0);
        x.clearRect(0, 0, ancho, alto);
        x.font = '500 9px "IBM Plex Mono", ui-monospace, monospace';
        x.textBaseline = 'top';
        // Cada fila es una o dos franjas y después se recortan las columnas: unas 150 operaciones en vez de 4.000
        const largo = (n) => n * paso - gap;
        for (let f = 0; f < filas; f++) {
          const py = f * paso;
          if (f % 10 === 0) { x.fillStyle = 'rgba(141,150,178,0.8)'; x.fillText(String(f), 0, py - 1); }
          const n = Math.max(0, Math.min(cols, hasta - f * cols));
          if (n) { x.fillStyle = colorFila[f]; x.fillRect(etiqueta, py, largo(n), lado); }
          if (n < cols) { x.fillStyle = 'rgba(141,150,178,0.16)'; x.fillRect(etiqueta + n * paso, py, largo(cols - n), lado); }
        }
        for (let c = 1; c < cols; c++) x.clearRect(etiqueta + c * paso - gap, 0, gap, alto);
        if (hasta >= idx && idx < filas * cols) {
          const px = etiqueta + (idx % cols) * paso, py = Math.floor(idx / cols) * paso;
          x.save(); x.shadowColor = GLOW; x.shadowBlur = 8; x.fillStyle = GLOW;
          x.clearRect(px, py, lado, lado); x.fillRect(px - 0.5, py - 0.5, lado + 1, lado + 1); x.restore();
        }
      };
      const ubicarPulso = () => {
        const f = Math.floor(idx / cols), c = idx % cols;
        if (f >= filas) { pulso.classList.remove('ver'); return; }
        const px = etiqueta + c * paso, py = f * paso;
        pulso.style.left = (px - 0.5) + 'px'; pulso.style.top = (py - 0.5) + 'px';
        pulso.style.width = (lado + 1) + 'px'; pulso.style.height = (lado + 1) + 'px';
        pulso.classList.add('ver');
      };
      if (!animar || menosMov) { pintar(idx); ubicarPulso(); return; }
      pulso.classList.remove('ver');
      const t0 = performance.now(), dur = 1200, tope = Math.min(idx, filas * cols);
      let lleva = 0;
      pintar(0);
      const cuadro = (ahora) => {
        if (id !== animId) return;
        const k = Math.min(1, Math.max(0, (ahora - t0) / dur));
        if (k < 1) { const h = Math.floor(tope * easeOut3(k)); if (h > lleva) { avanzar(lleva, h); lleva = h; } } else pintar(idx);
        if (k < 1) requestAnimationFrame(cuadro); else ubicarPulso();
      };
      requestAnimationFrame(cuadro);
    }
    return { render };
  })();

  /* =====================================================================
     DIARIO: una pregunta por día
     ===================================================================== */
  const Diario = (() => {
    const P = C.preguntas;
    const ta = $('#respuesta');
    const btn = $('#guardar-resp');
    let confirmar = null, tConf = 0, tBorr = 0, tBtn = 0, tOtra = 0, enLista = [];
    // La respuesta que estás escribiendo conserva su pregunta y su fecha, aunque pase la medianoche
    let sesion = null;
    const escribiendo = () => !!sesion && document.activeElement === ta && !!ta.value.trim();
    const entradaDe = (fecha, q) => estado.diario.find((e) => e.fecha === fecha && e.q === q);
    function anotar(fecha, q, a) {
      const e = entradaDe(fecha, q);
      if (e) e.a = a; else estado.diario.push({ fecha, q, a });
    }
    // Un borrador de otro día que quedó sin guardar pasa solo al Diario, con su fecha
    function rescatar() {
      const b = estado.borrador;
      if (!b || typeof b.a !== 'string' || !(b.fecha < hoyISO()) || escribiendo()) return;
      estado.borrador = null;
      if (b.a.trim()) anotar(b.fecha, b.q, b.a.trim());
      guardar();
    }

    const indiceHoy = () => (estado.pregunta && estado.pregunta.fecha === hoyISO() ? estado.pregunta.i : numDia(new Date()) % P.length);
    const preguntaHoy = () => P[indiceHoy() % P.length];

    function racha() {
      const fechas = new Set(estado.diario.map((e) => e.fecha));
      const d = new Date();
      if (!fechas.has(isoDe(d))) d.setDate(d.getDate() - 1);
      let n = 0;
      while (fechas.has(isoDe(d))) { n++; d.setDate(d.getDate() - 1); }
      return n;
    }

    /* ---------- Cápsula del tiempo: cartas a tu yo del futuro ---------- */
    const SOBRE = `<svg class="sobre-svg" viewBox="0 0 80 60" aria-hidden="true">
        <rect class="s-cuerpo" x="4" y="12" width="72" height="44" rx="6"/>
        <path class="s-pliegue" d="M7 53l27-19M73 53L46 34"/>
        <path class="s-solapa" d="M5 14l35 25 35-25"/>
        <g class="s-sello"><circle class="s-cera" cx="40" cy="38" r="8.5"/><circle class="s-aro" cx="40" cy="38" r="4.6"/><circle class="s-pto" cx="40" cy="38" r="1.5"/></g>
      </svg>`;
    const PLAZOS = [['1 semana', 7, 0], ['1 mes', 0, 1], ['6 meses', 0, 6], ['1 año', 0, 12]];
    let plazo = 1, tCarta = 0;
    const conAnio = (d) => d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(',', '');
    function fechaPlazo(i) {
      const [, dd, mm] = PLAZOS[i];
      const f = new Date(); f.setHours(12, 0, 0, 0);
      if (dd) f.setDate(f.getDate() + dd);
      if (mm) {
        const dia = f.getDate();
        f.setDate(1); f.setMonth(f.getMonth() + mm);
        f.setDate(Math.min(dia, new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate()));
      }
      return f;
    }
    function tiempoTxt(n) {
      if (n < 1) return 'hoy mismo';
      if (n < 28) return `${n} ${n === 1 ? 'día' : 'días'}`;
      if (n < 350) { const m = Math.max(1, Math.round(n / 30.44)); return `${m} ${m === 1 ? 'mes' : 'meses'}`; }
      const a = Math.max(1, Math.round(n / 365.25)); return `${a} ${a === 1 ? 'año' : 'años'}`;
    }
    const pendientes = () => estado.cartas.filter((c) => !c.abierta).sort((a, b) => (a.abre < b.abre ? -1 : 1));

    function renderCapsula(recien) {
      const cont = $('#capsula');
      const sel = pendientes();
      if (sel.length) {
        const c = sel[0];
        const faltan = Math.max(0, numDia(deISO(c.abre)) - numDia(new Date()));
        const escrita = numDia(new Date()) - numDia(deISO(c.escrita));
        cont.className = 'capsula sellada' + (recien ? ' recien' : '');
        cont.innerHTML = `
          <div class="sobre">${SOBRE}</div>
          <div class="cap-txt">
            <span class="lbl">Carta sellada${sel.length > 1 ? ` · ${sel.length} en camino` : ''}</span>
            <p class="cap-t">Se abre el ${esc(conAnio(deISO(c.abre)))}</p>
            <p class="cap-s">${faltan ? `Faltan ${fmt(faltan)} ${faltan === 1 ? 'día' : 'días'}` : 'Se abre hoy'}. La escribiste ${escrita <= 0 ? 'hoy' : escrita === 1 ? 'ayer' : `hace ${tiempoTxt(escrita)}`}.</p>
            <button class="mini" type="button" data-carta="nueva">Escribir otra</button>
          </div>`;
      } else {
        cont.className = 'capsula';
        cont.innerHTML = `
          <div class="sobre">${SOBRE}</div>
          <div class="cap-txt">
            <span class="lbl">Cápsula del tiempo</span>
            <p class="cap-t">Escribile a tu yo del futuro</p>
            <p class="cap-s">La carta se sella y no la podés leer hasta la fecha que elijas. Ese día se abre sola.</p>
            <button class="secundario" type="button" data-carta="nueva">Escribir una carta</button>
          </div>`;
      }
    }

    function escribirCarta() {
      Hoja.abrir(`
        <div class="carta-nueva">
          <span class="lbl">Carta a tu yo del futuro</span>
          <h3 class="det-t">¿Qué querés que sepa la persona que vas a ser?</h3>
          <textarea id="carta-txt" name="carta" rows="7" placeholder="Hola. Hoy estoy…" aria-label="Tu carta"></textarea>
          <span class="lbl">Se abre en</span>
          <div class="segmentos" role="radiogroup" aria-label="Se abre en" style="--sel:${plazo}">
            ${PLAZOS.map(([n], i) => `<button type="button" role="radio" aria-checked="${i === plazo}" data-plazo="${i}">${n}</button>`).join('')}
          </div>
          <p class="comp-ayuda" id="carta-fecha"></p>
          <button class="primario" type="button" id="carta-sellar"><span>Sellar carta</span></button>
        </div>`);
      const t = $('#carta-txt');
      if (t && estado.cartaBorrador) t.value = estado.cartaBorrador;
      ponerPlazo(plazo);
    }
    function ponerPlazo(i) {
      plazo = i;
      $$('[data-plazo]', Hoja.cont).forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.plazo) === i)));
      const seg = $('.segmentos', Hoja.cont); if (seg) seg.style.setProperty('--sel', i);
      const f = $('#carta-fecha');
      if (f) f.textContent = `Se va a abrir el ${conAnio(fechaPlazo(i))}.`;
    }
    function sellar() {
      const t = $('#carta-txt');
      const txt = t ? t.value.trim() : '';
      if (!txt) { aviso('Escribí aunque sea una línea', 'info'); if (t) t.focus(); return; }
      const abre = fechaPlazo(plazo);
      estado.cartas.push({ id: Date.now().toString(36), escrita: hoyISO(), abre: isoDe(abre), texto: txt, abierta: null });
      estado.cartaBorrador = '';
      guardar();
      Hoja.cerrar();
      vibrar();
      setTimeout(() => {
        renderCapsula(true);
        setTimeout(() => chispas($('#capsula .sobre'), GLOW), menosMov ? 0 : 420);
        aviso(`Carta sellada. Se abre el ${conAnio(abre).replace(/^\S+ /, '')}`);
      }, menosMov ? 0 : 420);
    }
    Hoja.cont.addEventListener('click', (e) => {
      const p = e.target.closest('[data-plazo]');
      if (p) { if (Number(p.dataset.plazo) !== plazo) vibrar(); ponerPlazo(Number(p.dataset.plazo)); return; }
      if (e.target.closest('#carta-sellar')) sellar();
    });
    Hoja.cont.addEventListener('input', (e) => {
      if (e.target.id !== 'carta-txt') return;
      estado.cartaBorrador = e.target.value;
      clearTimeout(tCarta);
      tCarta = setTimeout(guardar, 500);
    });

    // El día que llega la fecha, la carta se abre sola
    function abrirCarta(c) {
      c.abierta = hoyISO();
      guardar();
      const n = numDia(new Date()) - numDia(deISO(c.escrita));
      Hoja.abrir(`
        <div class="carta-abierta">
          <div class="sobre abriendo">${SOBRE}</div>
          <span class="lbl">Una carta de tu yo del pasado</span>
          <p class="carta-cuando">La escribiste el ${esc(conAnio(deISO(c.escrita)))}, hace ${tiempoTxt(n)}.</p>
          <div class="carta-papel"><p>${esc(c.texto)}</p></div>
          <p class="comp-ayuda">Queda guardada en tu Diario.</p>
          <button class="primario" type="button" data-acc="cerrar-hoja"><span>Cerrar</span></button>
        </div>`, () => { if (vistaActual === 'diario') render(); avisoDiario(); setTimeout(revisarCartas, 700); });
      vibrar();
      avisoDiario();
    }
    function revisarCartas() {
      if (Hoja.abierta() || Persp.abierta()) return;
      const hoy = hoyISO();
      const c = pendientes().find((x) => x.abre <= hoy);
      if (c) abrirCarta(c);
    }

    // Un punto en la pestaña cuando la racha está por cortarse o hay una carta para abrir
    function avisoDiario() {
      const hoy = hoyISO();
      const ayer = new Date(); ayer.setDate(ayer.getDate() - 1);
      const fechas = new Set(estado.diario.map((e) => e.fecha));
      const riesgo = !fechas.has(hoy) && fechas.has(isoDe(ayer));
      const carta = estado.cartas.some((c) => !c.abierta && c.abre <= hoy);
      $('.tab[data-v="diario"]').classList.toggle('con-aviso', riesgo || carta);
    }

    // Un recuerdo: lo que escribiste hace un año, un mes o una semana (o algún día viejo)
    function recuerdo() {
      const hoy = new Date();
      const por = new Map(estado.diario.map((e) => [e.fecha, e]));
      const atras = (meses, dias) => {
        const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
        if (dias) d.setDate(d.getDate() - dias);
        if (meses) { const dia = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() - meses); d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
        return isoDe(d);
      };
      for (const [iso, txt] of [[atras(12, 0), 'Hace un año'], [atras(1, 0), 'Hace un mes'], [atras(0, 7), 'Hace una semana']]) {
        if (por.has(iso)) return { e: por.get(iso), txt };
      }
      const viejas = estado.diario.filter((e) => numDia(hoy) - numDia(deISO(e.fecha)) >= 14);
      if (!viejas.length) return null;
      const e = viejas[Math.floor(azar(semilla('recuerdo-' + hoyISO()))() * viejas.length)];
      return { e, txt: `Hace ${tiempoTxt(numDia(hoy) - numDia(deISO(e.fecha)))}` };
    }

    function semana(nuevo) {
      const fechas = new Set(estado.diario.map((e) => e.fecha));
      const hoy = hoyISO();
      const dias = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        const iso = isoDe(d);
        const ini = d.toLocaleDateString('es-AR', { weekday: 'narrow' }).toUpperCase();
        const cls = ['dia', fechas.has(iso) ? 'si' : '', iso === hoy ? 'hoy' : '', nuevo && iso === hoy ? 'nuevo' : ''].filter(Boolean).join(' ');
        dias.push(`<span class="${cls}"><i></i>${esc(ini)}</span>`);
      }
      $('#semana-racha').innerHTML = dias.join('');
    }

    function render(nuevo, entrando) {
      rescatar();
      const viva = escribiendo();
      if (!viva) sesion = null;
      const hoy = viva ? sesion.fecha : hoyISO();
      const q = viva ? sesion.q : preguntaHoy();
      $('#diario-fecha').textContent = `Pregunta de hoy · ${fechaLarga(deISO(hoy))}`;
      $('#pregunta').textContent = q;
      const ent = entradaDe(hoy, q);
      const b = estado.borrador;
      if (!viva) {
        ta.value = b && b.fecha === hoy && b.q === q ? b.a : ent ? ent.a : '';
      }
      const n = racha();
      const total = estado.diario.length;
      $('#racha').innerHTML = n > 1
        ? `Racha: <b>${n} días seguidos</b> · ${total} ${total === 1 ? 'respuesta' : 'respuestas'} en total`
        : n === 1
          ? `Racha: <b>1 día</b>. Volvé mañana y suman dos · ${total} ${total === 1 ? 'respuesta' : 'respuestas'} en total`
          : 'Respondé hoy y empezá tu racha.';
      semana(nuevo);
      const rec = recuerdo();
      const rc = $('#recuerdo');
      rc.hidden = !rec;
      if (rec) rc.innerHTML = `<span class="lbl">Un recuerdo · ${esc(rec.txt)}</span><p class="e-q">${esc(rec.e.q)}</p><p class="e-a">${esc(rec.e.a)}</p>`;
      renderCapsula(false);
      const lista = estado.diario.map((e, n) => ({ fecha: e.fecha, e, n }))
        .concat(estado.cartas.filter((c) => c.abierta).map((c, n) => ({ fecha: c.abierta, c, n: 1e6 + n })))
        .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : b.n - a.n));
      enLista = lista.map(({ e, c }) => e || c);
      // La lista entra animada solo cuando llegás a la pestaña; al guardar, se mueve la nueva y el resto queda quieto
      $('#entradas').classList.toggle('quieta', !entrando);
      const ultima = nuevo ? estado.diario[estado.diario.length - 1] : null;
      $('#entradas').innerHTML = lista.length
        ? lista.map(({ e, c }, i) => (c ? `
          <article class="entrada carta" style="--i:${Math.min(i, 8)}">
            <span class="lbl">Carta de tu yo del pasado · abierta el ${esc(fechaLarga(deISO(c.abierta)).toLowerCase())}</span>
            <p class="e-q">Escrita el ${esc(conAnio(deISO(c.escrita)))}</p>
            <p class="e-a">${esc(c.texto)}</p>
            <button class="mini" type="button" data-borrar="${i}">Borrar</button>
          </article>` : `
          <article class="entrada${e === ultima ? ' nueva' : ''}" style="--i:${Math.min(i, 8)}">
            <span class="lbl">${esc(fechaLarga(deISO(e.fecha)))}</span>
            <p class="e-q">${esc(e.q)}</p>
            <p class="e-a">${esc(e.a)}</p>
            <button class="mini" type="button" data-borrar="${i}">Borrar</button>
          </article>`)).join('')
        : '<p class="vacio">Tus respuestas van a quedar acá, con su fecha. Con el tiempo se arma tu diario.</p>';
      confirmar = null;
      avisoDiario();
    }

    // Lo que escribís no se pierde si cambiás de pestaña o cerrás la app
    ta.addEventListener('input', () => {
      if (!sesion) sesion = { fecha: hoyISO(), q: preguntaHoy() };
      estado.borrador = { fecha: sesion.fecha, q: sesion.q, a: ta.value };
      clearTimeout(tBorr);
      tBorr = setTimeout(() => {
        guardar();
        const el = $('#borrador');
        el.textContent = 'Borrador guardado';
        reanimar(el, 'ver');
        setTimeout(() => el.classList.remove('ver'), 1400);
      }, 500);
    });

    btn.addEventListener('click', () => {
      const a = ta.value.trim();
      if (!a) { aviso('Escribí aunque sea una línea', 'info'); ta.focus(); return; }
      const s = sesion || { fecha: hoyISO(), q: preguntaHoy() };
      anotar(s.fecha, s.q, a);
      estado.borrador = null; sesion = null;
      clearTimeout(tBorr);
      guardar();
      ta.blur();
      render(true);
      vibrar();
      btn.classList.add('ok');
      btn.innerHTML = `${ICON.check}<span>Guardada</span>`;
      clearTimeout(tBtn);
      tBtn = setTimeout(() => { btn.classList.remove('ok'); btn.innerHTML = '<span>Guardar respuesta</span>'; }, 1800);
      aviso('Respuesta guardada');
    });
    $('#otra-preg').addEventListener('click', () => {
      vibrar();
      const ent = entradaDe(hoyISO(), preguntaHoy());
      const sinGuardar = ta.value.trim() && ta.value.trim() !== (ent ? ent.a : '');
      if (sinGuardar && performance.now() > tOtra) {
        tOtra = performance.now() + 3500;
        aviso('Tocá de nuevo: se borra lo que escribiste', 'info');
        return;
      }
      tOtra = 0; estado.borrador = null; sesion = null;
      clearTimeout(tBorr);
      estado.pregunta = { fecha: hoyISO(), i: (indiceHoy() + 1) % P.length };
      guardar();
      ta.value = ''; ta.blur();
      render();
      if (!menosMov) reanimar($('#pregunta'), 'cambia');
    });
    $('#capsula').addEventListener('click', (e) => { if (e.target.closest('[data-carta="nueva"]')) escribirCarta(); });
    $('#entradas').addEventListener('click', (e) => {
      const b = e.target.closest('[data-borrar]');
      if (!b) return;
      if (confirmar !== b) {
        if (confirmar) { confirmar.classList.remove('confirmar'); confirmar.textContent = 'Borrar'; }
        confirmar = b; b.classList.add('confirmar'); b.textContent = 'Tocá de nuevo para borrar';
        clearTimeout(tConf);
        tConf = setTimeout(() => { if (confirmar) { confirmar.classList.remove('confirmar'); confirmar.textContent = 'Borrar'; confirmar = null; } }, 3500);
        return;
      }
      confirmar = null;
      const cual = enLista[Number(b.dataset.borrar)], esCarta = !!cual && 'texto' in cual;
      const art = b.closest('.entrada');
      const fin = () => {
        if (esCarta) estado.cartas = estado.cartas.filter((x) => x !== cual);
        else estado.diario = estado.diario.filter((x) => x !== cual);
        guardar(); render(); aviso(esCarta ? 'Carta borrada' : 'Respuesta borrada', 'borrar');
      };
      if (art && !menosMov) { art.classList.add('sale'); setTimeout(fin, 300); } else fin();
    });
    return { render, revisarCartas, avisoDiario, rescatar };
  })();

  /* =====================================================================
     GUARDADOS
     ===================================================================== */
  const Guardados = (() => {
    const lista = $('#guard-lista');
    const VACIO = `
      <div class="vacio-guard">
        <svg viewBox="0 0 150 96" aria-hidden="true">
          <path class="marca" d="M61 14h28v64l-14-10.5L61 78z"/>
          <circle cx="30" cy="30" r="2.2"/><circle cx="118" cy="22" r="2.8"/><circle cx="126" cy="66" r="1.9"/><circle cx="24" cy="70" r="2.4"/><circle cx="104" cy="86" r="1.6"/>
        </svg>
        <p>Tocá <b>Guardar</b> en una tarjeta, o tocala dos veces, y va a quedar acá para releerla cuando la necesites.</p>
        <button class="secundario" type="button" data-ir-hoy>Ver tarjetas de hoy</button>
      </div>`;
    /* ---------- Tu cielo: cada acción, respuesta y carta abierta es una estrella ---------- */
    const cv = $('#mi-cielo-cv'), cx = cv.getContext('2d'), pulso = $('#mi-cielo-pulso');
    let animCielo = 0;
    const FONDO = (() => { const r = azar(1977); return Array.from({ length: 70 }, () => ({ x: r(), y: r(), a: 0.08 + r() * 0.3, t: 0.3 + r() * 0.7 })); })();
    function estrellas() {
      const arr = [];
      for (const e of estado.log) { const t = POR_ID[e.id]; if (t) arr.push({ f: e.f, k: 'h' + e.id, col: CATS[t.c].col }); }
      for (const d of estado.diario) arr.push({ f: d.fecha, k: 'd', col: GLOW });
      for (const c of estado.cartas) if (c.abierta) arr.push({ f: c.abierta, k: 'c' + c.id, col: '#cfe0ff' });
      return arr.sort((a, b) => (a.f < b.f ? -1 : a.f > b.f ? 1 : 0));
    }
    function dibujarCielo(animar) {
      const lista = estrellas();
      const W = cv.parentElement.clientWidth || 320;
      const H = Math.round(Math.max(190, Math.min(260, W * 0.58)));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px';
      // Cada semana es una constelación; los centros se reparten parejo por el cielo (secuencia R2)
      const n0 = lista.length ? numDia(deISO(lista[0].f)) : 0;
      const semanas = new Map();
      lista.forEach((s, i) => {
        s.i = i;
        const w = Math.floor((numDia(deISO(s.f)) - n0) / 7);
        if (!semanas.has(w)) semanas.set(w, []);
        semanas.get(w).push(s);
      });
      let orden = 0;
      for (const grupo of semanas.values()) {
        // La primera semana queda en el centro; las siguientes se reparten alrededor
        const u = (0.5 + orden * 0.7548776662466927) % 1, v = (0.5 + orden * 0.5698402909980532) % 1;
        orden++;
        const ccx = 30 + u * (W - 60), ccy = 26 + v * (H - 52);
        grupo.forEach((s, j) => {
          const r = azar(semilla(s.k + s.f + j));
          const ang = r() * Math.PI * 2, rad = j === 0 ? 0 : 14 + j * 6 + r() * 10;
          s.x = Math.max(12, Math.min(W - 12, ccx + Math.cos(ang) * rad));
          s.y = Math.max(12, Math.min(H - 12, ccy + Math.sin(ang) * rad * 0.8));
          s.tam = 1.3 + r() * 1.1;
        });
      }
      const pintar = (k) => {
        cx.setTransform(dpr, 0, 0, dpr, 0, 0);
        cx.clearRect(0, 0, W, H);
        cx.fillStyle = '#eef1fb';
        for (const f of FONDO) { cx.globalAlpha = f.a; cx.beginPath(); cx.arc(f.x * W, f.y * H, 0.6 * f.t + 0.25, 0, 6.2832); cx.fill(); }
        cx.globalAlpha = 1;
        const visibles = lista.length * k;
        if (!lista.length) {
          // Cielo vacío: una constelación de muestra, apenas marcada
          const P = [[0.16, 0.66], [0.3, 0.42], [0.47, 0.52], [0.6, 0.26], [0.8, 0.36], [0.55, 0.78]];
          cx.setLineDash([3, 5]); cx.strokeStyle = 'rgba(190,202,255,0.22)'; cx.lineWidth = 1;
          cx.beginPath(); P.slice(0, 5).forEach(([px, py], i) => (i ? cx.lineTo(px * W, py * H) : cx.moveTo(px * W, py * H))); cx.moveTo(P[2][0] * W, P[2][1] * H); cx.lineTo(P[5][0] * W, P[5][1] * H); cx.stroke();
          cx.setLineDash([]);
          for (const [px, py] of P) { cx.globalAlpha = 0.35; cx.beginPath(); cx.arc(px * W, py * H, 2, 0, 6.2832); cx.fill(); }
          cx.globalAlpha = 1;
          return;
        }
        cx.lineWidth = 1;
        for (const grupo of semanas.values()) {
          for (let j = 1; j < grupo.length; j++) {
            const a = grupo[j - 1], b = grupo[j];
            const kk = Math.max(0, Math.min(1, visibles - b.i));
            if (kk <= 0) continue;
            cx.strokeStyle = `rgba(214,222,255,${(0.24 * kk).toFixed(3)})`;
            cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(a.x + (b.x - a.x) * kk, a.y + (b.y - a.y) * kk); cx.stroke();
          }
        }
        for (const s of lista) {
          const kk = Math.max(0, Math.min(1, visibles - s.i));
          if (kk <= 0) continue;
          const g = cx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.tam * 7);
          g.addColorStop(0, hexA(s.col, 0.55 * kk)); g.addColorStop(1, hexA(s.col, 0));
          cx.fillStyle = g; cx.beginPath(); cx.arc(s.x, s.y, s.tam * 7, 0, 6.2832); cx.fill();
          cx.fillStyle = `rgba(255,252,244,${kk.toFixed(3)})`;
          cx.beginPath(); cx.arc(s.x, s.y, s.tam * (0.6 + 0.4 * kk), 0, 6.2832); cx.fill();
        }
      };
      const ultima = lista[lista.length - 1];
      const marcar = () => {
        if (!ultima) { pulso.classList.remove('ver'); return; }
        pulso.style.left = ultima.x + 'px'; pulso.style.top = ultima.y + 'px';
        pulso.style.setProperty('--c', ultima.col);
        pulso.classList.add('ver');
      };
      const id = ++animCielo;
      pulso.classList.remove('ver');
      if (!animar || menosMov || !lista.length) { pintar(1); marcar(); }
      else {
        const t0 = performance.now(), dur = Math.min(1800, 400 + lista.length * 70);
        const cuadro = (ahora) => {
          if (id !== animCielo) return;
          const k = Math.min(1, (ahora - t0) / dur);
          pintar(easeOut3(k));
          if (k < 1) requestAnimationFrame(cuadro); else marcar();
        };
        requestAnimationFrame(cuadro);
      }
      const n = lista.length;
      $('#mi-cielo-n').innerHTML = n ? `<b>${fmt(n)}</b> ${n === 1 ? 'estrella' : 'estrellas'} en tu cielo` : 'Tu cielo está por empezar';
      $('#mi-cielo-s').textContent = n
        ? 'Cada «Lo hice», cada respuesta del diario y cada carta abierta enciende una. Las de una misma semana forman una constelación.'
        : 'Cada «Lo hice» y cada respuesta del diario va a encender una estrella acá.';
    }
    let tResCielo = 0;
    window.addEventListener('resize', () => { clearTimeout(tResCielo); tResCielo = setTimeout(() => { if (vistaActual === 'guardados') dibujarCielo(false); }, 150); });

    /* ---------- Descargar el diario (por si cambiás de teléfono) ---------- */
    async function exportar() {
      const g = estado.guardadas.filter((id) => POR_ID[id]);
      if (!estado.diario.length && !estado.cartas.length && !g.length) { aviso('Todavía no hay nada para descargar', 'info'); return; }
      const largo = (iso) => `${fechaLarga(deISO(iso))} de ${iso.slice(0, 4)}`;
      const L = ['ESCALA · MI DIARIO', `Descargado el ${largo(hoyISO()).toLowerCase()}`, ''];
      const ent = estado.diario.slice().sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
      if (ent.length) { L.push('RESPUESTAS', ''); for (const e of ent) L.push(`— ${largo(e.fecha)}`, e.q, e.a, ''); }
      const abiertas = estado.cartas.filter((c) => c.abierta), selladas = estado.cartas.filter((c) => !c.abierta);
      if (abiertas.length || selladas.length) {
        L.push('CARTAS A MI YO DEL FUTURO', '');
        for (const c of abiertas) L.push(`— Escrita el ${largo(c.escrita).toLowerCase()} · abierta el ${largo(c.abierta).toLowerCase()}`, c.texto, '');
        if (selladas.length) L.push(`(${selladas.length === 1 ? 'Hay 1 carta sellada: se abre' : `Hay ${selladas.length} cartas selladas: se abren`} en la app cuando llegue la fecha.)`, '');
      }
      if (g.length) {
        L.push('TARJETAS GUARDADAS', '');
        for (const id of g) { const t = POR_ID[id]; L.push(`· ${esCita(t) ? `«${t.t}»${t.a ? ` (${t.a})` : ''}` : t.t}`, `  Fuente: ${t.s}`); }
        L.push('');
      }
      L.push(`${estado.log.length} acciones hechas · ${estado.diario.length} respuestas`);
      const nombre = `escala-mi-diario-${hoyISO()}.txt`;
      const d = await descargasP;
      if (d) {
        try {
          const r = await d.save({ filename: nombre, data: L.join('\n') });
          if (r && r.status === 'saved') aviso('Diario descargado');
        } catch (e) {
          if (e && e.code === 'declined') return;
          aviso(e && e.code === 'rate_limited' ? 'Esperá un momento y probá de nuevo' : 'No se pudo descargar desde esta vista', 'info');
        }
        return;
      }
      if (enMarco) { aviso('Desde esta vista no se puede descargar. En la app instalada, sí.', 'info'); return; }
      const blob = new Blob([L.join('\n')], { type: 'text/plain;charset=utf-8' });
      try {
        const file = new File([blob], nombre, { type: 'text/plain' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Mi diario de Escala' }); return; }
      } catch (e) { if (e && e.name === 'AbortError') return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = nombre;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      aviso('Diario descargado');
    }
    $('#exportar').addEventListener('click', exportar);

    function render(animar) {
      dibujarCielo(animar);
      lista.classList.toggle('quieta', !animar);
      const ids = estado.guardadas.filter((id) => POR_ID[id]);
      const hechas = estado.log.filter((e) => POR_ID[e.id]).length;
      const cont = $('#guard-stats');
      cont.innerHTML = statsHTML([
        [ids.length, '', ids.length === 1 ? 'guardada' : 'guardadas', GLOW],
        [hechas, '', hechas === 1 ? 'acción hecha' : 'acciones hechas', '#7cefa6'],
        [estado.diario.length, '', estado.diario.length === 1 ? 'respuesta' : 'respuestas', '#a790ff']
      ]);
      animarStats(cont, animar);
      lista.innerHTML = ids.length ? ids.map((id, i) => {
        const t = POR_ID[id], k = CATS[t.c];
        return `
          <button class="guard${esCita(t) ? ' cita' : ''}" type="button" data-id="${t.id}" style="--c:${k.col};--i:${Math.min(i, 10)}">
            <span class="meta">${espectro(t.c)}<span class="cat">${t.ef ? 'En la historia · ' + t.anio : k.n}</span></span>
            <span class="g-t">${esCita(t) ? '«' + esc(t.t) + '»' : esc(t.t)}</span>
            ${t.a ? `<span class="autor">${esc(t.a)}</span>` : ''}
          </button>`;
      }).join('') : VACIO;
    }
    lista.addEventListener('click', (e) => {
      if (e.target.closest('[data-ir-hoy]')) { irA('hoy'); return; }
      const b = e.target.closest('[data-id]');
      if (b) Hoja.abrir(detalleHTML(POR_ID[b.dataset.id]));
    });
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    $('#instalar').hidden = !(ios && !navigator.standalone && !enMarco);
    return { render };
  })();

  /* =====================================================================
     PERSPECTIVA: para cuando estás mal
     ===================================================================== */
  const Persp = (() => {
    const el = $('#persp');
    const pasos = $$('.paso', el);
    const FASES = [['Inhalá', 4000, 1, 1], ['Sostené', 4000, 1, 0.85], ['Exhalá', 6000, 0.55, 0.45]];
    let timer = 0, tick = 0, gen = 0, foco = null, tCierre = 0, tAbierto = 0, tTapa = 0, ultCierre = -1;
    // Mientras leés, la Tierra sigue andando: casi 30 km por segundo
    function kmVivo() {
      const g = gen, el = $('#persp-km');
      const paso = () => {
        if (g !== gen) return;
        requestAnimationFrame(paso);
        if (performance.now() - ant < 62) return;
        ant = performance.now();
        num.textContent = fmt(Math.round(((ant - tAbierto) / 1000) * 29.78)) + ' km';
      };
      el.innerHTML = 'Desde que abriste esto, la Tierra te llevó <b></b> alrededor del Sol.';
      const num = $('b', el); let ant = 0;
      paso();
    }
    function ponerCierre() {
      const L = C.cierres || [];
      if (!L.length) return;
      let i = Math.floor(Math.random() * L.length);
      if (L.length > 1 && i === ultCierre) i = (i + 1) % L.length;
      ultCierre = i;
      $('#persp-cita').innerHTML = `«${esc(L[i].t)}»<cite>${esc(L[i].a)}</cite>`;
    }

    function abrir() {
      clearTimeout(tCierre);
      foco = document.activeElement;
      const b = $('#abrir-persp').getBoundingClientRect();
      el.style.setProperty('--ox', Math.round(b.left + b.width / 2) + 'px');
      el.style.setProperty('--oy', Math.round(b.top + b.height / 2) + 'px');
      el.hidden = false;
      tAbierto = performance.now();
      $('#persp-txt').value = '';
      reflow(el);
      el.classList.add('abierto');
      fondoInerte(true);
      Cielo.fugaces(false);
      tTapa = setTimeout(() => Cielo.tapar(true), 900); // Perspectiva tapa todo: el cielo de atrás descansa
      ir(0);
    }
    function cerrar() {
      if (el.hidden || !el.classList.contains('abierto')) return;
      gen++; clearTimeout(timer); clearInterval(tick);
      el.classList.remove('abierto');
      fondoInerte(false);
      Cielo.fugaces(true);
      clearTimeout(tTapa); Cielo.tapar(false);
      tCierre = setTimeout(() => { el.hidden = true; pasos.forEach((p) => p.classList.remove('activa')); }, menosMov ? 0 : 820);
      if (foco && foco.isConnected && foco.focus) foco.focus({ preventScroll: true });
    }
    function ir(n) {
      gen++; clearTimeout(timer); clearInterval(tick);
      pasos.forEach((p) => { p.hidden = Number(p.dataset.paso) !== n; p.classList.remove('activa'); });
      const p = pasos[n];
      requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add('activa')));
      $$('#persp-prog i').forEach((s, i) => s.classList.toggle('on', i <= n));
      const prog = $('#persp-prog');
      prog.setAttribute('aria-valuenow', n + 1);
      prog.setAttribute('aria-label', `Paso ${n + 1} de 4`);
      el.scrollTop = 0;
      if (n === 0) respirar();
      if (n === 1) kmVivo();
      if (n === 3) {
        ponerCierre();
        const t = $('#persp-txt').value.trim();
        $('#persp-final').textContent = t ? `Tu próxima acción: ${t}. Lo demás, soltalo un rato.` : 'Hacé lo que depende de vos. Lo demás, soltalo un rato.';
      }
      const btn = $('button', p);
      if (btn) btn.focus({ preventScroll: true });
    }
    function respirar() {
      const g = gen;
      const circ = $('.circ', el), halo = $('.halo', el), arco = $('.arco', el);
      const txt = $('.resp-txt', el), seg = $('#resp-seg'), cuenta = $('#resp-cuenta'), sig = $('#resp-sig');
      let ciclo = 0, f = 0;
      sig.textContent = 'Saltar';
      [circ, halo].forEach((c) => { c.style.transitionDuration = '0ms'; });
      circ.style.transform = 'scale(0.55)'; halo.style.transform = 'scale(0.6)'; halo.style.opacity = '0.5';
      arco.style.transition = 'none'; arco.style.strokeDashoffset = '100';
      txt.textContent = 'Inhalá'; seg.textContent = '4';
      const fase = () => {
        if (g !== gen) return;
        clearInterval(tick);
        if (ciclo >= 3) {
          txt.textContent = 'Bien'; seg.textContent = '';
          if (!menosMov) reanimar(txt, 'cambia');
          cuenta.textContent = 'Tres respiraciones hechas';
          circ.style.transitionDuration = '1500ms'; circ.style.transform = 'scale(0.78)';
          halo.style.transitionDuration = '1500ms'; halo.style.transform = 'scale(0.9)'; halo.style.opacity = '0.8';
          sig.textContent = 'Seguir';
          return;
        }
        const [t, ms, escala, luz] = FASES[f];
        txt.textContent = t;
        if (!menosMov) reanimar(txt, 'cambia');
        cuenta.textContent = `Respiración ${ciclo + 1} de 3`;
        circ.style.transitionDuration = ms + 'ms'; circ.style.transform = `scale(${escala})`;
        halo.style.transitionDuration = ms + 'ms'; halo.style.transform = `scale(${escala * 1.1})`; halo.style.opacity = String(luz);
        arco.style.transition = 'none'; arco.style.strokeDashoffset = '100';
        reflow(arco);
        arco.style.transition = `stroke-dashoffset ${ms}ms linear`; arco.style.strokeDashoffset = '0';
        let s = ms / 1000;
        seg.textContent = s;
        tick = setInterval(() => { if (g !== gen) { clearInterval(tick); return; } s--; if (s > 0) seg.textContent = s; }, 1000);
        timer = setTimeout(() => { f++; if (f === FASES.length) { f = 0; ciclo++; } fase(); }, ms);
      };
      requestAnimationFrame(() => requestAnimationFrame(fase));
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ir]');
      if (b) ir(Number(b.dataset.ir));
    });
    $('#persp-cerrar').addEventListener('click', cerrar);
    $('#persp-fin').addEventListener('click', cerrar);
    $('#abrir-persp').addEventListener('click', abrir);
    return { abrir, cerrar, abierta: () => !el.hidden && el.classList.contains('abierto') };
  })();

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (Persp.abierta()) Persp.cerrar();
    else if (Hoja.abierta()) Hoja.cerrar();
  });

  /* =====================================================================
     NAVEGACIÓN entre pestañas (#hoy, #escala, #semanas, #diario, #guardados)
     ===================================================================== */
  const VISTAS = ['hoy', 'escala', 'semanas', 'diario', 'guardados'];
  let vistaActual = null, ajustePendiente = false;
  // Cada pestaña tiene su luz: tiñe la nebulosa, el indicador y los detalles
  const LUZ = { semanas: '#b09cff', diario: '#ffb68a', guardados: '#86b6ff' };
  function mostrar(v) {
    if (!VISTAS.includes(v)) v = 'hoy';
    if (v === vistaActual) return;
    const inicial = vistaActual === null;
    const antes = vistaActual;
    vistaActual = v;
    Hoja.cerrar();
    document.body.dataset.vista = v;
    const i = VISTAS.indexOf(v), iAntes = VISTAS.indexOf(antes);
    // Hacia dónde vamos: la pantalla nueva entra desde el lado de la pestaña tocada
    const dir = iAntes < 0 ? 0 : i > iAntes ? 1 : -1;
    const animar = !inicial && !menosMov;
    VISTAS.forEach((n) => {
      const s = $('#v-' + n);
      clearTimeout(s._tSale);
      s.classList.remove('entra', 'sale');
      if (n === v) { s.hidden = false; return; }
      if (animar && n === antes) {
        // La que se va no desaparece de golpe: se corre un poco y se apaga
        s.style.setProperty('--dir', dir); reflow(s); s.classList.add('sale');
        s._tSale = setTimeout(() => { s.hidden = true; s.classList.remove('sale'); }, 210);
      } else s.hidden = true;
    });
    const vista = $('#v-' + v);
    if (animar) { vista.style.setProperty('--dir', dir); reflow(vista); vista.classList.add('entra'); }
    const ind = $('.tab-ind');
    ind.style.setProperty('--i', i);
    ind.style.transformOrigin = dir > 0 ? '100% 50%' : '0% 50%'; // la cola se estira hacia atrás, como una gota
    if (animar && iAntes >= 0) {
      // El indicador se estira mientras viaja, más cuanto más lejos va
      ind.style.setProperty('--estira', (1 + Math.min(0.36, 0.14 * Math.abs(i - iAntes))).toFixed(2));
      reanimar(ind, 'viaja');
    }
    $$('.tab').forEach((b) => {
      const on = b.dataset.v === v;
      b.setAttribute('aria-current', on ? 'page' : 'false');
      if (on && !inicial && !menosMov) reanimar(b, 'pop');
    });
    if (v === 'escala') Escala.activar(); else Escala.pausar();
    if (v === 'semanas') Semanas.render(true);
    if (v === 'diario') { Diario.render(false, true); if (!inicial) setTimeout(Diario.revisarCartas, 700); }
    if (v === 'guardados') Guardados.render(true);
    if (v === 'hoy') {
      if (Math.abs(feed.scrollTop - ultScroll) > 2) feed.scrollTop = ultScroll; // algunos navegadores lo pierden al ocultarla
      if (ajustePendiente) { ajustePendiente = false; ajustarTodas(); }
      ventana();
      marcarVista(tarjetaActiva);
      acento((tarjetaActiva && tarjetaActiva.dataset.col) || GLOW);
    } else if (v !== 'escala') acento(LUZ[v] || GLOW);
    Cielo.brillo(v === 'hoy' ? 1 : v === 'escala' ? 0.45 : 0.7);
    Cielo.ritmo(v === 'escala' ? 95 : 42); // en Escala, el primer plano es el zoom
  }
  function irA(v) {
    if (location.hash === '#' + v) mostrar(v);
    else { try { location.hash = v; } catch (e) { mostrar(v); } }
  }
  // Tocar la pestaña en la que ya estás te lleva al principio (como en iOS)
  function alPrincipio(v) {
    if (v === 'hoy') { feedArriba(); return; }
    const el = $('#v-' + v);
    if (el && el.scrollTop > 0) el.scrollTo({ top: 0, behavior: menosMov ? 'auto' : 'smooth' });
  }
  $$('.tab').forEach((b) => b.addEventListener('click', () => {
    const v = b.dataset.v;
    if (v === vistaActual) alPrincipio(v);
    else vibrar();
    irA(v);
  }));
  window.addEventListener('hashchange', () => mostrar(location.hash.slice(1)));

  /* ---------- Título compacto: cuando el título grande se va, queda uno chico arriba ---------- */
  const BarraTit = (() => {
    const el = $('#barra-tit'), txt = $('#barra-tit-txt');
    const NOMBRE = { semanas: 'Tu vida en semanas', diario: 'Diario', guardados: 'Guardados' };
    let raf = 0;
    function revisar() {
      raf = 0;
      const v = vistaActual, vista = NOMBRE[v] && $('#v-' + v);
      let ver = false;
      if (vista && !document.body.classList.contains('con-hoja')) {
        const h = $('.pagina > header', vista);
        ver = !!h && vista.scrollTop > h.offsetTop + h.offsetHeight - 30;
      }
      if (ver) txt.textContent = NOMBRE[v];
      el.classList.toggle('ver', ver);
    }
    const pedir = () => { if (!raf) raf = requestAnimationFrame(revisar); };
    ['semanas', 'diario', 'guardados'].forEach((n) => $('#v-' + n).addEventListener('scroll', pedir, { passive: true }));
    el.addEventListener('click', () => { if (vistaActual) alPrincipio(vistaActual); });
    return { revisar: pedir };
  })();
  window.addEventListener('hashchange', BarraTit.revisar);

  /* ---------- Si la app queda abierta de un día para otro ---------- */
  let diaActual = hoyISO();
  function revisarDia() {
    if (hoyISO() === diaActual) return;
    diaActual = hoyISO();
    $('#fecha').textContent = fechaLarga(new Date());
    $('#nac').max = diaActual;
    renderFeed();
    if (vistaActual === 'diario') Diario.render();
    if (vistaActual === 'semanas') Semanas.render(false);
    Diario.avisoDiario();
    Diario.revisarCartas();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) revisarDia(); else guardar(); });
  window.addEventListener('pagehide', guardar); // lo último que escribiste, aunque cierres la app al instante
  setInterval(revisarDia, 60000);

  // Al escribir, las pestañas se esconden (con el teclado abierto solo estorban) y vuelven al terminar
  const esCampoTexto = (el) => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && el.type === 'text'));
  document.addEventListener('focusin', (e) => { if (esCampoTexto(e.target)) document.body.classList.add('escribiendo'); });
  document.addEventListener('focusout', () => {
    setTimeout(() => { if (!esCampoTexto(document.activeElement)) document.body.classList.remove('escribiendo'); }, 60);
  });

  // En iPhone, :active solo funciona si hay algún escuchador de toques
  document.addEventListener('touchstart', () => {}, { passive: true });

  /* ---------- Arranque ---------- */
  $('#fecha').textContent = fechaLarga(new Date());
  renderFiltros();
  renderFeed();
  mostrar(location.hash.slice(1) || 'hoy');
  Diario.rescatar();
  Diario.avisoDiario();
  // Las tarjetas se miden solo cuando Hoy está a la vista; si no, quedan pendientes
  function reajustar() {
    if (vistaActual === 'hoy') { ajustarTodas(); paralaje(); } else ajustePendiente = true;
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { reajustar(); if (vistaActual === 'semanas') Semanas.render(false); });
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', reajustar);
  let tAjuste = 0;
  window.addEventListener('resize', () => { clearTimeout(tAjuste); tAjuste = setTimeout(reajustar, 150); });

  (function splash() {
    const sp = $('#splash');
    let visto = false;
    try { visto = sessionStorage.getItem('escala.splash') === '1'; sessionStorage.setItem('escala.splash', '1'); } catch (e) { /* nada */ }
    if (menosMov || visto) { sp.remove(); document.body.classList.add('listo'); setTimeout(Diario.revisarCartas, 900); return; }
    $('#sp-marca').innerHTML = Array.from('Escala').map((ch, i) => `<span style="animation-delay:${430 + i * 55}ms">${ch}</span>`).join('');
    let hecho = false;
    const fin = () => {
      if (hecho) return;
      hecho = true;
      sp.classList.add('fuera');
      document.body.classList.add('listo');
      setTimeout(() => sp.remove(), 900);
      setTimeout(Diario.revisarCartas, 1300);
    };
    setTimeout(fin, 1650);
    sp.addEventListener('pointerdown', fin);
  })();

  // Funciona sin internet cuando está instalada (no aplica dentro de un visor)
  // Cuando se publica una versión nueva, avisa y se actualiza con un toque
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !enMarco) {
    try {
      // En GitHub Pages, la página puede venir controlada por el service worker de Notas (la raíz):
      // eso no cuenta como «había una versión de Escala».
      const c0 = navigator.serviceWorker.controller;
      const yaHabia = !!(c0 && /\/escala\/sw\.js$/.test(c0.scriptURL));
      navigator.serviceWorker.register('sw.js').then((reg) => {
        // La app instalada puede quedar abierta días: al volver, se fija si hay una versión nueva (una vez por hora)
        let ult = Date.now();
        document.addEventListener('visibilitychange', () => {
          if (document.hidden || Date.now() - ult < 36e5) return;
          ult = Date.now(); reg.update().catch(() => {});
        });
      }).catch(() => {});
      // Le pide al teléfono que no borre tu diario si necesita espacio
      if (navigator.standalone && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!yaHabia) return;
        const b = $('#nueva-version');
        b.hidden = false; reflow(b); b.classList.add('ver');
      });
    } catch (e) { /* nada */ }
  }
  $('#nueva-version').addEventListener('click', () => { guardar(); location.reload(); });
})();
