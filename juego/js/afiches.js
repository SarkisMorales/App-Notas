// Los dibujos vivos del menú: el afiche de cada modo y la arena con tropas peleando.
import { dibujarSprite, EQUIPOS, torreLateral } from './dibujo.js';

const TAU = Math.PI * 2;
const pose = { anda: 1, mov: false, alza: 0, golpe: 0, espalda: false, t: 1, semilla: 1, ang: 0, retrato: true };

function fondo(x, w, h, a, b, c, rayo = 'rgba(255,255,255,.13)', cy = 0.55) {
  const g = x.createRadialGradient(w / 2, h * cy, 6, w / 2, h * cy, h * 0.85);
  g.addColorStop(0, a); g.addColorStop(0.5, b); g.addColorStop(1, c);
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = rayo;
  for (let i = 0; i < 14; i++) { const an = (i / 14) * TAU + 0.1; x.beginPath(); x.moveTo(w / 2, h * cy); x.arc(w / 2, h * cy, h, an, an + 0.2); x.closePath(); x.fill(); }
}
function suelo(x, w, h, y, a, b) {
  x.fillStyle = a; x.beginPath(); x.ellipse(w / 2, y + 60, w * 0.85, 66, 0, 0, TAU); x.fill();
  x.fillStyle = b; x.beginPath(); x.ellipse(w / 2, y + 66, w * 0.85, 66, 0, 0, TAU); x.fill();
}
function tropa(x, id, px, py, k, o = {}) {
  x.save(); x.translate(px, py);
  x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.ellipse(0, 1, 15 * k, 5 * k, 0, 0, TAU); x.fill();
  if (o.rot) x.rotate(o.rot);
  x.scale(k * (o.mira || 1), k);
  dibujarSprite(x, id, { ...pose, eq: EQUIPOS[o.eq || 0], ...o.pose });
  x.restore();
}
const halo = (x, px, py, r, c) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); x.restore(); };

