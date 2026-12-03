// Dibuja la batalla en el lienzo: arena, torres, tropas, proyectiles, hechizos, efectos y barras de vida.

import { W, H, RIO_A, RIO_B, BOLSILLO, PUENTES } from './config.js';
import { CARTAS, statsCarta } from './cartas.js';
import { EQUIPOS, dibujarSprite, setTinte, torreLateral, torreRey, escombros, ALTURA_SPRITE, VUELO } from './dibujo.js';
import { pintarArena, pintarOlas, PALETAS, rrPath } from './arena.js';
import { Efectos } from './efectos.js';
import { Ambiente } from './ambiente.js';

const TAU = Math.PI * 2;
const COL_VIDA = ['#3f92ff', '#ff4b4b'];
const COL_VIDA_O = ['#1c56c4', '#b51d24'];
const lerp = (a, b, t) => a + (b - a) * t;
// qué tan alto vuela cada proyectil (los que van en curva)
const ARCO = { piedra: 1.2, bala: 0.6, petardo: 1.6, roca: 3.2 };
const K = 1.2; // tamaño de las tropas respecto de la casilla

// cuánto dura la animación del golpe (segundos)
const DUR_GOLPE = { catapulta: 0.55, globo: 0.45, granadero: 0.32, yaguarete: 0.3 };

const CAJA_TORRE = { rey: { x0: -72, y0: -142, x1: 72, y1: 62 }, lateral: { x0: -54, y0: -136, x1: 54, y1: 50 } };

// Luz de costado sobre lo que ya está dibujado: más claro a la izquierda y arriba, más oscuro abajo a la derecha
export function volumen(c, caja, fuerza = 1) {
  c.save();
  c.globalCompositeOperation = 'source-atop';
  const w = caja.x1 - caja.x0, h = caja.y1 - caja.y0;
  const g = c.createLinearGradient(caja.x0, 0, caja.x1, 0);
  g.addColorStop(0, `rgba(255,250,235,${0.16 * fuerza})`); g.addColorStop(0.32, 'rgba(255,250,235,0)');
  g.addColorStop(0.62, 'rgba(30,15,50,0)'); g.addColorStop(1, `rgba(30,15,50,${0.2 * fuerza})`);
  c.fillStyle = g; c.fillRect(caja.x0, caja.y0, w, h);
  const g2 = c.createLinearGradient(0, caja.y0, 0, caja.y1);
  g2.addColorStop(0, `rgba(255,255,240,${0.1 * fuerza})`); g2.addColorStop(0.3, 'rgba(255,255,240,0)');
  g2.addColorStop(0.75, 'rgba(30,15,50,0)'); g2.addColorStop(1, `rgba(30,15,50,${0.16 * fuerza})`);
  c.fillStyle = g2; c.fillRect(caja.x0, caja.y0, w, h);
  c.restore();
}

