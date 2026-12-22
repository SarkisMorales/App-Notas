// Dibujo de la arena (se pinta una sola vez en un lienzo aparte y después se copia en cada cuadro).
// Lo que se mueve (agua, nubes, bichitos) se dibuja en cada cuadro con pintarOlas y ambiente.js.

import { W, H, RIO_A, RIO_B, PUENTES, CARRILES, TORRES, posicionesTorres } from './config.js';
import { mulberry32 } from './motor.js';

const TAU = Math.PI * 2;
const OL = 'rgba(30,25,40,0.85)';

export const PALETAS = {
  pampa: {
    fondo: '#3d8c39', fondo2: '#347a31', fondoL: '#4f9f46', pasto: ['#8bd160', '#80c757'], pastoO: '#69b046', pastoL: '#b0e886',
    mancha: 'rgba(255,255,170,0.07)', sombraMancha: 'rgba(30,90,20,0.08)',
    camino: '#e9d09a', caminoO: '#c39d62', caminoL: '#f6e6bf', agua: ['#1f7cc0', '#4cc6f3'], aguaO: '#14609c', espuma: 'rgba(225,248,255,0.75)',
    orilla: '#7d5f3b', orillaL: '#b08a5a', piedra: '#c3bfd2', piedraO: '#918ca8', piedraL: '#e2dfeb',
    madera: '#b77f46', maderaO: '#7d5028', maderaL: '#d79d60', borde: '#5c4a35', bordeL: '#8a7352', deco: 'arboles',
    flores: ['#ffffff', '#ffe066', '#ff9fc0', '#b9a2ff'], mata: '#5aa83b', musgo: '#6fb446', enAgua: 'nenufar', ambiente: 'mariposas',
    luz: 'rgba(255,250,200,', vineta: 'rgba(10,40,20,',
  },
  quebrada: {
    fondo: '#b5643a', fondo2: '#a45733', fondoL: '#c4744a', pasto: ['#ecbd7e', '#e3b273'], pastoO: '#d29a5c', pastoL: '#f8d9a6',
    mancha: 'rgba(255,240,200,0.08)', sombraMancha: 'rgba(150,70,30,0.08)',
    camino: '#f3dcae', caminoO: '#c99f68', caminoL: '#fbecca', agua: ['#1a73b4', '#41b8e7'], aguaO: '#125991', espuma: 'rgba(225,248,255,0.75)',
    orilla: '#844a29', orillaL: '#b3703f', piedra: '#d0b49d', piedraO: '#9c7b63', piedraL: '#ead9ca',
    madera: '#a8703d', maderaO: '#6e4423', maderaL: '#c98d55', borde: '#6b3b22', bordeL: '#94583a', deco: 'cactus',
    flores: ['#ff6b6b', '#ffd166', '#ffffff', '#ff9f43'], mata: '#b88148', musgo: '#e0b878', enAgua: 'rocas', ambiente: 'polvo',
    luz: 'rgba(255,230,180,', vineta: 'rgba(70,25,10,',
  },
  glaciar: {
    fondo: '#7fa7c9', fondo2: '#7097bb', fondoL: '#90b6d6', pasto: ['#eef6fd', '#e2edf8'], pastoO: '#cddff0', pastoL: '#ffffff',
    mancha: 'rgba(160,200,240,0.12)', sombraMancha: 'rgba(90,130,180,0.07)',
    camino: '#c9dcee', caminoO: '#9db8d4', caminoL: '#dfebf7', agua: ['#2a86bf', '#72d4f6'], aguaO: '#1d6797', espuma: 'rgba(240,252,255,0.85)',
    orilla: '#7f98b5', orillaL: '#b4c8dd', piedra: '#aab9cf', piedraO: '#7d8ea8', piedraL: '#d6e0ee',
    madera: '#9a7552', maderaO: '#664a30', maderaL: '#bb9470', borde: '#5b6f8c', bordeL: '#8199b6', deco: 'pinos',
    flores: ['#9be9ff', '#ffffff', '#c8b8ff'], mata: '#a9c6e2', musgo: '#ffffff', enAgua: 'hielo', ambiente: 'nieve',
    luz: 'rgba(235,248,255,', vineta: 'rgba(20,40,80,',
  },
  // mapa exclusivo: barro, charcos, botellas tiradas, casillas de chapa y lluvia
  villa: {
    fondo: '#4e3d2b', fondo2: '#443524', fondoL: '#5d4a35', pasto: ['#7c6447', '#745d41'], pastoO: '#5b4630', pastoL: '#97805f',
    mancha: 'rgba(160,170,190,0.07)', sombraMancha: 'rgba(40,25,10,0.12)',
    camino: '#5a4632', caminoO: '#3e2f20', caminoL: '#6d5843', agua: ['#4b5a3c', '#6d7d52'], aguaO: '#38442c', espuma: 'rgba(210,215,190,0.55)',
    orilla: '#3e2f20', orillaL: '#5e4a34', piedra: '#a7a59f', piedraO: '#7c7a74', piedraL: '#c9c7c0',
    madera: '#8a7a64', maderaO: '#5c5040', maderaL: '#a8977d', borde: '#9a4a2a', bordeL: '#c4643a', deco: 'villa',
    flores: [], mata: '#5f6a3a', musgo: '#4a3a28', enAgua: 'basura', ambiente: 'lluvia', basura: true,
    luz: 'rgba(200,210,230,', vineta: 'rgba(15,15,25,',
  },
};

const BOTELLAS = [['#2f7a3a', '#6fcf7a'], ['#6b3a16', '#c07a3a'], ['#2a5f8a', '#8fd0ff'], ['#d8e6ee', '#ffffff']];
// Botella tirada en el piso (vidrio verde o marrón, o de plástico)
function botella(ctx, x, y, k, rot, col) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(k * 0.02, k * 0.05, k * 0.2, k * 0.06, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = col[0]; ctx.strokeStyle = OL; ctx.lineWidth = Math.max(1, k * 0.025);
  rrPath(ctx, -k * 0.16, -k * 0.055, k * 0.22, k * 0.11, k * 0.05); ctx.fill(); ctx.stroke();
  rrPath(ctx, k * 0.05, -k * 0.028, k * 0.12, k * 0.056, k * 0.02); ctx.fill(); ctx.stroke();
  ctx.fillStyle = col[1]; ctx.globalAlpha = 0.75;
  rrPath(ctx, -k * 0.13, -k * 0.04, k * 0.16, k * 0.025, k * 0.012); ctx.fill();
  ctx.globalAlpha = 1;
  if (col[0] === '#d8e6ee') { ctx.fillStyle = '#e8463a'; ctx.fillRect(-k * 0.09, -k * 0.055, k * 0.07, k * 0.11); ctx.fillStyle = '#2a5fd0'; ctx.fillRect(k * 0.15, -k * 0.03, k * 0.03, k * 0.06); }
  ctx.restore();
}

// Charco de barro con el cielo reflejado
function charco(ctx, x, y, rx, ry, rnd) {
  ctx.fillStyle = 'rgba(40,28,16,0.55)';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; const r = 0.8 + rnd() * 0.35; ctx.lineTo(x + Math.cos(a) * rx * r * 1.12, y + Math.sin(a) * ry * r * 1.12); }
  ctx.closePath(); ctx.fill();
  const g = ctx.createLinearGradient(x, y - ry, x, y + ry);
  g.addColorStop(0, '#6f7a88'); g.addColorStop(0.55, '#4b5462'); g.addColorStop(1, '#3a3530');
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; const r = 0.78 + rnd() * 0.3; ctx.lineTo(x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(220,230,245,0.35)';
  ctx.beginPath(); ctx.ellipse(x - rx * 0.25, y - ry * 0.3, rx * 0.4, ry * 0.12, -0.1, 0, TAU); ctx.fill();
}