const MODOS = {
  caos(x, w, h) {
    fondo(x, w, h, '#ff9df0', '#a02fd0', '#2a0a5c');
    x.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      x.strokeStyle = ['rgba(255,255,255,.5)', 'rgba(127,230,255,.55)', 'rgba(255,216,90,.6)'][i]; x.lineWidth = 7 - i;
      x.beginPath();
      for (let a = 0; a < 5.5; a += 0.12) { const r = 12 + a * 19; x.lineTo(w / 2 + Math.cos(a * 1.5 + i * 2.1) * r, h * 0.42 + Math.sin(a * 1.5 + i * 2.1) * r * 0.62); }
      x.stroke();
    }
    halo(x, w / 2, h * 0.42, 90, 'rgba(255,220,255,.8)');
    suelo(x, w, h, h * 0.62, '#7a2cb8', '#4a1488');
    tropa(x, 'mole', w * 0.3, h * 0.74, 1.35, { rot: -0.22 });
    tropa(x, 'hechicera', w * 0.74, h * 0.76, 1.75, { eq: 1, mira: -1, rot: 0.12, pose: { alza: 0.8 } });
    tropa(x, 'ratas', w * 0.52, h * 0.3, 1.2, { rot: 0.6 });
  },
  primera(x, w, h) {
    fondo(x, w, h, '#ffe0a0', '#ff7a3a', '#7a1438', 'rgba(255,255,255,.13)', 0.45);
    suelo(x, w, h, h * 0.5, '#c0522e', '#8a2f28');
    tropa(x, 'gauchos', w * 0.5, h * 0.66, 2.2, { eq: 1, mira: -1, pose: { alza: 1 } });
    // mira y visor
    x.strokeStyle = 'rgba(27,16,48,.9)'; x.lineWidth = 9; const cx = w * 0.5, cy = h * 0.43, r = w * 0.27;
    for (const c of [null, '#fff']) {
      if (c) { x.strokeStyle = c; x.lineWidth = 4; }
      x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke();
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { x.beginPath(); x.moveTo(cx + a * (r - 12), cy + b * (r - 12)); x.lineTo(cx + a * (r + 13), cy + b * (r + 13)); x.stroke(); }
    }
    x.fillStyle = '#ff3a4a'; x.beginPath(); x.arc(cx, cy, 4.5, 0, TAU); x.fill();
  },
  amigo(x, w, h) {
    x.fillStyle = '#d8324a'; x.fillRect(0, 0, w, h);
    fondo(x, w, h, '#8fc8ff', '#2f6fe0', '#12266c');
    x.save(); x.beginPath(); x.moveTo(w * 0.62, 0); x.lineTo(w, 0); x.lineTo(w, h); x.lineTo(w * 0.38, h); x.closePath(); x.clip();
    fondo(x, w, h, '#ffb09a', '#e8404e', '#6a1030'); x.restore();
    x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.moveTo(w * 0.62, -4); x.lineTo(w * 0.38, h + 4); x.stroke();
    tropa(x, 'escudero', w * 0.25, h * 0.68, 2, { pose: { alza: 0.8 } });
    tropa(x, 'escudero', w * 0.75, h * 0.68, 2, { eq: 1, mira: -1, pose: { alza: 0.8 } });
    halo(x, w / 2, h * 0.42, 60, 'rgba(255,240,180,.9)');
  },
  zombis(x, w, h) {
    fondo(x, w, h, '#d8ff9a', '#4f9a3a', '#0e2a26', 'rgba(255,255,255,.08)', 0.35);
    x.fillStyle = 'rgba(245,255,200,.9)'; x.beginPath(); x.arc(w * 0.72, h * 0.2, 25, 0, TAU); x.fill();
    suelo(x, w, h, h * 0.6, '#2f5a34', '#1c3a28');
    x.fillStyle = '#7a8a86'; x.strokeStyle = '#1b1030'; x.lineWidth = 3;
    for (const [px, py, k] of [[w * 0.12, h * 0.6, 1], [w * 0.9, h * 0.62, 0.9]]) { x.beginPath(); x.moveTo(px - 13 * k, py); x.lineTo(px - 13 * k, py - 26 * k); x.arc(px, py - 26 * k, 13 * k, Math.PI, 0); x.lineTo(px + 13 * k, py); x.closePath(); x.fill(); x.stroke(); }
    const z = MODOS.idsZombi || [];
    tropa(x, z[1] || 'gauchos', w * 0.24, h * 0.72, 1.5, { eq: 1 });
    tropa(x, z[2] || 'gauchos', w * 0.78, h * 0.72, 1.5, { eq: 1, mira: -1 });
    tropa(x, z[0] || 'gauchos', w * 0.5, h * 0.78, 2, { eq: 1, pose: { alza: 0.7 } });
  },
  defensa(x, w, h) {
    fondo(x, w, h, '#e0b8ff', '#7040d0', '#1c0f50', 'rgba(255,255,255,.1)', 0.25);
    for (let i = 5; i > 0; i--) { x.strokeStyle = `hsla(${275 + i * 9},95%,${45 + i * 6}%,.8)`; x.lineWidth = 7; x.beginPath(); x.ellipse(w / 2, h * 0.24, i * 11, i * 8, 0, 0, TAU); x.stroke(); }
    halo(x, w / 2, h * 0.24, 70, 'rgba(255,190,255,.95)');
    suelo(x, w, h, h * 0.58, '#5a9a4a', '#3a6f38');
    x.save(); x.translate(w * 0.5, h * 0.72); x.scale(1.02, 1.02); torreLateral(x, { eq: EQUIPOS[0], t: 1, golpe: 0, ang: -Math.PI / 2 }); x.restore();
    tropa(x, 'honderos', w * 0.17, h * 0.78, 1.5); tropa(x, 'escudero', w * 0.84, h * 0.78, 1.5, { mira: -1, pose: { alza: 0.8 } });
  },
  comandante(x, w, h) {
    fondo(x, w, h, '#fff0a0', '#f09a20', '#7a3408');
    suelo(x, w, h, h * 0.55, '#6fae48', '#447c36');
    x.setLineDash([9, 9]); x.lineCap = 'round'; x.strokeStyle = '#fff'; x.lineWidth = 5;
    x.beginPath(); x.moveTo(w * 0.36, h * 0.62); x.quadraticCurveTo(w * 0.7, h * 0.62, w * 0.76, h * 0.34); x.stroke(); x.setLineDash([]);
    x.strokeStyle = '#1b1030'; x.lineWidth = 9; x.beginPath(); x.ellipse(w * 0.76, h * 0.3, 21, 12, 0, 0, TAU); x.stroke();
    x.strokeStyle = '#ff4a4f'; x.lineWidth = 4.5; x.beginPath(); x.ellipse(w * 0.76, h * 0.3, 21, 12, 0, 0, TAU); x.stroke();
    x.fillStyle = '#ff4a4f'; x.beginPath(); x.ellipse(w * 0.76, h * 0.3, 7, 4, 0, 0, TAU); x.fill();
    tropa(x, 'granadero', w * 0.38, h * 0.78, 1.75, { pose: { alza: 0.6 } });
  },
};
export function idsZombi(l) { MODOS.idsZombi = l; }

