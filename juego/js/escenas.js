// Escenas animadas de los menús: las partículas, la apertura de cofres y el VS.
// Todo se dibuja en un lienzo propio con requestAnimationFrame y se frena solo
// cuando el lienzo queda oculto.
import { definicion } from './app.js';
import { dibujarCofre } from './dibujo.js';

const TAU = Math.PI * 2;
const azar = (a, b) => a + Math.random() * (b - a);
const elegir = (l) => l[(Math.random() * l.length) | 0];
const suave = (p) => p * p * (3 - 2 * p);
const salida = (p) => 1 - Math.pow(1 - p, 3);
const dprLim = () => definicion();

function medirLienzo(cv, ctx) {
  const r = cv.getBoundingClientRect();
  const d = dprLim();
  const w = Math.round(r.width * d), h = Math.round(r.height * d);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  ctx.setTransform(d, 0, 0, d, 0, 0);
  return { w: r.width, h: r.height, x: r.left, y: r.top };
}

// ------------------------------------------------------------------ partículas

export class Chispas {
  constructor() { this.ps = []; }

  add(p) {
    const q = { vx: 0, vy: 0, g: 0, arr: 0, rot: Math.random() * TAU, vr: 0, tam: 4, color: '#fff', tipo: 'chispa', ...p };
    q.v0 = q.vida;
    this.ps.push(q);
    if (this.ps.length > 420) this.ps.shift();
  }

  // Ráfaga en abanico (abre = ángulo total; ang = hacia dónde)
  rafaga(x, y, n, o) {
    for (let i = 0; i < n; i++) {
      const an = (o.ang ?? -Math.PI / 2) + (Math.random() - 0.5) * (o.abre ?? TAU);
      const v = o.vel * azar(0.35, 1.15);
      this.add({
        x: x + azar(-1, 1) * (o.dx || 0), y: y + azar(-1, 1) * (o.dy || 0),
        vx: Math.cos(an) * v, vy: Math.sin(an) * v, g: o.g ?? 0, arr: o.arr ?? 1.6,
        vida: o.vida * azar(0.6, 1.2), tam: o.tam * azar(0.6, 1.3), color: elegir(o.colores),
        tipo: o.tipo || 'chispa', vr: azar(-1, 1) * (o.giro ?? 6),
      });
    }
  }

  paso(ctx, dt) {
    dt = Math.max(0, dt); // el primer cuadro puede venir con una hora anterior
    let j = 0;
    for (const p of this.ps) {
      p.vida -= dt;
      if (p.vida <= 0) continue;
      const fr = Math.exp(-p.arr * dt);
      p.vx *= fr; p.vy *= fr;
      p.vy += p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += p.vr * dt;
      this.ps[j++] = p;
    }
    this.ps.length = j;
    for (const p of this.ps) dibujarParticula(ctx, p);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}

function estrella4(ctx, x, y, r, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rr = i % 2 ? r * 0.28 : r;
    const an = (i / 8) * TAU;
    ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function dibujarParticula(ctx, p) {
  const f = p.vida / p.v0;
  switch (p.tipo) {
    case 'chispa': {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, f * 1.6);
      const r = p.tam * (0.4 + f * 0.6);
      const vel = Math.hypot(p.vx, p.vy);
      if (vel > 60) { // estela
        ctx.strokeStyle = p.color; ctx.lineWidth = r * 1.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045); ctx.stroke();
      }
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
      break;
    }
    case 'estrella': {
      ctx.globalCompositeOperation = 'lighter';
      const ap = f > 0.75 ? (1 - f) / 0.25 : f / 0.75; // crece y se apaga
      ctx.globalAlpha = Math.min(1, ap * 1.3);
      ctx.fillStyle = p.color;
      estrella4(ctx, p.x, p.y, p.tam * (0.4 + ap * 0.8), p.rot * 0.3);
      break;
    }
    case 'moneda': {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = Math.min(1, f * 4);
      const rx = Math.max(0.18, Math.abs(Math.cos(p.rot))) * p.tam;
      ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#1b1030'; ctx.lineWidth = Math.max(1.5, p.tam * 0.22);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, p.tam, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffef9a';
      ctx.beginPath(); ctx.ellipse(p.x - rx * 0.2, p.y - p.tam * 0.25, rx * 0.45, p.tam * 0.4, 0, 0, TAU); ctx.fill();
      break;
    }
    case 'polvo': {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = f * 0.55;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.tam * (1.7 - f * 0.7), 0, TAU); ctx.fill();
      break;
    }
    case 'anillo': {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = f;
      ctx.strokeStyle = p.color; ctx.lineWidth = 2 + 9 * f;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.tam * salida(1 - f) + 4, 0, TAU); ctx.stroke();
      break;
    }
    case 'brillo': {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = f;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.tam);
      g.addColorStop(0, p.color); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.tam, 0, TAU); ctx.fill();
      break;
    }
  }
}