// Mugre de la villa adentro de la arena: barro, charcos, botellas, latas, bolsas y gomas
function basuraVilla(ctx, X, Y, T, rnd, pal, libre) {
  // manchones de barro húmedo
  for (let i = 0; i < 34; i++) {
    const x = rnd() * W, y = rnd() * H;
    if (y > RIO_A - 0.6 && y < RIO_B + 0.6) continue;
    const rx = T * (0.5 + rnd() * 1.3), ry = rx * (0.45 + rnd() * 0.25);
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(60,42,24,0.45)' : 'rgba(85,62,38,0.4)';
    ctx.beginPath();
    for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; const r = 0.7 + rnd() * 0.5; ctx.lineTo(X(x) + Math.cos(a) * rx * r, Y(y) + Math.sin(a) * ry * r); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.ellipse(X(x) - rx * 0.2, Y(y) - ry * 0.3, rx * 0.35, ry * 0.15, 0, 0, TAU); ctx.fill();
  }
  // huellas de zapatillas y de ruedas en el barro
  ctx.strokeStyle = 'rgba(45,30,18,0.35)'; ctx.lineWidth = Math.max(1, T * 0.06);
  for (let i = 0; i < 6; i++) {
    const x = 1 + rnd() * (W - 2), y0 = rnd() < 0.5 ? 9 + rnd() * 5 : H - 14 + rnd() * 5;
    ctx.beginPath(); ctx.moveTo(X(x), Y(y0)); ctx.bezierCurveTo(X(x + 1), Y(y0 + 1), X(x - 1), Y(y0 + 2), X(x + 0.3), Y(y0 + 3.2)); ctx.stroke();
  }
  // charcos
  for (let i = 0; i < 16; i++) {
    const x = 0.8 + rnd() * (W - 1.6), y = 0.8 + rnd() * (H - 1.6);
    if (!libre(x, y, 0.9)) continue;
    charco(ctx, X(x), Y(y), T * (0.35 + rnd() * 0.5), T * (0.18 + rnd() * 0.18), rnd);
  }
  // botellas, latas, bolsas y alguna goma vieja
  for (let i = 0; i < 150; i++) {
    const x = rnd() * W, y = rnd() * H;
    if (!libre(x, y, 0.4)) continue;
    const r = rnd(), k = T * (0.9 + rnd() * 0.5);
    if (r < 0.55) botella(ctx, X(x), Y(y), k, rnd() * TAU, BOTELLAS[Math.floor(rnd() * BOTELLAS.length)]);
    else if (r < 0.72) {
      // lata aplastada
      ctx.save(); ctx.translate(X(x), Y(y)); ctx.rotate(rnd() * 3);
      ctx.fillStyle = ['#c8303a', '#d8d8e0', '#2a6ad0', '#e0b020'][Math.floor(rnd() * 4)]; ctx.strokeStyle = OL; ctx.lineWidth = Math.max(1, k * 0.02);
      rrPath(ctx, -k * 0.07, -k * 0.045, k * 0.14, k * 0.09, k * 0.02); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(-k * 0.05, -k * 0.035, k * 0.1, k * 0.015);
      ctx.restore();
    } else if (r < 0.86) {
      // bolsa de nylon
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(240,240,245,0.85)' : 'rgba(40,40,45,0.85)';
      ctx.beginPath(); ctx.moveTo(X(x) - k * 0.12, Y(y)); ctx.quadraticCurveTo(X(x) - k * 0.05, Y(y) - k * 0.16, X(x) + k * 0.1, Y(y) - k * 0.05);
      ctx.quadraticCurveTo(X(x) + k * 0.15, Y(y) + k * 0.06, X(x) - k * 0.12, Y(y)); ctx.fill();
    } else if (r < 0.92) {
      // goma de auto
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(X(x), Y(y) + k * 0.05, k * 0.24, k * 0.1, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#26262c'; ctx.beginPath(); ctx.ellipse(X(x), Y(y), k * 0.22, k * 0.13, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = pal.pasto[0]; ctx.beginPath(); ctx.ellipse(X(x), Y(y) - k * 0.01, k * 0.1, k * 0.055, 0, 0, TAU); ctx.fill();
    } else {
      // pastito ralo
      mata(ctx, X(x), Y(y), k * 0.9, pal);
    }
  }
}

// Casilla de la villa: ladrillo hueco o chapa, techo de chapa, tanque de agua y alguna antena
function casilla(ctx, x, y, s, r, r2) {
  const lw = Math.max(1, s * 0.045);
  ctx.lineJoin = 'round';
  const w = s * (0.8 + r2 * 0.5), h = s * (0.6 + r * 0.35);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(x + s * 0.08, y + s * 0.04, w * 0.62, s * 0.14, 0, 0, TAU); ctx.fill();
  const ladrillo = r < 0.55;
  ctx.strokeStyle = OL; ctx.lineWidth = lw;
  ctx.fillStyle = ladrillo ? '#c9683a' : ['#7f93a8', '#5f8a8a', '#a86a4a', '#8a8f98'][Math.floor(r2 * 4)];
  ctx.fillRect(x - w / 2, y - h, w, h); ctx.strokeRect(x - w / 2, y - h, w, h);
  ctx.save(); ctx.beginPath(); ctx.rect(x - w / 2, y - h, w, h); ctx.clip();
  if (ladrillo) {
    ctx.strokeStyle = 'rgba(120,50,20,0.55)'; ctx.lineWidth = Math.max(1, s * 0.02);
    ctx.beginPath();
    for (let f = 0, yy = y - h; yy < y; yy += s * 0.12, f++) {
      ctx.moveTo(x - w / 2, yy); ctx.lineTo(x + w / 2, yy);
      for (let xx = x - w / 2 + (f % 2 ? s * 0.1 : 0); xx < x + w / 2; xx += s * 0.2) { ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + s * 0.12); }
    }
    ctx.stroke();
    // revoque a medio hacer
    if (r2 > 0.5) { ctx.fillStyle = '#b9b4a8'; ctx.fillRect(x - w / 2, y - h * 0.45, w * 0.4, h * 0.45); }
  } else {
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = Math.max(1, s * 0.025);
    ctx.beginPath(); for (let xx = x - w / 2; xx < x + w / 2; xx += s * 0.07) { ctx.moveTo(xx, y - h); ctx.lineTo(xx, y); } ctx.stroke();
    ctx.fillStyle = 'rgba(140,70,30,0.35)'; ctx.fillRect(x - w / 2, y - h * 0.3, w, h * 0.3);
  }
  ctx.restore();
  // puerta y ventana
  ctx.fillStyle = r < 0.3 ? '#3a5a8a' : '#5a3a26'; ctx.strokeStyle = OL; ctx.lineWidth = lw;
  ctx.fillRect(x - w * 0.32, y - h * 0.62, w * 0.2, h * 0.62); ctx.strokeRect(x - w * 0.32, y - h * 0.62, w * 0.2, h * 0.62);
  ctx.fillStyle = r2 < 0.35 ? '#ffd86a' : '#2b3040';
  ctx.fillRect(x + w * 0.05, y - h * 0.7, w * 0.24, h * 0.26); ctx.strokeRect(x + w * 0.05, y - h * 0.7, w * 0.24, h * 0.26);
  // techo de chapa inclinado
  ctx.fillStyle = ['#9aa4ae', '#b07a52', '#7d8a96'][Math.floor(r * 3)];
  ctx.beginPath(); ctx.moveTo(x - w * 0.62, y - h + s * 0.04); ctx.lineTo(x + w * 0.6, y - h - s * 0.12); ctx.lineTo(x + w * 0.62, y - h - s * 0.04); ctx.lineTo(x - w * 0.6, y - h + s * 0.12); ctx.closePath(); ctx.fill(); ctx.stroke();
  // ruedas viejas encima del techo para que no se vuele
  ctx.fillStyle = '#26262c'; ctx.beginPath(); ctx.ellipse(x - w * 0.2, y - h - s * 0.03, s * 0.08, s * 0.045, 0, 0, TAU); ctx.fill();
  if (r2 > 0.4) {
    // tanque de agua negro
    ctx.fillStyle = '#26262c'; ctx.strokeStyle = OL;
    rrPath(ctx, x + w * 0.12, y - h - s * 0.4, s * 0.24, s * 0.3, s * 0.06); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(x + w * 0.12 + s * 0.04, y - h - s * 0.36, s * 0.04, s * 0.22);
  }
  if (r > 0.7) {
    // antena de tele
    ctx.strokeStyle = '#3a3a44'; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(x - w * 0.4, y - h); ctx.lineTo(x - w * 0.4, y - h - s * 0.5);
    ctx.moveTo(x - w * 0.55, y - h - s * 0.42); ctx.lineTo(x - w * 0.25, y - h - s * 0.48); ctx.stroke();
  }
}


