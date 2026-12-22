// Primera persona con un amigo: cómo viaja lo que hace cada uno.
//
// El anfitrión corre la batalla. Si el invitado esperara a que cada paso vaya y vuelva por internet, se sentiría pesado:
// por eso su personaje se mueve y pega al instante en su celular, y 30 veces por segundo le cuenta al anfitrión dónde
// está, adónde mira y a quién le pegó. El anfitrión lo hace de verdad (daño, muertes, coronas) y manda las fotos.
// Todo lo que sale de acá va en las coordenadas del invitado (él siempre abajo); el anfitrión lo da vuelta al leerlo.

import { H } from './config.js';
import { HEROE } from './motor.js';

export const TIPO_CONTROL = 4;
const PASO = 1 / 60;
const TAU = Math.PI * 2;
const lim = (v, a, b) => (v < a ? a : v > b ? b : v);

function escribir(d) {
  const v = new DataView(new ArrayBuffer(26));
  v.setUint8(0, TIPO_CONTROL); v.setUint32(1, d.n); v.setUint32(5, d.id);
  v.setInt16(9, Math.round(d.x * 500)); v.setInt16(11, Math.round(d.y * 500));
  v.setInt8(13, Math.round(lim(d.mx, -1, 1) * 120)); v.setInt8(14, Math.round(lim(d.my, -1, 1) * 120));
  v.setUint16(15, Math.round((((d.ang % TAU) + TAU) % TAU) / TAU * 65535)); v.setInt8(17, Math.round(lim(d.pitch, -1.5, 1.5) * 80));
  v.setUint8(18, Math.round(lim(d.dist, 0, 25) * 10)); v.setUint8(19, Math.round(lim(d.ojo, 0, 5) * 50));
  v.setUint8(20, (d.fuego ? 1 : 0) | (d.esquiva ? 2 : 0)); v.setUint8(21, d.golpe & 255); v.setUint32(22, d.blanco || 0);
  return v.buffer;
}
function leer(buf) {
  if (buf.byteLength < 26) return null;
  const v = new DataView(buf), f = v.getUint8(20);
  return {
    n: v.getUint32(1), id: v.getUint32(5), x: v.getInt16(9) / 500, y: v.getInt16(11) / 500, mx: v.getInt8(13) / 120, my: v.getInt8(14) / 120,
    ang: (v.getUint16(15) / 65535) * TAU, pitch: v.getInt8(17) / 80, dist: v.getUint8(18) / 10, ojo: v.getUint8(19) / 50,
    fuego: !!(f & 1), esquiva: !!(f & 2), golpe: v.getUint8(21), blanco: v.getUint32(22),
  };
}

// ================================================================ del lado del anfitrión: el personaje del amigo

export class Amigo1p {
  constructor(B) { this.B = B; this.u = null; this.visto = 0; this.mudo = 0; this.golpe = null; this.esq = false; }

  // el amigo avisa a quién maneja (0 = su torre)
  tomar(id) {
    const B = this.B;
    const u = id ? B.ents.find((e) => e.id === id && e.team === 1 && e.viva && e.clase === 'tropa') : B.torre(1, 'centro');
    if (!u || !u.viva || u === this.u) return;
    if (this.u) B.liberar(this.u);
    B.poseer(u);
    Object.assign(u.ctrl, { remoto: true, rx: u.x, ry: u.y, golpes: 0, sinGolpe: 0, blanco: 0 });
    this.u = u; this.visto = 0; this.golpe = null; this.esq = false;
  }

  recibir(buf) {
    const d = leer(buf), u = this.u;
    if (!d || !u || !u.ctrl || d.n <= this.visto || d.id !== (u.clase === 'torre' ? 0 : u.id)) return;
    this.visto = d.n; this.mudo = 0;
    const c = u.ctrl;
    c.rx = d.x; c.ry = H - d.y; c.mx = d.mx; c.my = -d.my; c.ang = -d.ang; c.pitch = d.pitch; c.dist = d.dist; c.ojo = d.ojo; c.fuego = d.fuego;
    if (this.golpe !== null && d.golpe !== this.golpe) { c.golpes = 1; c.sinGolpe = 0; c.blanco = d.blanco; }
    this.golpe = d.golpe;
    if (d.esquiva && !this.esq) { if (c.tEsq < 0.5) c.tEsq = 0; this.B.esquivar1p(u); }
    this.esq = d.esquiva;
  }

  paso(dt) {
    const u = this.u;
    if (!u) return;
    if (!u.viva) { if (u.ctrl) this.B.liberar(u); this.u = null; return; }
    // si dejan de llegar noticias, el personaje se queda quieto (no sale corriendo solo)
    this.mudo += dt;
    if (this.mudo > 0.35 && u.ctrl) { u.ctrl.mx = u.ctrl.my = 0; u.ctrl.fuego = false; u.ctrl.rx = u.x; u.ctrl.ry = u.y; }
  }
}

// ================================================================ del lado del invitado: mi personaje, sin esperar a la red

export class Yo1p {
  // vista: la batalla armada con las fotos · enviar(buf): por el canal rápido
  constructor(vista, enviar) {
    this.v = vista; this.b = vista.b; this.enviar = enviar;
    vista.primera = true;
    this.n = 0; this.golpe = 0; this.blanco = 0; this.huellas = []; this.k = 0; this.lejos = 0; this.fotoVista = null; this.idTiro = -1;
  }

  tomar(u) { this.u = u; this.huellas = []; this.lejos = 0; u.px = u.x; u.py = u.y; }

