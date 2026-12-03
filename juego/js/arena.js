// Dibujo de la arena (se pinta una sola vez en un lienzo aparte y después se copia en cada cuadro).

import { W, H, RIO_A, RIO_B, PUENTES, CARRILES, TORRES, posicionesTorres } from './config.js';
import { mulberry32 } from './motor.js';

const TAU = Math.PI * 2;

export const PALETAS = {
  pampa: {
    fondo: '#3d8c39', fondo2: '#347a31', pasto: ['#88d05e', '#7ec655'], mancha: 'rgba(255,255,160,0.07)',
    camino: '#e8cf98', caminoO: '#c7a66b', agua: ['#2585c9', '#47c3f2'], espuma: 'rgba(225,248,255,0.75)',
    orilla: '#8a6a43', orillaL: '#b08a5a', piedra: '#c3bfd2', piedraO: '#918ca8', piedraL: '#dcd9e6',
    madera: '#b77f46', maderaO: '#7d5028', borde: '#5c4a35', bordeL: '#7f6a4f', deco: 'arboles',
    flores: ['#ffffff', '#ffe066', '#ff9fc0'], mata: '#5fae3e',
  },
  quebrada: {
    fondo: '#b5643a', fondo2: '#a45733', pasto: ['#ebbb7c', '#e2b071'], mancha: 'rgba(255,240,200,0.08)',
    camino: '#f3dcae', caminoO: '#cfa772', agua: ['#1f7fbf', '#3fb6e6'], espuma: 'rgba(225,248,255,0.75)',
    orilla: '#8c4f2c', orillaL: '#b3703f', piedra: '#d0b49d', piedraO: '#9c7b63', piedraL: '#e6d2c1',
    madera: '#a8703d', maderaO: '#6e4423', borde: '#6b3b22', bordeL: '#8f5434', deco: 'cactus',
    flores: ['#ff6b6b', '#ffd166', '#ffffff'], mata: '#c98f52',
  },
  glaciar: {
    fondo: '#7fa7c9', fondo2: '#7097bb', pasto: ['#eef6fd', '#e1edf8'], mancha: 'rgba(160,200,240,0.12)',
    camino: '#c9dcee', caminoO: '#9fbad6', agua: ['#2f8fc6', '#6fd2f5'], espuma: 'rgba(240,252,255,0.85)',
    orilla: '#8aa3bf', orillaL: '#b4c8dd', piedra: '#aab9cf', piedraO: '#7d8ea8', piedraL: '#ced9e8',
    madera: '#9a7552', maderaO: '#664a30', borde: '#5b6f8c', bordeL: '#7d93b0', deco: 'pinos',
    flores: ['#9be9ff', '#ffffff', '#c8b8ff'], mata: '#b9d2e8',
  },
};

