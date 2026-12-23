// Primera persona contra la compu: el campeón rival. Maneja una tropa suya igual que vos manejás la tuya:
// camina, apunta (con errores), esquiva, junta cosas y tira su especial. No hace trampa: ve lo mismo que vos.

import { W, H, RIO_A, RIO_B } from './config.js';
import { CARTAS } from './cartas.js';
import { mulberry32, HEROE } from './motor.js';
import { usarEspecial, faltaEspecial, especialDe } from './accion1p.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const giro = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// error: cuánto le erra al apuntar · piensa: cada cuánto decide · esquiva, cabeza y usa: con qué frecuencia le sale · vuelve: segundos sin campeón
export const NIVEL_RIVAL = {
  facil: { error: 0.4, piensa: 0.9, esquiva: 0.1, cabeza: 0.03, usa: 0.25, vuelve: 9, hk: { vida: 1.15, dano: 0.75 } },
  normal: { error: 0.25, piensa: 0.58, esquiva: 0.28, cabeza: 0.09, usa: 0.5, vuelve: 7.5, hk: { vida: 1.28, dano: 0.84 } },
  dificil: { error: 0.17, piensa: 0.42, esquiva: 0.45, cabeza: 0.14, usa: 0.75, vuelve: 6, hk: { vida: 1.5, dano: 1 } },
};

export class Rival1p {
  constructor(b, { nivel = 'normal', team = 1, semilla = (Math.random() * 1e9) | 0 } = {}) {
    this.b = b; this.team = team; this.n = typeof nivel === 'string' ? NIVEL_RIVAL[nivel] : nivel;
    this.rng = mulberry32(semilla); this.u = null; this.espera = 6; this.tPiensa = 0; this.obj = null; this.meta = null; this.fase = this.rng() * 9; this.lado = 1; this.corre = 0; this.tEsp = 0; this.visto = new Set();
    b.primera[team] = true;
  }

  // se mete en la mejor tropa que tenga en la cancha
  elegir() {
    let m = null, mp = 0;
    for (const e of this.b.ents) {
      if (!e.viva || e.team !== this.team || e.clase !== 'tropa' || e.clon || e.desplegando > 0 || e.kamikaze || !(e.dano > 0) || e.hp < e.hpMax * 0.45) continue;
      const p = (CARTAS[e.carta].costo || 2) * 40 + Math.min(900, e.hpMax) * 0.2 + this.rng() * 60 - (e.hp < e.hpMax * 0.8 ? 60 : 0);
      if (p > mp) { mp = p; m = e; }
    }
    return m;
  }

  paso(dt) {
    const b = this.b;
    if (b.fase === 'fin' || b.eligiendo) return;
    let u = this.u;
    if (u && !u.viva) { if (u.ctrl) b.liberar(u); this.u = u = null; this.espera = this.n.vuelve * (0.7 + this.rng() * 0.6); }
    if (!u) {
      this.espera -= dt;
      if (this.espera > 0) return;
      this.espera = 0.6;
      u = this.elegir();
      if (!u) return;
      this.u = b.poseer(u, this.n.hk);
      this.tPiensa = 0; this.obj = null; this.meta = null; this.corre = 0;
      b.ev('campeon', { team: this.team, id: u.id, x: u.x, y: u.y, carta: u.carta });
    }
    this.jugar(u, dt);
  }

  jugar(u, dt) {
    const b = this.b, c = u.ctrl, n = this.n;
    this.tPiensa -= dt; this.fase += dt; this.tEsp -= dt; this.corre -= dt;
    if (this.tPiensa <= 0) { this.tPiensa = n.piensa * (0.7 + this.rng() * 0.6); this.pensar(u); }
    let o = this.obj;
    if (o && (!o.viva || !b.puedeAtacar(u, o))) o = this.obj = null;
    const alc = b.alcanceControl(u);
    // hacia dónde mira
    let D = 9, a = c.ang;
    if (o) {
      D = Math.hypot(o.x - u.x, o.y - u.y);
      a = Math.atan2(o.y - u.y, o.x - u.x) + Math.sin(this.fase * 1.9) * n.error * 0.7 + Math.sin(this.fase * 0.77 + 2) * n.error * 0.5;
      c.dist = D; c.pitch = Math.atan2((o.aereo ? 1.4 : 0.6) - c.ojo, Math.max(0.6, D));
    } else if (this.meta) a = Math.atan2(this.meta.y - u.y, this.meta.x - u.x);
    c.ang += clamp(giro(a - c.ang), -5.5 * dt, 5.5 * dt);
    const hueco = o ? D - u.r - o.r : 99, cerca = u.alcance < 2;
    // hacia dónde camina
    let mx = 0, my = 0;
    const ir = (x, y, k = 1) => { const [gx, gy] = b.ruta(u, x, y), L = Math.hypot(gx - u.x, gy - u.y) || 1; let dx = (gx - u.x) / L, dy = (gy - u.y) / L; if (!u.aereo) [dx, dy] = b.esquivar(u, dx, dy, o); mx += dx * k; my += dy * k; };
    const costado = (k) => { mx -= Math.sin(c.ang) * this.lado * k; my += Math.cos(c.ang) * this.lado * k; };
    if (this.corre > 0) ir(this.meta.x, this.meta.y);
    else if (this.meta && this.meta.cosa) ir(this.meta.x, this.meta.y);
    else if (o) {
      if (hueco > alc * (cerca ? 0.6 : 0.86)) { ir(o.x, o.y); if (cerca && o.clase === 'tropa' && hueco < 4) costado(0.35); } else {
        if (o.clase === 'tropa') costado(cerca ? 0.45 : 0.75);
        if (!cerca && o.clase === 'tropa' && hueco < 2.2) { mx -= Math.cos(c.ang) * 0.8; my -= Math.sin(c.ang) * 0.8; }
      }
    }
    const L = Math.hypot(mx, my); if (L > 1) { mx /= L; my /= L; }
    c.mx = mx; c.my = my;
    c.fuego = !!o && hueco < alc && Math.abs(giro(Math.atan2(o.y - u.y, o.x - u.x) - c.ang)) < 0.6;
    this.reflejos(u, o, hueco);
    if (o) this.especial(u, o, hueco);
  }