export class Render {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.fondo = document.createElement('canvas');
    this.fx = new Efectos();
    this.amb = new Ambiente();
    const hc = document.createElement('canvas');
    this.hoja = { cv: hc, ctx: hc.getContext('2d'), ax: 0, ay: 0, grad: null };
    this.conVolumen = true;
    this.vista = new Map();
    this.fantasmas = [];
    this.cache = {};
    this.paleta = PALETAS.pampa;
    this.paletaId = 'pampa';
    this.t = 0;
    this.L = null;
  }

  medir(paletaId, arriba, abajo) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = window.innerWidth, ch = window.innerHeight;
    this.cv.width = Math.round(cw * dpr);
    this.cv.height = Math.round(ch * dpr);
    this.cv.style.width = cw + 'px';
    this.cv.style.height = ch + 'px';
    const alto = ch - arriba - abajo;
    const T = Math.min(cw / 18.3, alto / 33.6);
    const ox = (cw - W * T) / 2;
    const oy = ch - abajo - H * T - T * 0.35;
    this.L = { T, ox, oy, cw, ch, dpr };
    this.paletaId = paletaId;
    this.paleta = PALETAS[paletaId] || PALETAS.pampa;
    this.fondo.width = this.cv.width;
    this.fondo.height = this.cv.height;
    const f = this.fondo.getContext('2d');
    f.setTransform(dpr, 0, 0, dpr, 0, 0);
    pintarArena(f, this.L, this.paleta, 7 + paletaId.length);
    // hoja para dibujar cada tropa con volumen (luz arriba a la izquierda, sombra abajo a la derecha)
    const sMax = (T / 32) * K * 1.3;
    const hoja = this.hoja.cv;
    hoja.width = Math.ceil(150 * sMax * dpr);
    hoja.height = Math.ceil(190 * sMax * dpr);
    this.hoja.ax = 75 * sMax;
    this.hoja.ay = 150 * sMax;
    const g = this.hoja.ctx.createLinearGradient(-0.45, -0.95, 0.45, 0.05);
    g.addColorStop(0, 'rgba(255,248,225,0.24)'); g.addColorStop(0.38, 'rgba(255,248,225,0)');
    g.addColorStop(0.6, 'rgba(25,10,45,0)'); g.addColorStop(1, 'rgba(25,10,45,0.34)');
    this.hoja.grad = g;
    this.amb.preparar(this.L, this.paleta, paletaId.length);
    this.cache = {};
  }

  X = (x) => this.L.ox + x * this.L.T;
  Y = (y) => this.L.oy + y * this.L.T;

  aArena(px, py) {
    return [(px - this.L.ox) / this.L.T, (py - this.L.oy) / this.L.T];
  }

  reiniciar() { this.fx.limpiar(); this.vista.clear(); this.fantasmas = []; }

  // Las tropas que mueren se aplastan y se desvanecen en blanco en vez de desaparecer de golpe
  dibujarFantasmas() {
    const ctx = this.ctx, T = this.L.T;
    for (const f of this.fantasmas) {
      const k = f.t / 0.38;
      const vuelo = VUELO[f.carta] || 0;
      const sx = this.X(f.x), sy = this.Y(f.y) - vuelo * K * T * (1 - k * 0.7);
      const s = (T / 32) * K;
      const pinta = () => {
        ctx.save(); ctx.translate(sx, sy);
        if (f.clase === 'edificio') ctx.scale(s * (1 + k * 0.3), s * (1 - k * 0.65));
        else ctx.scale(s * f.flip * (1 + k * 0.35), s * (1 - k * 0.55));
        dibujarSprite(ctx, f.carta, { eq: EQUIPOS[f.team], anda: 0, mov: false, alza: 0, golpe: 0, espalda: f.esp, t: this.t, semilla: f.sem, ang: f.ang || 0 });
        ctx.restore();
      };
      ctx.globalAlpha = Math.max(0, 1 - k) * 0.85; pinta();
      setTinte('#ffffff'); ctx.globalAlpha = Math.max(0, 1 - k) * 0.75; pinta(); setTinte(null);
      ctx.globalAlpha = 1;
    }
  }

  // ------------------------------------------------------------------ caché de torres

  torreCache(tipo, team, parte, blanco = false) {
    const key = tipo + team + parte + (blanco ? 'b' : '');
    if (this.cache[key]) return this.cache[key];
    const { T, dpr } = this.L;
    const caja = CAJA_TORRE[tipo];
    const k = (T / 32) * dpr;
    const cv = document.createElement('canvas');
    cv.width = Math.ceil((caja.x1 - caja.x0) * k);
    cv.height = Math.ceil((caja.y1 - caja.y0) * k);
    const c = cv.getContext('2d');
    c.scale(k, k);
    c.translate(-caja.x0, -caja.y0);
    if (blanco) setTinte('#ffffff');
    const a = { eq: EQUIPOS[team], t: 0, golpe: 0, activa: true };
    if (tipo === 'rey') torreRey(c, a, parte); else torreLateral(c, a, parte);
    setTinte(null);
    if (!blanco) volumen(c, caja);
    this.cache[key] = { cv, caja };
    return this.cache[key];
  }

  ponerCache(o, sx, sy) {
    const s = this.L.T / 32;
    this.ctx.drawImage(o.cv, sx + o.caja.x0 * s, sy + o.caja.y0 * s, (o.caja.x1 - o.caja.x0) * s, (o.caja.y1 - o.caja.y0) * s);
  }

  // ------------------------------------------------------------------ cuadro

  dibujar(b, alpha, extra = {}) {
    const ctx = this.ctx;
    const { T, dpr } = this.L;
    const X = this.X, Y = this.Y;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.fondo, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let sx = 0, sy = 0;
    if (this.fx.sacudon > 0) {
      const f = this.fx.sacudon * T * 0.35;
      sx = (Math.random() - 0.5) * f; sy = (Math.random() - 0.5) * f;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.fondo, sx * dpr, sy * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, sx * dpr, sy * dpr);
    }
    pintarOlas(ctx, this.L, this.t, this.paleta);
    this.amb.dibujarSuelo(ctx, X, Y, T);
    this.fx.dibujarMarcas(ctx, X, Y, T);

    if (extra.preview) this.zonaProhibida(b, extra.preview);
    if (b.portales) this.portales(b);

    // sombras
    for (const e of b.ents) {
      if (!e.viva || e.clase === 'torre') continue;
      const x = lerp(e.px, e.x, alpha), y = lerp(e.py, e.y, alpha);
      const vuelo = VUELO[e.carta] || 0;
      ctx.fillStyle = vuelo ? 'rgba(0,0,0,0.16)' : 'rgba(0,0,0,0.26)';
      const r = e.r * T * (vuelo ? 0.8 : 1.05);
      ctx.beginPath(); ctx.ellipse(X(x), Y(y) + T * 0.04, r, r * 0.5, 0, 0, TAU); ctx.fill();
      if (e.jefe) {
        // aura del jefe: anillo rojo y dorado que late
        const p = 0.5 + 0.5 * Math.sin(this.t * 5 + e.id);
        ctx.strokeStyle = `rgba(255,${120 + p * 90},60,${0.45 + p * 0.35})`;
        ctx.lineWidth = T * (0.08 + p * 0.05);
        ctx.beginPath(); ctx.ellipse(X(x), Y(y) + T * 0.04, r * (1.35 + p * 0.15), r * (0.68 + p * 0.08), 0, 0, TAU); ctx.stroke();
      }
      if (e.desplegando > 0) {
        const k = 1 - e.desplegando / e.despliegueTotal;
        ctx.strokeStyle = EQUIPOS[e.team].glow + (0.6 * (1 - k)) + ')';
        ctx.lineWidth = T * 0.08;
        ctx.beginPath(); ctx.ellipse(X(x), Y(y), r * 1.3, r * 0.65, 0, 0, TAU); ctx.stroke();
      }
    }

    // terrestres y torres, ordenados por profundidad
    const tierra = [], aire = [];
    for (const e of b.ents) {
      if (e.clase === 'torre') tierra.push([e.y + (e.viva ? e.medio * 0.55 : -e.medio), e]);
      else if (e.viva) (e.aereo ? aire : tierra).push([lerp(e.py, e.y, alpha), e]);
    }
    tierra.sort((a, c) => a[0] - c[0]);
    aire.sort((a, c) => a[0] - c[0]);
    const barras = [];
    for (const [, e] of tierra) {
      if (e.clase === 'torre') this.torre(b, e, barras);
      else this.unidad(b, e, alpha, barras);
    }
    this.dibujarFantasmas();
    this.proyectiles(b, false);
    for (const [, e] of aire) this.unidad(b, e, alpha, barras);
    this.proyectiles(b, true);
    this.hechizos(b);
    this.fx.dibujar(ctx, X, Y, T);
    this.amb.dibujarAire(ctx, X, Y, T);
    for (const f of barras) f();
    if (extra.preview) this.vistaPrevia(b, extra.preview);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.fx.destelloPantalla > 0) {
      ctx.fillStyle = `rgba(255,255,235,${this.fx.destelloPantalla * 2.2})`;
      ctx.fillRect(0, 0, this.L.cw || 9999, this.L.ch || 9999);
    }
  }

  // Modo Defensa: tres portales donde estarían las torres rivales, de donde salen las oleadas
  portales(b) {
    const ctx = this.ctx, T = this.L.T, t = this.t;
    const activo = b.faseOla === 'ataque' ? 1 : 0.5;
    if (!this.brilloPortal) this.brilloPortal = {};
    for (const lado of Object.keys(b.portales)) {
      const p = b.portales[lado];
      const big = lado === 'centro' ? 1.2 : 1;
      const br = this.brilloPortal[lado] || 0;
      const rx = T * 1.15 * big * (1 + br * 0.12), ry = rx * 0.6;
      const sx = this.X(p.x), sy = this.Y(p.y);
      ctx.save();
      ctx.translate(sx, sy);
      // resplandor
      const g = ctx.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx * 1.9);
      g.addColorStop(0, `rgba(200,100,255,${0.3 * activo + br * 0.45})`);
      g.addColorStop(1, 'rgba(200,100,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, 0, rx * 1.9, ry * 1.9, 0, 0, TAU); ctx.fill();
      // aro de piedra
      ctx.fillStyle = '#24182f';
      ctx.beginPath(); ctx.ellipse(0, 0, rx * 1.12, ry * 1.14, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#5b4a6e';
      ctx.beginPath(); ctx.ellipse(0, -ry * 0.04, rx * 1.05, ry * 1.04, 0, 0, TAU); ctx.fill();
      // remolino
      const g2 = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g2.addColorStop(0, `rgba(255,235,255,${0.75 + br * 0.25})`);
      g2.addColorStop(0.22, '#d266ff');
      g2.addColorStop(0.62, '#5a1c9c');
      g2.addColorStop(1, '#1c0933');
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.94, ry * 0.92, 0, 0, TAU); ctx.fill();
      ctx.save();
      ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.94, ry * 0.92, 0, 0, TAU); ctx.clip();
      ctx.scale(1, 0.6);
      ctx.rotate(t * (1.2 + activo * 1.4) * (lado === 'der' ? -1 : 1));
      ctx.lineCap = 'round';
      for (let k = 0; k < 4; k++) {
        ctx.strokeStyle = k % 2 ? `rgba(255,190,255,${0.35 + 0.3 * activo})` : `rgba(140,60,220,${0.5 + 0.3 * activo})`;
        ctx.lineWidth = T * (k % 2 ? 0.07 : 0.13);
        ctx.beginPath();
        for (let i = 0; i <= 14; i++) {
          const f = i / 14, r = rx * (0.12 + f * 0.86), a = (k * TAU) / 4 + f * 2.6;
          if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.stroke();
      }
      ctx.restore();
      // runas que giran alrededor
      ctx.fillStyle = `rgba(255,200,255,${0.4 + 0.4 * activo})`;
      for (let i = 0; i < 6; i++) {
        const a = t * 0.6 + (i * TAU) / 6;
        ctx.beginPath(); ctx.arc(Math.cos(a) * rx * 1.08, Math.sin(a) * ry * 1.1, T * 0.06, 0, TAU); ctx.fill();
      }
      ctx.restore();
      if (Math.random() < 0.12 * activo + br * 0.3) {
        const an = Math.random() * TAU;
        this.fx.agregar({ tipo: 'chispa', x: p.x + Math.cos(an) * 0.8 * big, y: p.y + Math.sin(an) * 0.45 * big, z: 0.1, vz: 1.2 + Math.random() * 1.5, vida: 0.9, color: Math.random() < 0.5 ? '#e7a6ff' : '#ffffff', tam: 0.06 });
      }
    }
  }

  zonaProhibida(b, pv) {
    const c = CARTAS[pv.carta];
    if (c.tipo === 'hechizo') return;
    const ctx = this.ctx, X = this.X, Y = this.Y, T = this.L.T;
    ctx.save();
    ctx.fillStyle = 'rgba(255,40,50,0.22)';
    ctx.strokeStyle = 'rgba(255,90,90,0.55)';
    ctx.lineWidth = Math.max(1, T * 0.06);
    for (const lado of ['izq', 'der']) {
      const x0 = lado === 'izq' ? 0 : W / 2;
      const bolsillo = c.tipo !== 'edificio' && b.enBolsillo(0, x0 + 1, BOLSILLO + 0.5);
      const hasta = bolsillo ? BOLSILLO : RIO_B;
      ctx.fillRect(X(x0), Y(0), (W / 2) * T, hasta * T);
      ctx.beginPath(); ctx.moveTo(X(x0), Y(hasta)); ctx.lineTo(X(x0 + W / 2), Y(hasta)); ctx.stroke();
    }
    ctx.restore();
  }

  torre(b, e, barras) {
    const ctx = this.ctx, T = this.L.T;
    const sx = this.X(e.x), sy = this.Y(e.y);
    if (!e.viva) {
      ctx.save(); ctx.translate(sx, sy); ctx.scale(T / 32, T / 32);
      escombros(ctx, e.medio, e.id);
      ctx.restore();
      return;
    }
    let v = this.vista.get(e.id);
    if (!v) { v = { ang: e.mira }; this.vista.set(e.id, v); }
    let d = e.mira - v.ang;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    v.ang += d * 0.25;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(sx, sy + e.medio * T * 0.75, e.medio * T * 1.08, e.medio * T * 0.42, 0, 0, TAU); ctx.fill();
    const fondo = this.torreCache(e.tipoTorre, e.team, 'fondo');
    this.ponerCache(fondo, sx, sy);
    const dg = b.t - e.ultimoGolpe;
    const a = { eq: EQUIPOS[e.team], t: this.t, golpe: dg < 0.25 ? 1 - dg / 0.25 : 0, ang: v.ang, activa: e.activa };
    ctx.save(); ctx.translate(sx, sy); ctx.scale(T / 32, T / 32);
    if (e.tipoTorre === 'rey') torreRey(ctx, a, 'arma'); else torreLateral(ctx, a, 'arma');
    ctx.restore();
    this.ponerCache(this.torreCache(e.tipoTorre, e.team, 'frente'), sx, sy);
    a.fase = e.id * 1.3;
    ctx.save(); ctx.translate(sx, sy); ctx.scale(T / 32, T / 32);
    if (e.tipoTorre === 'rey') torreRey(ctx, a, 'banderas'); else torreLateral(ctx, a, 'banderas');
    ctx.restore();
    if (e.flash > 0) {
      ctx.globalAlpha = Math.min(1, e.flash / 0.12) * 0.45;
      this.ponerCache(this.torreCache(e.tipoTorre, e.team, 'fondo', true), sx, sy);
      ctx.globalAlpha = 1;
    }
    if (e.tipoTorre === 'rey' && !e.activa) this.zetas(sx + T * 1.9, sy - T * 2.6);
    if (e.lentoT > 0 && e.lentoF === 0) this.torreQuieta(e, sx, sy);
    barras.push(() => this.barraTorre(e, sx, sy));
  }

  // Torre congelada por la helada (bloque de hielo) o aturdida por el relámpago (estrellitas)
  torreQuieta(e, sx, sy) {
    const ctx = this.ctx, T = this.L.T;
    const alto = (e.altura + 0.9) * T, w = e.medio * 2.05 * T;
    ctx.save();
    if (e.efecto === 'aturde') {
      const cy = sy - alto;
      for (let i = 0; i < 4; i++) {
        const an = this.t * 5 + (i * TAU) / 4;
        const x = sx + Math.cos(an) * T * 0.8, y = cy + Math.sin(an) * T * 0.25;
        ctx.fillStyle = '#fff27a'; ctx.strokeStyle = '#24182f'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) { const a2 = (k / 10) * TAU, r = (k % 2 ? 0.07 : 0.17) * T; ctx.lineTo(x + Math.cos(a2) * r, y + Math.sin(a2) * r); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else {
      ctx.fillStyle = 'rgba(190,240,255,0.42)'; ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = Math.max(1.5, T * 0.08);
      rrPath(ctx, sx - w / 2, sy - alto, w, alto + e.medio * T * 0.55, T * 0.35); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sx - w * 0.3, sy - alto * 0.82); ctx.lineTo(sx - w * 0.12, sy - alto * 0.95);
      ctx.moveTo(sx + w * 0.22, sy - alto * 0.4); ctx.lineTo(sx + w * 0.34, sy - alto * 0.55);
      ctx.stroke();
    }
    ctx.restore();
  }

  zetas(x, y) {
    const ctx = this.ctx, T = this.L.T;
    ctx.save();
    ctx.font = `${Math.round(T * 0.6)}px Lilita, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const k = (this.t * 0.6 + i / 3) % 1;
      ctx.globalAlpha = Math.sin(k * Math.PI);
      const s = 0.6 + k * 0.6;
      ctx.font = `${Math.round(T * 0.5 * s)}px Lilita, system-ui, sans-serif`;
      ctx.lineWidth = T * 0.1; ctx.strokeStyle = '#24182f';
      ctx.strokeText('z', x + k * T * 0.9, y - k * T * 1.2);
      ctx.fillStyle = '#fff'; ctx.fillText('z', x + k * T * 0.9, y - k * T * 1.2);
    }
    ctx.restore();
  }

  barraTorre(e, sx, sy) {
    const ctx = this.ctx, T = this.L.T;
    const w = (e.tipoTorre === 'rey' ? 3.0 : 2.4) * T, h = T * 0.36;
    const arriba = e.team === 0;
    const y = arriba ? sy - (e.tipoTorre === 'rey' ? 4.7 : 3.55) * T : sy + (e.tipoTorre === 'rey' ? 2.05 : 1.62) * T;
    const x = sx - w / 2;
    const k = Math.max(0, e.hp / e.hpMax);
    ctx.fillStyle = '#24182f';
    rrPath(ctx, x - 2, y - 2, w + 4, h + 4, h / 2 + 2); ctx.fill();
    ctx.fillStyle = '#4a3f5c';
    rrPath(ctx, x, y, w, h, h / 2); ctx.fill();
    if (k > 0) {
      ctx.fillStyle = COL_VIDA[e.team];
      rrPath(ctx, x, y, Math.max(h, w * k), h, h / 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      rrPath(ctx, x + 2, y + 1.5, Math.max(h, w * k) - 4, h * 0.35, h * 0.2); ctx.fill();
    }
    ctx.font = `${Math.round(T * 0.42)}px Lilita, system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2, T * 0.12); ctx.strokeStyle = '#24182f';
    const txt = String(Math.ceil(e.hp));
    ctx.strokeText(txt, sx, y + h / 2 + 1); ctx.fillStyle = '#fff'; ctx.fillText(txt, sx, y + h / 2 + 1);
    if (e.tipoTorre === 'rey') {
      // coronita al costado
      const cx = x - T * 0.25, cy = y + h / 2;
      ctx.fillStyle = '#ffd34a'; ctx.strokeStyle = '#24182f'; ctx.lineWidth = Math.max(1.5, T * 0.07);
      ctx.beginPath();
      const s = T * 0.3;
      ctx.moveTo(cx - s, cy + s * 0.6); ctx.lineTo(cx - s, cy - s * 0.5); ctx.lineTo(cx - s * 0.5, cy); ctx.lineTo(cx, cy - s * 0.8); ctx.lineTo(cx + s * 0.5, cy); ctx.lineTo(cx + s, cy - s * 0.5); ctx.lineTo(cx + s, cy + s * 0.6); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  }

  parametrosAnim(b, u) {
    let alza = 0;
    if (u.estado === 'ataque' && u.desplegando <= 0) {
      const p = u.tAtk / u.cadencia;
      const w = Math.min(0.85, u.carga / u.cadencia + 0.2);
      if (p > 1 - w) alza = (p - (1 - w)) / w;
    }
    const dg = b.t - u.ultimoGolpe;
    const dur = DUR_GOLPE[u.carta] || 0.22;
    return { alza, golpe: dg < dur ? 1 - dg / dur : 0 };
  }

  unidad(b, u, alpha, barras) {
    const ctx = this.ctx, T = this.L.T;
    const x = lerp(u.px, u.x, alpha), y = lerp(u.py, u.y, alpha);
    let v = this.vista.get(u.id);
    if (!v) { v = { flip: u.team === 0 ? 1 : -1, esp: u.team === 0, semilla: (u.id * 1.37) % 6 }; this.vista.set(u.id, v); }
    if (Math.abs(u.dirX) > 0.2) v.flip = u.dirX > 0 ? 1 : -1;
    if (u.clase === 'tropa') v.esp = u.dirY < -0.3;
    const vuelo = VUELO[u.carta] || 0;
    let caida = 0, escala = 1;
    if (u.desplegando > 0) {
      const edad = u.despliegueTotal - u.desplegando;
      if (edad < 0.28) { const k = edad / 0.28; caida = (1 - k) * (1 - k) * 2.5; escala = 0.7 + 0.3 * k; }
    }
    const sx = this.X(x), sy = this.Y(y) - (vuelo * K + caida) * T;
    const { alza, golpe } = this.parametrosAnim(b, u);
    const nada = u.cruzaRio && y > RIO_A + 0.1 && y < RIO_B - 0.1 && !PUENTES.some((p) => Math.abs(x - p.x) < p.w / 2);
    const a = {
      eq: EQUIPOS[u.team], anda: u.anda, mov: u.estado === 'mover' && u.desplegando <= 0,
      alza, golpe, espalda: v.esp, t: this.t, semilla: v.semilla, nada,
      ang: u.mira, cargando: !!u.cargando,
    };
    const s = (T / 32) * escala * K;
    // ---- animación general: pasos con rebote, respiración, inclinarse, cargar y tirarse al golpe
    const quieto = u.lentoT > 0 && u.lentoF === 0;
    let sqx = 1, sqy = 1, rot = 0, dx = 0, dy = 0;
    if (u.clase === 'tropa' && !quieto) {
      if (a.mov) {
        const paso = Math.cos(u.anda * 2);
        sqy = 1 + paso * 0.035; sqx = 1 - paso * 0.03;
        rot = (u.cargando ? 0.12 : 0.055) * (v.esp ? 0.35 : 1);
      } else {
        const resp = Math.sin(this.t * 2.4 + v.semilla);
        sqy = 1 + resp * 0.02; sqx = 1 - resp * 0.014;
      }
      rot += -0.1 * alza + 0.15 * golpe;
      dx = golpe * 3.5 - alza * 1.4;
      sqy *= 1 - alza * 0.05 + golpe * 0.04; sqx *= 1 + alza * 0.05 - golpe * 0.03;
      if (vuelo) dy = Math.sin(this.t * 2.2 + v.semilla) * 2.2;
    } else if (u.clase === 'edificio') {
      sqy = 1 - golpe * 0.05; sqx = 1 + golpe * 0.04;
    }
    if (u.flash > 0) { const k = Math.min(1, u.flash / 0.12); sqx *= 1 + 0.08 * k; sqy *= 1 - 0.08 * k; }
    if (u.desplegando > 0) {
      const edad = u.despliegueTotal - u.desplegando;
      if (edad >= 0.28 && edad < 0.52) { const k = Math.sin(((edad - 0.28) / 0.24) * Math.PI) * 0.2; sqx *= 1 + k; sqy *= 1 - k; }
    }
    const cuerpo = u.clase === 'tropa' && !u.proyectil && u.alcance < 1.5 && u.carta !== 'abejas' && u.carta !== 'globo';
    // con volumen: se dibuja en una hoja aparte, se le pone luz y sombra encima y se copia
    const H = this.hoja;
    const pintar = (conTrazo = false, volumen = false) => {
      const c = volumen ? H.ctx : ctx;
      const dpr = this.L.dpr;
      // solo se trabaja sobre el rectángulo de esta tropa (en píxeles de la hoja)
      const hs = (ALTURA_SPRITE[u.carta] || 1.3) * 32 * s * (u.clase === 'edificio' ? 1 : 1.05);
      let rx = 0, ry = 0, rw = 0, rh = 0;
      if (volumen) {
        rx = Math.max(0, Math.floor((H.ax - hs * 1.35) * dpr));
        ry = Math.max(0, Math.floor((H.ay - hs * 1.6) * dpr));
        rw = Math.min(H.cv.width - rx, Math.ceil(hs * 2.7 * dpr));
        rh = Math.min(H.cv.height - ry, Math.ceil(hs * 2.0 * dpr));
      }
      c.save();
      if (volumen) {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(rx, ry, rw, rh);
        c.setTransform(dpr, 0, 0, dpr, H.ax * dpr, H.ay * dpr);
      } else c.translate(sx, sy);
      if (u.clase === 'edificio') c.scale(s * sqx, s * sqy);
      else c.scale(s * v.flip * sqx, s * sqy);
      c.rotate(rot);
      c.translate(dx, dy);
      if (nada) { c.beginPath(); c.rect(-60, -120, 120, 112); c.clip(); }
      dibujarSprite(c, u.carta, a);
      // estela del golpe cuerpo a cuerpo
      if (conTrazo && cuerpo && golpe > 0.25) {
        const alto = (ALTURA_SPRITE[u.carta] || 1.3) * 32 * 0.55;
        c.strokeStyle = `rgba(255,255,255,${(golpe - 0.25) * 1.1})`;
        c.lineWidth = 3.2; c.lineCap = 'round';
        c.beginPath(); c.arc(4, -alto, alto * 0.95 + 4, -1.25, 0.75 - (1 - golpe) * 0.8); c.stroke();
      }
      c.restore();
      if (volumen && rw > 0 && rh > 0) {
        c.save();
        c.beginPath(); c.setTransform(1, 0, 0, 1, 0, 0); c.rect(rx, ry, rw, rh); c.clip();
        c.setTransform(dpr * hs, 0, 0, dpr * hs, H.ax * dpr, H.ay * dpr);
        c.globalCompositeOperation = 'source-atop';
        c.fillStyle = H.grad;
        c.fillRect(-1.4, -1.7, 2.8, 2.1);
        c.restore();
        ctx.drawImage(H.cv, rx, ry, rw, rh, sx - H.ax + rx / dpr, sy - H.ay + ry / dpr, rw / dpr, rh / dpr);
      }
    };
    if (u.clase === 'edificio') a.ang = u.mira;
    pintar(true, this.conVolumen && (ALTURA_SPRITE[u.carta] || 1.3) >= 0.9);
    // polvito al caminar de los pesados
    if (a.mov && !vuelo && u.r >= 0.6 && Math.random() < 0.05) {
      this.fx.agregar({ tipo: 'nube', x: x - u.dirX * u.r, y: y - u.dirY * u.r * 0.5, z: 0.05, vz: 0.3, vida: 0.45, tam: 0.2 + u.r * 0.12, color: 'rgba(240,230,210,' });
    }
    if (u.flash > 0) {
      setTinte('#ffffff');
      ctx.globalAlpha = Math.min(1, u.flash / 0.12) * 0.7;
      pintar();
      ctx.globalAlpha = 1; setTinte(null);
    }
    if (u.lentoT > 0) this.efectoUnidad(u, pintar, sx, sy, s);
    if (nada) {
      ctx.strokeStyle = 'rgba(230,250,255,0.85)';
      ctx.lineWidth = Math.max(1.2, T * 0.07);
      const k = (this.t * 2) % 1;
      ctx.beginPath(); ctx.ellipse(sx, sy - 8 * s, T * (0.6 + k * 0.4), T * (0.22 + k * 0.12), 0, 0, TAU);
      ctx.globalAlpha = 1 - k; ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (u.desplegando > 0 && u.despliegueTotal > 0.5) {
      // relojito de despliegue
      const k = 1 - u.desplegando / u.despliegueTotal;
      const cy = sy - ((ALTURA_SPRITE[u.carta] || 1.3) * K + 0.35) * T;
      ctx.fillStyle = 'rgba(36,24,47,0.75)';
      ctx.beginPath(); ctx.arc(sx, cy, T * 0.26, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(sx, cy); ctx.arc(sx, cy, T * 0.2, -Math.PI / 2, -Math.PI / 2 + k * TAU); ctx.closePath(); ctx.fill();
    }
    if (u.hp < u.hpMax || u.clase === 'edificio') {
      const alto = (ALTURA_SPRITE[u.carta] || 1.3) * escala * K;
      barras.push(() => this.barraUnidad(u, sx, sy - alto * T - T * 0.18));
    }
  }

  // Cómo se ve una tropa lenta, apurada por el mate, congelada o aturdida
  efectoUnidad(u, pintar, sx, sy, s) {
    const ctx = this.ctx, T = this.L.T;
    const ef = u.efecto || (u.lentoF > 1 ? 'mate' : 'lento');
    const alto = (ALTURA_SPRITE[u.carta] || 1.3) * K * T;
    if (ef === 'helada') {
      setTinte('#a6ecff'); ctx.globalAlpha = 0.6; pintar(); ctx.globalAlpha = 1; setTinte(null);
      const w = Math.max(u.r * 2.4, 0.9) * T, h = alto * 0.95;
      ctx.save();
      ctx.fillStyle = 'rgba(200,245,255,0.35)'; ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(1.2, T * 0.06);
      rrPath(ctx, sx - w / 2, sy - h, w, h, T * 0.18); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sx - w * 0.3, sy - h * 0.8); ctx.lineTo(sx - w * 0.12, sy - h * 0.92); ctx.stroke();
      ctx.restore();
    } else if (ef === 'aturde') {
      const cy = sy - alto - T * 0.1;
      for (let i = 0; i < 3; i++) {
        const an = this.t * 6 + (i * TAU) / 3;
        const x = sx + Math.cos(an) * T * 0.35, y = cy + Math.sin(an) * T * 0.12;
        ctx.fillStyle = '#fff27a'; ctx.strokeStyle = '#24182f'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) { const a2 = (k / 10) * TAU, r = (k % 2 ? 0.05 : 0.12) * T; ctx.lineTo(x + Math.cos(a2) * r, y + Math.sin(a2) * r); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else if (ef === 'mate') {
      setTinte('#ffb347'); ctx.globalAlpha = 0.22 + 0.1 * Math.sin(this.t * 10); pintar(); ctx.globalAlpha = 1; setTinte(null);
      if (Math.random() < 0.12) this.fx.agregar({ tipo: 'chispa', x: u.x + (Math.random() - 0.5) * u.r * 2, y: u.y, z: 0.3 + Math.random() * 0.8, vz: 1.4, vida: 0.5, color: Math.random() < 0.5 ? '#8fdc4a' : '#d8ff9a', tam: 0.06 });
    } else {
      setTinte('#86dcff'); ctx.globalAlpha = 0.42; pintar(); ctx.globalAlpha = 1; setTinte(null);
    }
  }

  barraUnidad(u, sx, y) {
    const ctx = this.ctx, T = this.L.T;
    const w = Math.min(1.7, Math.max(0.75, u.r * 2.3)) * T * (u.jefe ? 1.45 : 1), h = Math.max(3, T * (u.jefe ? 0.22 : 0.17));
    const x = sx - w / 2;
    if (u.jefe) {
      ctx.font = `${Math.round(h * 1.9)}px Lilita, system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.lineWidth = 3; ctx.strokeStyle = '#24182f'; ctx.strokeText('JEFE', sx, y - 2);
      ctx.fillStyle = '#ffcf3a'; ctx.fillText('JEFE', sx, y - 2);
    }
    const k = Math.max(0, u.hp / u.hpMax);
    ctx.fillStyle = '#24182f';
    rrPath(ctx, x - 1.5, y - 1.5, w + 3, h + 3, h / 2 + 1.5); ctx.fill();
    ctx.fillStyle = COL_VIDA_O[u.team];
    rrPath(ctx, x, y, w, h, h / 2); ctx.globalAlpha = 0.45; ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = COL_VIDA[u.team];
    rrPath(ctx, x, y, Math.max(h, w * k), h, h / 2); ctx.fill();
    if (u.nivel > 1 || u.team === 1) {
      ctx.fillStyle = COL_VIDA_O[u.team];
      ctx.beginPath(); ctx.arc(x - h * 0.6, y + h / 2, h * 1.05, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#24182f'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.font = `${Math.round(h * 1.5)}px Lilita, system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      ctx.fillText(String(u.nivel || 1), x - h * 0.6, y + h / 2 + 0.5);
    }
  }

  proyectiles(b, aereos) {
    const ctx = this.ctx, T = this.L.T, X = this.X, Y = this.Y;
    for (const p of b.proys) {
      if (!!p.aereoObj !== aereos) continue;
      const resto = Math.hypot(p.tx - p.x, p.ty - p.y);
      const k = Math.max(0, Math.min(1, 1 - resto / p.total));
      const zFin = p.aereoObj ? 1.1 : 0.45;
      let z = lerp(p.z0, zFin, k);
      if (ARCO[p.visual]) z += Math.sin(k * Math.PI) * ARCO[p.visual] * Math.min(1.6, p.total / 5);
      const sx = X(p.x), sy = Y(p.y) - z * T;
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(X(p.x), Y(p.y), T * 0.14, T * 0.07, 0, 0, TAU); ctx.fill();
      const dx = p.tx - p.x, dy = p.ty - p.y;
      const ang = Math.atan2(dy * T - (zFin - z) * T * 0.3, dx * T);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.strokeStyle = '#24182f';
      ctx.lineWidth = Math.max(1, T * 0.06);
      switch (p.visual) {
        case 'piedra':
          ctx.fillStyle = '#9b96aa';
          ctx.beginPath(); ctx.arc(0, 0, T * 0.12, 0, TAU); ctx.fill(); ctx.stroke();
          break;
        case 'bala':
          ctx.fillStyle = '#2d3140';
          ctx.beginPath(); ctx.arc(0, 0, T * 0.17, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath(); ctx.arc(-T * 0.05, -T * 0.05, T * 0.05, 0, TAU); ctx.fill();
          if (Math.random() < 0.5) this.fx.agregar({ tipo: 'nube', x: p.x, y: p.y, z, vida: 0.3, tam: 0.12, color: 'rgba(220,220,230,' });
          break;
        case 'virote':
          ctx.rotate(ang);
          ctx.fillStyle = '#d6b37a';
          ctx.fillRect(-T * 0.45, -T * 0.045, T * 0.7, T * 0.09);
          ctx.strokeRect(-T * 0.45, -T * 0.045, T * 0.7, T * 0.09);
          ctx.fillStyle = '#e6edf7';
          ctx.beginPath(); ctx.moveTo(T * 0.25, -T * 0.1); ctx.lineTo(T * 0.45, 0); ctx.lineTo(T * 0.25, T * 0.1); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = EQUIPOS[p.team].p;
          ctx.fillRect(-T * 0.45, -T * 0.09, T * 0.12, T * 0.18);
          break;
        case 'hielo': {
          ctx.rotate(this.t * 10);
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, T * 0.45);
          g.addColorStop(0, 'rgba(190,245,255,0.8)'); g.addColorStop(1, 'rgba(120,220,255,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, T * 0.45, 0, TAU); ctx.fill();
          ctx.fillStyle = '#c8f6ff';
          ctx.beginPath(); ctx.moveTo(0, -T * 0.22); ctx.lineTo(T * 0.12, 0); ctx.lineTo(0, T * 0.22); ctx.lineTo(-T * 0.12, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
          if (Math.random() < 0.6) this.fx.agregar({ tipo: 'cristal', x: p.x, y: p.y, z, vida: 0.3, tam: 0.06, rot: Math.random() * 6, vr: 3 });
          break;
        }
        case 'petardo': {
          ctx.rotate(this.t * 14);
          ctx.fillStyle = '#e2443a';
          ctx.fillRect(-T * 0.07, -T * 0.2, T * 0.14, T * 0.4); ctx.strokeRect(-T * 0.07, -T * 0.2, T * 0.14, T * 0.4);
          ctx.fillStyle = '#ffd34a'; ctx.fillRect(-T * 0.07, -T * 0.04, T * 0.14, T * 0.08);
          if (Math.random() < 0.7) this.fx.agregar({ tipo: 'chispa', x: p.x, y: p.y, z, vz: 0.5, vida: 0.25, color: Math.random() < 0.5 ? '#ffe36b' : '#ff9a3a', tam: 0.05 });
          break;
        }
        case 'roca': {
          ctx.rotate(this.t * 5);
          ctx.fillStyle = '#9a95ab';
          ctx.beginPath(); ctx.moveTo(-T * 0.3, -T * 0.1); ctx.lineTo(-T * 0.08, -T * 0.3); ctx.lineTo(T * 0.28, -T * 0.16); ctx.lineTo(T * 0.24, T * 0.22); ctx.lineTo(-T * 0.2, T * 0.26); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#c9c5d6'; ctx.beginPath(); ctx.arc(-T * 0.06, -T * 0.08, T * 0.08, 0, TAU); ctx.fill();
          break;
        }
        case 'bomba': {
          ctx.fillStyle = '#2d3140';
          ctx.beginPath(); ctx.arc(0, 0, T * 0.2, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.arc(-T * 0.06, -T * 0.06, T * 0.06, 0, TAU); ctx.fill();
          ctx.fillStyle = '#ffd34a'; ctx.beginPath(); ctx.arc(T * 0.1, -T * 0.2, T * (0.05 + Math.random() * 0.03), 0, TAU); ctx.fill();
          break;
        }
        case 'fuego': {
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, T * 0.5);
          g.addColorStop(0, 'rgba(255,240,150,0.95)'); g.addColorStop(0.4, 'rgba(255,150,40,0.7)'); g.addColorStop(1, 'rgba(255,80,20,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, T * 0.5, 0, TAU); ctx.fill();
          ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(0, 0, T * 0.14, 0, TAU); ctx.fill();
          this.fx.fuego(p.x, p.y, z, 1, 0.18, 0.4);
          break;
        }
      }
      ctx.restore();
    }
  }

  hechizos(b) {
    const ctx = this.ctx, T = this.L.T, X = this.X, Y = this.Y;
    for (const h of b.hechizos) {
      const eq = EQUIPOS[h.team];
      if (h.tipo === 'fardo') { this.fardo(h); continue; }
      // área objetivo
      ctx.save();
      ctx.strokeStyle = eq.glow + '0.8)';
      ctx.fillStyle = eq.glow + '0.12)';
      ctx.lineWidth = Math.max(1.5, T * 0.08);
      ctx.setLineDash([T * 0.3, T * 0.2]);
      ctx.lineDashOffset = -this.t * T * 2;
      ctx.beginPath(); ctx.ellipse(X(h.x), Y(h.y), h.s.area * T, h.s.area * T * 0.75, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
      if (h.tipo === 'meteorito') {
        const k = Math.min(1, h.t / h.dur);
        const gx = lerp(h.x0, h.x, k), gy = lerp(h.y0, h.y, k);
        const z = (1 - k) * 6 + Math.sin(k * Math.PI) * 2.5;
        ctx.fillStyle = `rgba(0,0,0,${0.15 + k * 0.25})`;
        ctx.beginPath(); ctx.ellipse(X(h.x), Y(h.y), T * 0.6 * k + T * 0.2, (T * 0.6 * k + T * 0.2) * 0.55, 0, 0, TAU); ctx.fill();
        const sx = X(gx), sy = Y(gy) - z * T;
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, T * 1.1);
        g.addColorStop(0, 'rgba(255,230,140,0.9)'); g.addColorStop(0.5, 'rgba(255,120,40,0.45)'); g.addColorStop(1, 'rgba(255,60,20,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, T * 1.1, 0, TAU); ctx.fill();
        ctx.fillStyle = '#6b4a3a'; ctx.strokeStyle = '#24182f'; ctx.lineWidth = Math.max(1.5, T * 0.08);
        ctx.beginPath(); ctx.arc(sx, sy, T * 0.48, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#8d6a55'; ctx.beginPath(); ctx.arc(sx - T * 0.15, sy - T * 0.15, T * 0.18, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffb03a'; ctx.beginPath(); ctx.arc(sx + T * 0.18, sy + T * 0.1, T * 0.1, 0, TAU); ctx.fill();
        this.fx.fuego(gx, gy, z, 2, 0.35, 0.6);
      } else if (h.tipo === 'chispas') {
        // nube que se arma arriba
        const k = Math.min(1, h.t / h.s.demora);
        const sx = X(h.x), sy = Y(h.y) - T * 3.2;
        ctx.globalAlpha = k;
        ctx.fillStyle = '#5d5c7e'; ctx.strokeStyle = '#24182f'; ctx.lineWidth = Math.max(1.5, T * 0.07);
        for (const [dx, dy, r] of [[-1.3, 0.1, 0.8], [1.3, 0.1, 0.8], [-0.5, -0.3, 1], [0.6, -0.35, 0.95], [0, 0.2, 1]]) {
          ctx.beginPath(); ctx.arc(sx + dx * T * k, sy + dy * T, r * T * (0.5 + 0.5 * k), 0, TAU); ctx.fill(); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  fardo(h) {
    const ctx = this.ctx, T = this.L.T;
    const sx = this.X(h.x), sy = this.Y(h.y);
    const ancho = h.s.ancho * T;
    const r = T * 0.62;
    const giro = (h.y * 2.4) % TAU;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(sx, sy + r * 0.2, ancho / 2 + T * 0.1, r * 0.45, 0, 0, TAU); ctx.fill();
    ctx.translate(sx, sy - r * 0.85);
    ctx.lineWidth = Math.max(1.5, T * 0.07); ctx.strokeStyle = '#24182f';
    // cuerpo del fardo visto de costado (rueda hacia arriba o abajo de la pantalla)
    rrPath(ctx, -ancho / 2, -r, ancho, r * 2, r * 0.5);
    ctx.fillStyle = '#e8c46a'; ctx.fill(); ctx.stroke();
    ctx.save(); rrPath(ctx, -ancho / 2, -r, ancho, r * 2, r * 0.5); ctx.clip();
    ctx.strokeStyle = '#c9a04a'; ctx.lineWidth = Math.max(1, T * 0.04);
    for (let i = 0; i < 6; i++) {
      const yy = Math.sin(giro + (i * TAU) / 6) * r;
      if (Math.cos(giro + (i * TAU) / 6) < 0) continue;
      ctx.beginPath(); ctx.moveTo(-ancho / 2, yy); ctx.lineTo(ancho / 2, yy); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#c0392b'; ctx.strokeStyle = '#24182f'; ctx.lineWidth = Math.max(1, T * 0.04);
    for (const x of [-ancho * 0.28, ancho * 0.22]) { ctx.fillRect(x, -r, T * 0.12, r * 2); ctx.strokeRect(x, -r, T * 0.12, r * 2); }
    ctx.restore();
    if (Math.random() < 0.6) this.fx.agregar({ tipo: 'nube', x: h.x + (Math.random() - 0.5) * h.s.ancho, y: h.y, z: 0.1, vz: 0.3, vida: 0.45, tam: 0.25, color: 'rgba(240,220,160,' });
    if (Math.random() < 0.3) this.fx.agregar({ tipo: 'chispa', x: h.x + (Math.random() - 0.5) * h.s.ancho, y: h.y, z: 0.5, vz: 2.5, g: 8, vx: (Math.random() - 0.5) * 2, vida: 0.5, color: '#e8c46a', tam: 0.07 });
  }

  vistaPrevia(b, pv) {
    const ctx = this.ctx, T = this.L.T, X = this.X, Y = this.Y;
    const c = CARTAS[pv.carta];
    const sx = X(pv.x), sy = Y(pv.y);
    const col = pv.valida ? 'rgba(255,255,255,' : 'rgba(255,70,70,';
    ctx.save();
    if (c.tipo === 'hechizo') {
      ctx.fillStyle = col + '0.18)'; ctx.strokeStyle = col + '0.9)'; ctx.lineWidth = Math.max(2, T * 0.09);
      if (pv.carta === 'fardo') {
        // el camino que va a recorrer, hacia el lado rival
        const w = c.stats.ancho * T, largo = c.stats.recorrido * T;
        ctx.setLineDash([T * 0.3, T * 0.2]);
        ctx.fillRect(sx - w / 2, sy - largo, w, largo);
        ctx.strokeRect(sx - w / 2, sy - largo, w, largo);
        ctx.setLineDash([]);
        ctx.fillStyle = col + '0.5)';
        ctx.fillRect(sx - w / 2, sy - T * 0.4, w, T * 0.8);
      } else {
        if (pv.carta === 'mate' && pv.valida) { ctx.fillStyle = 'rgba(140,230,90,0.22)'; ctx.strokeStyle = 'rgba(170,255,120,0.95)'; }
        if (pv.carta === 'helada' && pv.valida) { ctx.fillStyle = 'rgba(170,235,255,0.25)'; ctx.strokeStyle = 'rgba(210,248,255,0.95)'; }
        const r = c.stats.area * T;
        ctx.beginPath(); ctx.ellipse(sx, sy, r, r * 0.75, 0, 0, TAU); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
      return;
    }
    // casilla
    ctx.fillStyle = col + '0.25)';
    ctx.fillRect(X(pv.x - 0.5), Y(pv.y - 0.5), T, T);
    if ((c.tipo === 'edificio' && c.stats.alcance > 0) || (c.stats.alcance || 0) >= 3) {
      const r = (c.stats.alcance + c.stats.radio) * T;
      ctx.strokeStyle = col + '0.55)'; ctx.lineWidth = Math.max(1.5, T * 0.06);
      ctx.setLineDash([T * 0.25, T * 0.18]);
      ctx.beginPath(); ctx.ellipse(sx, sy, r, r * 0.75, 0, 0, TAU); ctx.stroke();
      if (c.stats.alcanceMin) {
        const r2 = (c.stats.alcanceMin + c.stats.radio) * T;
        ctx.strokeStyle = 'rgba(255,90,90,0.6)';
        ctx.beginPath(); ctx.ellipse(sx, sy, r2, r2 * 0.75, 0, 0, TAU); ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    const offs = c.offsets || [[0, 0]];
    const s = (T / 32) * K;
    ctx.globalAlpha = 0.75;
    for (const [ox, oy] of offs) {
      const x = X(pv.x + ox), y = Y(pv.y + oy) - (VUELO[pv.carta] || 0) * K * T;
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      if (!pv.valida) setTinte('#ff5a5a');
      dibujarSprite(ctx, pv.carta, { eq: EQUIPOS[0], anda: 0, mov: false, alza: 0, golpe: 0, espalda: true, t: this.t, semilla: ox + oy, ang: -Math.PI / 2 });
      setTinte(null);
      ctx.restore();
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ eventos → efectos

  evento(e, b) {
    const fx = this.fx;
    switch (e.tipo) {
      case 'portal': {
        if (!this.brilloPortal) this.brilloPortal = {};
        this.brilloPortal[e.lado] = 1;
        fx.destello(e.x, e.y, e.jefe ? 2.6 : 1.6, 'rgba(215,130,255,', 0.3);
        fx.anillo(e.x, e.y, e.jefe ? 2.4 : 1.4, 'rgba(230,160,255,', 0.45, 0.14);
        fx.chispas(e.x, e.y, 0.3, ['#f0c4ff', '#ffffff', '#b04dff'], e.jefe ? 18 : 8, 3, 0.45);
        if (e.jefe) { fx.sacudir(0.5); fx.texto(e.x, e.y, 2.6, '¡JEFE!', '#ffcf3a', 1.4, 1); }
        break;
      }
      case 'olaFin': {
        for (const t of b.ents) if (t.clase === 'torre' && t.viva) fx.chispas(t.x, t.y, 2, ['#fff6b0', '#ffffff', '#8dff8a'], 10, 3, 0.6);
        break;
      }
      case 'jugar': {
        const c = CARTAS[e.carta];
        if (c.tipo === 'hechizo') break;
        const col = e.team === 0 ? 'rgba(150,200,255,' : 'rgba(255,170,160,';
        const pesado = e.carta === 'mole' || e.carta === 'granadero' || c.tipo === 'edificio';
        fx.despues(0.26, () => {
          fx.polvo(e.x, e.y, 'rgba(255,248,230,', 12, 2, pesado ? 0.5 : 0.32);
          fx.anillo(e.x, e.y, pesado ? 2.2 : 1.4, col, 0.5, 0.14);
          fx.destello(e.x, e.y, pesado ? 1.6 : 1.1, col, 0.22);
          fx.chispas(e.x, e.y, 0.2, e.team === 0 ? ['#cfe6ff', '#ffffff', '#6fb4ff'] : ['#ffd6d1', '#ffffff', '#ff7a72'], pesado ? 12 : 7, 2.6, 0.4);
          if (e.carta === 'mole') fx.sacudir(0.6);
          else if (pesado) fx.sacudir(0.25);
        });
        break;
      }
      case 'rayo': {
        fx.agregar({ tipo: 'rayo', x: e.x, y: e.y, vida: 0.35, semilla: Math.random() * 100 });
        fx.destello(e.x, e.y, e.area * 1.2, 'rgba(255,255,210,', 0.25);
        fx.anillo(e.x, e.y, e.area, 'rgba(255,250,160,', 0.4, 0.14);
        fx.chispas(e.x, e.y, 0.2, ['#fff27a', '#ffffff', '#bfe9ff'], 14, 4, 0.35);
        fx.marca(e.x, e.y, 0.9, 3);
        fx.sacudir(0.35);
        fx.destelloPantalla = 0.12;
        break;
      }
      case 'helada': {
        fx.destello(e.x, e.y, e.area * 1.2, 'rgba(200,245,255,', 0.4);
        fx.anillo(e.x, e.y, e.area, 'rgba(220,250,255,', 0.6, 0.2);
        fx.hielo(e.x, e.y, 0.4, 26, 4);
        for (let i = 0; i < 14; i++) {
          const an = Math.random() * TAU, r = Math.sqrt(Math.random()) * e.area;
          fx.agregar({ tipo: 'cristal', x: e.x + Math.cos(an) * r, y: e.y + Math.sin(an) * r * 0.75, z: 0.1, vz: 1.5, vida: 0.9, tam: 0.1, rot: Math.random() * 6, vr: 1 });
        }
        fx.marca(e.x, e.y, e.area * 0.9, 3.2, 'rgba(200,240,255,');
        break;
      }
      case 'mate': {
        fx.destello(e.x, e.y, e.area, 'rgba(170,255,120,', 0.35);
        fx.anillo(e.x, e.y, e.area, 'rgba(160,240,100,', 0.5, 0.16);
        for (let i = 0; i < 18; i++) {
          const an = Math.random() * TAU, r = Math.sqrt(Math.random()) * e.area;
          fx.agregar({ tipo: 'chispa', x: e.x + Math.cos(an) * r, y: e.y + Math.sin(an) * r * 0.75, z: 0.1, vz: 2 + Math.random() * 2, vida: 0.7, color: i % 3 ? '#8fdc4a' : '#f4ffd0', tam: 0.08 });
        }
        fx.texto(e.x, e.y, 1.6, '¡Mate!', '#bfff8a', 0.9, 0.7);
        break;
      }
      case 'aplasta': {
        fx.polvo(e.x, e.y, 'rgba(240,220,160,', 6, 1.6, 0.3);
        fx.estrella(e.x, e.y, 0.5, '#fff6c0', 0.5);
        break;
      }
      case 'genera': {
        fx.polvo(e.x, e.y + (e.team === 0 ? -1 : 1), 'rgba(200,160,110,', 6, 1.2, 0.3);
        break;
      }
      case 'carga': {
        fx.polvo(e.x, e.y, 'rgba(255,248,230,', 6, 1.4, 0.3);
        fx.texto(e.x, e.y, 2.4, '¡A la carga!', '#ffe36b', 0.8, 0.55);
        break;
      }
      case 'lanzazo': {
        fx.estrella(e.x, e.y, 0.6, '#ffffff', 1.0);
        fx.chispas(e.x, e.y, 0.6, ['#ffffff', '#ffe36b'], 10, 3.2, 0.35);
        fx.sacudir(0.3);
        break;
      }
      case 'golpe': {
        const z = e.aereo ? 1.1 : 0.5;
        const mx = (e.x * 2 + e.ox) / 3, my = (e.y * 2 + e.oy) / 3;
        const fuerte = e.carta === 'mole' || e.carta === 'carpincho' || e.carta === 'yaguarete' || e.carta === 'granadero';
        fx.estrella(mx, my, z, '#fff6c0', fuerte ? 0.75 : 0.5);
        if (e.carta === 'yaguarete') fx.agregar({ tipo: 'zarpazo', x: mx, y: my, z, vida: 0.22, rot: Math.random() * 0.6 - 0.3 });
        fx.chispas(mx, my, z, ['#fff6b0', '#ffd34a', '#ffffff'], 5, 2.2, 0.3);
        if (e.carta === 'mole') { fx.polvo(e.x, e.y, 'rgba(220,210,200,', 8, 2, 0.35); fx.sacudir(0.35); }
        break;
      }
      case 'disparo': {
        if (e.visual === 'bala') fx.humo(e.x, e.y + (e.clase === 'torre' ? -2.6 : -0.3), 3, 0.25);
        if (e.visual === 'roca') fx.polvo(e.x, e.y, 'rgba(230,220,200,', 5, 1, 0.3);
        break;
      }
      case 'impacto': {
        const z = e.aereo ? 1.1 : 0.3;
        if (e.visual === 'hielo') {
          fx.hielo(e.x, e.y, z, 12, 2.6);
          fx.anillo(e.x, e.y, e.area, 'rgba(170,235,255,', 0.45, 0.16);
          fx.destello(e.x, e.y - z, e.area * 0.8, 'rgba(200,245,255,', 0.25);
        } else if (e.visual === 'fuego') {
          fx.fuego(e.x, e.y, z, 12, 0.32, 2.2);
          fx.anillo(e.x, e.y, e.area, 'rgba(255,170,80,', 0.4, 0.14);
          fx.destello(e.x, e.y - z, e.area * 0.9, 'rgba(255,200,120,', 0.22);
          if (!e.aereo) fx.marca(e.x, e.y, e.area * 0.8, 2.5);
        } else if (e.visual === 'bala') {
          fx.estrella(e.x, e.y, z, '#ffe9a8', 0.55);
          fx.humo(e.x, e.y, 3, 0.25);
        } else if (e.visual === 'petardo') {
          fx.destello(e.x, e.y - z, e.area * 0.8, 'rgba(255,230,140,', 0.2);
          fx.chispas(e.x, e.y, z, ['#ff5a4a', '#ffd34a', '#5ad1ff', '#ffffff', '#8fdc4a'], 14, 3.5, 0.45);
          fx.humo(e.x, e.y, 4, 0.3);
          fx.anillo(e.x, e.y, e.area, 'rgba(255,210,120,', 0.35, 0.12);
        } else if (e.visual === 'roca') {
          fx.escombros(e.x, e.y, 10, ['#9a95ab', '#c9c5d6', '#6d6a7e'], 3.5, 0.18);
          fx.polvo(e.x, e.y, 'rgba(225,215,205,', 12, 2.6, 0.45);
          fx.anillo(e.x, e.y, e.area, 'rgba(255,255,255,', 0.45, 0.14);
          fx.marca(e.x, e.y, e.area * 0.7, 4);
          fx.sacudir(0.45);
        } else if (e.visual === 'bomba') {
          fx.destello(e.x, e.y - z, e.area * 1.3, 'rgba(255,210,130,', 0.28);
          fx.fuego(e.x, e.y, 0.3, 18, 0.45, 3);
          fx.humo(e.x, e.y, 8, 0.5, true);
          fx.anillo(e.x, e.y, e.area, 'rgba(255,190,110,', 0.45, 0.16);
          fx.marca(e.x, e.y, e.area * 0.8, 5);
          fx.sacudir(0.6);
        } else if (e.visual === 'virote') {
          fx.chispas(e.x, e.y, z, ['#fff', '#ffe59a'], 3, 1.6, 0.25);
        } else {
          fx.polvo(e.x, e.y, 'rgba(230,225,215,', 4, 1, 0.16);
        }
        break;
      }
      case 'explosion': {
        if (e.tipo === 'bomba') {
          fx.destello(e.x, e.y, e.area * 1.3, 'rgba(255,210,130,', 0.3);
          fx.fuego(e.x, e.y, 0.4, 24, 0.5, 3.5);
          fx.humo(e.x, e.y, 10, 0.55, true);
          fx.escombros(e.x, e.y, 10, ['#b07a40', '#8a5a34', '#ec3a3f', '#2f7cf6'], 4, 0.16);
          fx.anillo(e.x, e.y, e.area, 'rgba(255,200,120,', 0.5, 0.18);
          fx.marca(e.x, e.y, e.area * 0.8, 5);
          fx.sacudir(0.8);
        } else if (e.tipo === 'meteorito') {
          fx.destello(e.x, e.y, e.area * 1.3, 'rgba(255,220,140,', 0.3);
          fx.fuego(e.x, e.y, 0.3, 26, 0.55, 4);
          fx.humo(e.x, e.y, 10, 0.6, true);
          fx.escombros(e.x, e.y, 10, ['#6b4a3a', '#8d6a55', '#4f3328'], 4.5, 0.18);
          fx.anillo(e.x, e.y, e.area * 1.1, 'rgba(255,200,120,', 0.5, 0.2);
          fx.marca(e.x, e.y, e.area * 0.9, 6);
          fx.sacudir(0.9);
        } else {
          fx.escombros(e.x, e.y, 16, ['#b7b3c6', '#8b86a0', '#d8d5e3'], 4, 0.22);
          fx.polvo(e.x, e.y, 'rgba(220,215,225,', 14, 3, 0.5);
          fx.anillo(e.x, e.y, e.area, 'rgba(255,255,255,', 0.5, 0.16);
          fx.sacudir(0.8);
        }
        break;
      }
      case 'chispazo': {
        for (let i = 0; i < 16; i++) {
          const an = Math.random() * TAU, r = Math.sqrt(Math.random()) * e.area;
          const x = e.x + Math.cos(an) * r, y = e.y + Math.sin(an) * r * 0.75;
          fx.agregar({ tipo: 'chispa', x, y, z: 2.6 + Math.random(), vz: -9 - Math.random() * 4, g: 0, vida: 0.3, color: i % 2 ? '#fff27a' : '#ffffff', tam: 0.1 });
          fx.despues(0.25, () => fx.estrella(x, y, 0.1, '#fff6b0', 0.35));
        }
        fx.destello(e.x, e.y, e.area, 'rgba(255,250,180,', 0.25);
        fx.anillo(e.x, e.y, e.area, 'rgba(255,245,170,', 0.35, 0.1);
        break;
      }
      case 'muerte': {
        const v = this.vista.get(e.id);
        if (v) {
          if (this.fantasmas.length < 40) this.fantasmas.push({ carta: e.carta, team: e.team, x: e.x, y: e.y, flip: v.flip ?? 1, esp: v.esp, sem: v.semilla || 0, clase: e.clase, ang: e.mira, t: 0 });
          this.vista.delete(e.id);
        }
        const z = e.aereo ? 1 : 0.3;
        const grande = e.r >= 0.6;
        fx.humo(e.x, e.y - (e.aereo ? 1 : 0), grande ? 10 : 5, grande ? 0.55 : 0.32);
        fx.estrella(e.x, e.y, z, '#ffffff', grande ? 0.9 : 0.5);
        if (e.carta === 'mole') fx.escombros(e.x, e.y, 14, ['#b7b3c6', '#8b86a0'], 3.5, 0.24);
        if (e.clase === 'edificio') { fx.escombros(e.x, e.y, 10, e.carta === 'hormiguero' ? ['#a87448', '#7a5232', '#c89a68'] : ['#7a5a3c', '#a07c58', '#4a5068'], 3, 0.18); fx.sacudir(0.3); }
        break;
      }
      case 'torreCae': {
        const grande = e.tipo === 'rey';
        fx.destello(e.x, e.y - 1, grande ? 5 : 4, 'rgba(255,230,170,', 0.4);
        fx.escombros(e.x, e.y, grande ? 40 : 28, ['#b7b3c6', '#8b86a0', '#d8d5e3', EQUIPOS[e.team].p], 6, 0.3);
        fx.humo(e.x, e.y, grande ? 24 : 16, 0.8, true);
        fx.fuego(e.x, e.y, 1, 20, 0.6, 3);
        fx.anillo(e.x, e.y, grande ? 5 : 4, 'rgba(255,255,255,', 0.6, 0.25);
        fx.sacudir(grande ? 1.6 : 1.2);
        break;
      }
      case 'reyActivo': {
        fx.texto(e.x + 2.2, e.y + (e.team === 0 ? -1 : 1), 2.4, '¡!', '#ffd34a', 1.1, 1.1);
        break;
      }
    }
  }

  tick(dt) {
    this.t += dt;
    if (this.brilloPortal) for (const k in this.brilloPortal) this.brilloPortal[k] = Math.max(0, this.brilloPortal[k] - dt * 1.6);
    for (const f of this.fantasmas) f.t += dt;
    this.fantasmas = this.fantasmas.filter((f) => f.t < 0.38);
    this.fx.actualizar(dt);
    this.amb.actualizar(dt);
  }
}