export function pintarArena(ctx, L, pal, semilla = 3) {
  const { T, ox, oy, cw, ch } = L;
  const rnd = mulberry32(semilla);
  const X = (x) => ox + x * T;
  const Y = (y) => oy + y * T;
  ctx.save();

  // fondo
  ctx.fillStyle = pal.fondo;
  ctx.fillRect(0, 0, cw, ch);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = pal.fondo2;
    ctx.beginPath();
    ctx.ellipse(rnd() * cw, rnd() * ch, T * (0.6 + rnd() * 1.6), T * (0.4 + rnd() * 1), rnd() * 3, 0, TAU);
    ctx.fill();
  }

  // río que sigue fuera de la arena
  pintarRio(ctx, 0, cw, Y(RIO_A), Y(RIO_B), T, pal);

  // decoración afuera
  const deco = [];
  for (let i = 0; i < 260; i++) {
    const x = rnd() * cw, y = rnd() * ch;
    const m = T * 0.9;
    if (x > X(0) - m && x < X(W) + m && y > Y(0) - m && y < Y(H) + m) continue;
    if (y > Y(RIO_A) - T * 0.8 && y < Y(RIO_B) + T * 0.4) continue;
    deco.push([x, y, 0.75 + rnd() * 0.6, rnd()]);
  }
  deco.sort((a, b) => a[1] - b[1]);
  for (const [x, y, s, r] of deco) decoracion(ctx, pal, x, y, s * T, r);

  // borde de la arena
  const bx = X(0) - T * 0.32, by = Y(0) - T * 0.32, bw = W * T + T * 0.64, bh = H * T + T * 0.64;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  rrPath(ctx, bx + T * 0.08, by + T * 0.16, bw, bh, T * 0.5); ctx.fill();
  ctx.fillStyle = pal.borde;
  rrPath(ctx, bx, by, bw, bh, T * 0.5); ctx.fill();
  ctx.fillStyle = pal.bordeL;
  rrPath(ctx, bx + T * 0.08, by + T * 0.06, bw - T * 0.16, bh - T * 0.2, T * 0.42); ctx.fill();

  // pasto en damero
  ctx.save();
  rrPath(ctx, X(0), Y(0), W * T, H * T, T * 0.3); ctx.clip();
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      ctx.fillStyle = pal.pasto[(i + j) % 2];
      ctx.fillRect(X(i), Y(j), T + 0.5, T + 0.5);
    }
  }
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = pal.mancha;
    ctx.beginPath();
    ctx.ellipse(X(rnd() * W), Y(rnd() * H), T * (1 + rnd() * 2.5), T * (0.7 + rnd() * 1.5), rnd() * 3, 0, TAU);
    ctx.fill();
  }

  // caminos de cada carril
  for (const cx of CARRILES) {
    for (const [y0, y1] of [[7.6, RIO_A + 0.2], [RIO_B - 0.2, H - 7.6]]) {
      ctx.fillStyle = pal.caminoO;
      rrPath(ctx, X(cx - 1.18), Y(y0) - T * 0.04, T * 2.36, (y1 - y0) * T + T * 0.08, T * 0.6); ctx.fill();
      ctx.fillStyle = pal.camino;
      rrPath(ctx, X(cx - 1.05), Y(y0) + T * 0.06, T * 2.1, (y1 - y0) * T - T * 0.12, T * 0.55); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.05)';
      for (let k = 0; k < 10; k++) {
        ctx.beginPath();
        ctx.ellipse(X(cx - 0.8 + rnd() * 1.6), Y(y0 + rnd() * (y1 - y0)), T * 0.12, T * 0.08, 0, 0, TAU);
        ctx.fill();
      }
    }
  }
  // camino central entre las torres laterales y el rey
  for (const e of [0, 1]) {
    const yy = e === 0 ? H - 4.2 : 4.2;
    ctx.fillStyle = pal.caminoO;
    rrPath(ctx, X(3), Y(yy - 0.75), T * 12, T * 1.5, T * 0.6); ctx.fill();
    ctx.fillStyle = pal.camino;
    rrPath(ctx, X(3.1), Y(yy - 0.64), T * 11.8, T * 1.28, T * 0.55); ctx.fill();
  }

  // pasto, matas y flores
  for (let i = 0; i < 220; i++) {
    const x = rnd() * W, y = rnd() * H;
    if (y > RIO_A - 0.4 && y < RIO_B + 0.4) continue;
    if (CARRILES.some((c) => Math.abs(x - c) < 1.3) && ((y > 7 && y < RIO_A) || (y > RIO_B && y < H - 7))) continue;
    const r = rnd();
    if (r < 0.75) {
      ctx.strokeStyle = pal.mata;
      ctx.lineWidth = Math.max(1, T * 0.06);
      ctx.lineCap = 'round';
      ctx.beginPath();
      const px = X(x), py = Y(y), k = T * 0.16;
      ctx.moveTo(px - k, py - k * 0.9); ctx.lineTo(px - k * 0.3, py + k * 0.2);
      ctx.moveTo(px, py - k * 1.3); ctx.lineTo(px, py + k * 0.2);
      ctx.moveTo(px + k, py - k * 0.9); ctx.lineTo(px + k * 0.3, py + k * 0.2);
      ctx.stroke();
    } else {
      const c = pal.flores[Math.floor(rnd() * pal.flores.length)];
      for (let p = 0; p < 5; p++) {
        const an = (p / 5) * TAU;
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(X(x) + Math.cos(an) * T * 0.07, Y(y) + Math.sin(an) * T * 0.07, T * 0.055, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#ffcf3a';
      ctx.beginPath(); ctx.arc(X(x), Y(y), T * 0.04, 0, TAU); ctx.fill();
    }
  }

  // plataformas de las torres
  for (const e of [0, 1]) {
    for (const p of posicionesTorres(e)) {
      const m = TORRES[p.tipo].medio + 0.3;
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      rrPath(ctx, X(p.x - m) + T * 0.06, Y(p.y - m) + T * 0.12, m * 2 * T, m * 2 * T, T * 0.35); ctx.fill();
      ctx.fillStyle = pal.piedraO;
      rrPath(ctx, X(p.x - m), Y(p.y - m), m * 2 * T, m * 2 * T, T * 0.35); ctx.fill();
      ctx.fillStyle = pal.piedra;
      rrPath(ctx, X(p.x - m) + T * 0.1, Y(p.y - m) + T * 0.08, m * 2 * T - T * 0.2, m * 2 * T - T * 0.22, T * 0.3); ctx.fill();
      ctx.strokeStyle = 'rgba(80,70,110,0.25)';
      ctx.lineWidth = Math.max(1, T * 0.04);
      ctx.beginPath();
      for (let k = 1; k < m * 2; k++) {
        ctx.moveTo(X(p.x - m + k), Y(p.y - m) + T * 0.1); ctx.lineTo(X(p.x - m + k), Y(p.y + m) - T * 0.12);
        ctx.moveTo(X(p.x - m) + T * 0.1, Y(p.y - m + k)); ctx.lineTo(X(p.x + m) - T * 0.1, Y(p.y - m + k));
      }
      ctx.stroke();
    }
  }

  // sombra interior del borde
  const g1 = ctx.createLinearGradient(X(0), 0, X(0) + T * 0.8, 0);
  g1.addColorStop(0, 'rgba(0,0,0,0.16)'); g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1; ctx.fillRect(X(0), Y(0), T * 0.8, H * T);
  const g2 = ctx.createLinearGradient(X(W), 0, X(W) - T * 0.8, 0);
  g2.addColorStop(0, 'rgba(0,0,0,0.16)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2; ctx.fillRect(X(W) - T * 0.8, Y(0), T * 0.8, H * T);
  ctx.restore();

  // río dentro de la arena (encima del pasto) y puentes
  pintarRio(ctx, X(0) - T * 0.4, X(W) + T * 0.4, Y(RIO_A), Y(RIO_B), T, pal);
  for (const b of PUENTES) pintarPuente(ctx, X(b.x), Y(RIO_A), Y(RIO_B), b.w * T, T, pal);
  ctx.restore();
}

function pintarRio(ctx, x0, x1, y0, y1, T, pal) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, pal.agua[0]); g.addColorStop(0.35, pal.agua[1]); g.addColorStop(0.65, pal.agua[1]); g.addColorStop(1, pal.agua[0]);
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // orillas
  for (const [y, dir] of [[y0, 1], [y1, -1]]) {
    ctx.fillStyle = pal.orilla;
    ctx.fillRect(x0, dir > 0 ? y - T * 0.12 : y - T * 0.1, x1 - x0, T * 0.22);
    ctx.fillStyle = pal.orillaL;
    for (let x = x0; x < x1; x += T * 0.42) {
      ctx.beginPath();
      ctx.ellipse(x + T * 0.2, y + (dir > 0 ? -T * 0.02 : T * 0.02), T * 0.2, T * 0.12, 0, 0, TAU);
      ctx.fill();
    }
  }
}

