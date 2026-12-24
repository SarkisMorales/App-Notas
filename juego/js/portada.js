// La portada: el atardecer antes de la batalla. Dos fuertes, el río en el medio, los personajes en primer plano
// y el logo de oro cayendo letra por letra. Todo dibujado en un lienzo a pantalla completa.
import { definicion } from './app.js';
import { dibujarSprite, torreLateral, EQUIPOS } from './dibujo.js';
import { Chispas } from './escenas.js';

const TAU = Math.PI * 2;
const azar = (a, b) => a + Math.random() * (b - a);
const suave = (p) => p * p * (3 - 2 * p);
const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const salida = (p) => 1 - Math.pow(1 - p, 3);
// rebote: pasa de largo y vuelve
const rebote = (p) => { const c = 1.9; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };

function hoja(w, h, fn) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); fn(c.getContext('2d')); return c; }

// Cordillera o lomas: una silueta con facetas de luz
function sierra(x, w, base, alto, n, sem, luz, sombra, nieve) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const r = Math.abs(Math.sin(i * 12.9898 + sem) * 43758.5453) % 1;
    pts.push([(i / n) * w, base - alto * (i % 2 ? 0.55 + r * 0.45 : 0.12 + r * 0.25)]);
  }
  x.fillStyle = sombra; x.beginPath(); x.moveTo(0, base + 400);
  for (const [a, b] of pts) x.lineTo(a, b);
  x.lineTo(w, base + 400); x.closePath(); x.fill();
  for (let i = 1; i < n; i += 2) { // cara iluminada, hacia el sol del medio
    const [px, py] = pts[i], d = px < w / 2 ? 1 : -1, [vx, vy] = pts[i + d];
    x.fillStyle = luz; x.beginPath(); x.moveTo(px, py); x.lineTo(vx, vy); x.lineTo(vx - d * (vx - px) * d * 0.45, base + 30); x.lineTo(px + (vx - px) * 0.1, base * 0.5 + py * 0.5); x.closePath(); x.fill();
    if (nieve) {
      const q = 0.26, [ox, oy] = pts[i - d];
      x.fillStyle = nieve; x.beginPath(); x.moveTo(px, py);
      x.lineTo(px + (vx - px) * q, py + (vy - py) * q); x.lineTo(px + (vx - px) * 0.1, py + (vy - py) * 0.17); x.lineTo(px, py + (vy - py) * 0.3); x.lineTo(px + (ox - px) * 0.1, py + (oy - py) * 0.16); x.lineTo(px + (ox - px) * q, py + (oy - py) * q);
      x.closePath(); x.fill();
    }
  }
}

// [carta, equipo, x, y, escala, mira, vuela]. x: -1 a 1 (ancho) · y: 0 es la línea del piso
const ELENCO = [
  ['condor', 1, 0.52, -1.42, 1.15, -1, 1], ['buho', 0, -0.62, -1.16, 1.05, 1, 1],
  ['hechicera', 0, -0.74, -0.18, 1.12, 1, 0], ['carpincho', 1, 0.72, -0.16, 1.2, -1, 0],
  ['mole', 0, 0, -0.24, 1.62, 1, 0],
  ['ratas', 1, 0.86, 0.26, 0.98, -1, 0], ['honderos', 0, -0.86, 0.24, 1.0, 1, 0],
  ['gauchos', 1, 0.42, 0.16, 1.32, -1, 0], ['escudero', 0, -0.4, 0.18, 1.5, 1, 0],
];