export function pintarArena(ctx, L, pal, semilla = 3) {
  const { T, ox, oy, cw, ch } = L;
  const rnd = mulberry32(semilla);
  const X = (x) => ox + x * T;
  const Y = (y) => oy + y * T;
  const lw = (k) => Math.max(1, T * k);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // ---------------------------------------------------------------- afuera de la arena
  ctx.fillStyle = pal.fondo;
  ctx.fillRect(0, 0, cw, ch);
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = rnd() < 0.6 ? pal.fondo2 : pal.fondoL;
    ctx.globalAlpha = 0.5 + rnd() * 0.5;
    ctx.beginPath();
    ctx.ellipse(rnd() * cw, rnd() * ch, T * (0.6 + rnd() * 1.8), T * (0.4 + rnd() * 1.1), rnd() * 3, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  textura(ctx, rnd, 0, 0, cw, ch, T, pal.fondo2, pal.fondoL, (cw * ch) / (T * T) * 2.2);

  // río que sigue fuera de la arena
  pintarRio(ctx, 0, cw, Y(RIO_A), Y(RIO_B), T, pal, rnd, false);

  // decoración afuera (ordenada por profundidad)
  const deco = [];
  for (let i = 0; i < 300; i++) {
    const x = rnd() * cw, y = rnd() * ch;
    const m = T * 0.9;
    if (x > X(0) - m && x < X(W) + m && y > Y(0) - m && y < Y(H) + m) continue;
    if (y > Y(RIO_A) - T * 0.8 && y < Y(RIO_B) + T * 0.4) continue;
    deco.push([x, y, 0.75 + rnd() * 0.6, rnd(), rnd()]);
  }
  deco.sort((a, b) => a[1] - b[1]);
  for (const [x, y, s, r, r2] of deco) decoracion(ctx, pal, x, y, s * T, r, r2);

  // ---------------------------------------------------------------- borde de piedra
  const bg = T * 0.38;
  const bx = X(0) - bg, by = Y(0) - bg, bw = W * T + bg * 2, bh = H * T + bg * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  rrPath(ctx, bx + T * 0.08, by + T * 0.2, bw, bh, T * 0.55); ctx.fill();
  ctx.fillStyle = pal.borde;
  rrPath(ctx, bx, by, bw, bh, T * 0.55); ctx.fill();
  ctx.fillStyle = pal.bordeL;
  rrPath(ctx, bx + T * 0.06, by + T * 0.04, bw - T * 0.12, bh - T * 0.16, T * 0.48); ctx.fill();
  // juntas entre los bloques del borde
  ctx.strokeStyle = pal.borde; ctx.lineWidth = lw(0.05);
  ctx.beginPath();
  for (let x = bx + T * 0.9; x < bx + bw - T * 0.5; x += T * (0.85 + rnd() * 0.3)) {
    ctx.moveTo(x, by + T * 0.04); ctx.lineTo(x, Y(0));
    ctx.moveTo(x + T * 0.3, Y(H)); ctx.lineTo(x + T * 0.3, by + bh - T * 0.12);
  }
  for (let y = by + T * 0.9; y < by + bh - T * 0.5; y += T * (0.85 + rnd() * 0.3)) {
    ctx.moveTo(bx + T * 0.06, y); ctx.lineTo(X(0), y);
    ctx.moveTo(X(W), y + T * 0.3); ctx.lineTo(bx + bw - T * 0.06, y + T * 0.3);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  rrPath(ctx, bx + T * 0.12, by + T * 0.06, bw - T * 0.24, T * 0.1, T * 0.05); ctx.fill();

  // ---------------------------------------------------------------- pasto
  ctx.save();
  rrPath(ctx, X(0), Y(0), W * T, H * T, T * 0.3); ctx.clip();
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      ctx.fillStyle = pal.pasto[(i + j) % 2];
      ctx.fillRect(X(i), Y(j), T + 0.5, T + 0.5);
    }
  }
  // manchas suaves de luz y de sombra para que no se vea plano
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = i % 3 ? pal.mancha : pal.sombraMancha;
    ctx.beginPath();
    ctx.ellipse(X(rnd() * W), Y(rnd() * H), T * (1 + rnd() * 2.5), T * (0.7 + rnd() * 1.5), rnd() * 3, 0, TAU);
    ctx.fill();
  }
  textura(ctx, rnd, X(0), Y(0), W * T, H * T, T, pal.pastoO, pal.pastoL, W * H * 2.6);

  // caminos de tierra con bordes irregulares
  for (const cx of CARRILES) {
    for (const [y0, y1] of [[7.4, RIO_A + 0.3], [RIO_B - 0.3, H - 7.4]]) {
      const pts = [];
      for (let y = y0; y <= y1 + 0.01; y += 0.32) pts.push([cx + (rnd() - 0.5) * 0.14, y, 1.06 + (rnd() - 0.5) * 0.14]);
      camino(ctx, pts, X, Y, T, pal, rnd, true);
    }
  }
  for (const e of [0, 1]) {
    const yy = e === 0 ? H - 4.2 : 4.2;
    const pts = [];
    for (let x = 3.4; x <= 14.6; x += 0.32) pts.push([x, yy + (rnd() - 0.5) * 0.1, 0.66 + (rnd() - 0.5) * 0.1]);
    camino(ctx, pts, X, Y, T, pal, rnd, false);
  }

  const libre = (x, y, m) => {
    if (y > RIO_A - 0.4 && y < RIO_B + 0.4) return false;
    if (CARRILES.some((c) => Math.abs(x - c) < 1.3 * m + 0.2) && ((y > 7 && y < RIO_A) || (y > RIO_B && y < H - 7))) return false;
    for (const e of [0, 1]) for (const p of posicionesTorres(e)) { const mm = TORRES[p.tipo].medio + 0.5; if (Math.abs(x - p.x) < mm && Math.abs(y - p.y) < mm) return false; }
    return true;
  };
  if (pal.basura) basuraVilla(ctx, X, Y, T, rnd, pal, libre);
  // matas, tréboles y flores
  for (let i = 0; i < (pal.basura ? 0 : 260); i++) {
    const x = rnd() * W, y = rnd() * H;
    if (y > RIO_A - 0.4 && y < RIO_B + 0.4) continue;
    if (CARRILES.some((c) => Math.abs(x - c) < 1.3) && ((y > 7 && y < RIO_A) || (y > RIO_B && y < H - 7))) continue;
    if (Math.abs(y - 4.2) < 0.85 && x > 3 && x < 15) continue;
    if (Math.abs(y - (H - 4.2)) < 0.85 && x > 3 && x < 15) continue;
    const r = rnd();
    if (r < 0.62) mata(ctx, X(x), Y(y), T * (0.85 + rnd() * 0.5), pal);
    else if (r < 0.75) {
      // trébol
      ctx.fillStyle = pal.pastoO;
      for (let p = 0; p < 3; p++) {
        const an = (p / 3) * TAU - Math.PI / 2;
        ctx.beginPath(); ctx.arc(X(x) + Math.cos(an) * T * 0.06, Y(y) + Math.sin(an) * T * 0.06, T * 0.065, 0, TAU); ctx.fill();
      }
    } else {
      const c = pal.flores[Math.floor(rnd() * pal.flores.length)];
      const fx = X(x), fy = Y(y), k = T * (0.9 + rnd() * 0.4);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath(); ctx.ellipse(fx + k * 0.02, fy + k * 0.08, k * 0.12, k * 0.05, 0, 0, TAU); ctx.fill();
      for (let p = 0; p < 5; p++) {
        const an = (p / 5) * TAU + r * 5;
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(fx + Math.cos(an) * k * 0.07, fy + Math.sin(an) * k * 0.07, k * 0.058, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#ffcf3a';
      ctx.beginPath(); ctx.arc(fx, fy, k * 0.042, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.arc(fx - k * 0.015, fy - k * 0.015, k * 0.016, 0, TAU); ctx.fill();
    }
  }

  // plataformas de piedra de las torres
  for (const e of [0, 1]) {
    for (const p of posicionesTorres(e)) plataforma(ctx, p, X, Y, T, pal, rnd);
  }

  // sombra interior del borde (los cuatro lados)
  const somb = (x0, y0, x1, y1, x, y, w, h) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(0,0,0,0.2)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  };
  somb(X(0), 0, X(0) + T * 0.8, 0, X(0), Y(0), T * 0.8, H * T);
  somb(X(W), 0, X(W) - T * 0.8, 0, X(W) - T * 0.8, Y(0), T * 0.8, H * T);
  somb(0, Y(0), 0, Y(0) + T * 0.9, X(0), Y(0), W * T, T * 0.9);
  somb(0, Y(H), 0, Y(H) - T * 0.5, X(0), Y(H) - T * 0.5, W * T, T * 0.5);
  ctx.restore();

  // río dentro de la arena (encima del pasto) y puentes
  pintarRio(ctx, X(0) - T * 0.4, X(W) + T * 0.4, Y(RIO_A), Y(RIO_B), T, pal, rnd, true, X);
  for (const b of PUENTES) pintarPuente(ctx, X(b.x), Y(RIO_A), Y(RIO_B), b.w * T, T, pal, rnd);

  // luz general: más clara en el centro, más oscura en las esquinas
  const cxm = cw / 2, cym = Y(H / 2);
  const gl = ctx.createRadialGradient(cxm, cym - T * 4, T * 2, cxm, cym, Math.max(cw, ch) * 0.75);
  gl.addColorStop(0, pal.luz + '0.10)');
  gl.addColorStop(0.45, pal.luz + '0)');
  gl.addColorStop(0.8, pal.vineta + '0.10)');
  gl.addColorStop(1, pal.vineta + '0.32)');
  ctx.fillStyle = gl;
  ctx.fillRect(0, 0, cw, ch);
  ctx.restore();
}

// Piso de la arena visto desde adentro (modo Primera persona): solo lo que va pegado al suelo.
// El río, los puentes, el borde, las matas y las torres se arman en 3D.
export function pintarSuelo3D(ctx, T, pal, semilla = 3) {
  const rnd = mulberry32(semilla);
  const X = (x) => x * T, Y = (y) => y * T;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    ctx.fillStyle = pal.pasto[(i + j) % 2];
    ctx.fillRect(X(i), Y(j), T + 0.5, T + 0.5);
  }
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = i % 3 ? pal.mancha : pal.sombraMancha;
    ctx.beginPath();
    ctx.ellipse(X(rnd() * W), Y(rnd() * H), T * (0.6 + rnd() * 2.2), T * (0.5 + rnd() * 1.6), rnd() * 3, 0, TAU);
    ctx.fill();
  }
  textura(ctx, rnd, 0, 0, W * T, H * T, T, pal.pastoO, pal.pastoL, 6000);
  textura(ctx, rnd, 0, 0, W * T, H * T, T * 0.7, pal.pastoO, pal.pastoL, 6000);
  for (const cx of CARRILES) {
    for (const [y0, y1] of [[7.4, RIO_A + 0.3], [RIO_B - 0.3, H - 7.4]]) {
      const pts = [];
      for (let y = y0; y <= y1 + 0.01; y += 0.32) pts.push([cx + (rnd() - 0.5) * 0.14, y, 1.06 + (rnd() - 0.5) * 0.14]);
      camino(ctx, pts, X, Y, T, pal, rnd, true);
    }
  }
  for (const e of [0, 1]) {
    const yy = e === 0 ? H - 4.2 : 4.2;
    const pts = [];
    for (let x = 3.4; x <= 14.6; x += 0.32) pts.push([x, yy + (rnd() - 0.5) * 0.1, 0.66 + (rnd() - 0.5) * 0.1]);
    camino(ctx, pts, X, Y, T, pal, rnd, false);
  }
  const libre = (x, y, m) => {
    if (y > RIO_A - 0.4 && y < RIO_B + 0.4) return false;
    if (CARRILES.some((c) => Math.abs(x - c) < 1.3 * m + 0.2) && ((y > 7 && y < RIO_A) || (y > RIO_B && y < H - 7))) return false;
    for (const e of [0, 1]) for (const p of posicionesTorres(e)) { const mm = TORRES[p.tipo].medio + 0.5; if (Math.abs(x - p.x) < mm && Math.abs(y - p.y) < mm) return false; }
    return true;
  };
  if (pal.basura) basuraVilla(ctx, X, Y, T, rnd, pal, libre);
  for (const e of [0, 1]) for (const p of posicionesTorres(e)) plataforma(ctx, p, X, Y, T, pal, rnd);
  // tierra húmeda en las orillas del río y sombra contra el borde de piedra
  const banda = (x, y, w, h, x1, y1, color) => {
    const g = ctx.createLinearGradient(x, y, x1, y1);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(Math.min(x, x + w), Math.min(y, y + h), Math.abs(w), Math.abs(h));
  };
  for (const [y, d] of [[RIO_A, -1], [RIO_B, 1]]) {
    ctx.fillStyle = pal.orilla;
    ctx.beginPath(); ctx.moveTo(0, Y(y));
    for (let x = 0; x <= W + 0.01; x += 0.3) ctx.lineTo(X(x), Y(y) + d * T * (0.16 + rnd() * 0.16));
    ctx.lineTo(X(W), Y(y)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.orillaL;
    ctx.beginPath(); ctx.moveTo(0, Y(y));
    for (let x = 0; x <= W + 0.01; x += 0.3) ctx.lineTo(X(x), Y(y) + d * T * (0.06 + rnd() * 0.08));
    ctx.lineTo(X(W), Y(y)); ctx.closePath(); ctx.fill();
  }
  banda(0, 0, T * 0.9, H * T, T * 0.9, 0, 'rgba(0,0,0,0.22)');
  banda(W * T, 0, -T * 0.9, H * T, W * T - T * 0.9, 0, 'rgba(0,0,0,0.22)');
  banda(0, 0, W * T, T * 0.9, 0, T * 0.9, 'rgba(0,0,0,0.22)');
  banda(0, H * T, W * T, -T * 0.9, 0, H * T - T * 0.9, 'rgba(0,0,0,0.22)');
  ctx.restore();
}

