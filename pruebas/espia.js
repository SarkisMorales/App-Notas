// Mide la primera persona dentro de Safari, apagando de a una parte
(() => {
  const d = (q, x) => fetch('/dice', { method: 'POST', body: JSON.stringify([q, x]) });
  addEventListener('error', (e) => d('ERROR', e.message + ' ' + e.filename + ':' + e.lineno));
  addEventListener('unhandledrejection', (e) => d('ERROR', 'promesa ' + ((e.reason && e.reason.stack) || e.reason)));
  const q = new URLSearchParams(location.search), esp = (ms) => new Promise((r) => setTimeout(r, ms));
  localStorage.setItem('fortines-graficos', q.get('g') || 'auto'); localStorage.removeItem('fortines-tope3d');
  (async () => {
    const t0 = performance.now();
    while (!(window.__juego && __juego.primera && __juego.primera.B.t > 0.2)) { await esp(100); if (performance.now() - t0 > 200000) return d('fin', 'no arrancó: ' + (window.__juego && __juego.pantalla)); }
    d('entrada', Math.round(performance.now() - t0) + ' ms hasta pelear, mapa ' + __juego.primera.mundo.esc.id);
    const F = __juego.primera, W = F.mundo, B = F.B, R = W.r, H = F.dom.hud;
    F.vigilar = () => {}; if (q.get('dpr')) { W.dpr = +q.get('dpr'); W.medir(); } F.op.ia = null; F.op.rival = null;
    const ids = ['escudero', 'honderos', 'mole', 'ratas', 'motochorros', 'tanque', 'abejas', 'bondi'];
    for (let j = 0; j < 14; j++) B.crearUnidad(j & 1, ids[(j >> 1) % 8], 3, 2 + ((j * 5) % 14), (j & 1) ? 6 + j % 8 : 18 + j % 9, 0);
    const vivos = () => { for (const e of B.ents) e.hp = e.hpMax = 1e6; B.restante = 170; B.t = Math.min(B.t, 100); };
    const st = document.createElement('style'); document.head.appendChild(st);
    const T = {}; const envolver = (o, n, k) => { const f = o[n].bind(o); o[n] = (...a) => { const t = performance.now(); const r = f(...a); T[k] = (T[k] || 0) + performance.now() - t; return r; }; };
    envolver(W, 'dibujar', 'd3'); envolver(R, 'render', 'render'); envolver(F, 'pintarHud', 'hud'); envolver(F, 'domHud', 'dom'); envolver(B, 'paso', 'motor');
    const render = R.render, hud = F.pintarHud, dom = F.domHud, dpr = W.dpr;
    const nada = () => {};
    const P = {
      base: [nada, nada],
      sinHud: [() => { F.pintarHud = nada; H.style.display = 'none'; if (F.dom.mapa) F.dom.mapa.style.visibility = 'hidden'; }, () => { F.pintarHud = hud; H.style.display = ''; if (F.dom.mapa) F.dom.mapa.style.visibility = ''; }],
      sinAnim: [() => { st.textContent = '#fps *, #fps *::before, #fps *::after { animation: none !important; transition: none !important }'; }, () => { st.textContent = ''; }],
      sinDom: [() => { st.textContent = '.fps-abajo,.fps-botones,.fps-arriba{display:none!important}'; }, () => { st.textContent = ''; }],
      sin3d: [() => { R.render = nada; }, () => { R.render = render; }],
      solo3d: [() => { F.pintarHud = F.domHud = nada; st.textContent = '#fps > *:not(.fps-gl){display:none!important}'; }, () => { F.pintarHud = hud; F.domHud = dom; st.textContent = ''; }],
      sinUnidades: [() => { W.gUn.visible = false; }, () => { W.gUn.visible = true; }],
      sinEscenario: [() => { W.esc.g.visible = false; }, () => { W.esc.g.visible = true; }],
      dpr1: [() => { W.dpr = 1; W.medir(); }, () => { W.dpr = dpr; W.medir(); }],
      dprMini: [() => { W.dpr = 0.2; W.medir(); }, () => { W.dpr = dpr; W.medir(); }],
    };
    if (q.get('solo')) for (const k of Object.keys(P)) if (!q.get('solo').split(',').includes(k)) delete P[k];
    await esp(1500);
    const res = {};
    for (let v = 0; v < +(q.get('vueltas') || 5); v++) for (const k of Object.keys(P)) {
      vivos(); P[k][0](); await esp(250);
      for (const x in T) T[x] = 0;
      let n = 0; const c = [], a = performance.now(); let u = a;
      await new Promise((r) => { const f = () => { const h = performance.now(); if (n) c.push(h - u); u = h; n++; h - a < 1100 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); });
      c.sort((x, y) => x - y);
      (res[k] = res[k] || []).push([+(c.reduce((x, y) => x + y, 0) / c.length).toFixed(1), Object.keys(T).map((x) => x + ' ' + (T[x] / n).toFixed(1)).join(' ')]);
      P[k][1]();
      if (v === 0) d('van', k + ' ' + res[k][0].join(' | '));
    }
    const armar = () => { const o = {}; for (const k in res) { const s = res[k].slice().sort((x, y) => x[0] - y[0]); o[k] = 'ms medio ' + s[s.length >> 1][0] + ' (' + s.map((x) => x[0]).join('/') + ')' + ' | ' + s[s.length >> 1][1]; } return o; }; const o = armar();
    o.def = dpr + ' ' + R.domElement.width + 'x' + R.domElement.height; o.dibujos = R.info.render.calls + ' ' + R.info.render.triangles;
    d('fin', o);
  })();
})();
