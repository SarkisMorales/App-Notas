// Vida del mapa que se dibuja en cada cuadro: sombras de nubes que pasan y, según la arena,
// mariposas y polen (Pampa), polvo y plantas rodadoras (Quebrada), nieve (Glaciar) o lluvia con relámpagos (la Villa).
// Todo es puramente visual: no toca la batalla, así que no hace falta sincronizarlo online.

import { W, H, RIO_A, RIO_B } from './config.js';
import { mulberry32 } from './motor.js';

const TAU = Math.PI * 2;
const COLORES_MARIPOSA = [['#ffd84a', '#f39c12'], ['#ff9fc0', '#e8608f'], ['#ffffff', '#c9d6e8'], ['#9be9ff', '#3fa7d6']];

let SPR_NUBE = null;
function spriteNube() {
  if (SPR_NUBE) return SPR_NUBE;
  const cv = document.createElement('canvas');
  cv.width = 200; cv.height = 120;
  const c = cv.getContext('2d');
  for (const [x, y, r] of [[60, 66, 44], [100, 52, 52], [142, 66, 42], [84, 80, 36], [124, 82, 34]]) {
    const g = c.createRadialGradient(x, y, r * 0.2, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  SPR_NUBE = cv;
  return cv;
}

export class Ambiente {
  constructor() {
    this.tipo = null;
    this.cosas = [];
    this.nubes = [];
    this.t = 0;
    this.proxRodadora = 6;
  }

  preparar(L, pal, semilla = 1) {
    this.L = L;
    this.tipo = pal.ambiente;
    this.cosas = [];
    const rnd = mulberry32(semilla * 31 + 7);
    this.rnd = Math.random;
    this.nubes = [];
    for (let i = 0; i < 3; i++) {
      this.nubes.push({ x: -6 + rnd() * (W + 12), y: 2 + i * 10 + rnd() * 6, k: 0.8 + rnd() * 0.6, v: 0.22 + rnd() * 0.18, a: this.tipo === 'nieve' ? 0.16 : 0.11 });
    }
    if (this.tipo === 'mariposas') {
      for (let i = 0; i < 4; i++) this.cosas.push({ tipo: 'mariposa', x: rnd() * W, y: 2 + rnd() * (H - 4), an: rnd() * TAU, fase: rnd() * 10, col: COLORES_MARIPOSA[i % 4], v: 0.9 + rnd() * 0.5, z: 0.6 + rnd() * 0.5 });
      for (let i = 0; i < 14; i++) this.cosas.push({ tipo: 'polen', x: rnd() * W, y: rnd() * H, fase: rnd() * 10, v: 0.2 + rnd() * 0.25 });
    } else if (this.tipo === 'polvo') {
      for (let i = 0; i < 22; i++) this.cosas.push({ tipo: 'mota', x: rnd() * W, y: rnd() * H, fase: rnd() * 10, v: 0.8 + rnd() * 1.2, r: 0.03 + rnd() * 0.04 });
    } else if (this.tipo === 'lluvia') {
      for (const n of this.nubes) n.a = 0.24;
      this.gotas = [];
      for (let i = 0; i < 150; i++) this.gotas.push({ x: rnd(), y: rnd(), v: 1.15 + rnd() * 0.5, l: 0.5 + rnd() * 0.5 });
      this.salpicas = [];
      this.acumSalpica = 0;
      this.proxRayo = 6 + rnd() * 8;
      this.flash = 0;
      this.trueno = -1;
    } else if (this.tipo === 'nieve') {
      for (let i = 0; i < 46; i++) this.cosas.push({ tipo: 'copo', x: rnd(), y: rnd(), fase: rnd() * 10, v: 0.04 + rnd() * 0.05, r: 0.04 + rnd() * 0.07 });
    }
  }

  actualizar(dt) {
    this.t += dt;
    const t = this.t;
    for (const n of this.nubes) {
      n.x += n.v * dt;
      if (n.x > W + 6) { n.x = -9; n.y = 1 + Math.random() * (H - 4); }
    }
    for (const c of this.cosas) {
      if (c.tipo === 'mariposa') {
        c.an += Math.sin(t * 0.8 + c.fase) * 1.6 * dt;
        c.x += Math.cos(c.an) * c.v * dt;
        c.y += Math.sin(c.an) * c.v * dt * 0.8;
        // que se queden dentro de la arena: si se van, giran hacia el centro
        if (c.x < 0.5 || c.x > W - 0.5 || c.y < 0.5 || c.y > H - 0.5) {
          const hacia = Math.atan2(H / 2 - c.y, W / 2 - c.x);
          let d = hacia - c.an;
          while (d > Math.PI) d -= TAU;
          while (d < -Math.PI) d += TAU;
          c.an += d * Math.min(1, dt * 3);
        }
      } else if (c.tipo === 'polen') {
        c.x += (c.v + Math.sin(t * 0.7 + c.fase) * 0.15) * dt;
        c.y += Math.sin(t * 0.9 + c.fase * 2) * 0.12 * dt;
        if (c.x > W + 0.5) { c.x = -0.5; c.y = Math.random() * H; }
      } else if (c.tipo === 'mota') {
        c.x += c.v * dt;
        c.y += Math.sin(t * 1.3 + c.fase) * 0.25 * dt;
        if (c.x > W + 0.5) { c.x = -0.5; c.y = Math.random() * H; }
      } else if (c.tipo === 'copo') {
        c.y += c.v * dt;
        c.x += Math.sin(t * 0.8 + c.fase) * 0.012 * dt + 0.006 * dt;
        if (c.y > 1.02) { c.y = -0.02; c.x = Math.random(); }
        if (c.x > 1.02) c.x = -0.02;
      } else if (c.tipo === 'rodadora') {
        c.x += c.v * dt;
        c.rot += c.v * dt * 2.6;
        c.salto = Math.abs(Math.sin(c.x * 1.6)) * 0.45;
        if (c.x > W + 1.5) c.muerta = true;
      }
    }
    if (this.tipo === 'lluvia') {
      for (const g of this.gotas) {
        g.y += g.v * dt; g.x += g.v * 0.22 * dt;
        if (g.y > 1.05) { g.y -= 1.1; g.x = Math.random() * 1.1 - 0.15; }
      }
      this.acumSalpica += dt * 34;
      while (this.acumSalpica >= 1) {
        this.acumSalpica--;
        this.salpicas.push({ x: Math.random() * W, y: Math.random() * H, edad: 0, k: 0.6 + Math.random() * 0.6 });
      }
      for (const c of this.salpicas) c.edad += dt;
      this.salpicas = this.salpicas.filter((c) => c.edad < 0.35);
      // relámpago: dos destellos y, al rato, el trueno
      this.flash = Math.max(0, this.flash - dt * 3.2);
      this.proxRayo -= dt;
      if (this.proxRayo <= 0) { this.proxRayo = 12 + Math.random() * 16; this.flash = 1; this.segundo = 0.18; this.trueno = 0.5 + Math.random() * 0.6; }
      if (this.segundo > 0) { this.segundo -= dt; if (this.segundo <= 0) this.flash = 0.8; }
      if (this.trueno > 0) { this.trueno -= dt; if (this.trueno <= 0 && this.alTrueno) this.alTrueno(); }
    }
    if (this.tipo === 'polvo') {
      this.proxRodadora -= dt;
      if (this.proxRodadora <= 0) {
        this.proxRodadora = 14 + Math.random() * 16;
        let y = 2 + Math.random() * (H - 4);
        if (y > RIO_A - 1 && y < RIO_B + 1) y = RIO_A - 1.5;
        this.cosas.push({ tipo: 'rodadora', x: -1.5, y, v: 1.6 + Math.random() * 0.8, rot: 0, salto: 0 });
      }
      this.cosas = this.cosas.filter((c) => !c.muerta);
    }
  }

  // Lo que va pegado al piso (debajo de las tropas)
  dibujarSuelo(ctx, X, Y, T) {
    const spr = spriteNube();
    for (const n of this.nubes) {
      const w = T * 8 * n.k, h = T * 4.8 * n.k;
      ctx.globalAlpha = n.a;
      ctx.drawImage(spr, X(n.x) - w / 2, Y(n.y) - h / 2, w, h);
    }
    ctx.globalAlpha = 1;
    if (this.tipo === 'lluvia') {
      // salpicaduras de las gotas en el barro y los charcos
      ctx.strokeStyle = 'rgba(215,228,245,0.55)';
      ctx.lineWidth = Math.max(1, T * 0.035);
      ctx.beginPath();
      for (const c of this.salpicas) {
        const k = c.edad / 0.35, r = T * (0.06 + k * 0.2) * c.k;
        ctx.moveTo(X(c.x) + r, Y(c.y));
        ctx.ellipse(X(c.x), Y(c.y), r, r * 0.4, 0, 0, TAU);
      }
      ctx.stroke();
    }
    for (const c of this.cosas) {
      if (c.tipo !== 'rodadora') continue;
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(X(c.x), Y(c.y) + T * 0.05, T * 0.34, T * 0.12, 0, 0, TAU); ctx.fill();
    }
  }

  // Lo que va por el aire (encima de todo)
  dibujarAire(ctx, X, Y, T) {
    const t = this.t;
    const { cw, ch } = this.L;
    if (this.tipo === 'lluvia') {
      ctx.fillStyle = 'rgba(25,35,55,0.14)';
      ctx.fillRect(0, 0, cw, ch);
      ctx.strokeStyle = 'rgba(210,225,250,0.55)';
      ctx.lineWidth = Math.max(1, T * 0.045);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const g of this.gotas) {
        const x = g.x * cw, y = g.y * ch, l = T * 0.55 * g.l;
        ctx.moveTo(x, y); ctx.lineTo(x - l * 0.22, y - l);
      }
      ctx.stroke();
      if (this.flash > 0) { ctx.fillStyle = `rgba(235,240,255,${this.flash * 0.38})`; ctx.fillRect(0, 0, cw, ch); }
    }
    for (const c of this.cosas) {
      if (c.tipo === 'mariposa') {
        const x = X(c.x), y = Y(c.y) - c.z * T + Math.sin(t * 3 + c.fase) * T * 0.08;
        const aleteo = Math.abs(Math.sin(t * 15 + c.fase));
        const s = T * 0.16;
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.beginPath(); ctx.ellipse(X(c.x), Y(c.y), s * 0.8, s * 0.3, 0, 0, TAU); ctx.fill();
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.cos(c.an) * 0.3);
        for (const lado of [-1, 1]) {
          ctx.save();
          ctx.scale(lado * (0.25 + aleteo * 0.75), 1);
          ctx.fillStyle = c.col[0];
          ctx.beginPath(); ctx.ellipse(s * 0.55, -s * 0.3, s * 0.6, s * 0.5, -0.4, 0, TAU); ctx.fill();
          ctx.fillStyle = c.col[1];
          ctx.beginPath(); ctx.ellipse(s * 0.45, s * 0.35, s * 0.38, s * 0.32, 0.4, 0, TAU); ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = '#3a2a3a';
        ctx.beginPath(); ctx.ellipse(0, 0, s * 0.12, s * 0.5, 0, 0, TAU); ctx.fill();
        ctx.restore();
      } else if (c.tipo === 'polen') {
        const a = 0.35 + 0.35 * Math.sin(t * 2 + c.fase);
        ctx.fillStyle = `rgba(255,252,210,${a})`;
        ctx.beginPath(); ctx.arc(X(c.x), Y(c.y) - T * 0.8, T * 0.045, 0, TAU); ctx.fill();
      } else if (c.tipo === 'mota') {
        ctx.fillStyle = 'rgba(255,236,200,0.45)';
        ctx.beginPath(); ctx.ellipse(X(c.x), Y(c.y) - T * 0.5, T * c.r * 2.2, T * c.r, 0, 0, TAU); ctx.fill();
      } else if (c.tipo === 'copo') {
        const x = c.x * cw + Math.sin(t * 1.1 + c.fase) * T * 0.25, y = c.y * ch;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.arc(x, y, T * c.r, 0, TAU); ctx.fill();
      } else if (c.tipo === 'rodadora') {
        const x = X(c.x), y = Y(c.y) - (c.salto + 0.3) * T;
        const r = T * 0.3;
        ctx.save();
        ctx.translate(x, y); ctx.rotate(c.rot);
        ctx.fillStyle = 'rgba(176,122,66,0.85)';
        ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#6e4423'; ctx.lineWidth = Math.max(1, T * 0.04);
        ctx.beginPath();
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * TAU;
          ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.quadraticCurveTo(Math.cos(a + 1.2) * r * 0.2, Math.sin(a + 1.2) * r * 0.2, Math.cos(a + 2.6) * r, Math.sin(a + 2.6) * r);
        }
        ctx.stroke();
        ctx.restore();
      }
    }
  }
}