// puntitos y briznas cortas en dos tonos (en un solo trazo por color, para que sea rápido)
function textura(ctx, rnd, x0, y0, w, h, T, oscuro, claro, cant) {
  const n = Math.min(6000, Math.round(cant));
  ctx.lineWidth = Math.max(1, T * 0.045);
  ctx.lineCap = 'round';
  for (const [color, alfa] of [[oscuro, 0.7], [claro, 0.55]]) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = alfa;
    ctx.beginPath();
    for (let i = 0; i < n / 2; i++) {
      const x = x0 + rnd() * w, y = y0 + rnd() * h;
      const l = T * (0.07 + rnd() * 0.11);
      const inc = (rnd() - 0.5) * 0.9;
      ctx.moveTo(x, y); ctx.lineTo(x + inc * l, y - l);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function mata(ctx, px, py, k, pal) {
  ctx.lineWidth = Math.max(1, k * 0.055);
  ctx.lineCap = 'round';
  ctx.strokeStyle = pal.mata;
  ctx.beginPath();
  const s = k * 0.17;
  ctx.moveTo(px - s * 0.3, py + s * 0.2); ctx.quadraticCurveTo(px - s * 0.6, py - s * 0.3, px - s * 1.05, py - s * 0.85);
  ctx.moveTo(px, py + s * 0.2); ctx.quadraticCurveTo(px - s * 0.1, py - s * 0.6, px + s * 0.05, py - s * 1.35);
  ctx.moveTo(px + s * 0.3, py + s * 0.2); ctx.quadraticCurveTo(px + s * 0.6, py - s * 0.3, px + s * 1.05, py - s * 0.9);
  ctx.stroke();
  ctx.strokeStyle = pal.pastoL;
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  ctx.moveTo(px + s * 0.1, py); ctx.quadraticCurveTo(px + s * 0.25, py - s * 0.5, px + s * 0.45, py - s * 0.95);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// Camino hecho con muchos círculos encimados: queda con el borde irregular, como tierra pisada
function camino(ctx, pts, X, Y, T, pal, rnd, vertical) {
  const forma = (extra, k = 1) => {
    ctx.beginPath();
    for (const [x, y, r] of pts) {
      const rr = (r * k + extra) * T;
      ctx.moveTo(X(x) + rr, Y(y));
      ctx.arc(X(x), Y(y), rr, 0, TAU);
    }
  };
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.save(); ctx.translate(0, T * 0.06); forma(0.14); ctx.fill(); ctx.restore();
  ctx.fillStyle = pal.caminoO; forma(0.1); ctx.fill();
  ctx.fillStyle = pal.camino; forma(0); ctx.fill();
  ctx.fillStyle = pal.caminoL; ctx.globalAlpha = 0.55; forma(0, 0.5); ctx.fill(); ctx.globalAlpha = 1;
  // huellas gastadas en el medio
  ctx.strokeStyle = pal.caminoO; ctx.globalAlpha = 0.18; ctx.lineWidth = Math.max(1, T * 0.12);
  ctx.beginPath();
  for (const d of [-0.32, 0.32]) {
    pts.forEach(([x, y], i) => {
      const px = vertical ? X(x + d) : X(x), py = vertical ? Y(y) : Y(y + d * 0.6);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  // piedritas y granos
  const [xa, ya] = pts[0], [xb, yb] = pts[pts.length - 1];
  const largo = Math.hypot(xb - xa, yb - ya);
  const ancho = pts[0][2] * 0.85;
  ctx.fillStyle = pal.caminoO;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  for (let i = 0; i < largo * 9; i++) {
    const t = rnd(), o = (rnd() - 0.5) * 2 * ancho;
    const x = vertical ? xa + o : xa + (xb - xa) * t, y = vertical ? ya + (yb - ya) * t : ya + o * 0.6;
    const r = T * (0.025 + rnd() * 0.03);
    ctx.moveTo(X(x) + r, Y(y)); ctx.arc(X(x), Y(y), r, 0, TAU);
  }
  ctx.fill();
  ctx.globalAlpha = 1;
  for (let i = 0; i < largo * 1.3; i++) {
    const t = rnd(), o = (rnd() - 0.5) * 2 * ancho;
    const x = vertical ? xa + o : xa + (xb - xa) * t, y = vertical ? ya + (yb - ya) * t : ya + o * 0.6;
    const r = T * (0.06 + rnd() * 0.07);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.beginPath(); ctx.ellipse(X(x) + r * 0.2, Y(y) + r * 0.35, r * 1.05, r * 0.7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = pal.piedraO;
    ctx.beginPath(); ctx.ellipse(X(x), Y(y), r, r * 0.72, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = pal.piedraL;
    ctx.beginPath(); ctx.ellipse(X(x) - r * 0.25, Y(y) - r * 0.25, r * 0.45, r * 0.3, 0, 0, TAU); ctx.fill();
  }
  // pastito que se mete en el borde
  ctx.strokeStyle = pal.pastoO; ctx.lineWidth = Math.max(1, T * 0.05); ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    const [x, y, r] = pts[i];
    for (const lado of [-1, 1]) {
      if (rnd() < 0.35) continue;
      const bx = vertical ? X(x + lado * (r + 0.06)) : X(x + (rnd() - 0.5) * 0.3);
      const by = vertical ? Y(y + (rnd() - 0.5) * 0.3) : Y(y + lado * (r + 0.06));
      const k = T * 0.15;
      ctx.moveTo(bx, by); ctx.lineTo(bx - k * 0.35, by - k);
      ctx.moveTo(bx, by); ctx.lineTo(bx + k * 0.15, by - k * 1.15);
      ctx.moveTo(bx, by); ctx.lineTo(bx + k * 0.5, by - k * 0.8);
    }
  }
  ctx.stroke();
}

// Plataforma de bloques de piedra debajo de cada torre
function plataforma(ctx, p, X, Y, T, pal, rnd) {
  const m = TORRES[p.tipo].medio + 0.3;
  const x0 = X(p.x - m), y0 = Y(p.y - m), lado = m * 2 * T;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  rrPath(ctx, x0 + T * 0.06, y0 + T * 0.16, lado, lado, T * 0.35); ctx.fill();
  ctx.fillStyle = pal.piedraO;
  rrPath(ctx, x0, y0, lado, lado, T * 0.35); ctx.fill();
  const n = Math.round(m * 2 / 0.9);
  const paso = (lado - T * 0.16) / n;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const bx = x0 + T * 0.08 + i * paso + T * 0.03, by = y0 + T * 0.06 + j * paso + T * 0.03;
      const s = paso - T * 0.06;
      const rad = T * 0.1;
      // en las esquinas de la plataforma los bloques acompañan la curva
      const esq = (i === 0 || i === n - 1) && (j === 0 || j === n - 1);
      ctx.fillStyle = pal.piedra;
      rrPath(ctx, bx, by, s, s, esq ? T * 0.24 : rad); ctx.fill();
      const tono = rnd();
      if (tono < 0.3) { ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill(); }
      else if (tono > 0.75) { ctx.fillStyle = 'rgba(40,30,60,0.08)'; ctx.fill(); }
      ctx.fillStyle = pal.piedraL;
      rrPath(ctx, bx + T * 0.04, by + T * 0.03, s - T * 0.08, T * 0.07, T * 0.035); ctx.fill();
      ctx.fillStyle = 'rgba(40,30,60,0.16)';
      rrPath(ctx, bx + T * 0.03, by + s - T * 0.07, s - T * 0.06, T * 0.06, T * 0.03); ctx.fill();
      if (rnd() < 0.18) {
        ctx.strokeStyle = 'rgba(60,50,80,0.35)'; ctx.lineWidth = Math.max(1, T * 0.03);
        ctx.beginPath(); ctx.moveTo(bx + s * 0.2, by + s * 0.3); ctx.lineTo(bx + s * 0.45, by + s * 0.5); ctx.lineTo(bx + s * 0.4, by + s * 0.75); ctx.stroke();
      }
    }
  }
  // musgo, arena o nieve en los bordes
  ctx.fillStyle = pal.musgo;
  for (let i = 0; i < 7; i++) {
    const a = rnd() * TAU;
    const px = X(p.x) + Math.cos(a) * (m - 0.15) * T, py = Y(p.y) + Math.sin(a) * (m - 0.15) * T;
    const ex = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const qx = X(p.x) + (px - X(p.x)) / ex, qy = Y(p.y) + (py - Y(p.y)) / ex;
    ctx.globalAlpha = 0.75;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath(); ctx.ellipse(qx + (rnd() - 0.5) * T * 0.3, qy + (rnd() - 0.5) * T * 0.2, T * (0.07 + rnd() * 0.08), T * (0.05 + rnd() * 0.05), 0, 0, TAU); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function pintarRio(ctx, x0, x1, y0, y1, T, pal, rnd, adentro, X) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, pal.aguaO); g.addColorStop(0.22, pal.agua[0]); g.addColorStop(0.5, pal.agua[1]); g.addColorStop(0.8, pal.agua[0]); g.addColorStop(1, pal.aguaO);
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // reflejos fijos
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = Math.max(1, T * 0.05);
  ctx.beginPath();
  for (let i = 0; i < (x1 - x0) / T * 1.2; i++) {
    const x = x0 + rnd() * (x1 - x0), y = y0 + T * 0.45 + rnd() * (y1 - y0 - T * 0.9), l = T * (0.25 + rnd() * 0.5);
    ctx.moveTo(x, y); ctx.lineTo(x + l, y);
  }
  ctx.stroke();
  if (adentro && X) {
    // cosas en el agua (lejos de los puentes)
    for (let i = 0; i < 9; i++) {
      const x = rnd() * W;
      if (PUENTES.some((b) => Math.abs(x - b.x) < b.w / 2 + 0.9)) continue;
      const y = y0 + T * (0.55 + rnd() * 0.9);
      enAgua(ctx, pal, X(x), y, T, rnd);
    }
  }
  // orillas: la de arriba muestra la pared de tierra; la de abajo, el borde
  for (const [y, dir] of [[y0, 1], [y1, -1]]) {
    if (dir > 0) {
      ctx.fillStyle = pal.orilla;
      ctx.fillRect(x0, y - T * 0.14, x1 - x0, T * 0.34);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x0, y + T * 0.16, x1 - x0, T * 0.08);
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x0, y - T * 0.2, x1 - x0, T * 0.08);
      ctx.fillStyle = pal.orilla;
      ctx.fillRect(x0, y - T * 0.12, x1 - x0, T * 0.24);
    }
    // piedras de la orilla
    for (let x = x0 - T * 0.2; x < x1; x += T * (0.28 + rnd() * 0.22)) {
      const r = T * (0.12 + rnd() * 0.1);
      const py = y + (dir > 0 ? -T * 0.04 : T * 0.02) + (rnd() - 0.5) * T * 0.08;
      ctx.fillStyle = rnd() < 0.7 ? pal.orillaL : pal.piedraO;
      ctx.beginPath(); ctx.ellipse(x + r, py, r, r * 0.62, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.ellipse(x + r * 0.75, py - r * 0.22, r * 0.5, r * 0.22, 0, 0, TAU); ctx.fill();
    }
  }
}

function enAgua(ctx, pal, x, y, T, rnd) {
  const t = pal.enAgua;
  if (t === 'nenufar') {
    const r = T * (0.2 + rnd() * 0.12);
    ctx.fillStyle = 'rgba(0,40,60,0.2)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.1, y + r * 0.2, r, r * 0.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#4f9e3e';
    const a = rnd() * TAU;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.ellipse(x, y, r, r * 0.6, 0, a, a + TAU - 0.7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#72c255';
    ctx.beginPath(); ctx.ellipse(x - r * 0.2, y - r * 0.12, r * 0.45, r * 0.25, 0, 0, TAU); ctx.fill();
    if (rnd() < 0.4) {
      ctx.fillStyle = '#ffb3d1';
      for (let p = 0; p < 5; p++) { const an = (p / 5) * TAU; ctx.beginPath(); ctx.ellipse(x + Math.cos(an) * r * 0.22, y - r * 0.15 + Math.sin(an) * r * 0.14, r * 0.2, r * 0.12, an, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(x, y - r * 0.15, r * 0.1, 0, TAU); ctx.fill();
    }
  } else if (t === 'basura') {
    // botellas y gomas flotando en el arroyo
    const k = T * (0.9 + rnd() * 0.4);
    ctx.strokeStyle = 'rgba(220,225,200,0.4)'; ctx.lineWidth = Math.max(1, T * 0.04);
    ctx.beginPath(); ctx.ellipse(x, y + k * 0.04, k * 0.3, k * 0.1, 0, 0, TAU); ctx.stroke();
    if (rnd() < 0.7) botella(ctx, x, y, k, (rnd() - 0.5) * 1.2, BOTELLAS[Math.floor(rnd() * BOTELLAS.length)]);
    else { ctx.fillStyle = '#26262c'; ctx.beginPath(); ctx.ellipse(x, y, k * 0.22, k * 0.1, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#4b5a3c'; ctx.beginPath(); ctx.ellipse(x, y - k * 0.01, k * 0.1, k * 0.045, 0, 0, TAU); ctx.fill(); }
  } else if (t === 'rocas') {
    const r = T * (0.16 + rnd() * 0.14);
    ctx.strokeStyle = 'rgba(230,250,255,0.6)'; ctx.lineWidth = Math.max(1, T * 0.05);
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.2, r * 1.4, r * 0.6, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = pal.piedraO;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = pal.piedraL;
    ctx.beginPath(); ctx.ellipse(x - r * 0.25, y - r * 0.25, r * 0.45, r * 0.25, 0, 0, TAU); ctx.fill();
  } else {
    const r = T * (0.22 + rnd() * 0.18);
    ctx.fillStyle = 'rgba(0,40,80,0.2)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.1, y + r * 0.25, r, r * 0.55, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d8f2ff';
    ctx.beginPath();
    for (let k = 0; k < 6; k++) { const an = (k / 6) * TAU + rnd() * 0.5; const rr = r * (0.75 + rnd() * 0.3); ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr * 0.55); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(x - r * 0.2, y - r * 0.12, r * 0.4, r * 0.18, 0, 0, TAU); ctx.fill();
  }
}

function pintarPuente(ctx, cx, y0, y1, w, T, pal, rnd) {
  const x = cx - w / 2;
  const top = y0 - T * 0.5, alto = y1 - y0 + T * 1.0;
  // sombra sobre el agua y la cara de abajo del puente
  ctx.fillStyle = 'rgba(0,20,40,0.3)';
  rrPath(ctx, x + T * 0.14, top + T * 0.3, w, alto, T * 0.2); ctx.fill();
  ctx.fillStyle = pal.maderaO;
  rrPath(ctx, x, top, w, alto + T * 0.16, T * 0.2); ctx.fill();
  // tablones
  const n = Math.round(alto / (T * 0.3));
  const h = (alto - T * 0.08) / n;
  for (let i = 0; i < n; i++) {
    const py = top + T * 0.04 + i * h;
    const corr = (rnd() - 0.5) * T * 0.06;
    ctx.fillStyle = i % 3 === 1 ? pal.maderaL : pal.madera;
    rrPath(ctx, x + T * 0.1 + corr, py + T * 0.02, w - T * 0.2, h - T * 0.05, T * 0.05); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.fillRect(x + T * 0.14 + corr, py + T * 0.03, w - T * 0.28, h * 0.22);
    // vetas y clavos
    ctx.strokeStyle = 'rgba(80,45,20,0.28)'; ctx.lineWidth = Math.max(1, T * 0.025);
    ctx.beginPath();
    const vy = py + h * (0.4 + rnd() * 0.3);
    ctx.moveTo(x + T * 0.3 + rnd() * w * 0.2, vy); ctx.lineTo(x + w * (0.45 + rnd() * 0.3), vy + (rnd() - 0.5) * h * 0.2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(50,35,30,0.6)';
    for (const nx of [x + T * 0.24, x + w - T * 0.24]) { ctx.beginPath(); ctx.arc(nx + corr, py + h * 0.48, Math.max(0.8, T * 0.035), 0, TAU); ctx.fill(); }
  }
  // vigas de los costados con postes
  for (const bx of [x - T * 0.08, x + w - T * 0.2]) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    rrPath(ctx, bx + T * 0.05, top - T * 0.02, T * 0.3, alto + T * 0.24, T * 0.12); ctx.fill();
    ctx.fillStyle = pal.maderaO;
    rrPath(ctx, bx, top - T * 0.1, T * 0.28, alto + T * 0.2, T * 0.12); ctx.fill();
    ctx.fillStyle = pal.madera;
    rrPath(ctx, bx + T * 0.05, top - T * 0.07, T * 0.12, alto + T * 0.12, T * 0.06); ctx.fill();
    for (const py of [top - T * 0.18, top + alto / 2 - T * 0.17, top + alto - T * 0.18]) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      rrPath(ctx, bx - T * 0.04, py + T * 0.08, T * 0.42, T * 0.36, T * 0.1); ctx.fill();
      ctx.fillStyle = pal.maderaO;
      rrPath(ctx, bx - T * 0.07, py, T * 0.42, T * 0.36, T * 0.1); ctx.fill();
      ctx.fillStyle = pal.maderaL;
      rrPath(ctx, bx - T * 0.03, py + T * 0.03, T * 0.34, T * 0.16, T * 0.07); ctx.fill();
    }
  }
}

function decoracion(ctx, pal, x, y, s, r, r2) {
  ctx.lineJoin = 'round';
  const lw = Math.max(1, s * 0.06);
  const sombra = (rx, ry, dy = 0.05) => {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(x + s * 0.08, y + s * dy, rx * s, ry * s, 0, 0, TAU); ctx.fill();
  };
  if (pal.deco === 'arboles') {
    if (r < 0.6) {
      sombra(0.62, 0.22);
      ctx.fillStyle = '#7a5230'; ctx.strokeStyle = OL; ctx.lineWidth = lw;
      rrPath(ctx, x - s * 0.1, y - s * 0.5, s * 0.2, s * 0.55, s * 0.05); ctx.fill(); ctx.stroke();
      const verde = r2 < 0.5 ? ['#3a8f36', '#4aa841', '#6cc65a'] : ['#2f8040', '#3f9a4c', '#62bb68'];
      for (const [dx, dy, rr] of [[-0.25, -0.75, 0.38], [0.25, -0.78, 0.36], [0, -1.05, 0.42]]) {
        ctx.fillStyle = verde[0]; ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, rr * s, 0, TAU); ctx.fill(); ctx.stroke();
      }
      for (const [dx, dy, rr] of [[-0.25, -0.75, 0.38], [0.25, -0.78, 0.36], [0, -1.05, 0.42]]) {
        ctx.fillStyle = verde[1]; ctx.beginPath(); ctx.arc(x + dx * s - rr * s * 0.12, y + dy * s - rr * s * 0.14, rr * s * 0.8, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = verde[2];
      ctx.beginPath(); ctx.arc(x - s * 0.14, y - s * 1.17, s * 0.17, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x - s * 0.36, y - s * 0.86, s * 0.11, 0, TAU); ctx.fill();
      if (r2 > 0.7) {
        ctx.fillStyle = '#ff5a5a';
        for (const [dx, dy] of [[0.2, -0.7], [-0.1, -0.95], [0.3, -1.0], [-0.35, -0.65]]) { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, s * 0.055, 0, TAU); ctx.fill(); }
      }
    } else if (r < 0.85) {
      sombra(0.45, 0.16, 0.02);
      ctx.strokeStyle = OL; ctx.lineWidth = lw;
      for (const [dx, rr] of [[-0.2, 0.25], [0.18, 0.27], [0, 0.3]]) { ctx.fillStyle = '#4c9a3e'; ctx.beginPath(); ctx.arc(x + dx * s, y - s * 0.2, rr * s, 0, TAU); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = '#6cbd55';
      for (const [dx, rr] of [[-0.24, 0.13], [0.12, 0.15], [-0.04, 0.16]]) { ctx.beginPath(); ctx.arc(x + dx * s, y - s * 0.3, rr * s, 0, TAU); ctx.fill(); }
      if (r2 < 0.5) {
        ctx.fillStyle = r2 < 0.25 ? '#ffffff' : '#ffd84a';
        for (const [dx, dy] of [[-0.25, -0.3], [0.1, -0.4], [0.25, -0.15], [-0.05, -0.12]]) { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, s * 0.05, 0, TAU); ctx.fill(); }
      }
    } else {
      piedra(ctx, x, y, s * 0.5, pal);
    }
  } else if (pal.deco === 'villa') {
    if (r < 0.6) casilla(ctx, x, y, s, r / 0.6, r2);
    else if (r < 0.8) botella(ctx, x, y, s * 1.2, r2 * 6, BOTELLAS[Math.floor(r2 * BOTELLAS.length)]);
    else piedra(ctx, x, y, s * 0.35, pal);
  } else if (pal.deco === 'cactus') {
    if (r < 0.5) {
      sombra(0.42, 0.14, 0.02);
      ctx.strokeStyle = OL; ctx.lineWidth = lw;
      const brazo = (bx, by, bw, bh) => {
        ctx.fillStyle = '#4f9a52'; rrPath(ctx, bx, by, bw, bh, bw / 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#6fbf6e'; rrPath(ctx, bx + bw * 0.18, by + bw * 0.2, bw * 0.3, bh - bw * 0.5, bw * 0.15); ctx.fill();
      };
      brazo(x - s * 0.13, y - s * 0.98, s * 0.26, s * 0.98);
      brazo(x - s * 0.4, y - s * 0.72, s * 0.17, s * 0.36);
      brazo(x + s * 0.23, y - s * 0.82, s * 0.17, s * 0.42);
      ctx.strokeStyle = 'rgba(30,60,30,0.4)'; ctx.lineWidth = Math.max(1, s * 0.025);
      ctx.beginPath(); ctx.moveTo(x + s * 0.04, y - s * 0.9); ctx.lineTo(x + s * 0.04, y - s * 0.08); ctx.stroke();
      ctx.fillStyle = r2 < 0.5 ? '#ff7a8a' : '#ffd166';
      ctx.beginPath(); ctx.arc(x, y - s * 1.0, s * 0.08, 0, TAU); ctx.fill();
    } else if (r < 0.65) {
      // mesa de roca roja
      sombra(0.7, 0.18, 0.02);
      ctx.strokeStyle = OL; ctx.lineWidth = lw;
      ctx.fillStyle = '#a8522c';
      ctx.beginPath(); ctx.moveTo(x - s * 0.6, y); ctx.lineTo(x - s * 0.45, y - s * 0.55); ctx.lineTo(x + s * 0.4, y - s * 0.6); ctx.lineTo(x + s * 0.62, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d07a45';
      ctx.beginPath(); ctx.ellipse(x - s * 0.02, y - s * 0.57, s * 0.43, s * 0.1, -0.05, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(80,30,10,0.35)'; ctx.lineWidth = Math.max(1, s * 0.03);
      ctx.beginPath(); ctx.moveTo(x - s * 0.5, y - s * 0.3); ctx.lineTo(x + s * 0.5, y - s * 0.32); ctx.moveTo(x - s * 0.55, y - s * 0.14); ctx.lineTo(x + s * 0.56, y - s * 0.15); ctx.stroke();
    } else piedra(ctx, x, y, s * (0.4 + r * 0.3), pal);
  } else {
    if (r < 0.65) {
      sombra(0.5, 0.17, 0);
      ctx.strokeStyle = OL; ctx.lineWidth = lw;
      ctx.fillStyle = '#6b4a32'; rrPath(ctx, x - s * 0.07, y - s * 0.22, s * 0.14, s * 0.24, s * 0.03); ctx.fill(); ctx.stroke();
      for (const [w, yy, c, c2] of [[0.5, -0.25, '#2f7a5a', '#3f9670'], [0.4, -0.6, '#358a65', '#46a27b'], [0.28, -0.92, '#3d9a70', '#52b486']]) {
        ctx.fillStyle = c; ctx.beginPath();
        ctx.moveTo(x - w * s, y + yy * s + s * 0.1); ctx.lineTo(x, y + yy * s - s * 0.45); ctx.lineTo(x + w * s, y + yy * s + s * 0.1); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = c2; ctx.beginPath();
        ctx.moveTo(x - w * s * 0.75, y + yy * s + s * 0.05); ctx.lineTo(x, y + yy * s - s * 0.4); ctx.lineTo(x - w * s * 0.1, y + yy * s + s * 0.05); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f4fbff'; ctx.beginPath();
        ctx.moveTo(x - w * s * 0.45, y + yy * s - s * 0.12); ctx.lineTo(x, y + yy * s - s * 0.45); ctx.lineTo(x + w * s * 0.45, y + yy * s - s * 0.12);
        ctx.quadraticCurveTo(x, y + yy * s - s * 0.02, x - w * s * 0.45, y + yy * s - s * 0.12); ctx.closePath(); ctx.fill();
      }
    } else if (r < 0.8) {
      // montoncito de nieve
      sombra(0.5, 0.12, 0.02);
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = 'rgba(90,120,160,0.6)'; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.ellipse(x, y - s * 0.1, s * 0.5, s * 0.22, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#dceaf7'; ctx.beginPath(); ctx.ellipse(x + s * 0.15, y - s * 0.08, s * 0.25, s * 0.08, 0, 0, TAU); ctx.fill();
    } else piedra(ctx, x, y, s * 0.5, pal);
  }
}

function piedra(ctx, x, y, s, pal) {
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(x + s * 0.12, y + s * 0.05, s * 0.8, s * 0.28, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = pal.piedraO; ctx.strokeStyle = OL; ctx.lineWidth = Math.max(1, s * 0.1);
  ctx.beginPath(); ctx.ellipse(x, y - s * 0.3, s * 0.7, s * 0.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = pal.piedra; ctx.beginPath(); ctx.ellipse(x - s * 0.08, y - s * 0.4, s * 0.52, s * 0.34, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = pal.piedraL; ctx.beginPath(); ctx.ellipse(x - s * 0.22, y - s * 0.52, s * 0.25, s * 0.14, 0, 0, TAU); ctx.fill();
}

export function rrPath(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Agua viva del río (se dibuja en cada cuadro): corriente, olitas, brillos y espuma en los puentes
const BRILLOS = Array.from({ length: 16 }, (_, i) => { const r = mulberry32(i * 7 + 3); return [r(), r(), r() * 6]; });
export function pintarOlas(ctx, L, t, pal) {
  const { T, ox, oy, cw } = L;
  const y0 = oy + RIO_A * T, y1 = oy + RIO_B * T;
  ctx.save();
  ctx.beginPath();
  // tramos de agua sin los puentes
  let xa = 0;
  for (const b of PUENTES) {
    const xb = ox + (b.x - b.w / 2 - 0.15) * T;
    ctx.rect(xa, y0 + T * 0.2, xb - xa, y1 - y0 - T * 0.32);
    xa = ox + (b.x + b.w / 2 + 0.15) * T;
  }
  ctx.rect(xa, y0 + T * 0.2, cw - xa, y1 - y0 - T * 0.32);
  ctx.clip();
  ctx.lineCap = 'round';
  // corriente: rayas largas y suaves que van hacia la derecha
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = Math.max(1, T * 0.06);
  ctx.beginPath();
  for (let fila = 0; fila < 4; fila++) {
    const y = y0 + T * (0.5 + fila * 0.34);
    const sep = T * (3.1 + fila * 0.4);
    const vel = T * (0.9 + (fila % 2) * 0.35);
    const desf = ((t * vel + fila * T * 1.7) % sep) - sep;
    for (let x = desf; x < cw + sep; x += sep) {
      const l = T * (0.9 + ((fila * 3 + Math.round(x / sep)) % 3) * 0.35);
      ctx.moveTo(x, y); ctx.lineTo(x + l, y + Math.sin(x * 0.03 + t) * T * 0.03);
    }
  }
  ctx.stroke();
  // olitas
  ctx.strokeStyle = pal.espuma;
  ctx.lineWidth = Math.max(1.2, T * 0.07);
  ctx.beginPath();
  const largo = T * 0.55;
  for (let fila = 0; fila < 3; fila++) {
    const y = y0 + T * (0.45 + fila * 0.55);
    const vel = T * (0.7 + fila * 0.25);
    const sep = T * 2.3;
    const desf = ((t * vel + fila * T * 0.9) % sep) - sep;
    for (let x = desf; x < cw + sep; x += sep) {
      const yy = y + Math.sin((x + t * 40) * 0.05) * T * 0.05;
      ctx.moveTo(x, yy);
      ctx.quadraticCurveTo(x + largo / 2, yy - T * 0.1, x + largo, yy);
    }
  }
  ctx.stroke();
  // espuma que lame las orillas
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = Math.max(1, T * 0.08);
  ctx.beginPath();
  for (const [yb, d] of [[y0 + T * 0.28, 1], [y1 - T * 0.2, -1]]) {
    for (let x = 0; x <= cw; x += T * 0.25) {
      const yy = yb + d * (Math.sin(x * 0.09 + t * 2.2 * d) * 0.5 + 0.5) * T * 0.08;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
  }
  ctx.stroke();
  // brillitos que titilan
  for (const [bx, by, fase] of BRILLOS) {
    const k = Math.sin(t * 2.3 + fase * 3);
    if (k < 0.55) continue;
    const a = (k - 0.55) / 0.45;
    const x = ((bx * cw + t * T * 0.8) % (cw + T)) - T * 0.5, y = y0 + T * 0.45 + by * (y1 - y0 - T * 0.9);
    const r = T * 0.16 * a;
    ctx.fillStyle = `rgba(255,255,255,${0.9 * a})`;
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.fill();
  }
  ctx.restore();
  // remolinos donde el agua choca con los puentes
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = Math.max(1, T * 0.06);
  ctx.lineCap = 'round';
  for (const b of PUENTES) {
    const xi = ox + (b.x - b.w / 2 - 0.2) * T, xd = ox + (b.x + b.w / 2 + 0.2) * T;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const y = y0 + T * (0.55 + i * 0.5);
      const k = (t * 1.6 + i * 0.37) % 1;
      // río abajo: estela en V que se aleja
      ctx.moveTo(xd + k * T * 0.9, y - T * 0.08 - k * T * 0.12);
      ctx.quadraticCurveTo(xd + k * T * 0.9 + T * 0.2, y, xd + k * T * 0.9, y + T * 0.08 + k * T * 0.12);
      // río arriba: espuma que se junta contra el puente
      const k2 = (t * 1.2 + i * 0.5) % 1;
      ctx.moveTo(xi - T * 0.35 + k2 * T * 0.25, y - T * 0.1);
      ctx.lineTo(xi - T * 0.1 + k2 * T * 0.05, y);
    }
    ctx.globalAlpha = 0.8;
    ctx.stroke();
  }
  ctx.restore();
}

export function hayPuente(x) {
  return PUENTES.some((b) => Math.abs(x - b.x) <= b.w / 2 + 0.1);
}