export function portadaViva(cv, { alCaerLogo = null, alLetra = null } = {}) {
  const ctx = cv.getContext('2d');
  const fx = new Chispas(), humo = new Chispas();
  let vivo = true, antes = performance.now(), t0 = antes, saliendo = 0, F = null, tamAnt = '', brasa = 0, golpeT = -9;
  const actores = ELENCO.map(([id, eq, x, y, k, mira, vuela], i) => ({ id, eq, x, y, k, mira, vuela, fase: i * 1.37, periodo: 3.1 + ((i * 7) % 5) * 0.5, llega: 0.25 + i * 0.07, choque: 0 }));

  // Todo lo que no se mueve se dibuja una sola vez por tamaño de pantalla
  function armar(W, H, d) {
    const hz = H * 0.545, anc = Math.min(W, H * (W > H ? 0.66 : 0.78)), f = { W, H, d, hz, anc };
    const S = (w, h, fn) => hoja(w * d, h * d, (x) => { x.scale(d, d); fn(x); });
    f.cielo = S(W, H, (x) => {
      const g = x.createLinearGradient(0, 0, 0, hz + 10);
      [[0, '#120b3a'], [0.28, '#35196e'], [0.55, '#8a2c86'], [0.76, '#e2506a'], [0.9, '#ff9450'], [1, '#ffd98a']].forEach(([a, c]) => g.addColorStop(a, c));
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      const s = x.createRadialGradient(W / 2, hz - 12, 10, W / 2, hz - 12, anc * 0.75);
      s.addColorStop(0, 'rgba(255,246,196,1)'); s.addColorStop(0.16, 'rgba(255,226,130,.95)'); s.addColorStop(0.19, 'rgba(255,190,90,.55)'); s.addColorStop(1, 'rgba(255,120,80,0)');
      x.fillStyle = s; x.fillRect(0, 0, W, H);
    });
    f.nubes = [0, 1, 2].map((n) => S(anc * 0.9, 74, (x) => {
      for (let i = 0; i < 11; i++) {
        const cx = anc * 0.9 * (0.12 + 0.076 * i), r = (12 + Math.abs(Math.sin(i * 2.3 + n * 4)) * 17) * Math.sin(((i + 1) / 12) * Math.PI);
        const g = x.createLinearGradient(0, 40 - r, 0, 48); g.addColorStop(0, 'rgba(120,50,130,.75)'); g.addColorStop(1, 'rgba(255,160,110,.85)');
        x.fillStyle = g; x.beginPath(); x.ellipse(cx, 44 - r * 0.45, r * 1.7, r * 0.8, 0, 0, TAU); x.fill();
      }
    }));
    f.andes = S(W * 1.16, H, (x) => { sierra(x, W * 1.16, hz + 14, H * 0.155, 12, 3, '#a8447e', '#6a2a70', '#ffd2b8'); });
    f.lomas = S(W * 1.24, H, (x) => {
      sierra(x, W * 1.24, hz + 26, H * 0.07, 9, 8, '#5a2466', '#3c1a56');
      const g = x.createLinearGradient(0, hz, 0, H); g.addColorStop(0, '#4c2358'); g.addColorStop(0.3, '#2f2a50'); g.addColorStop(1, '#151238');
      x.fillStyle = g; x.beginPath(); x.moveTo(0, H); x.lineTo(0, hz + 14);
      for (let i = 0; i <= 20; i++) x.lineTo((i / 20) * W * 1.24, hz + 20 + Math.sin(i * 1.3) * 5);
      x.lineTo(W * 1.24, H); x.closePath(); x.fill();
    });
    // la loma de adelante, con pasto a contraluz
    const pisoY = H * 0.795; f.pisoY = pisoY;
    f.piso = S(W, H - pisoY + 90, (x) => {
      const y0 = 60, g = x.createLinearGradient(0, y0 - 30, 0, y0 + H * 0.2);
      g.addColorStop(0, '#e8a24a'); g.addColorStop(0.07, '#6f8a3a'); g.addColorStop(0.3, '#2f5a3c'); g.addColorStop(1, '#0c1436');
      x.fillStyle = g; x.beginPath(); x.moveTo(-10, H); x.lineTo(-10, y0 + 4);
      x.quadraticCurveTo(W * 0.25, y0 - 34, W * 0.5, y0 - 26); x.quadraticCurveTo(W * 0.78, y0 - 34, W + 10, y0 + 6); x.lineTo(W + 10, H); x.closePath(); x.fill();
      for (let i = 0; i < W / 3; i++) {
        const px = i * 3 + Math.sin(i * 9.7) * 3, py = y0 - 22 + Math.pow(Math.abs(px / W - 0.5) * 2, 2) * 24 + Math.abs(Math.sin(i * 3.1)) * 7, al = 5 + Math.abs(Math.sin(i * 7.3)) * 9;
        x.strokeStyle = i % 3 ? '#7f9a42' : '#ffc266'; x.lineWidth = 1.7; x.beginPath(); x.moveTo(px, py + 4); x.quadraticCurveTo(px + 1, py - al * 0.5, px + Math.sin(i) * 5, py - al); x.stroke();
      }
    });
    f.vela = S(W, H, (x) => {
      let g = x.createLinearGradient(0, H * 0.72, 0, H); g.addColorStop(0, 'rgba(8,8,32,0)'); g.addColorStop(0.55, 'rgba(8,8,32,.72)'); g.addColorStop(1, 'rgba(8,8,32,.96)');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      g = x.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.42, W / 2, H * 0.48, Math.max(W, H) * 0.68); g.addColorStop(0, 'rgba(8,4,30,0)'); g.addColorStop(1, 'rgba(8,4,30,.68)');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
    });
    armarLogo(f, S);
    return f;
  }

  function armarLogo(f, S) {
    const pal = 'FORTINES', T = Math.min(f.W * 0.232, f.H * 0.135, 150);
    f.T = T;
    const m = document.createElement('canvas').getContext('2d'); m.font = `${T}px Lilita`;
    const anchos = [...pal].map((c) => m.measureText(c).width), total = anchos.reduce((a, b) => a + b, 0) - (pal.length - 1) * T * 0.015;
    const k = Math.min(1, (f.W * 0.93) / total); f.kLogo = k;
    let px = -total / 2; const alto = T * 1.6;
    f.letras = [...pal].map((c, i) => {
      const w = anchos[i] + T * 0.4, cx = px + anchos[i] / 2; px += anchos[i] - T * 0.015;
      const arco = -Math.pow(cx / (total / 2), 2) * -T * 0.12; // apenas arqueado
      const lz = S(w * k, alto * k, (x) => {
        x.scale(k, k); x.font = `${T}px Lilita`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
        const ox = w / 2, oy = alto * 0.46;
        // cuerpo grueso hacia abajo: tinta y canto de bronce
        x.strokeStyle = '#160a2c'; x.lineWidth = T * 0.2;
        for (let e = T * 0.14; e >= 0; e -= 2) x.strokeText(c, ox, oy + e);
        x.strokeStyle = '#8a3f0e'; x.lineWidth = T * 0.075;
        for (let e = T * 0.095; e >= 0; e -= 1.5) x.strokeText(c, ox, oy + e);
        x.strokeStyle = '#ffe9a0'; x.lineWidth = T * 0.07; x.strokeText(c, ox, oy);
        const g = x.createLinearGradient(0, oy - T * 0.38, 0, oy + T * 0.36);
        [[0, '#fffbe0'], [0.3, '#ffe04a'], [0.5, '#ffb81c'], [0.52, '#f08a0c'], [0.78, '#ffc02e'], [1, '#ffef9a']].forEach(([a, q]) => g.addColorStop(a, q));
        x.fillStyle = g; x.fillText(c, ox, oy);
      });
      const cara = S(w * k, alto * k, (x) => { x.scale(k, k); x.font = `${T}px Lilita`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(c, w / 2, alto * 0.46); });
      return { lz, cara, x: cx * k, y: arco * k, w: w * k, h: alto * k };
    });
    f.anLogo = total * k; f.TL = T * k;
    // cinta "Duelo de Torres"
    const t2 = Math.max(17, f.TL * 0.33), cw = f.anLogo * 0.72, ch = t2 * 2.7;
    f.cinta = S(cw + t2 * 4, ch, (x) => {
      const mx = (cw + t2 * 4) / 2, w = cw, h = t2 * 1.62, y = t2 * 0.4;
      x.lineJoin = 'round'; x.strokeStyle = '#160a2c'; x.lineWidth = 5;
      for (const s of [-1, 1]) {
        x.fillStyle = '#8f1530'; x.beginPath(); x.moveTo(mx + s * (w / 2 - 14), y + t2 * 0.42); x.lineTo(mx + s * (w / 2 + t2 * 1.5), y + t2 * 0.42); x.lineTo(mx + s * (w / 2 + t2 * 0.9), y + t2 * 0.42 + h / 2); x.lineTo(mx + s * (w / 2 + t2 * 1.5), y + t2 * 0.42 + h); x.lineTo(mx + s * (w / 2 - 14), y + t2 * 0.42 + h); x.closePath(); x.stroke(); x.fill();
        x.fillStyle = '#4c0a20'; x.beginPath(); x.moveTo(mx + s * (w / 2 - 14), y + h); x.lineTo(mx + s * w / 2, y + h - 1); x.lineTo(mx + s * (w / 2 - 14), y + h + t2 * 0.42); x.closePath(); x.fill();
      }
      const g = x.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#ff6b6e'); g.addColorStop(0.5, '#e22f45'); g.addColorStop(1, '#b01736');
      x.fillStyle = g; x.beginPath(); x.moveTo(mx - w / 2, y); x.quadraticCurveTo(mx, y - 5, mx + w / 2, y); x.lineTo(mx + w / 2, y + h); x.quadraticCurveTo(mx, y + h - 5, mx - w / 2, y + h); x.closePath(); x.stroke(); x.fill();
      x.strokeStyle = 'rgba(255,220,150,.75)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(mx - w / 2 + 7, y + 5); x.quadraticCurveTo(mx, y, mx + w / 2 - 7, y + 5); x.moveTo(mx - w / 2 + 7, y + h - 5); x.quadraticCurveTo(mx, y + h - 10, mx + w / 2 - 7, y + h - 5); x.stroke();
      x.font = `${t2}px Lilita`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeStyle = '#4c0a20'; x.lineWidth = t2 * 0.22;
      const txt = 'DUELO DE TORRES'; if ('letterSpacing' in x) x.letterSpacing = `${t2 * 0.05}px`;
      x.strokeText(txt, mx, y + h * 0.5 + 1); x.fillStyle = '#fff6dc'; x.fillText(txt, mx, y + h * 0.5);
    });
  }

  function resp(x, y, r, c, a) { if (a <= 0.01) return; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = Math.min(1, a); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  const put = (c, x, y, d) => ctx.drawImage(c, x, y, c.width / d, c.height / d);

  const paso = (ahora) => {
    if (!vivo || !cv.isConnected || cv.offsetParent === null) { vivo = false; return; }
    requestAnimationFrame(paso);
    const dt = Math.max(0, Math.min(0.05, (ahora - antes) / 1000)); antes = ahora;
    const W = cv.clientWidth, H = cv.clientHeight, d = definicion(), clave = `${W}x${H}`;
    if (!W || !H) return;
    if (clave !== tamAnt) { tamAnt = clave; cv.width = Math.round(W * d); cv.height = Math.round(H * d); const fr = !F; F = armar(W, H, d); if (fr) { t0 = performance.now(); antes = t0; return; } }
    const f = F, t = Math.max(0, (ahora - t0) / 1000), hz = f.hz, anc = f.anc;
    ctx.setTransform(d, 0, 0, d, 0, 0);

    // cámara: se acerca al empezar, se mece apenas y se zambulle al salir
    const intro = 1 - salida(lim(t / 1.7)), va = saliendo ? lim((ahora - saliendo) / 420) : 0;
    const zoom = 1 + intro * 0.16 + va * va * 0.7, sway = Math.sin(t * 0.22) * W * 0.018;
    const temb = Math.max(0, 1 - (t - golpeT) / 0.35) * 6;
    ctx.save();
    ctx.translate(W / 2 + (temb ? Math.sin(t * 90) * temb : 0), H * 0.62 + (temb ? Math.cos(t * 77) * temb : 0)); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H * 0.62);

    put(f.cielo, 0, 0, d);
    // estrellas
    for (let i = 0; i < 34; i++) { const r = (i * 0.6180339) % 1, q = (i * 0.7548776) % 1; ctx.globalAlpha = (0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + r) + i))) * (1 - q * 0.9); ctx.fillStyle = '#fff4dc'; ctx.fillRect(r * W, q * hz * 0.6, 1.6 + r, 1.6 + r); }
    ctx.globalAlpha = 1;
    // rayos del sol que giran
    ctx.save(); ctx.translate(W / 2, hz - 10); ctx.rotate(t * 0.035); ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createRadialGradient(0, 0, 20, 0, 0, H * 0.6); gr.addColorStop(0, 'rgba(255,214,130,.30)'); gr.addColorStop(1, 'rgba(255,120,90,0)');
    ctx.fillStyle = gr; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; ctx.moveTo(0, 0); ctx.arc(0, 0, H * 0.7, a, a + 0.16 + (i % 3) * 0.04); ctx.closePath(); } ctx.fill(); ctx.restore();
    for (let i = 0; i < 5; i++) { const nb = f.nubes[i % 3], w = nb.width / d, v = 5 + i * 2.2, px = ((t * v + i * W * 0.37) % (W + w)) - w; put(nb, px, hz * (0.42 + ((i * 0.23) % 0.46)), d); }
    put(f.andes, -W * 0.08 + sway * 0.4, 0, d);
    put(f.lomas, -W * 0.12 + sway * 0.8, 0, d);

    // río: el sol se derrama hacia nosotros
    const ry = hz + 24, rh = f.pisoY - ry - 6;
    ctx.save(); ctx.beginPath(); ctx.moveTo(W / 2 - anc * 0.05 + sway, ry); ctx.bezierCurveTo(W / 2 - anc * 0.2, ry + rh * 0.35, W / 2 - anc * 0.06, ry + rh * 0.6, W / 2 - anc * 0.5, f.pisoY + 10); ctx.lineTo(W / 2 + anc * 0.5, f.pisoY + 10); ctx.bezierCurveTo(W / 2 + anc * 0.1, ry + rh * 0.6, W / 2 + anc * 0.14, ry + rh * 0.35, W / 2 + anc * 0.05 + sway, ry); ctx.closePath(); ctx.clip();
    const ga = ctx.createLinearGradient(0, ry, 0, f.pisoY); ga.addColorStop(0, '#ffd98a'); ga.addColorStop(0.25, '#f2745c'); ga.addColorStop(1, '#3a2a78'); ctx.fillStyle = ga; ctx.fillRect(0, ry, W, rh + 20);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 20; i++) { const p = i / 20, y = ry + rh * p * p, an = (6 + 62 * p) * (0.6 + 0.4 * Math.sin(t * 2.3 + i * 1.7)); ctx.globalAlpha = 0.55 * (1 - p * 0.6); ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.ellipse(W / 2 + Math.sin(t * 1.4 + i * 2.1) * 9 * p + sway * (1 - p), y, an, 0.8 + 2.4 * p, 0, 0, TAU); ctx.fill(); }
    ctx.restore(); ctx.globalAlpha = 1;

    // los dos fuertes
    const kt = (anc / 390) * 1.55;
    for (const lado of [-1, 1]) {
      const q = salida(lim((t - 0.1) / 0.9)), px = W / 2 + lado * Math.min(W * 0.385, anc * 0.42) + lado * (1 - q) * 120 + sway * 1.3, py = hz + H * 0.105;
      ctx.fillStyle = 'rgba(16,8,40,.4)'; ctx.beginPath(); ctx.ellipse(px, py + 6, 62 * kt, 15 * kt, 0, 0, TAU); ctx.fill();
      for (const [dx, dy, e] of [[lado * 30, -16, 0.72], [-lado * 26, 2, 0.8], [lado * 8, 6, 1.12]]) {
        ctx.save(); ctx.translate(px + dx * kt, py + dy * kt); ctx.scale(kt * e, kt * e);
        torreLateral(ctx, { eq: EQUIPOS[lado < 0 ? 0 : 1], t: t + dx, fase: lado, ang: -Math.PI / 2 - lado * 0.6, golpe: 0 }); ctx.restore();
      }
      resp(px, py - 60 * kt, 90 * kt, lado < 0 ? 'rgba(90,150,255,.35)' : 'rgba(255,90,80,.35)', 0.8 + Math.sin(t * 7 + lado) * 0.12);
    }

    put(f.piso, 0, f.pisoY - 60, d);
    humo.paso(ctx, dt);

    // los personajes
    const u = (anc / 390) * 2.12, medio = Math.min(W * 0.46, anc * 0.47);
    resp(W / 2, f.pisoY - 60 * u * 0.6, 170 * u * 0.62, 'rgba(255,190,110,.5)', 0.7 + Math.sin(t * 1.8) * 0.12);
    for (const a of actores) {
      const tl = t - a.llega; if (tl < 0) continue;
      let dy = 0, sx = 1, sy = 1;
      if (tl < 0.4) dy = -H * 0.5 * Math.pow(1 - tl / 0.4, 2);
      else { if (!a.cayo) { a.cayo = true; if (!a.vuela) humo.rafaga(W / 2 + a.x * medio, f.pisoY + a.y * 58 * u * 0.55, 8, { vel: 110, ang: -Math.PI / 2, abre: 3.6, vida: 0.7, tam: 9, colores: ['#ffd9a8', '#c98a6a'], tipo: 'polvo', arr: 4 }); } const r = tl - 0.4, b = Math.exp(-r * 7) * Math.sin(r * 26); sx = 1 + b * 0.16; sy = 1 - b * 0.2; }
      let alza = 0, golpe = 0; const c = (t + a.fase) % a.periodo;
      if (tl > 0.9 && !a.vuela) {
        if (c < 0.42) alza = c / 0.42; else if (c < 0.7) golpe = 1 - (c - 0.42) / 0.28;
        if (golpe && t - a.choque > 1) { a.choque = t; if (a.id === 'escudero' || a.id === 'gauchos' || a.id === 'mole') fx.rafaga(W / 2 + a.x * medio + a.mira * 24 * u, f.pisoY + a.y * 32 * u - 26 * u, 9, { vel: 240, vida: 0.5, tam: 5, colores: ['#fff6c8', '#ffd23f', '#fff'], tipo: 'estrella', arr: 3 }); }
      }
      const vx = a.vuela ? Math.sin(t * 0.8 + a.fase) * 22 : 0, vy = a.vuela ? Math.sin(t * 1.9 + a.fase) * 9 : 0;
      ctx.save(); ctx.translate(W / 2 + a.x * medio + vx, f.pisoY + a.y * 58 * u * 0.55 * (a.vuela ? 2.1 : 1) + dy + vy);
      if (!a.vuela) { ctx.fillStyle = 'rgba(14,8,36,.42)'; ctx.beginPath(); ctx.ellipse(0, -dy, 17 * u * a.k * 0.72, 5.5 * u * a.k * 0.72, 0, 0, TAU); ctx.fill(); }
      const e = u * a.k * 0.72, res = Math.sin(t * 2.4 + a.fase);
      ctx.scale(e * a.mira * sx * (1 - res * 0.012), e * sy * (1 + res * 0.022));
      dibujarSprite(ctx, a.id, { eq: EQUIPOS[a.eq], anda: t * 6, mov: false, alza: a.id === 'escudero' ? Math.max(0.55, alza) : alza, golpe, espalda: false, t, semilla: a.x, ang: 0, retrato: true });
      ctx.restore();
    }
    ctx.restore();

    // brasas y pavesas por adelante
    brasa -= dt;
    while (brasa < 0) { brasa += 0.06; fx.add({ x: azar(-20, W), y: H * azar(0.72, 1.02), vx: azar(6, 34), vy: azar(-120, -45), arr: 0, vida: azar(3, 6), tam: azar(1, 2.7), color: ['#ffb04a', '#ffe08a', '#ff7a4a'][(Math.random() * 3) | 0], tipo: 'chispa' }); }
    fx.paso(ctx, dt);
    put(f.vela, 0, 0, d);

    // el logo
    const segs = Math.max(0, t - 0.55), lx = W / 2, ly = Math.max(H * 0.165, f.TL * 1.12), sal = va;
    ctx.save(); ctx.globalAlpha = 1 - sal; ctx.translate(lx, ly - sal * 40); ctx.scale(1 + sal * 0.25, 1 + sal * 0.25);
    resp(0, 0, f.anLogo * 0.62, 'rgba(255,170,70,.42)', lim(segs * 2) * (0.75 + Math.sin(t * 2) * 0.12) * (1 - sal));
    ctx.globalAlpha = 1 - sal;
    f.letras.forEach((l, i) => {
      const q = lim((segs - i * 0.06) / 0.34); if (q <= 0) return;
      const e = 1 + (1 - q) * (1 - q) * 2.4, y = l.y - (1 - q) * 60;
      if (q >= 1 && !l.sono) { l.sono = true; alLetra?.(i); if (i === 7) { golpeT = t; alCaerLogo?.(); for (const s of [-1, 1]) fx.rafaga(lx + s * f.anLogo * 0.3, ly, 18, { vel: 420, vida: 0.8, tam: 6, colores: ['#fff6c8', '#ffd23f', '#ffffff'], tipo: 'estrella', arr: 2.4 }); } }
      const ola = Math.sin(t * 1.5 - i * 0.45) * 1.6 * q;
      ctx.save(); ctx.translate(l.x, y + ola); ctx.scale(e, e); ctx.globalAlpha = lim(q * 2) * (1 - sal);
      put(l.lz, -l.w / 2, -l.h * 0.46, d);
      // reflejo que cruza el logo de punta a punta
      const br = ((t - 1.6) % 3.4) * f.anLogo * 1.1 - f.anLogo * 0.75 - l.x;
      if (t > 1.6 && Math.abs(br) < l.w) {
        ctx.save(); ctx.beginPath(); ctx.moveTo(br - 12, -l.h); ctx.lineTo(br + 20, -l.h); ctx.lineTo(br - 8, l.h); ctx.lineTo(br - 40, l.h); ctx.closePath(); ctx.clip(); ctx.globalAlpha = 0.8 * (1 - sal); put(l.cara, -l.w / 2, -l.h * 0.46, d); ctx.restore();
      }
      ctx.restore();
    });
    const qc = lim((segs - 0.62) / 0.42);
    if (qc > 0) { const c = f.cinta, w = c.width / d, h = c.height / d; ctx.save(); ctx.translate(0, f.TL * 0.52); ctx.scale(rebote(qc), 0.7 + 0.3 * qc); ctx.globalAlpha = lim(qc * 2) * (1 - sal); ctx.drawImage(c, -w / 2, 0, w, h); ctx.restore(); }
    ctx.restore();

    if (t < 0.5) { ctx.fillStyle = `rgba(8,6,28,${1 - suave(t / 0.5)})`; ctx.fillRect(0, 0, W, H); }
    if (va > 0) { ctx.fillStyle = `rgba(255,236,190,${0.55 * va})`; ctx.fillRect(0, 0, W, H); }
  };
  requestAnimationFrame(paso);
  return { parar() { vivo = false; }, salir() { saliendo = performance.now(); } };
}