function pintarPuente(ctx, cx, y0, y1, w, T, pal) {
  const x = cx - w / 2;
  const top = y0 - T * 0.45, alto = y1 - y0 + T * 0.9;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  rrPath(ctx, x + T * 0.08, top + T * 0.2, w, alto, T * 0.2); ctx.fill();
  ctx.fillStyle = pal.maderaO;
  rrPath(ctx, x, top, w, alto, T * 0.2); ctx.fill();
  ctx.fillStyle = pal.madera;
  rrPath(ctx, x + T * 0.12, top + T * 0.06, w - T * 0.24, alto - T * 0.12, T * 0.16); ctx.fill();
  ctx.strokeStyle = pal.maderaO;
  ctx.lineWidth = Math.max(1, T * 0.05);
  ctx.beginPath();
  for (let y = top + T * 0.34; y < top + alto - T * 0.1; y += T * 0.34) { ctx.moveTo(x + T * 0.14, y); ctx.lineTo(x + w - T * 0.14, y); }
  ctx.stroke();
  // barandas
  for (const bx of [x - T * 0.06, x + w - T * 0.2]) {
    ctx.fillStyle = pal.maderaO;
    rrPath(ctx, bx, top - T * 0.1, T * 0.26, alto + T * 0.2, T * 0.12); ctx.fill();
    ctx.fillStyle = pal.madera;
    rrPath(ctx, bx + T * 0.05, top - T * 0.06, T * 0.12, alto + T * 0.1, T * 0.06); ctx.fill();
    for (const py of [top - T * 0.12, top + alto / 2 - T * 0.15, top + alto - T * 0.18]) {
      ctx.fillStyle = pal.maderaO;
      rrPath(ctx, bx - T * 0.06, py, T * 0.38, T * 0.3, T * 0.08); ctx.fill();
    }
  }
}

