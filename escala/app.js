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

  /* ---------- Guardado local (solo en este dispositivo) ---------- */
  const CLAVE = 'escala.v1';
  const estado = Object.assign(
    { guardadas: [], hechas: {}, diario: [], nacimiento: '', anios: 80, vioIntro: false, pregunta: null },
    leer()
  );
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
  const fmt = (n) => Number(n).toLocaleString('es-AR');
  const SUP = '⁻⁰¹²³⁴⁵⁶⁷⁸⁹';
  const sup = (n) => String(n).replace(/[-0-9]/g, (ch) => SUP['-0123456789'.indexOf(ch)]);
  // Pasa los superíndices Unicode a <sup> (en la fuente mono se ven mejor así)
  const supHTML = (txt) => esc(txt).replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (run) => '<sup>' + run.replace(/./g, (ch) => '−0123456789'[SUP.indexOf(ch)]) + '</sup>');
  const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const hexA = (h, a) => { const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; };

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
    copiar: svg('<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>')
  };

  function espectro(cat) {
    const k = CATS[cat];
    if (!k.nm) return '<span class="espectro continuo" aria-hidden="true"></span>';
    const x = (((k.nm - 380) / (700 - 380)) * 100).toFixed(1);
    return `<span class="espectro" aria-hidden="true"><i style="left:${x}%"></i></span>`;
  }
  const lineaTxt = (cat) => { const k = CATS[cat]; return k.nm ? `${k.linea} · ${String(k.nm).replace('.', ',')} nm` : 'Espectro continuo'; };
  const esCita = (t) => t.c === 'filosofia' || t.c === 'verificado';

  /* ---------- Aviso breve ---------- */
  let tAviso;
  function aviso(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('ver');
    clearTimeout(tAviso);
    tAviso = setTimeout(() => el.classList.remove('ver'), 2200);
  }

  /* =====================================================================
     CIELO: estrellas de fondo que titilan, se mueven con el scroll
     y toman el color de la categoría de la tarjeta que estás viendo.
     ===================================================================== */
  const Cielo = (() => {
    const cv = $('#cielo');
    const x = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, estrellas = [];
    let col = hexRgb('#ffd28a'), obj = col.slice();
    let desp = 0, despObj = 0, brillo = 1, brilloObj = 1;
    let corriendo = false, ultimo = 0;

    function medir() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const r = azar(42);
      const n = Math.min(280, Math.round((W * H) / 2200));
      estrellas = Array.from({ length: n }, () => ({
        x: r() * W, y: r() * H, z: 0.15 + r() * 0.85,
        rad: r() < 0.07 ? 1.1 + r() * 0.9 : 0.35 + r() * 0.75,
        tw: 0.4 + r() * 1.8, ph: r() * Math.PI * 2
      }));
      dibujar(performance.now());
    }
    function dibujar(ahora) {
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.fillStyle = '#05070f';
      x.fillRect(0, 0, W, H);
      const [r, g, b] = col.map(Math.round);
      const M = Math.max(W, H);
      let gr = x.createRadialGradient(W * 0.84, H * 0.1, 0, W * 0.84, H * 0.1, M * 0.8);
      gr.addColorStop(0, `rgba(${r},${g},${b},${0.2 * brillo})`);
      gr.addColorStop(0.45, `rgba(${r},${g},${b},${0.06 * brillo})`);
      gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
      x.fillStyle = gr; x.fillRect(0, 0, W, H);
      gr = x.createRadialGradient(W * 0.06, H * 0.95, 0, W * 0.06, H * 0.95, M * 0.65);
      gr.addColorStop(0, `rgba(${r},${g},${b},${0.08 * brillo})`);
      gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
      x.fillStyle = gr; x.fillRect(0, 0, W, H);
      const s = ahora / 1000;
      x.fillStyle = '#eef1fb';
      for (const e of estrellas) {
        let y = (e.y - desp * e.z * 0.18) % H;
        if (y < 0) y += H;
        const tw = menosMov ? 1 : 0.72 + 0.28 * Math.sin(s * e.tw + e.ph);
        x.globalAlpha = (0.25 + 0.75 * e.z) * tw * (0.5 + 0.5 * brillo);
        x.beginPath(); x.arc(e.x, y, e.rad, 0, 6.2832); x.fill();
      }
      x.globalAlpha = 1;
    }
    function bucle(ahora) {
      if (document.hidden) { corriendo = false; return; }
      requestAnimationFrame(bucle);
      if (ahora - ultimo < 32) return; // ~30 cuadros por segundo alcanza
      ultimo = ahora;
      for (let i = 0; i < 3; i++) col[i] += (obj[i] - col[i]) * 0.08;
      desp += (despObj - desp) * 0.25;
      brillo += (brilloObj - brillo) * 0.1;
      dibujar(ahora);
    }
    function arrancar() {
      if (menosMov) { col = obj.slice(); desp = despObj; brillo = brilloObj; dibujar(performance.now()); return; }
      if (!corriendo) { corriendo = true; requestAnimationFrame(bucle); }
    }
    window.addEventListener('resize', medir);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) arrancar(); });
    medir(); arrancar();
    return {
      color(hex) { obj = hexRgb(hex); arrancar(); },
      desplazar(px) { despObj = px; if (menosMov) arrancar(); },
      brillo(v) { brilloObj = v; arrancar(); }
    };
  })();

  /* =====================================================================
     HOJA inferior (Profundizar, Compartir)
     ===================================================================== */
  const Hoja = (() => {
    const fondo = $('#hoja-fondo');
    const cont = $('#hoja-cont');
    const panel = $('.hoja', fondo);
    const btnCerrar = $('.hoja-cerrar', fondo);
    let foco = null, alCerrar = null, tCierre = 0;
    function abrir(html, cuandoCierre) {
      clearTimeout(tCierre);
      foco = document.activeElement;
      alCerrar = cuandoCierre || null;
      cont.innerHTML = html;
      fondo.hidden = false;
      panel.scrollTop = 0;
      requestAnimationFrame(() => fondo.classList.add('abierto'));
      btnCerrar.focus({ preventScroll: true });
    }
    function cerrar() {
      if (fondo.hidden) return;
      fondo.classList.remove('abierto');
      const fn = alCerrar; alCerrar = null;
      tCierre = setTimeout(() => { fondo.hidden = true; cont.innerHTML = ''; if (fn) fn(); }, menosMov ? 0 : 260);
      if (foco && foco.focus) foco.focus({ preventScroll: true });
    }
    fondo.addEventListener('click', (e) => { if (e.target === fondo) cerrar(); });
    btnCerrar.addEventListener('click', cerrar);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(); });
    return { abrir, cerrar, cont, abierta: () => !fondo.hidden };
  })();

  /* =====================================================================
     HOY: el feed de tarjetas
     ===================================================================== */
  const feed = $('#feed');
  let obs = null;

  function ordenDelDia() {
    const r = azar(semilla('escala-' + hoyISO()));
    const grupos = {};
    for (const t of TARJETAS) (grupos[t.c] = grupos[t.c] || []).push(t);
    const colas = Object.keys(grupos).map((k) => mezclar(grupos[k], r));
    const out = [];
    let ultima = null;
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

  function introHTML() {
    const k = CATS;
    return `
    <article class="card intro" style="--c:#ffd28a" aria-label="Bienvenida">
      <div class="card-in">
        <h2>Escala</h2>
        <ol>
          <li style="--c:${k.ciencia.col}"><i></i>Un dato real.</li>
          <li style="--c:${k.filosofia.col}"><i></i>Lo que significa para vos.</li>
          <li style="--c:${k.avances.col}"><i></i>Algo para hacer hoy.</li>
        </ol>
        <p class="nota">Cada dato tiene su fuente. Si una frase famosa es falsa, te lo decimos.</p>
        <span class="desliza">${ICON.flecha}Deslizá hacia arriba</span>
      </div>
    </article>`;
  }

  function tarjetaHTML(t, i, total, primera) {
    const k = CATS[t.c];
    const guardada = estado.guardadas.includes(t.id);
    const hecha = estado.hechas[t.id] === hoyISO();
    return `
    <article class="card${esCita(t) ? ' cita' : ''}" data-id="${t.id}" style="--c:${k.col}" aria-label="${esc(k.n)}">
      <div class="card-in">
        <div class="meta">${espectro(t.c)}<span class="cat">${k.n}</span><span class="linea">${lineaTxt(t.c)}</span><span class="idx">${i + 1}/${total}</span></div>
        ${primera ? '<p class="del-dia">Tarjeta de hoy</p>' : ''}
        ${t.c === 'verificado' ? `<p class="sello ${t.ver ? 'si' : 'no'}">${t.ver ? 'Sí lo dijo' : 'No lo dijo'}</p>` : ''}
        <h2 class="titulo">${esc(t.t)}</h2>
        ${t.a ? `<p class="autor">${esc(t.a)}</p>` : ''}
        <p class="dato">${esc(t.f)}</p>
        <div class="vos"><span class="lbl">Para vos</span><p>${esc(t.v)}</p></div>
        <div class="hoy-box">
          <div><span class="lbl">Hoy</span><p>${esc(t.h)}</p></div>
          <button class="check" type="button" data-acc="hecho" aria-pressed="${hecha}" aria-label="Lo hice">${ICON.check}</button>
        </div>
      </div>
      <footer class="acciones">
        <p class="fuente">Fuente: ${esc(t.s)}</p>
        <div class="botones">
          <button class="accion" type="button" data-acc="guardar" aria-pressed="${guardada}">${ICON.guardar}<span>${guardada ? 'Guardada' : 'Guardar'}</span></button>
          <button class="accion" type="button" data-acc="compartir">${ICON.compartir}<span>Compartir</span></button>
          <button class="accion" type="button" data-acc="mas">${ICON.libro}<span>Profundizar</span></button>
        </div>
      </footer>
    </article>`;
  }

  function renderFiltros() {
    const items = [['todo', 'Todo', '#ffd28a']].concat(Object.entries(CATS).map(([key, v]) => [key, v.n, v.col]));
    $('#filtros').innerHTML = items
      .map(([key, n, col]) => `<button class="chip" type="button" data-f="${key}" style="--c:${col}" aria-pressed="${filtro === key}">${key === 'todo' ? '' : '<span class="pto" aria-hidden="true"></span>'}${n}</button>`)
      .join('');
  }

  function renderFeed() {
    let lista = ordenDelDia();
    if (filtro !== 'todo') lista = lista.filter((t) => t.c === filtro);
    const conIntro = !estado.vioIntro && filtro === 'todo';
    feed.innerHTML = (conIntro ? introHTML() : '') + lista.map((t, i) => tarjetaHTML(t, i, lista.length, i === 0 && filtro === 'todo')).join('');
    feed.scrollTop = 0;
    Cielo.desplazar(0);
    if (obs) obs.disconnect();
    if ('IntersectionObserver' in window) {
      obs = new IntersectionObserver((entradas) => {
        for (const e of entradas) if (e.isIntersecting) activarTarjeta(e.target);
      }, { root: feed, threshold: 0.6 });
      $$('.card', feed).forEach((c) => obs.observe(c));
    }
    activarTarjeta(feed.firstElementChild);
  }

  function activarTarjeta(card) {
    if (!card) return;
    const t = POR_ID[card.dataset.id];
    Cielo.color(t ? CATS[t.c].col : '#ffd28a');
    if (t && !estado.vioIntro) { estado.vioIntro = true; guardar(); }
  }

  function alternarGuardada(id) {
    const i = estado.guardadas.indexOf(id);
    if (i >= 0) estado.guardadas.splice(i, 1); else estado.guardadas.unshift(id);
    guardar();
    const on = i < 0;
    $$(`[data-id="${id}"] [data-acc="guardar"]`).forEach((b) => {
      b.setAttribute('aria-pressed', on);
      const s = $('span', b); if (s) s.textContent = on ? 'Guardada' : 'Guardar';
    });
    aviso(on ? 'Guardada en tu colección' : 'Quitada de guardados');
    if (vistaActual === 'guardados') Guardados.render();
  }

  function alternarHecho(id) {
    const on = estado.hechas[id] !== hoyISO();
    if (on) estado.hechas[id] = hoyISO(); else delete estado.hechas[id];
    guardar();
    $$(`[data-id="${id}"] [data-acc="hecho"]`).forEach((b) => b.setAttribute('aria-pressed', on));
    if (on) {
      aviso('Hecho. Eso cuenta.');
      try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) { /* nada */ }
    }
  }

  function detalleHTML(t) {
    const k = CATS[t.c];
    const guardada = estado.guardadas.includes(t.id);
    const hecha = estado.hechas[t.id] === hoyISO();
    return `
    <div class="det${esCita(t) ? ' cita' : ''}" data-id="${t.id}" style="--c:${k.col}">
      <div class="meta">${espectro(t.c)}<span class="cat">${k.n}</span><span class="linea">${esc(k.sub)}</span></div>
      ${t.c === 'verificado' ? `<p class="sello ${t.ver ? 'si' : 'no'}">${t.ver ? 'Sí lo dijo' : 'No lo dijo'}</p>` : ''}
      <h3 class="det-t">${esc(t.t)}</h3>
      ${t.a ? `<p class="autor">${esc(t.a)}</p>` : ''}
      <p class="det-f">${esc(t.f)}</p>
      <div class="bloque"><span class="lbl">Profundizar</span><p class="det-d">${esc(t.d)}</p></div>
      <div class="vos"><span class="lbl">Para vos</span><p>${esc(t.v)}</p></div>
      <div class="hoy-box">
        <div><span class="lbl">Hoy</span><p>${esc(t.h)}</p></div>
        <button class="check" type="button" data-acc="hecho" aria-pressed="${hecha}" aria-label="Lo hice">${ICON.check}</button>
      </div>
      <p class="fuente">Fuente: ${esc(t.s)}</p>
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
    if (!t) return;
    if (acc === 'guardar') alternarGuardada(t.id);
    else if (acc === 'hecho') alternarHecho(t.id);
    else if (acc === 'compartir') Compartir.abrir(t);
    else if (acc === 'mas') Hoja.abrir(detalleHTML(t));
  }
  feed.addEventListener('click', manejarAccion);
  Hoja.cont.addEventListener('click', manejarAccion);
  feed.addEventListener('scroll', () => Cielo.desplazar(feed.scrollTop), { passive: true });

  $('#filtros').addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    filtro = b.dataset.f;
    $$('#filtros .chip').forEach((c) => c.setAttribute('aria-pressed', c.dataset.f === filtro));
    renderFeed();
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
      const cat = k.n.toUpperCase();
      x.fillText(cat, M + sw + 28, y);
      x.fillStyle = '#8d96b2';
      x.fillText(lineaTxt(t.c), M + sw + 28 + x.measureText(cat).width + 26, y);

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
      const alto = (t.c === 'verificado' ? 130 : 0) + lTitulo.length * tam * 1.13 + (lAutor.length ? 70 + (lAutor.length - 1) * 44 : 0) + 118 + lVos.length * 62;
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

      // Título o frase
      x.font = fTitulo;
      x.fillStyle = '#eef1fb';
      for (const l of lTitulo) { y += tam * 1.13; x.fillText(l, M, y); }
      if (lAutor.length) {
        y += 70;
        x.font = `500 32px ${mono}`; x.fillStyle = k.col;
        lAutor.forEach((l, i) => { if (i) y += 44; x.fillText(l, M, y); });
      }

      // Para vos
      y += 110;
      x.font = `500 26px ${mono}`; x.fillStyle = '#8d96b2';
      x.fillText('PARA VOS', M, y);
      x.font = `500 44px ${sans}`; x.fillStyle = '#c2c9dc';
      y += 8;
      for (const l of lVos) { y += 62; x.fillText(l, M, y); }

      // Pie
      x.font = `400 25px ${mono}`; x.fillStyle = '#5d6684';
      const fl = partir(x, 'Fuente: ' + t.s, W - 2 * M).slice(0, 3);
      let fy = H - 250 - (fl.length - 1) * 36;
      for (const l of fl) { x.fillText(l, M, fy); fy += 36; }
      x.font = `italic 500 66px ${serif}`; x.fillStyle = '#eef1fb';
      x.fillText('Escala', M, H - 150);
      x.font = `400 25px ${mono}`; x.fillStyle = '#8d96b2';
      x.fillText('Un dato real. Lo que significa para vos. Algo para hacer hoy.', M, H - 102);

      return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('sin imagen'))), 'image/png'));
    }

    function textoDe(t) {
      const cab = esCita(t) ? `«${t.t}»\n${t.a || ''}` : t.t;
      return `${cab}\n\n${t.f}\n\nPara vos: ${t.v}\nHoy: ${t.h}\n\nFuente: ${t.s}\n\nEscala`;
    }

    async function abrir(t) {
      tarjeta = t;
      Hoja.abrir(`
        <div class="compartir" data-id="${t.id}">
          <span class="lbl">Compartir</span>
          <div class="comp-img"><p class="comp-ayuda">Armando la imagen…</p></div>
          <p class="comp-ayuda">Mantené apretada la imagen para guardarla en Fotos o mandarla.</p>
          <div class="botones">
            <button class="accion" type="button" data-acc="share-nativo" hidden>${ICON.compartir}<span>Compartir imagen</span></button>
            <button class="accion" type="button" data-acc="copiar">${ICON.copiar}<span>Copiar texto</span></button>
          </div>
        </div>`, limpiar);
      try {
        const blob = await dibujar(t);
        if (tarjeta !== t) return;
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(blob);
        archivo = new File([blob], `escala-${t.id}.png`, { type: 'image/png' });
        const caja = $('.comp-img', Hoja.cont);
        if (!caja) return;
        caja.innerHTML = `<img src="${url}" alt="Imagen para compartir: ${esc(t.t)}">`;
        const btn = $('[data-acc="share-nativo"]', Hoja.cont);
        try { if (btn && navigator.canShare && navigator.canShare({ files: [archivo] })) btn.hidden = false; } catch (e) { /* sin compartir nativo */ }
      } catch (e) {
        const caja = $('.comp-img', Hoja.cont);
        if (caja) caja.innerHTML = '<p class="comp-ayuda">No se pudo armar la imagen. Podés copiar el texto.</p>';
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
        if (!e || e.name !== 'AbortError') aviso('Mantené apretada la imagen para guardarla');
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
        aviso('Seleccioná el texto y copialo');
      };
      try {
        navigator.clipboard.writeText(txt).then(() => aviso('Texto copiado'), mostrar);
      } catch (e) { mostrar(); }
    }

    return { abrir, nativo, copiar };
  })();

  /* =====================================================================
     ESCALA: zoom desde la longitud de Planck hasta el universo observable
     ===================================================================== */
  const Escala = (() => {
    const cv = $('#escala-cv');
    const x = cv.getContext('2d');
    const OBJ = C.escala.map((o) => Object.assign({}, o, { l: Math.log10(o.s) }));
    const MIN = Math.floor(OBJ[0].l) - 1;
    const MAX = Math.ceil(OBJ[OBJ.length - 1].l) + 1;
    const VOS = OBJ.find((o) => o.n === 'Vos').l;
    const COL = { micro: '#5cc4ff', humano: '#ffb44d', planeta: '#7cefa6', cosmos: '#a790ff' };
    const rango = $('#esc-rango');
    const chips = $('#esc-objs');
    let z = VOS, W = 0, H = 0, dpr = 1, activa = false, pend = false, animId = 0, tour = false, ultimoIdx = -1;

    rango.min = MIN; rango.max = MAX; rango.step = 0.01; rango.value = z;
    chips.innerHTML = OBJ.map((o, i) => `<button class="esc-obj" type="button" data-i="${i}" style="--c:${COL[o.g]}" aria-pressed="false">${esc(o.n)}</button>`).join('');

    function medida(m) {
      const sig = (v) => { const p = v >= 100 ? 0 : v >= 10 ? 1 : 2; return Number(v.toFixed(p)).toLocaleString('es-AR', { maximumFractionDigits: p }); };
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
      if (m >= 1e-6) return `${sig(m * 1e6)} µm`;
      if (m >= 1e-9) return `${sig(m * 1e9)} nm`;
      if (m >= 1e-12) return `${sig(m * 1e12)} pm`;
      if (m >= 1e-15) return `${sig(m * 1e15)} fm`;
      const e = Math.floor(Math.log10(m));
      return `${(m / Math.pow(10, e)).toFixed(1).replace('.', ',')} × 10${sup(e)} m`;
    }

    function medir() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      pedir();
    }
    function pedir() {
      if (pend || !activa) return;
      pend = true;
      requestAnimationFrame(() => { pend = false; dibujar(); });
    }
    function fijar(nz, desdeRango) {
      z = Math.max(MIN, Math.min(MAX, nz));
      if (!desdeRango) rango.value = z;
      hud(); pedir();
    }
    function cercano() {
      let idx = 0, dmin = Infinity;
      OBJ.forEach((o, i) => { const d = Math.abs(o.l - z); if (d < dmin) { dmin = d; idx = i; } });
      return { idx, dmin };
    }

    function dibujar() {
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, W, H);
      const cx = W / 2, cy = H * 0.42, R = Math.min(W, H) * 0.26;
      const lim = Math.hypot(W, H);
      const { idx, dmin } = cercano();
      x.textAlign = 'center';

      // Regla: un anillo punteado por cada potencia de diez
      x.setLineDash([2, 6]);
      x.lineWidth = 1;
      for (let e = Math.ceil(z - 2.4); e <= Math.floor(z + 1.3); e++) {
        const r = R * Math.pow(10, e - z);
        if (r < 8 || r > lim) continue;
        x.strokeStyle = 'rgba(141,150,178,0.16)';
        x.beginPath(); x.arc(cx, cy, r, 0, 6.2832); x.stroke();
        const a = Math.PI * 0.25;
        const lx = cx + r * Math.cos(a), ly = cy + r * Math.sin(a);
        if (lx < W - 30 && ly < H - 260) {
          x.font = '500 10px "IBM Plex Mono", ui-monospace, monospace';
          x.fillStyle = 'rgba(141,150,178,0.55)';
          x.fillText(`10${sup(e)} m`, lx + 18, ly + 4);
        }
      }
      x.setLineDash([]);

      // Objetos
      OBJ.forEach((o, i) => {
        const r = R * Math.pow(10, o.l - z);
        if (r > lim * 1.05) return;
        const col = COL[o.g];
        const act = i === idx && dmin < 0.6;
        const prox = Math.max(0, 1 - Math.abs(o.l - z) / 1.6);
        if (r < 1.5) {
          if (r > 0.01) { x.fillStyle = hexA(col, 0.55); x.beginPath(); x.arc(cx, cy, 1.4, 0, 6.2832); x.fill(); }
          return;
        }
        if (act) {
          const gr = x.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
          gr.addColorStop(0, hexA(col, 0)); gr.addColorStop(1, hexA(col, 0.16));
          x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, r, 0, 6.2832); x.fill();
        }
        x.strokeStyle = hexA(col, 0.2 + 0.7 * prox);
        x.lineWidth = act ? 2 : 1.2;
        x.beginPath(); x.arc(cx, cy, r, 0, 6.2832); x.stroke();
        if (r > 16 && cy - r > 120) {
          x.font = `${act ? 600 : 500} ${act ? 13 : 11}px "IBM Plex Mono", ui-monospace, monospace`;
          x.fillStyle = hexA(col, 0.35 + 0.65 * prox);
          x.fillText(o.n, cx, cy - r - 9);
        }
      });
      x.fillStyle = 'rgba(238,241,251,0.9)';
      x.beginPath(); x.arc(cx, cy, 1.6, 0, 6.2832); x.fill();
    }

    function hud() {
      const e = Math.round(z);
      $('#esc-exp').innerHTML = `10<sup>${e < 0 ? '−' + -e : e}</sup><small>m</small>`;
      const { idx, dmin } = cercano();
      const o = OBJ[idx];
      if (dmin < 0.6) {
        $('#esc-med').innerHTML = supHTML('≈ ' + medida(o.s));
        $('#esc-n').textContent = o.n;
        $('#esc-t').textContent = o.txt;
      } else {
        let prev = OBJ[0], next = OBJ[OBJ.length - 1];
        for (const p of OBJ) { if (p.l <= z) prev = p; }
        for (let i = OBJ.length - 1; i >= 0; i--) { if (OBJ[i].l >= z) next = OBJ[i]; }
        const salto = next.l - prev.l;
        $('#esc-med').innerHTML = supHTML('Escala: ' + medida(Math.pow(10, z)));
        $('#esc-n').textContent = `Entre «${prev.n}» y «${next.n}»`;
        if (prev === OBJ[0] && salto > 8) {
          $('#esc-t').textContent = 'Los aceleradores más potentes exploran hasta unos 10⁻¹⁹ m. Más abajo, nadie sabe qué hay.';
        } else {
          const veces = Math.pow(10, salto);
          const v = veces >= 1000 ? fmt(Number(veces.toPrecision(2))) : fmt(Math.round(veces));
          $('#esc-t').textContent = `De uno a otro, el tamaño se multiplica unas ${v} veces.`;
        }
      }
      const marcado = dmin < 0.6 ? idx : -1;
      if (marcado !== ultimoIdx) {
        $$('.esc-obj', chips).forEach((b, i) => b.setAttribute('aria-pressed', i === marcado));
        if (marcado >= 0) {
          const b = chips.children[marcado];
          const destino = b.offsetLeft - (chips.clientWidth - b.offsetWidth) / 2;
          try { chips.scrollTo({ left: destino, behavior: menosMov ? 'auto' : 'smooth' }); } catch (err) { chips.scrollLeft = destino; }
        }
        ultimoIdx = marcado;
      }
    }

    function parar() {
      animId++;
      if (tour) { tour = false; $('#esc-tour').textContent = 'Recorrer todo'; }
    }
    function irA(destino, ms, esTour) {
      const id = ++animId;
      const desde = z;
      const dur = menosMov ? 0 : ms || Math.min(2600, 500 + Math.abs(destino - desde) * 130);
      if (!dur) { fijar(destino); return; }
      const t0 = performance.now();
      const paso = (ahora) => {
        if (id !== animId) return;
        const k = Math.min(1, (ahora - t0) / dur);
        const ez = esTour ? k * k * (3 - 2 * k) : k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        fijar(desde + (destino - desde) * ez);
        if (k < 1) requestAnimationFrame(paso);
        else if (esTour) { tour = false; $('#esc-tour').textContent = 'Recorrer todo'; }
      };
      requestAnimationFrame(paso);
    }

    // Gestos: un dedo arrastra, dos dedos pellizcan
    const ptrs = new Map();
    let distPrev = 0;
    const distancia = () => { const [a, b] = Array.from(ptrs.values()); return Math.hypot(a.x - b.x, a.y - b.y); };
    cv.addEventListener('pointerdown', (e) => {
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      parar();
      distPrev = ptrs.size === 2 ? distancia() : 0;
    });
    cv.addEventListener('pointermove', (e) => {
      const p = ptrs.get(e.pointerId);
      if (!p) return;
      const dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (ptrs.size === 1) fijar(z - dy * 0.012);
      else if (ptrs.size === 2) {
        const d = distancia();
        if (distPrev > 0 && d > 0) fijar(z - Math.log10(d / distPrev));
        distPrev = d;
      }
    });
    const soltar = (e) => { ptrs.delete(e.pointerId); distPrev = ptrs.size === 2 ? distancia() : 0; };
    cv.addEventListener('pointerup', soltar);
    cv.addEventListener('pointercancel', soltar);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); parar(); fijar(z + e.deltaY * 0.004); }, { passive: false });

    rango.addEventListener('input', () => { parar(); fijar(Number(rango.value), true); });
    chips.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (b) { parar(); irA(OBJ[Number(b.dataset.i)].l); }
    });
    $('#esc-vos').addEventListener('click', () => { parar(); irA(VOS); });
    $('#esc-tour').addEventListener('click', () => {
      if (tour) { parar(); return; }
      parar();
      tour = true;
      $('#esc-tour').textContent = 'Pausar';
      fijar(OBJ[1].l - 0.5);
      irA(OBJ[OBJ.length - 1].l, menosMov ? 0 : 36000, true);
    });
    window.addEventListener('resize', () => { if (activa) medir(); });

    return {
      activar() { activa = true; cv.hidden = false; medir(); hud(); },
      pausar() { activa = false; cv.hidden = true; parar(); }
    };
  })();

  /* =====================================================================
     SEMANAS: tu vida en una grilla de semanas
     ===================================================================== */
  const Semanas = (() => {
    const nac = $('#nac'), anios = $('#anios'), out = $('#anios-out'), cv = $('#sem-cv');
    const x = cv.getContext('2d');
    nac.max = hoyISO(); nac.min = '1900-01-01';
    nac.addEventListener('change', () => {
      if (nac.value && deISO(nac.value) <= new Date()) {
        estado.nacimiento = nac.value; guardar();
      } else if (!nac.value) {
        estado.nacimiento = ''; guardar();
      }
      render();
    });
    anios.addEventListener('input', () => { estado.anios = Number(anios.value); guardar(); render(); });
    window.addEventListener('resize', () => { if (vistaActual === 'semanas') render(); });

    function render() {
      if (document.activeElement !== nac) nac.value = estado.nacimiento || '';
      anios.value = estado.anios; out.textContent = estado.anios;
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

      $('#sem-stats').innerHTML = [
        [fmt(vividas), 'semanas vividas'],
        [fmt(quedan), `por delante si llegás a los ${estado.anios}`],
        [`${Math.round(pct)}%`, 'del camino']
      ].map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join('');

      $('#sem-extra').textContent = edad >= estado.anios
        ? `Ya pasaste los ${estado.anios}. Cada semana de acá en adelante es un regalo.`
        : `Eso es más o menos ${fmt(estado.anios - edad)} veranos y ${fmt(quedan)} fines de semana. No es para asustarte: es para que elijas.`;

      dibujarGrilla(idx, estado.anios);
    }

    function dibujarGrilla(idx, filas) {
      const ancho = cv.parentElement.clientWidth || 320;
      const etiqueta = 24, cols = 52;
      const paso = (ancho - etiqueta) / cols;
      const gap = paso > 8 ? 1.6 : 1;
      const lado = Math.max(1, paso - gap);
      const alto = Math.ceil(filas * paso);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(ancho * dpr); cv.height = Math.round(alto * dpr);
      cv.style.height = alto + 'px';
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, ancho, alto);
      x.font = '500 9px "IBM Plex Mono", ui-monospace, monospace';
      x.textBaseline = 'top';
      for (let f = 0; f < filas; f++) {
        const py = f * paso;
        if (f % 10 === 0) { x.fillStyle = 'rgba(141,150,178,0.8)'; x.fillText(String(f), 0, py - 1); }
        for (let c = 0; c < cols; c++) {
          const i = f * cols + c;
          const px = etiqueta + c * paso;
          if (i < idx) x.fillStyle = 'rgba(238,241,251,0.82)';
          else if (i === idx) {
            x.save(); x.shadowColor = '#ffd28a'; x.shadowBlur = 8; x.fillStyle = '#ffd28a';
            x.fillRect(px - 0.5, py - 0.5, lado + 1, lado + 1); x.restore();
            continue;
          } else x.fillStyle = 'rgba(141,150,178,0.18)';
          x.fillRect(px, py, lado, lado);
        }
      }
    }
    return { render };
  })();

  /* =====================================================================
     DIARIO: una pregunta por día
     ===================================================================== */
  const Diario = (() => {
    const P = C.preguntas;
    const ta = $('#respuesta');
    let confirmar = null, tConf = 0;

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

    function render() {
      $('#diario-fecha').textContent = `Pregunta de hoy · ${fechaLarga(new Date())}`;
      const q = preguntaHoy();
      $('#pregunta').textContent = q;
      const ent = estado.diario.find((e) => e.fecha === hoyISO());
      if (document.activeElement !== ta) ta.value = ent && ent.q === q ? ent.a : '';
      const n = racha();
      $('#racha').innerHTML = n > 0
        ? `Racha: <b>${n} ${n === 1 ? 'día' : 'días'}</b> seguidos respondiendo · ${estado.diario.length} en total`
        : 'Respondé hoy y empezá tu racha.';
      const lista = estado.diario.slice().sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
      $('#entradas').innerHTML = lista.length
        ? lista.map((e) => `
          <article class="entrada">
            <span class="lbl">${esc(fechaLarga(deISO(e.fecha)))}</span>
            <p class="e-q">${esc(e.q)}</p>
            <p class="e-a">${esc(e.a)}</p>
            <button class="mini" type="button" data-borrar="${e.fecha}">Borrar</button>
          </article>`).join('')
        : '<p class="vacio">Tus respuestas van a quedar acá, con su fecha. Con el tiempo se arma tu diario.</p>';
    }

    $('#guardar-resp').addEventListener('click', () => {
      const a = ta.value.trim();
      if (!a) { aviso('Escribí aunque sea una línea'); ta.focus(); return; }
      const f = hoyISO();
      estado.diario = estado.diario.filter((e) => e.fecha !== f);
      estado.diario.push({ fecha: f, q: preguntaHoy(), a });
      guardar();
      ta.blur();
      render();
      aviso('Respuesta guardada');
    });
    $('#otra-preg').addEventListener('click', () => {
      estado.pregunta = { fecha: hoyISO(), i: (indiceHoy() + 1) % P.length };
      guardar();
      ta.value = '';
      render();
    });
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
      estado.diario = estado.diario.filter((x) => x.fecha !== b.dataset.borrar);
      guardar(); render(); aviso('Respuesta borrada');
    });
    return { render };
  })();

  /* =====================================================================
     GUARDADOS
     ===================================================================== */
  const Guardados = (() => {
    const lista = $('#guard-lista');
    function render() {
      const ids = estado.guardadas.filter((id) => POR_ID[id]);
      const hechas = Object.keys(estado.hechas).filter((id) => POR_ID[id]).length;
      $('#guard-resumen').textContent = ids.length
        ? `${ids.length} ${ids.length === 1 ? 'tarjeta guardada' : 'tarjetas guardadas'} · ${hechas} ${hechas === 1 ? 'acción de «Hoy» hecha' : 'acciones de «Hoy» hechas'}`
        : 'Tocá Guardar en una tarjeta y va a quedar acá para releerla cuando la necesites.';
      lista.innerHTML = ids.map((id) => {
        const t = POR_ID[id], k = CATS[t.c];
        return `
          <button class="guard${esCita(t) ? ' cita' : ''}" type="button" data-id="${t.id}" style="--c:${k.col}">
            <span class="meta">${espectro(t.c)}<span class="cat">${k.n}</span></span>
            <span class="g-t">${esCita(t) ? '«' + esc(t.t) + '»' : esc(t.t)}</span>
            ${t.a ? `<span class="autor">${esc(t.a)}</span>` : ''}
          </button>`;
      }).join('');
    }
    lista.addEventListener('click', (e) => {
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
    const FASES = [['Inhalá', 4000, 1], ['Sostené', 4000, 1], ['Exhalá', 6000, 0.55]];
    let timer = 0, foco = null;

    function abrir() {
      foco = document.activeElement;
      el.hidden = false;
      $('#persp-txt').value = '';
      ir(0);
    }
    function cerrar() {
      clearTimeout(timer);
      el.hidden = true;
      if (foco && foco.focus) foco.focus({ preventScroll: true });
    }
    function ir(n) {
      clearTimeout(timer);
      $$('.paso', el).forEach((p) => { p.hidden = Number(p.dataset.paso) !== n; });
      $('#persp-prog').textContent = `Paso ${n + 1} de 4`;
      if (n === 0) respirar();
      if (n === 3) {
        const t = $('#persp-txt').value.trim();
        $('#persp-final').textContent = t ? `Tu próxima acción: ${t}. Lo demás, soltalo un rato.` : 'Hacé lo que depende de vos. Lo demás, soltalo un rato.';
      }
      const btn = $(`.paso[data-paso="${n}"] button`, el);
      if (btn) btn.focus({ preventScroll: true });
    }
    function respirar() {
      const circ = $('.circ', el), txt = $('.resp-txt', el), cuenta = $('#resp-cuenta'), sig = $('#resp-sig');
      let ciclo = 0, f = 0;
      sig.textContent = 'Saltar';
      circ.style.transitionDuration = '0ms';
      circ.style.transform = 'scale(0.55)';
      const fase = () => {
        if (ciclo >= 3) {
          txt.textContent = 'Bien';
          cuenta.textContent = 'Tres respiraciones hechas';
          circ.style.transitionDuration = '1500ms';
          circ.style.transform = 'scale(0.78)';
          sig.textContent = 'Seguir';
          return;
        }
        const [t, ms, escala] = FASES[f];
        txt.textContent = t;
        cuenta.textContent = `Respiración ${ciclo + 1} de 3`;
        circ.style.transitionDuration = ms + 'ms';
        circ.style.transform = `scale(${escala})`;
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
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el.hidden) cerrar(); });
    $('#abrir-persp').addEventListener('click', abrir);
    return { abrir };
  })();

  /* =====================================================================
     NAVEGACIÓN entre pestañas (#hoy, #escala, #semanas, #diario, #guardados)
     ===================================================================== */
  const VISTAS = ['hoy', 'escala', 'semanas', 'diario', 'guardados'];
  let vistaActual = null;
  function mostrar(v) {
    if (!VISTAS.includes(v)) v = 'hoy';
    if (v === vistaActual) return;
    vistaActual = v;
    Hoja.cerrar();
    VISTAS.forEach((n) => { $('#v-' + n).hidden = n !== v; });
    $$('.tab').forEach((b) => b.setAttribute('aria-current', b.dataset.v === v ? 'page' : 'false'));
    if (v === 'escala') Escala.activar(); else Escala.pausar();
    if (v === 'semanas') Semanas.render();
    if (v === 'diario') Diario.render();
    if (v === 'guardados') Guardados.render();
    Cielo.brillo(v === 'hoy' ? 1 : v === 'escala' ? 0.45 : 0.7);
  }
  $$('.tab').forEach((b) => b.addEventListener('click', () => {
    const v = b.dataset.v;
    if (location.hash === '#' + v) mostrar(v);
    else { try { location.hash = v; } catch (e) { mostrar(v); } }
    if (v === vistaActual && v === 'hoy' && feed.scrollTop > 0) feed.scrollTo({ top: 0, behavior: menosMov ? 'auto' : 'smooth' });
  }));
  window.addEventListener('hashchange', () => mostrar(location.hash.slice(1)));

  /* ---------- Arranque ---------- */
  $('#fecha').textContent = fechaLarga(new Date());
  renderFiltros();
  renderFeed();
  mostrar(location.hash.slice(1) || 'hoy');

  // Funciona sin internet cuando está instalada (no aplica dentro de un visor)
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !enMarco) {
    try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* nada */ }
  }
})();