  paso() {
    const u = this.u, b = this.b, v = this.v;
    this.tiros();
    if (!u || !u.viva || !u.ctrl || b.fase === 'fin' || v.pausa) return;
    const c = u.ctrl, f = u.lentoT > 0 ? u.lentoF : 1;
    this.corregir();
    u.px = u.x; u.py = u.y;
    c.tEsq = Math.max(0, c.tEsq - PASO); c.sinDano = 0;
    u.mira = c.ang;
    if (u.clase !== 'torre' && u.desplegando <= 0) {
      b.moverControl(u, PASO, f);
      this.empujar(u);
      b.chocarFijos(u, b.ents.filter((e) => e.viva && e.clase !== 'tropa'));
    }
    if (u.dano > 0 && !(u.desplegando > 0)) this.pegar(u, c, f);
    if (++this.k % 2 === 0) this.contar(u, c);
  }

  contar(u, c) {
    this.n++;
    this.huellas.push([this.n, u.x, u.y]);
    if (this.huellas.length > 70) this.huellas.shift();
    this.enviar(escribir({ n: this.n, id: u.clase === 'torre' ? 0 : u.id, x: u.x, y: u.y, mx: c.mx, my: c.my, ang: c.ang, pitch: c.pitch, dist: c.dist, ojo: c.ojo, fuego: c.fuego, esquiva: c.esquivando > 0, golpe: this.golpe, blanco: this.blanco }));
  }

  // Las otras tropas no se atraviesan (igual que en el motor, pero acá solo me corro yo)
  empujar(u) {
    for (const e of this.b.ents) {
      if (e === u || !e.viva || e.clase !== 'tropa' || e.aereo !== u.aereo) continue;
      const dx = u.x - e.x, dy = u.y - e.y, R = (u.r + e.r) * 0.92, d = Math.hypot(dx, dy);
      if (d >= R || d < 1e-4) continue;
      const k = ((R - d) / d) * (e.masa / (e.masa + u.masa));
      u.x += dx * k; u.y += dy * k;
    }
  }

  // Compara dónde me ve el anfitrión con dónde estaba yo en ese momento. Si no coincide (me empujaron, me tiró el viento), me acomodo.
  corregir() {
    const f = this.v.ultima, u = this.u;
    if (!f || f === this.fotoVista || !f.ack || u.clase === 'torre') return;
    this.fotoVista = f;
    const h = this.huellas.find((q) => q[0] === f.ack), a = f.u.find((q) => q[0] === u.id);
    if (!h || !a) return;
    const ex = a[4] - h[1], ey = a[5] - h[2], D = Math.hypot(ex, ey);
    if (D < 0.6) { this.lejos = 0; return; }
    this.lejos++;
    const k = D > 2.5 ? 1 : this.lejos > 2 ? 0.35 : 0;
    if (!k) return;
    u.x += ex * k; u.y += ey * k;
    if (k === 1) { u.px = u.x; u.py = u.y; }
    for (const q of this.huellas) { q[1] += ex * k; q[2] += ey * k; }
  }

  // El golpe sale en el momento; el anfitrión lo confirma y manda el daño
  pegar(u, c, f) {
    const b = this.b, cad = u.cadencia * HEROE.cadencia;
    u.tAtk = Math.min(cad, u.tAtk + PASO * f);
    if (!c.fuego || u.tAtk < cad || f <= 0 || c.esquivando > 0) return;
    const alc = b.alcanceControl(u), o = b.blancoMira(u, alc);
    if (u.kamikaze && !o) return;
    u.tAtk = 0; u.ultimoGolpe = b.t;
    this.golpe++; this.blanco = o ? o.id : 0;
    if (o && o.clase === 'torre') this.blanco = 0; // las torres no tienen el mismo número en los dos celulares
    if (u.cargando) { u.cargando = false; u.recorrido = 0; }
    if (u.proyectil) {
      const d = lim(c.dist, 0.6, alc + u.r), torre = u.clase === 'torre';
      const tx = o ? o.x : u.x + Math.cos(c.ang) * d, ty = o ? o.y : u.y + Math.sin(c.ang) * d;
      this.v.misTiros.push({
        id: this.idTiro--, team: 0, x: u.x, y: u.y, z0: torre ? u.altura : u.aereo ? u.alturaVuelo : 0.6, obj: o && !u.proyectil.fijo ? o : null, tx, ty, vel: u.proyectil.vel, visual: u.proyectil.visual,
        area: u.area || 0, objetivos: u.objetivos, aereoObj: !!(o && o.aereo), libre: !o, heroe: true, total: Math.max(0.5, Math.hypot(tx - u.x, ty - u.y)),
      });
      b.ev('disparo', { team: 0, x: u.x, y: u.y, visual: u.proyectil.visual, clase: u.clase, heroe: true });
    } else if (o) b.ev('golpe', { team: 0, x: o.x, y: o.y, carta: u.carta, aereo: o.aereo, ox: u.x, oy: u.y, area: u.area || 0, a: o.id, heroe: true });
    else b.ev('aire', { team: 0, x: u.x, y: u.y, carta: u.carta, heroe: true });
  }

  tiros() {
    const v = this.v, b = this.b;
    if (!v.misTiros.length) return;
    for (const p of v.misTiros) {
      if (p.libre && !p.obj) b.chocarLibre(p);
      if (p.obj && p.obj.viva) { p.tx = p.obj.x; p.ty = p.obj.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), s = p.vel * PASO;
      if (d <= s + 0.05) { p.fin = true; b.ev('impacto', { team: 0, x: p.tx, y: p.ty, visual: p.visual, area: p.area, aereo: p.aereoObj, heroe: true }); } else { p.x += (dx / d) * s; p.y += (dy / d) * s; }
    }
    v.misTiros = v.misTiros.filter((p) => !p.fin);
  }
}