function decoracion(ctx, pal, x, y, s, r) {
  ctx.lineJoin = 'round';
  const OL = 'rgba(30,25,40,0.85)';
  const lw = Math.max(1, s * 0.06);
  if (pal.deco === 'arboles') {
    if (r < 0.65) {
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath(); ctx.ellipse(x, y + s * 0.05, s * 0.55, s * 0.2, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#7a5230'; ctx.strokeStyle = OL; ctx.lineWidth = lw;
      rrPath(ctx, x - s * 0.1, y - s * 0.5, s * 0.2, s * 0.55, s * 0.05); ctx.fill(); ctx.stroke();
      for (const [dx, dy, rr, c] of [[-0.25, -0.75, 0.38, '#3f9a3a'], [0.25, -0.78, 0.36, '#3f9a3a'], [0, -1.05, 0.42, '#4fae44']]) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, rr * s, 0, TAU); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(x - s * 0.12, y - s * 1.18, s * 0.15, 0, TAU); ctx.fill();
    } else if (r < 0.85) {
      ctx.fillStyle = '#4c9a3e'; ctx.strokeStyle = OL; ctx.lineWidth = lw;
      for (const [dx, rr] of [[-0.2, 0.25], [0.18, 0.27], [0, 0.3]]) { ctx.beginPath(); ctx.arc(x + dx * s, y - s * 0.2, rr * s, 0, TAU); ctx.fill(); ctx.stroke(); }
    } else {
      piedra(ctx, x, y, s * 0.5, pal);
    }
  } else if (pal.deco === 'cactus') {
    if (r < 0.5) {
      ctx.fillStyle = '#4f9a52'; ctx.strokeStyle = OL; ctx.lineWidth = lw;
      rrPath(ctx, x - s * 0.12, y - s * 0.95, s * 0.24, s * 0.95, s * 0.12); ctx.fill(); ctx.stroke();
      rrPath(ctx, x - s * 0.38, y - s * 0.7, s * 0.16, s * 0.35, s * 0.08); ctx.fill(); ctx.stroke();
      rrPath(ctx, x + s * 0.22, y - s * 0.8, s * 0.16, s * 0.4, s * 0.08); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff7a8a'; ctx.beginPath(); ctx.arc(x, y - s * 0.98, s * 0.07, 0, TAU); ctx.fill();
    } else piedra(ctx, x, y, s * (0.4 + r * 0.3), pal);
  } else {
    if (r < 0.65) {
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath(); ctx.ellipse(x, y, s * 0.45, s * 0.16, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = OL; ctx.lineWidth = lw;
      for (const [w, yy, c] of [[0.5, -0.25, '#2f7a5a'], [0.4, -0.6, '#358a65'], [0.28, -0.92, '#3d9a70']]) {
        ctx.fillStyle = c; ctx.beginPath();
        ctx.moveTo(x - w * s, y + yy * s + s * 0.1); ctx.lineTo(x, y + yy * s - s * 0.45); ctx.lineTo(x + w * s, y + yy * s + s * 0.1); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f4fbff'; ctx.beginPath();
        ctx.moveTo(x - w * s * 0.45, y + yy * s - s * 0.12); ctx.lineTo(x, y + yy * s - s * 0.45); ctx.lineTo(x + w * s * 0.45, y + yy * s - s * 0.12); ctx.closePath(); ctx.fill();
      }
    } else piedra(ctx, x, y, s * 0.5, pal);
  }
}

function piedra(ctx, x, y, s, pal) {
  ctx.fillStyle = pal.piedraO; ctx.strokeStyle = 'rgba(30,25,40,0.85)'; ctx.lineWidth = Math.max(1, s * 0.1);
  ctx.beginPath(); ctx.ellipse(x, y - s * 0.3, s * 0.7, s * 0.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = pal.piedraL; ctx.beginPath(); ctx.ellipse(x - s * 0.2, y - s * 0.5, s * 0.25, s * 0.15, 0, 0, TAU); ctx.fill();
}

export function rrPath(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Olitas del río (se dibujan en cada cuadro)
export function pintarOlas(ctx, L, t, pal) {
  const { T, ox, oy, cw } = L;
  const y0 = oy + RIO_A * T, y1 = oy + RIO_B * T;
  ctx.save();
  ctx.beginPath();
  // tramos de agua sin los puentes
  let xa = 0;
  for (const b of PUENTES) {
    const xb = ox + (b.x - b.w / 2 - 0.15) * T;
    ctx.rect(xa, y0 + T * 0.12, xb - xa, y1 - y0 - T * 0.22);
    xa = ox + (b.x + b.w / 2 + 0.15) * T;
  }
  ctx.rect(xa, y0 + T * 0.12, cw - xa, y1 - y0 - T * 0.22);
  ctx.clip();
  ctx.strokeStyle = pal.espuma;
  ctx.lineWidth = Math.max(1.2, T * 0.07);
  ctx.lineCap = 'round';
  ctx.beginPath();
  const largo = T * 0.55;
  for (let fila = 0; fila < 3; fila++) {
    const y = y0 + T * (0.45 + fila * 0.55);
    const vel = T * (0.7 + fila * 0.25);
    const sep = T * 2.3;
    const desf = ((t * vel + fila * T * 0.9) % sep) - sep;
    for (let x = desf; x < cw + sep; x += sep) {
      ctx.moveTo(x, y + Math.sin((x + t * 40) * 0.05) * T * 0.04);
      ctx.quadraticCurveTo(x + largo / 2, y - T * 0.09, x + largo, y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

export function hayPuente(x) {
  return PUENTES.some((b) => Math.abs(x - b.x) <= b.w / 2 + 0.1);
}