function resplandor(ctx, x, y, r, color, alfa) {
  if (alfa <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.min(1, alfa);
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------ cofre

const LUZ_COFRE = { madera: ['#ffcf8a', '#ffe9b0', '#fff'], plata: ['#dff4ff', '#9fe8ff', '#fff'], oro: ['#ffe66b', '#fff3b0', '#ffb43a'], embrujado: ['#c98cff', '#a8ff8a', '#fff'], sol: ['#fff0a0', '#bfeaff', '#ffd23f'] };
export const TONO = { comun: '#8fccff', especial: '#ffa63a', epica: '#c96bff', negra: '#ff3a4a', oro: '#ffd23f' };
const COLORES_RAREZA = {
  comun: ['#ffffff', '#cfe6ff', '#9fd0ff'],
  especial: ['#fff3bf', '#ffb04a', '#ff8a2a', '#ffffff'],
  epica: ['#f8dcff', '#d58bff', '#a24dff', '#ffffff', '#ff9ff0'],
  negra: ['#ffd0c0', '#ff3a4a', '#a80f28', '#ffffff', '#ff8a5a'],
  oro: ['#fff6c8', '#ffd23f', '#ffb43a', '#ffffff'],
};

export class EscenaCofre {
  constructor(cv) {
    this.cv = cv;
    this.ctx = cv.getContext('2d');
    this.fx = new Chispas();
    this.vivo = false;
  }

  // centro: dónde aterriza (px de pantalla); abajo: dónde espera mientras salen los premios
  empezar(tipo, { centro, abajo, alCaer } = {}) {
    this.tipo = tipo;
    this.fx.ps = [];
    this.fase = tipo ? 'cae' : 'nada'; this.tf = 0; this.t = 0;
    this.abierto = 0; this.quedan = 0; this.golpeQuedan = 0;
    this.golpes = 0; this.tg = 9; this.est = null; this.rayos = [];
    this.tono = LUZ_COFRE[tipo || 'oro'][0];
    this.alCaer = alCaer;
    const L = medirLienzo(this.cv, this.ctx);
    this.L = L;
    this.centro = { x: centro.x - L.x, y: centro.y - L.y };
    this.abajo = { x: abajo.x - L.x, y: abajo.y - L.y };
    this.k0 = Math.min(L.w * 0.68, 290, L.h * 0.34) / 100;
    this.kAbajo = this.k0 * 0.56;
    this.x = this.centro.x; this.y = tipo ? -120 : L.h + 60; this.k = this.k0;
    this.chispaT = 0;
    this.antes = performance.now();
    if (!this.vivo) { this.vivo = true; requestAnimationFrame((a) => this.paso(a)); }
  }

  parar() { this.vivo = false; }

  // Tocaron el cofre: tiembla, se carga de luz y revienta. alAbrir: en el estallido; alListo: cuando ya bajó
  abrir(alAbrir, alListo) {
    this.fase = 'carga'; this.tf = 0;
    this.alAbrir = alAbrir; this.alListo = alListo;
  }

  // Un golpe al cofre: se aplasta, larga chispas y cada vez se le escapa más luz. sube: cambió de color
  golpe(n, sube) {
    this.golpes = n; this.tg = 0;
    const c = [this.tono, '#ffffff', this.tono], y = this.y - 6 * this.k;
    this.fx.rafaga(this.x, y, sube ? 46 : 20, { vel: sube ? 760 : 460, vida: 0.7, tam: 6, colores: c, tipo: 'estrella', arr: 2.6 });
    this.fx.rafaga(this.x, y, sube ? 40 : 16, { vel: sube ? 700 : 420, vida: 0.7, tam: 2.8, colores: c, tipo: 'chispa', g: 500, arr: 1.6 });
    this.fx.add({ x: this.x, y, tam: sube ? 330 : 190, vida: 0.45, color: this.tono, tipo: 'anillo' });
    if (sube) { this.fx.add({ x: this.x, y, tam: 300, vida: 0.5, color: this.tono, tipo: 'brillo' }); for (let i = 0; i < 4; i++) this.rayo(this.x + this.L.x, y + this.L.y); }
    for (const l of [-1, 1]) this.fx.rafaga(this.x + l * 34 * this.k, this.y + 26 * this.k, 5, { vel: 160, ang: l < 0 ? Math.PI + 0.3 : -0.3, abre: 0.7, vida: 0.55, tam: 7, colores: ['#cfd8ff', '#9aa8e0'], tipo: 'polvo', arr: 4 });
  }

  // Estela de chispas que sigue a lo que sale volando del cofre hasta (x, y)
  estela(x, y, rareza) {
    const b = this.boca();
    this.est = { t: 0, x0: b.x - this.L.x, y0: b.y - this.L.y, x1: x - this.L.x, y1: y - this.L.y, col: COLORES_RAREZA[rareza] };
  }

  // Un relámpago que sale de (x, y) hacia cualquier lado
  rayo(x, y) {
    x -= this.L.x; y -= this.L.y;
    const an = Math.random() * TAU, largo = Math.max(this.L.w, this.L.h) * azar(0.45, 0.75), pts = [];
    for (let i = 0; i <= 11; i++) { const p = i / 11, d = (i && i < 11 ? azar(-1, 1) : 0) * 30; pts.push([x + Math.cos(an) * (70 + largo * p) - Math.sin(an) * d, y + Math.sin(an) * (70 + largo * p) + Math.cos(an) * d]); }
    this.rayos.push({ pts, vida: 0.24, v0: 0.24, color: this.tono });
  }

  ponerTono(c) { this.tono = c; }
  ponerQuedan(n) { if (n !== this.quedan) this.golpeQuedan = 1; this.quedan = n; }
  irse() { this.fase = 'irse'; this.tf = 0; }

  // Dónde está la boca del cofre (px de pantalla), para que las cartas salgan de ahí
  boca() { return { x: this.x + this.L.x, y: this.y - 10 * this.k + this.L.y }; }

  // Estallido al dar vuelta una carta
  revelar(x, y, rareza) {
    x -= this.L.x; y -= this.L.y;
    const col = COLORES_RAREZA[rareza] || COLORES_RAREZA.comun;
    const n = rareza === 'epica' ? 70 : rareza === 'especial' ? 45 : 26;
    this.fx.rafaga(x, y, n, { vel: rareza === 'epica' ? 620 : 460, vida: 0.9, tam: 6, colores: col, tipo: 'estrella', arr: 2.4 });
    this.fx.rafaga(x, y, n * 0.6, { vel: 520, vida: 0.7, tam: 2.6, colores: col, tipo: 'chispa', arr: 2.2, g: 220 });
    this.fx.add({ x, y, tam: rareza === 'epica' ? 260 : 190, vida: 0.55, color: col[1], tipo: 'anillo' });
    this.fx.add({ x, y, tam: rareza === 'epica' ? 260 : 170, vida: 0.5, color: col[1], tipo: 'brillo' });
    if (rareza === 'epica') this.fx.add({ x, y, tam: 330, vida: 0.8, color: col[0], tipo: 'anillo' });
  }

  // Suspenso: chispas que se juntan alrededor de la carta antes de darla vuelta
  remolino(x, y, rareza, dur) {
    x -= this.L.x; y -= this.L.y;
    const col = COLORES_RAREZA[rareza];
    const n = rareza === 'epica' ? 34 : 16;
    for (let i = 0; i < n; i++) {
      const an = Math.random() * TAU, r = azar(130, 220), v = dur * azar(0.6, 1);
      this.fx.add({ x: x + Math.cos(an) * r, y: y + Math.sin(an) * r, vx: -Math.cos(an) * r / v, vy: -Math.sin(an) * r / v, vida: v, tam: azar(2, 3.6), color: elegir(col), tipo: 'chispa' });
    }
  }

  // Monedas que saltan del cofre hacia (x, y)
  monedas(x, y, n) {
    const b = { x: this.x, y: this.y - 10 * this.k };
    x -= this.L.x; y -= this.L.y;
    for (let i = 0; i < n; i++) {
      const vida = azar(0.55, 0.85);
      const g = 900;
      // tiro parabólico que termina en (x, y)
      const vx = (x - b.x + azar(-30, 30)) / vida;
      const vy = (y - b.y - 0.5 * g * vida * vida) / vida;
      this.fx.add({ x: b.x + azar(-14, 14), y: b.y, vx, vy, g, vida, tam: azar(7, 10), tipo: 'moneda', vr: azar(8, 16), arr: 0 });
    }
  }

  paso(ahora) {
    if (!this.vivo || !this.cv.isConnected || this.cv.offsetParent === null) { this.vivo = false; return; }
    requestAnimationFrame((a) => this.paso(a));
    const dt = Math.min(0.05, (ahora - this.antes) / 1000);
    this.antes = ahora;
    this.t += dt; this.tf += dt;
    const ctx = this.ctx;
    const L = medirLienzo(this.cv, ctx);
    ctx.clearRect(0, 0, L.w, L.h);
    const t = this.t, tf = this.tf;
    this.tg += dt;
    const luz = LUZ_COFRE[this.tipo || 'oro'];
    let rot = 0, sx = 1, sy = 1, dx = 0, brillo = 0, fugas = 0, alfa = 1;

    switch (this.fase) {
      case 'cae': {
        const p = Math.min(1, tf / 0.46);
        this.y = -140 + (this.centro.y + 140) * p * p * p;
        this.x = this.centro.x;
        rot = (1 - p) * 0.5;
        sy = 1 + p * 0.14; sx = 1 - p * 0.1;
        for (let i = 0; i < 3; i++) this.fx.add({ x: this.x + azar(-30, 30) * this.k, y: this.y - azar(10, 40) * this.k, vy: -60, vida: azar(0.3, 0.6), tam: azar(2, 4.5), color: elegir(luz), tipo: 'chispa' });
        if (p >= 1) {
          this.fase = 'espera'; this.tf = 0;
          const pie = this.y + 26 * this.k;
          for (const lado of [-1, 1]) this.fx.rafaga(this.x + lado * 34 * this.k, pie, 16, { vel: 340, ang: lado < 0 ? Math.PI + 0.25 : -0.25, abre: 0.8, vida: 0.8, tam: 11, colores: ['#dfe8ff', '#b8c6e8'], tipo: 'polvo', arr: 4 });
          this.fx.add({ x: this.x, y: pie, tam: 260, vida: 0.5, color: '#ffffff', tipo: 'anillo' });
          this.fx.rafaga(this.x, pie, 26, { vel: 620, ang: -Math.PI / 2, abre: 2.6, vida: 0.7, tam: 3, colores: luz, tipo: 'chispa', g: 900, arr: 1.4 });
          if (this.alCaer) this.alCaer();
        }
        break;
      }
      case 'espera': {
        const ap = Math.exp(-tf * 7) * Math.sin(tf * 28) * 0.22; // aplastado al caer
        sx = 1 + ap * 0.8; sy = 1 - ap;
        const r = Math.sin(t * 3);
        sx *= 1 + r * 0.012; sy *= 1 - r * 0.012;
        // cada tanto da un saltito y se menea, como si algo empujara de adentro
        const c = tf % 2.1;
        if (tf > 0.8 && c < 0.34) {
          const q = c / 0.34;
          dx = 0;
          this.y = this.centro.y - Math.sin(q * Math.PI) * 16;
          rot = Math.sin(q * TAU) * 0.07;
        } else this.y = this.centro.y;
        // golpeado: se aplasta y rebota; cuantos más golpes, más tiembla y más luz larga
        const gq = Math.exp(-this.tg * 8) * Math.cos(this.tg * 30) * 0.3;
        sx *= 1 + gq * 0.7; sy *= 1 - gq;
        rot += Math.sin(t * 47) * 0.014 * this.golpes + Math.exp(-this.tg * 7) * Math.sin(this.tg * 34) * 0.12;
        fugas = this.golpes * 0.17 + (this.golpes ? Math.exp(-this.tg * 4) * 0.4 : 0);
        brillo = 0.35 + this.golpes * 0.22 + Math.sin(t * 4) * 0.15;
        this.chispaT -= dt;
        if (this.chispaT < 0) {
          this.chispaT = 0.16;
          const an = Math.random() * TAU, rr = azar(50, 70) * this.k;
          this.fx.add({ x: this.x + Math.cos(an) * rr, y: this.y - 4 * this.k + Math.sin(an) * rr * 0.7, vida: azar(0.6, 1.1), tam: azar(4, 8), color: elegir(luz), tipo: 'estrella', vy: -12 });
        }
        break;
      }
      case 'carga': {
        const p = Math.min(1, tf / 0.6);
        this.y = this.centro.y;
        rot = Math.sin(t * 64) * 0.085 * p;
        dx = Math.sin(t * 51) * 5 * p;
        // se infla y justo antes de reventar se achica: toma aire
        const k = p < 0.78 ? 1 + 0.17 * suave(p / 0.78) : 1.17 - 0.34 * suave((p - 0.78) / 0.22);
        sx = k; sy = k;
        for (let i = 0; i < 2; i++) { const an = Math.random() * TAU, rr = azar(150, 260), v = azar(0.2, 0.34); this.fx.add({ x: this.x + Math.cos(an) * rr, y: this.y - 8 * this.k + Math.sin(an) * rr, vx: -Math.cos(an) * rr / v, vy: -Math.sin(an) * rr / v, arr: 0, vida: v, tam: azar(2, 4), color: elegir([this.tono, '#ffffff']), tipo: 'chispa' }); }
        brillo = 0.5 + p * 1.1;
        fugas = p;
        this.chispaT -= dt;
        if (this.chispaT < 0) {
          this.chispaT = 0.03;
          this.fx.add({ x: this.x + azar(-36, 36) * this.k, y: this.y - 8 * this.k, vx: azar(-60, 60), vy: azar(-320, -160), vida: azar(0.4, 0.7), tam: azar(1.8, 3.2), color: elegir(luz), tipo: 'chispa', g: 300 });
        }
        if (p >= 1) {
          this.fase = 'abre'; this.tf = 0;
          const bx = this.x, by = this.y - 10 * this.k;
          this.fx.add({ x: bx, y: by, tam: Math.max(L.w, L.h) * 0.8, vida: 0.6, color: '#fff7d6', tipo: 'brillo' });
          this.fx.add({ x: bx, y: by, tam: Math.max(L.w, L.h) * 0.7, vida: 0.7, color: luz[0], tipo: 'anillo' });
          this.fx.rafaga(bx, by, 60, { vel: 900, vida: 1.1, tam: 7, colores: luz, tipo: 'estrella', arr: 2.2, ang: -Math.PI / 2, abre: Math.PI * 1.7 });
          this.fx.rafaga(bx, by, 50, { vel: 760, vida: 1, tam: 2.8, colores: luz, tipo: 'chispa', arr: 1.6, g: 700, ang: -Math.PI / 2, abre: Math.PI * 1.2 });
          this.fx.add({ x: bx, y: by, tam: Math.max(L.w, L.h) * 0.95, vida: 0.95, color: this.tono, tipo: 'anillo' });
          this.fx.rafaga(bx, by, 40, { vel: 1100, vida: 0.9, tam: 9, colores: [this.tono, '#ffffff'], tipo: 'estrella', arr: 2.4 });
          for (let i = 0; i < 7; i++) this.rayo(bx + L.x, by + L.y);
          if (this.tipo !== 'madera') {
            for (let i = 0; i < (this.tipo === 'plata' ? 14 : 28); i++) {
              const an = -Math.PI / 2 + azar(-0.9, 0.9), v = azar(420, 760);
              this.fx.add({ x: bx, y: by, vx: Math.cos(an) * v, vy: Math.sin(an) * v, g: 1300, vida: azar(1, 1.5), tam: azar(7, 10), tipo: 'moneda', vr: azar(8, 16) });
            }
          }
          if (this.alAbrir) this.alAbrir();
        }
        break;
      }
      case 'abre': {
        this.abierto = Math.min(1, tf / 0.16);
        const pop = Math.exp(-tf * 6) * 0.13;
        sx = 1 + pop; sy = 1 + pop;
        brillo = 1.5 - tf;
        if (tf > 0.45) { this.fase = 'baja'; this.tf = 0; }
        break;
      }
      case 'baja': {
        const p = suave(Math.min(1, tf / 0.34));
        this.x = this.centro.x + (this.abajo.x - this.centro.x) * p;
        this.y = this.centro.y + (this.abajo.y - this.centro.y) * p;
        this.k = this.k0 + (this.kAbajo - this.k0) * p;
        brillo = 0.9;
        if (tf >= 0.34) { this.fase = 'abierto'; this.tf = 0; if (this.alListo) { const f = this.alListo; this.alListo = null; f(); } }
        break;
      }
      case 'abierto': {
        brillo = 0.8 + Math.sin(t * 3) * 0.15;
        const r = Math.sin(t * 2.6);
        sx = 1 + r * 0.02; sy = 1 - r * 0.02;
        this.chispaT -= dt;
        if (this.chispaT < 0) {
          this.chispaT = 0.05;
          this.fx.add({ x: this.x + azar(-30, 30) * this.k, y: this.y - 10 * this.k, vx: azar(-20, 20), vy: azar(-260, -120), vida: azar(0.8, 1.4), tam: azar(1.6, 3), color: elegir([this.tono, '#ffffff']), tipo: 'chispa', arr: 0.6 });
        }
        break;
      }
      case 'irse': {
        const p = Math.min(1, tf / 0.35);
        alfa = 1 - p;
        this.y = this.abajo.y + p * p * 120;
        if (p >= 1) this.fase = 'nada';
        break;
      }
      case 'nada': alfa = 0; break;
    }

    if (alfa > 0) {
      const bx = this.x + dx, by = this.y - 10 * this.k;
      // haz de luz que sale del cofre abierto
      if (this.abierto > 0 && this.fase !== 'irse') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.34 * this.abierto * alfa;
        const g = ctx.createLinearGradient(0, by, 0, by - L.h * 0.75);
        g.addColorStop(0, this.tono); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        const a0 = 30 * this.k, a1 = 120 * this.k + Math.sin(t * 2) * 10;
        ctx.beginPath(); ctx.moveTo(bx - a0, by); ctx.lineTo(bx - a1, by - L.h * 0.75); ctx.lineTo(bx + a1, by - L.h * 0.75); ctx.lineTo(bx + a0, by); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      resplandor(ctx, bx, by, 95 * this.k * (1 + fugas * 0.5), this.abierto > 0 || this.golpes ? this.tono : luz[1], brillo * 0.55 * alfa);
      // luz que se escapa por las rendijas antes de reventar
      if (fugas > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(bx, by + 4 * this.k);
        for (let i = 0; i < 9; i++) {
          const an = -Math.PI / 2 + (i - 4) * 0.33 + Math.sin(t * 9 + i) * 0.05;
          const largo = (60 + 240 * fugas) * this.k / 2.6 * (0.7 + ((i * 37) % 10) / 20);
          ctx.globalAlpha = Math.min(1, fugas) * 0.6;
          ctx.fillStyle = this.golpes ? this.tono : luz[1];
          ctx.beginPath();
          ctx.moveTo(Math.cos(an - 0.05) * 18, Math.sin(an - 0.05) * 6);
          ctx.lineTo(Math.cos(an) * largo, Math.sin(an) * largo);
          ctx.lineTo(Math.cos(an + 0.05) * 18, Math.sin(an + 0.05) * 6);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.save();
      ctx.globalAlpha = alfa;
      ctx.translate(this.x + dx, this.y + 26 * this.k); // se apoya en la base para aplastarse bien
      ctx.rotate(rot);
      ctx.scale(this.k * sx, this.k * sy);
      ctx.translate(0, -26);
      dibujarCofre(ctx, this.tipo, { abierto: this.abierto, t });
      ctx.restore();
      if (fugas > 0.05) {
        // la tapa brilla por dentro
        resplandor(ctx, bx, by + 6 * this.k, 45 * this.k, '#ffffff', fugas * 0.8);
      }

      // globito con lo que queda por salir
      if (this.quedan > 0 && (this.fase === 'abierto' || this.fase === 'baja')) {
        this.golpeQuedan = Math.max(0, this.golpeQuedan - dt * 4);
        const qx = this.x + 40 * this.k, qy = this.y - 26 * this.k;
        const r = 17 * (1 + this.golpeQuedan * 0.35);
        ctx.save();
        ctx.globalAlpha = alfa;
        ctx.fillStyle = '#ff4a4f'; ctx.strokeStyle = '#1b1030'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(qx, qy, r, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.ellipse(qx - r * 0.2, qy - r * 0.45, r * 0.55, r * 0.28, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `${Math.round(r * 1.15)}px Lilita, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 4; ctx.strokeText(String(this.quedan), qx, qy + 1);
        ctx.fillText(String(this.quedan), qx, qy + 1);
        ctx.restore();
      }
    }

    if (this.est) {
      const e = this.est; e.t += dt;
      const p = Math.min(1, e.t / 0.44), q = 1 - Math.pow(1 - p, 2.2);
      for (let i = 0; i < 4; i++) this.fx.add({ x: e.x0 + (e.x1 - e.x0) * q + azar(-26, 26), y: e.y0 + (e.y1 - e.y0) * q - Math.sin(q * Math.PI) * 40 + azar(-26, 26), vy: azar(20, 110), vida: azar(0.35, 0.7), tam: azar(2.5, 6), color: elegir(e.col), tipo: Math.random() < 0.5 ? 'estrella' : 'chispa' });
      if (p >= 1) this.est = null;
    }
    if (this.rayos.length) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (const r of this.rayos) {
        r.vida -= dt; const f = Math.max(0, r.vida / r.v0);
        const p = new Path2D(); r.pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
        ctx.globalAlpha = f * 0.45; ctx.strokeStyle = r.color; ctx.lineWidth = 15; ctx.stroke(p);
        ctx.globalAlpha = f * 0.8; ctx.lineWidth = 6; ctx.stroke(p);
        ctx.globalAlpha = f; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; ctx.stroke(p);
      }
      this.rayos = this.rayos.filter((r) => r.vida > 0);
      ctx.restore();
    }
    this.fx.paso(ctx, dt);
  }
}

// ------------------------------------------------------------------ pantalla VS

// Brasas que suben por la pantalla y, en choque(), la explosión de chispas del VS.
// Se frena sola cuando el lienzo queda oculto.
export function escenaVS(cv) {
  const ctx = cv.getContext('2d');
  const fx = new Chispas();
  let antes = performance.now(), vivo = true, libre = 0, onda = 0, ondaX = 0, ondaY = 0;
  const paso = (ahora) => {
    if (!vivo || !cv.isConnected || cv.offsetParent === null) { vivo = false; return; }
    requestAnimationFrame(paso);
    const dt = Math.min(0.05, (ahora - antes) / 1000);
    antes = ahora;
    const L = medirLienzo(cv, ctx);
    ctx.clearRect(0, 0, L.w, L.h);
    libre -= dt;
    while (libre < 0) {
      libre += 0.07;
      fx.add({ x: azar(0, L.w), y: L.h + 6, vx: azar(-12, 12), vy: azar(-90, -40), arr: 0, vida: azar(3, 6), tam: azar(1.4, 3.2), color: elegir(['#ffb04a', '#ffd23f', '#ff7a4a']), tipo: 'chispa' });
    }
    if (onda > 0) {
      onda = Math.max(0, onda - dt * 1.7);
      resplandor(ctx, ondaX, ondaY, 120 + (1 - onda) * 160, '#fff3b0', onda * 0.9);
    }
    fx.paso(ctx, dt);
  };
  requestAnimationFrame(paso);
  return {
    choque(x, y) {
      onda = 1; ondaX = x; ondaY = y;
      fx.rafaga(x, y, 46, { vel: 520, vida: 0.9, tam: 4, colores: ['#ffd23f', '#fff3b0', '#ffb04a', '#fff'], arr: 2.4, g: 260 });
      fx.rafaga(x, y, 14, { vel: 300, vida: 1.1, tam: 11, colores: ['#fff3b0', '#ffd23f'], tipo: 'estrella', arr: 2 });
      fx.add({ x, y, vida: 0.55, tam: 150, color: '#ffe66b', tipo: 'anillo' });
      fx.add({ x, y, vida: 0.8, tam: 230, color: '#ffb04a', tipo: 'anillo' });
    },
    // chispas de un color saliendo desde un costado (el cartel que entra)
    estela(x, y, color, dir) {
      fx.rafaga(x, y, 18, { vel: 260, vida: 0.7, tam: 3.4, colores: [color, '#fff'], ang: dir > 0 ? 0 : Math.PI, abre: 1.2, dy: 60, arr: 2.6 });
    },
    parar() { vivo = false; },
  };
}