  pensar(u) {
    const b = this.b, n = this.n;
    if (this.rng() < 0.45) this.lado = -this.lado;
    u.ctrl.cabeza = this.rng() < n.cabeza;
    // muy golpeado: vuelve a su torre a recuperarse
    if (u.hp < u.hpMax * 0.25 && this.corre <= 0 && n.usa > 0.4 && this.rng() < 0.5) { this.corre = 3.5; this.meta = { x: clamp(u.x, 4, W - 4), y: this.team ? 7 : H - 7 }; }
    if (this.corre > 0) return;
    this.meta = null;
    for (const q of b.cosas) {
      const d = Math.hypot(q.x - u.x, q.y - u.y), gana = q.sub === 'empanada' ? (u.hp < u.hpMax * 0.6 ? 7 : 0) : 4.5;
      if (d < gana && this.rng() < 0.3 + n.usa * 0.6) { this.meta = { x: q.x, y: q.y, cosa: q.id }; break; }
    }
    let mejor = null, mp = Infinity;
    for (const e of b.ents) {
      if (!b.puedeAtacar(u, e)) continue;
      const d = Math.hypot(e.x - u.x, e.y - u.y) - e.r;
      if (e.clase === 'torre' ? e !== b.torreCarril(u) && d > 9 : d > 11) continue;
      const p = d + (e.clase === 'torre' ? 4 : e.ctrl ? -2.5 : 0) + (e === this.obj ? -1 : 0);
      if (p < mp) { mp = p; mejor = e; }
    }
    this.obj = mejor;
  }

  // Esquiva los tiros que ve venir y los golpes del que tiene encima
  reflejos(u, o, hueco) {
    const b = this.b, c = u.ctrl;
    if (c.tEsq > 0 || u.lentoT > 0) return;
    for (const p of b.proys) {
      if (p.team === u.team || this.visto.has(p.id) || !(p.heroe || p.gran)) continue;
      if (Math.hypot(p.x - u.x, p.y - u.y) > 3.2 || Math.hypot(p.tx - u.x, p.ty - u.y) > 1.6) continue;
      this.visto.add(p.id);
      if (this.visto.size > 60) this.visto.clear();
      if (this.rng() < this.n.esquiva) return this.saltar(u);
    }
    if (o && o.ctrl && hueco < 1.2 && b.t - o.ultimoGolpe < 0.05 && this.rng() < this.n.esquiva * 0.6) this.saltar(u);
  }

  saltar(u) { const c = u.ctrl; c.mx = -Math.sin(c.ang) * this.lado; c.my = Math.cos(c.ang) * this.lado; this.b.esquivar1p(u); }

  especial(u, o, hueco) {
    const b = this.b;
    if (this.tEsp > 0 || faltaEspecial(b, u) > 0) return;
    this.tEsp = 0.4;
    if (this.rng() > this.n.usa * 0.5) return;
    let n = 0;
    for (const e of b.ents) if (e.viva && e.team !== u.team && e.clase === 'tropa' && Math.hypot(e.x - u.x, e.y - u.y) - e.r < 3.4) n++;
    const cerca = n > 0 || hueco < 2.5, heroe = !!o.ctrl;
    const va = {
      torbellino: n > 0 && hueco < 2, salto: hueco > 1.5 && hueco < 5.5, embate: hueco > 1 && hueco < 5, rafaga: hueco < b.alcanceControl(u), bomba: hueco < 9, rayo: hueco < 8.5,
      gancho: heroe && hueco > 1.5 && hueco < 8, helar: n > 1 || (heroe && hueco < 3), grito: n > 1 || (heroe && hueco < 3.4), iman: n > 1, curar: u.hp < u.hpMax * 0.6, escudo: u.hp < u.hpMax * 0.8 && cerca,
      humo: hueco > 1 && hueco < 6, refuerzo: hueco < 8, furia: hueco < 4,
    }[especialDe(u).tipo];
    if (va) usarEspecial(b, u);
  }
}