export function pintarAfiche(cv, modo) {
  const w = 220, h = 250;
  cv.width = w; cv.height = h;
  const x = cv.getContext('2d');
  MODOS[modo](x, w, h);
}

// ------------------------------------------------------------------ la arena viva

// Quién anda por la arena del menú: [carta, equipo, x, y, mira, de espaldas, qué hace, fase]
const GENTE = [
  ['gauchos', 1, 13.4, 13.5, -1, false, 'pelea', 0.4], ['mole', 1, 3.5, 13.1, 1, false, 'pelea', 1.1],
  ['escudero', 0, 3.4, 18.0, 1, true, 'pelea', 0], ['carpincho', 0, 14.6, 17.7, 1, true, 'pelea', 0.8],
  ['honderos', 0, 1.9, 19.6, 1, true, 'tira', 0.3], ['honderos', 0, 5.2, 19.7, 1, true, 'tira', 1.3], ['hechicera', 0, 12.6, 19.8, 1, true, 'tira', 0.9],
  ['abejas', 0, 9, 14.8, 1, false, 'vuela', 0], ['condor', 1, 8.4, 11.4, 1, false, 'ronda', 0],
];

// fondo: un lienzo ya pintado con el mapa. aPantalla(x, y) pasa de casillas a píxeles; T es el tamaño de una casilla
export function arenaViva(cv, { fondo: base, T, X, Y, sigue }) {
  const x = cv.getContext('2d');
  let vivo = true, antes = 0;
  const t0 = performance.now(), chis = [];
  const paso = (ahora) => {
    if (!vivo || !cv.isConnected) return;
    requestAnimationFrame(paso);
    if (ahora - antes < 31 || !sigue()) return; // 30 cuadros por segundo alcanzan
    const dt = Math.min(0.1, (ahora - antes) / 1000); antes = ahora;
    const t = (ahora - t0) / 1000;
    x.drawImage(base, 0, 0);
    const k = (T / 32) * 1.75;
    for (const [id, eq, gx, gy, mira, esp, hace, fase] of GENTE) {
      let px = gx, py = gy, alza = 0, golpe = 0, vuela = 0, m = mira;
      const c = (t * 0.8 + fase) % 1.6;
      if (hace === 'pelea' || hace === 'tira') {
        if (c < 0.55) alza = c / 0.55; else if (c < 0.85) golpe = 1 - (c - 0.55) / 0.3;
        if (golpe) py += (esp ? -1 : 1) * Math.sin(golpe * Math.PI) * (hace === 'pelea' ? 0.45 : 0.12);
        if (golpe > 0.8 && hace === 'pelea' && !eq) chis.push({ x: X(px), y: Y(py - 1.9), v: 0.3 });
      } else if (hace === 'vuela') { px += Math.sin(t * 0.9) * 2.6; py += Math.cos(t * 1.7) * 0.7; vuela = 1.1; m = Math.cos(t * 0.9) > 0 ? 1 : -1; }
      else { px = 9 + Math.cos(t * 0.45) * 9.5; py = 13 + Math.sin(t * 0.45) * 4; vuela = 2.4; m = Math.sin(t * 0.45) > 0 ? -1 : 1; }
      x.save(); x.translate(X(px), Y(py));
      x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.ellipse(0, 0, 14 * k * (vuela ? 0.7 : 1), 6 * k * (vuela ? 0.7 : 1), 0, 0, TAU); x.fill();
      x.translate(0, -vuela * T);
      x.scale(k * m, k * (1 + Math.sin(t * 3 + fase * 5) * 0.02));
      dibujarSprite(x, id, { eq: EQUIPOS[eq], anda: t * 7 + fase, mov: hace === 'ronda', alza, golpe, espalda: esp, t, semilla: gx, ang: esp ? -Math.PI / 2 : Math.PI / 2 });
      x.restore();
    }
    x.save(); x.globalCompositeOperation = 'lighter';
    for (const q of chis) { q.v -= dt; const f = Math.max(0, q.v / 0.3); x.globalAlpha = f; x.fillStyle = '#fff1b0'; for (let i = 0; i < 6; i++) { const a = i * 1.05 + q.x, r = (1 - f) * T * 1.5; x.beginPath(); x.arc(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r * 0.8, T * 0.13 * f + 0.5, 0, TAU); x.fill(); } }
    while (chis.length && chis[0].v <= 0) chis.shift();
    x.restore();
  };
  requestAnimationFrame(paso);
  return { parar() { vivo = false; } };
}
