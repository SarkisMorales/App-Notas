// Modo Primera persona: los personajes del juego (dibujados con código) pasados a "fotogramas" para el mundo 3D.
// Cada pose se dibuja una sola vez en un lienzo, se sube a la placa de video y se reusa.

import { CanvasTexture, SRGBColorSpace, LinearFilter, LinearMipmapLinearFilter, BufferGeometry, BufferAttribute } from './vendor/tres.min.js';
import { dibujarSprite, EQUIPOS, ALTURA_SPRITE, VUELO } from './dibujo.js';
import { volumen, Render } from './render.js';

const TAU = Math.PI * 2;
export const KF = 1.08; // tamaño de los personajes en el mundo 3D (casillas por cada 32 unidades de dibujo)
const PASOS = 8; // fotogramas al caminar
const QUIETO = { t: 0.31, n: 3 };
const VOLANDO = { t: 0.057, n: 6 };
const GIRAN = new Set(['torreta', 'mangrullo', 'catapulta']); // el arma apunta: hay un dibujo por dirección
const MAX = 260; // fotogramas guardados a la vez (los más viejos se tiran)

export class Fotogramas {
  constructor(renderer) {
    this.renderer = renderer;
    this.cv = document.createElement('canvas');
    this.ctx = this.cv.getContext('2d', { willReadFrequently: false });
    this.mide = document.createElement('canvas');
    this.mide.width = 120; this.mide.height = 110;
    this.mctx = this.mide.getContext('2d', { willReadFrequently: true });
    this.fichas = new Map();
    this.guardados = new Map();
    this.reloj = 0;
    this.nuevos = 0; // cuántos se dibujaron en este cuadro
  }

  params(team, esp, pose, k, carta, extra) {
    const a = { eq: EQUIPOS[team], anda: 0, mov: false, alza: 0, golpe: 0, espalda: esp, t: 0.2, semilla: 0.4, ang: -Math.PI / 2 + 0.25, cargando: false, furia: false, nada: false };
    if (pose === 'anda') { a.mov = true; a.anda = (k / PASOS) * TAU; a.t = k * 0.057; }
    else if (pose === 'quieto') a.t = k * (VUELO[carta] ? VOLANDO.t : QUIETO.t);
    else if (pose === 'alza') a.alza = [0.35, 0.7, 1][k];
    else if (pose === 'golpe') a.golpe = [1, 0.7, 0.4, 0.15][k];
    if (extra & 1) a.furia = true;
    if (extra & 2) a.cargando = true;
    if (extra >> 2) a.ang = ((extra >> 2) - 1) * (TAU / 12);
    return a;
  }

  // Rectángulo que ocupa el personaje en todas sus poses (en unidades de dibujo)
  ficha(carta, esp) {
    const kf = `${carta}|${esp ? 1 : 0}`;
    let f = this.fichas.get(kf);
    if (f) return f;
    const alto = (ALTURA_SPRITE[carta] || 1.3) * 32;
    const e = Math.min(0.62, 62 / alto), c = this.mctx, W = 120, H = 110, ox = 60, oy = 88;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
    c.setTransform(e, 0, 0, e, ox, oy);
    const poses = [['anda', 0], ['anda', 2], ['anda', 4], ['anda', 6], ['quieto', 0], ['quieto', 2], ['alza', 0], ['alza', 1], ['alza', 2], ['golpe', 0], ['golpe', 1], ['golpe', 2]];
    for (const [p, k] of poses) { c.save(); dibujarSprite(c, carta, this.params(0, esp, p, k, carta, 0)); c.restore(); }
    if (GIRAN.has(carta)) for (let i = 1; i <= 12; i++) { c.save(); dibujarSprite(c, carta, this.params(0, esp, 'golpe', 0, carta, i << 2)); c.restore(); }
    const d = c.getImageData(0, 0, W, H).data;
    let x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < x0) { x0 = 40; x1 = 80; y0 = 40; y1 = 90; }
    const m = 3;
    const cja = { x0: (x0 - ox) / e - m, x1: (x1 + 1 - ox) / e + m, y0: (y0 - oy) / e - m, y1: (y1 + 1 - oy) / e + m };
    const w = cja.x1 - cja.x0, h = cja.y1 - cja.y0;
    const px = Math.min(5.2, 300 / Math.max(w, h));
    const k = KF / 32;
    const geo = new BufferGeometry();
    const L = cja.x0 * k, R = cja.x1 * k, B = -cja.y1 * k, A = -cja.y0 * k;
    geo.setAttribute('position', new BufferAttribute(new Float32Array([L, B, 0, R, B, 0, R, A, 0, L, A, 0]), 3));
    geo.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    f = { caja: cja, px, w: Math.ceil(w * px), h: Math.ceil(h * px), geo, alto: A, gira: GIRAN.has(carta) };
    this.fichas.set(kf, f);
    return f;
  }

  textura(carta, team, esp, pose, k, extra = 0) {
    const clave = `${carta}|${team}|${esp ? 1 : 0}|${pose}${k}|${extra}`;
    let g = this.guardados.get(clave);
    if (!g) {
      const f = this.ficha(carta, esp);
      const cv = this.cv, c = this.ctx;
      cv.width = f.w; cv.height = f.h; // también lo limpia
      c.setTransform(f.px, 0, 0, f.px, -f.caja.x0 * f.px, -f.caja.y0 * f.px);
      c.save();
      dibujarSprite(c, carta, this.params(team, esp, pose, k, carta, extra));
      c.restore();
      volumen(c, f.caja, 1.1);
      g = { tex: this.subir(cv), uso: 0 };
      this.guardados.set(clave, g);
      this.nuevos++;
    }
    g.uso = this.reloj;
    return g.tex;
  }

  subir(cv) {
    const tex = new CanvasTexture(cv);
    tex.colorSpace = SRGBColorSpace;
    tex.minFilter = LinearMipmapLinearFilter; tex.magFilter = LinearFilter;
    tex.anisotropy = 2;
    this.renderer.initTexture(tex); // se sube ya: el lienzo se reusa para el próximo
    return tex;
  }

  // Dibujos sueltos (piedras, flechas, bolas de fuego...): se reusan los de la batalla vista desde arriba
  proyectil(visual, team) {
    const clave = `p|${visual}|${team}`;
    let g = this.guardados.get(clave);
    if (!g) {
      const cv = this.cv, c = this.ctx, S = 128, T = 100;
      cv.width = cv.height = S;
      const nada = () => {};
      const falso = { ctx: c, L: { T }, t: 0.3, X: () => S / 2, Y: () => S / 2 + 9 * T, fx: { agregar: nada, fuego: nada } };
      Render.prototype.proyectiles.call(falso, { proys: [{ visual, team, x: 0, y: 0, tx: 1000, ty: 0, total: 1000, z0: 9, aereoObj: false }] }, false);
      g = { tex: this.subir(cv), uso: 1e12 };
      this.guardados.set(clave, g);
    }
    return g.tex;
  }

  cuadro() {
    this.reloj++;
    this.nuevos = 0;
    if (this.guardados.size > MAX && this.reloj % 30 === 0) {
      const viejos = [...this.guardados.entries()].filter(([, g]) => g.uso < this.reloj - 120).sort((a, b) => a[1].uso - b[1].uso);
      for (const [k, g] of viejos.slice(0, this.guardados.size - MAX + 30)) { g.tex.dispose(); this.guardados.delete(k); }
    }
  }

  soltar() {
    for (const g of this.guardados.values()) g.tex.dispose();
    for (const f of this.fichas.values()) f.geo.dispose();
    this.guardados.clear(); this.fichas.clear();
  }
}
