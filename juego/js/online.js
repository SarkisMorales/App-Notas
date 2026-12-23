// Sincronización de la batalla online.
// El anfitrión corre la batalla de verdad y manda "fotos" ~20 veces por segundo.
// El invitado arma con esas fotos una batalla espejada (él abajo, de azul) y la dibuja suavizada.
// Las fotos viajan en binario compacto (unas 3 veces más chicas que en texto) por un canal que no
// reenvía lo perdido: si se pierde una, la siguiente ya trae todo y no se frena nada esperándola.
// Los eventos (golpes, coronas, fin) van aparte por el canal seguro, que no pierde nada.

import { H, ELIXIR_MAX, SEG_ELIXIR } from './config.js';
import { CARTAS, TODAS as IDS, statsCarta } from './cartas.js';
import { Batalla } from './motor.js';
import { Defensa } from './defensa.js';
import { BatallaCaos, MODS, numerosConMods } from './caos.js';

export const NIVEL_AMISTOSO = 3; // en las amistosas todas las cartas juegan a este nivel
export const PASOS_POR_FOTO = 3; // a 60 pasos por segundo: 20 fotos por segundo
// El invitado dibuja un poquito en el pasado para poder suavizar entre fotos.
// Ese retraso se agranda solo si la conexión llega a los tirones.
const RETRASO_MIN = 0.08, RETRASO_MAX = 0.4;

const ESTADOS = ['mover', 'ataque', 'quieto'];
const VISUALES = ['piedra', 'bala', 'virote', 'hielo', 'fuego', 'petardo', 'roca', 'bomba', 'dardo', 'semilla', 'escupida', 'boleadora', 'hoja', 'flecha', 'metralla', 'obus', 'acido', 'calavera', 'lagrima', 'chancleta', 'brasa', 'chatarra'];
const EFECTOS = ['', 'lento', 'mate', 'helada', 'aturde', 'musica'];
const LADOS = ['izq', 'der', 'centro'];
const FASES = ['normal', 'extra', 'fin'];
// eventos que no se saltean aunque lleguen tarde (el resto, si ya pasó el momento, se descarta)
const IMPORTANTES = new Set(['corona', 'torreCae', 'fin', 'doble', 'extra', 'reyActivo']);

const r2 = (v) => Math.round(v * 100) / 100;
const lerp = (a, b, k) => a + (b - a) * k;

export function nivelesAmistosos(mazo) {
  const n = {};
  for (const id of mazo) n[id] = NIVEL_AMISTOSO;
  return n;
}

export function mazoValido(m) {
  return Array.isArray(m) && m.length === 8 && new Set(m).size === 8 && m.every((id) => typeof id === 'string' && Object.hasOwn(CARTAS, id));
}

// oculto, vuela, no le entra nada · y del que se maneja a mano: con furia, con mate, con filo, con el escudo que rebota, girando o en ráfaga
const marcasUnidad = (B, e) => (e.oculto ? 1 : 0) | (e.vuela ? 2 : 0) | (e.inmune > 0 ? 4 : 0) | ((e.furiaHasta || 0) > B.t ? 8 : 0) | ((e.mateHasta || 0) > B.t ? 16 : 0) | ((e.filoHasta || 0) > B.t ? 32 : 0) | ((e.reflejoHasta || 0) > B.t ? 64 : 0) | (e.ctrl && (e.ctrl.torb || e.ctrl.raf) ? 128 : 0);

// Lo que ve el otro: equipos cambiados y arena dada vuelta (arriba ↔ abajo).
export function espejarEvento(e) {
  const o = { ...e };
  if ('team' in o) o.team = 1 - o.team;
  if ('y' in o) o.y = H - o.y;
  if ('oy' in o) o.oy = H - o.oy;
  if ('ty' in o) o.ty = H - o.ty;
  if ('ang' in o) o.ang = -o.ang;
  if ('p' in o) o.p = 1 - o.p;
  if ('mira' in o) o.mira = -o.mira;
  if (Array.isArray(o.pts)) o.pts = o.pts.map(([x, y]) => [x, H - y]);
  if ('ganador' in o && o.ganador >= 0) o.ganador = 1 - o.ganador;
  return o;
}

// ================================================================ anfitrión

// esp: en el duelo el invitado ve la arena dada vuelta; en la Defensa los dos la ven igual (mismo lado)
export function foto(B, k, eventos, esp = true) {
  const tm = esp ? (t) => 1 - t : (t) => t;
  const yy = esp ? (y) => H - y : (y) => y;
  const sg = esp ? -1 : 1;
  const tw = [], u = [], p = [], h = [];
  for (const e of B.ents) {
    if (e.clase === 'torre') {
      tw.push([tm(e.team), LADOS.indexOf(e.lado), Math.max(0, Math.round(e.hp)), e.activa ? 1 : 0, r2(Math.max(0, e.flash)), r2(e.ultimoGolpe), r2(sg * e.mira), r2(Math.max(0, e.lentoT)), Math.max(0, EFECTOS.indexOf(e.efecto || ''))]);
    } else if (e.viva) {
      u.push([
        e.id, IDS.indexOf(e.carta), tm(e.team), e.nivel, r2(e.x), r2(yy(e.y)), Math.round(e.hp),
        ESTADOS.indexOf(e.estado), r2(e.tAtk), r2(Math.max(0, e.desplegando)), r2(e.dirX), r2(sg * e.dirY),
        r2(sg * e.mira), r2(e.anda), r2(Math.max(0, e.lentoT)), r2(Math.max(0, e.flash)), r2(e.ultimoGolpe),
        Math.max(0, EFECTOS.indexOf(e.efecto || '')), e.cargando ? 1 : 0, Math.round(e.hpMax), e.jefe ? 1 : 0,
        Math.round(e.escudo || 0), Math.round(e.escudoMax || 0), e.venT > 0 ? 1 : 0, e.clon ? 1 : 0, e.enFuria ? 1 : 0,
        e.banda || 0, e.ctrl ? 1 : 0, e.ctrl ? r2(e.ctrl.pitch) : 0,
        r2(e.tam || 1), marcasUnidad(B, e), e.modN || 0,
        e.ctrl ? r2(e.alto || 0) : 0, e.ctrl ? r2(Math.max(0, (e.espListo || 0) - B.t)) : 0,
      ]);
    }
  }
  for (const q of B.proys) {
    p.push([q.id, tm(q.team), r2(q.x), r2(yy(q.y)), r2(q.tx), r2(yy(q.ty)), r2(q.z0), r2(q.total), VISUALES.indexOf(q.visual), q.aereoObj ? 1 : 0, q.heroe ? 1 : 0, q.gran ? 1 : 0]);
  }
  for (const s of B.hechizos) {
    h.push([s.id, IDS.indexOf(s.tipo), tm(s.team), r2(s.x), r2(yy(s.y)), r2(s.t), r2(s.dur || 0), r2(s.x0), r2(yy(s.y0))]);
  }
  const j = B.jug[1];
  const f = {
    t: 's', k, tt: Math.round(B.t * 1000) / 1000, r: r2(B.restante), f: FASES.indexOf(B.fase), m: B.multElixir,
    el: r2(j.elixir), mn: j.mano, sg: j.cola[0], co: esp ? [B.coronas[1], B.coronas[0]] : [...B.coronas],
    tw, u, p, h, ev: eventos,
  };
  if (B.modo === 'defensa') {
    // ... y la Tormenta del invitado y la fuerza de las cartas (en %)
    f.d = [B.oleada, B.superadas, B.faseOla === 'pausa' ? 0 : 1, r2(B.pausa), B.enemigos, r2(B.jug[0].elixir), B.jefeVivo ? 1 : 0,
      Math.floor((B.carga?.[1] || 0) * 100), Math.round((B.fuerza || 0) * 100)];
  }
  return f;
}

// ---------------------------------------------------------------- foto en binario
// Mismo contenido que foto(), empaquetado: números chicos en 1-2 bytes, posiciones con 2 decimales.

const SIN = 255; // carta que no está
const ix = (id) => { const i = IDS.indexOf(id); return i < 0 ? SIN : i; };
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);

class Escritor {
  constructor(n) { this.buf = new ArrayBuffer(n); this.v = new DataView(this.buf); this.o = 0; }
  u8(x) { this.v.setUint8(this.o, cl(Math.round(x) || 0, 0, 255)); this.o += 1; }
  i8c(x) { this.v.setInt8(this.o, cl(Math.round(x * 100) || 0, -127, 127)); this.o += 1; } // -1.27…1.27
  u16(x) { this.v.setUint16(this.o, cl(Math.round(x) || 0, 0, 65535)); this.o += 2; }
  u16c(x) { this.u16(x * 100); } // 0…655.35 con 2 decimales
  i16c(x) { this.v.setInt16(this.o, cl(Math.round(x * 100) || 0, -32767, 32767)); this.o += 2; } // ±327.67
  i32(x) { this.v.setInt32(this.o, Math.round(x) || 0); this.o += 4; }
  u32(x) { this.v.setUint32(this.o, x >>> 0); this.o += 4; }
  f32(x) { this.v.setFloat32(this.o, x || 0); this.o += 4; }
  f64(x) { this.v.setFloat64(this.o, x || 0); this.o += 8; }
  fin() { return this.buf.slice(0, this.o); }
}

class Lector {
  constructor(buf) { this.v = new DataView(buf); this.o = 0; }
  u8() { return this.v.getUint8(this.o++); }
  i8c() { return this.v.getInt8(this.o++) / 100; }
  u16() { const x = this.v.getUint16(this.o); this.o += 2; return x; }
  u16c() { return this.u16() / 100; }
  i16c() { const x = this.v.getInt16(this.o); this.o += 2; return x / 100; }
  i32() { const x = this.v.getInt32(this.o); this.o += 4; return x; }
  u32() { const x = this.v.getUint32(this.o); this.o += 4; return x; }
  f32() { const x = this.v.getFloat32(this.o); this.o += 4; return Math.round(x * 1000) / 1000; }
  f64() { const x = this.v.getFloat64(this.o); this.o += 8; return x; }
}

export const TIPO_FOTO = 1;
// el paso de las tropas se dibuja con sin(anda·k), k = 1, 1.2 y 0.8: todo se repite cada 10π
export const VUELTA_ANDA = 10 * Math.PI;
const ANG = 255 / (2 * Math.PI);
const ANDA = 65535 / VUELTA_ANDA;

// pausa: el anfitrión tiene la batalla frenada esperando la conexión
export function fotoBinaria(f, pausa = false) {
  const w = new Escritor(90 + f.tw.length * 18 + f.u.length * 53 + f.p.length * 18 + f.h.length * 20);
  w.u8(TIPO_FOTO); w.u32(f.k); w.f64(f.tt); w.f32(f.r); w.u8(f.f); w.u8(f.m * 10); w.f32(f.el);
  for (let i = 0; i < 4; i++) w.u8(ix(f.mn[i]));
  w.u8(ix(f.sg)); w.u8(f.co[0]); w.u8(f.co[1]); w.u8(pausa ? 1 : 0);
  w.u8(f.tw.length); w.u16(f.u.length); w.u16(f.p.length); w.u16(f.h.length);
  const tt = f.tt;
  for (const t of f.tw) {
    w.u8(t[0] | (t[1] << 1) | (t[3] << 3)); w.i32(t[2]); w.u8(t[4] * 100); w.u16c(tt - t[5]);
    w.u8((t[6] + Math.PI) * ANG); w.u16c(t[7]); w.u8(t[8]);
  }
  for (const a of f.u) {
    const esc = a[21] > 0 || a[22] > 0;
    const raro = a[29] !== 1 || a[30] > 0 || a[31] > 0;
    const extra = a[14] > 0 || a[15] > 0 || a[17] > 0;
    w.u32(a[0]); w.u8(a[1]); w.u8(a[3]);
    w.u16(a[2] | (a[7] << 1) | (a[18] ? 8 : 0) | (a[20] ? 16 : 0) | (a[23] ? 32 : 0) | (a[24] ? 64 : 0) | (a[25] ? 128 : 0) | (esc ? 256 : 0) | (extra ? 512 : 0) | (a[26] ? 1024 : 0) | (a[27] ? 2048 : 0) | (raro ? 4096 : 0));
    w.i16c(a[4]); w.i16c(a[5]);
    w.i32(a[19]); w.u16(a[19] > 0 ? (Math.max(0, a[6]) / a[19]) * 65535 : 0);
    w.u16c(a[8]); w.u16c(a[9]); w.i8c(a[10]); w.i8c(a[11]); w.u8((a[12] + Math.PI) * ANG);
    w.u16((((a[13] % VUELTA_ANDA) + VUELTA_ANDA) % VUELTA_ANDA) * ANDA); w.u16c(tt - a[16]);
    if (extra) { w.u16c(a[14]); w.u8(a[15] * 100); w.u8(a[17]); }
    if (esc) { w.u16(a[21]); w.u16(a[22]); }
    if (a[26]) w.u32(a[26]);
    if (a[27]) { w.i8c(a[28]); w.u8(a[32] * 50); w.u8(a[33] * 10); }
    if (raro) { w.u8(a[29] * 40); w.u8(a[30]); w.u8(a[31]); }
  }
  for (const q of f.p) {
    w.u32(q[0]); w.u8(q[1] | (q[9] << 1) | (q[10] << 2) | (q[11] << 3)); w.i16c(q[2]); w.i16c(q[3]); w.i16c(q[4]); w.i16c(q[5]); w.u8(q[6] * 50); w.u16c(q[7]); w.u8(q[8]);
  }
  for (const h of f.h) {
    w.u32(h[0]); w.u8(h[1]); w.u8(h[2]); w.i16c(h[3]); w.i16c(h[4]); w.u16c(h[5]); w.u16c(h[6]); w.i16c(h[7]); w.i16c(h[8]);
  }
  if (f.d) {
    const d = f.d;
    w.u8(1); w.u16(d[0]); w.u16(d[1]); w.u8(d[2]); w.f32(d[3]); w.u16(d[4]); w.f32(d[5]); w.u8(d[6]); w.u8(d[7]); w.u8(d[8]);
  } else if (f.ack !== undefined) { w.u8(2); w.u32(f.ack); } else w.u8(0);
  return w.fin();
}

// Devuelve la foto con la misma forma que foto() (o null si el paquete no es una foto).
export function leerFoto(buf) {
  const r = new Lector(buf);
  if (r.u8() !== TIPO_FOTO) return null;
  const f = { t: 's', k: r.u32(), tt: r.f64(), r: r.f32(), f: r.u8(), m: r.u8() / 10, el: r.f32(), ev: [] };
  f.mn = [r.u8(), r.u8(), r.u8(), r.u8()].map((i) => IDS[i]);
  f.sg = IDS[r.u8()];
  f.co = [r.u8(), r.u8()];
  f.pz = r.u8() === 1;
  const ntw = r.u8(), nu = r.u16(), np = r.u16(), nh = r.u16();
  const tt = f.tt;
  const ang = (x) => r2(x / ANG - Math.PI);
  f.tw = []; f.u = []; f.p = []; f.h = [];
  for (let i = 0; i < ntw; i++) {
    const b = r.u8();
    f.tw.push([b & 1, (b >> 1) & 3, r.i32(), (b >> 3) & 1, r.u8() / 100, r2(tt - r.u16c()), ang(r.u8()), r.u16c(), r.u8()]);
  }
  for (let i = 0; i < nu; i++) {
    const id = r.u32(), carta = r.u8(), nivel = r.u8(), fl = r.u16();
    const x = r.i16c(), y = r.i16c(), hpMax = r.i32(), hp = Math.round((r.u16() / 65535) * hpMax);
    const tAtk = r.u16c(), desp = r.u16c(), dirX = r.i8c(), dirY = r.i8c(), mira = ang(r.u8());
    const anda = r.u16() / ANDA, ult = r2(tt - r.u16c());
    let lentoT = 0, flash = 0, efecto = 0, esc = 0, escMax = 0;
    if (fl & 512) { lentoT = r.u16c(); flash = r.u8() / 100; efecto = r.u8(); }
    if (fl & 256) { esc = r.u16(); escMax = r.u16(); }
    const banda = fl & 1024 ? r.u32() : 0, hero = fl & 2048, pitch = hero ? r.i8c() : 0, alto = hero ? r.u8() / 50 : 0, esp = hero ? r.u8() / 10 : 0;
    const tam = fl & 4096 ? r.u8() / 40 : 1, marcas = fl & 4096 ? r.u8() : 0, modN = fl & 4096 ? r.u8() : 0;
    f.u.push([id, carta, fl & 1, nivel, x, y, hp, (fl >> 1) & 3, tAtk, desp, dirX, dirY, mira, anda, lentoT, flash, ult, efecto,
      (fl >> 3) & 1, hpMax, (fl >> 4) & 1, esc, escMax, (fl >> 5) & 1, (fl >> 6) & 1, (fl >> 7) & 1, banda, (fl >> 11) & 1, pitch, tam, marcas, modN, alto, esp]);
  }
  for (let i = 0; i < np; i++) {
    const id = r.u32(), b = r.u8();
    f.p.push([id, b & 1, r.i16c(), r.i16c(), r.i16c(), r.i16c(), r.u8() / 50, r.u16c(), r.u8(), (b >> 1) & 1, (b >> 2) & 1, (b >> 3) & 1]);
  }
  for (let i = 0; i < nh; i++) {
    f.h.push([r.u32(), r.u8(), r.u8(), r.i16c(), r.i16c(), r.u16c(), r.u16c(), r.i16c(), r.i16c()]);
  }
  const cola = r.u8();
  if (cola === 2) f.ack = r.u32();
  if (cola === 1) f.d = [r.u16(), r.u16(), r.u8(), r.f32(), r.u16(), r.f32(), r.u8(), r.u8(), r.u8()];
  return f;
}

// ================================================================ invitado

export class Vista {
  constructor({ mazos, niveles, defensa = false, caos = false }) {
    // batalla "de mentira": tiene las torres, las reglas de dónde se puede tirar y lo que lee el dibujo
    this.b = defensa ? new Defensa({ mazos, niveles, semilla: 1, jugadores: 2 }) : caos ? new BatallaCaos({ mazos, niveles, semilla: 1 }) : new Batalla({ mazos, niveles, semilla: 1 });
    this.fotos = [];
    this.pendEventos = [];
    this.desfase = null;
    this.tirones = 0; // cuánto se atrasan las fotos respecto de la más puntual (segundos)
    this.cuadros = 0; this.hambre = 0;
    this.ultima = null;
    this.llegada = 0;
    this.unidades = new Map();
    this.proys = new Map();
    this.hechizos = new Map();
    this.gastoPendiente = []; // jugadas mandadas que todavía no se ven en las fotos
    this.slotsPendientes = new Set();
    this.pausa = false; // el anfitrión frenó la batalla esperando la conexión
    this.b.espejo = true;
    this.primera = false; // modo Primera persona: hay un personaje que manejo yo
    this.misTiros = [];
    this.rtPrev = -Infinity;
    this.ecos = []; // jugadas ya confirmadas que todavía no llegaron al momento que se dibuja
  }

  recibir(f, ahora) {
    const o = ahora / 1000 - f.tt;
    if (this.desfase === null || o < this.desfase) this.desfase = o;
    else if (this.ultima && f.k > this.ultima.k && f.tt <= this.ultima.tt + 1e-4) {
      this.desfase = o; // la batalla está frenada (Caos eligiendo, esperando la conexión): no cuenta como atraso
    } else if (o - this.desfase > 1) {
      // la batalla estuvo frenada (o la conexión se cortó un rato): volver a sincronizar de una
      this.desfase = o;
      this.tirones = 0;
    } else {
      this.tirones = Math.max(this.tirones * 0.995, o - this.desfase);
      this.desfase += (o - this.desfase) * 0.02; // se acomoda solo si el otro se trabó
    }
    for (const e of f.ev || []) this.pendEventos.push({ tt: f.tt, e });
    // una jugada sin respuesta (se perdió en un corte) no puede dejar la carta trabada
    if (this.gastoPendiente.some((g) => g.k === null && ahora - g.cuando > 4000)) this.olvidarJugadas(true);
    if (!this.ultima || f.k > this.ultima.k) {
      this.pausa = !!f.pz;
      this.ultima = f;
      this.llegada = ahora;
      if (!this.fotos.length || f.tt > this.fotos[this.fotos.length - 1].tt) this.fotos.push(f);
      if (this.fotos.length > 30) this.fotos.splice(0, this.fotos.length - 30);
      // las jugadas que ya se ven en esta foto dejan de contar aparte
      for (const g of this.gastoPendiente) {
        if (g.k === null || f.k < g.k) continue;
        this.slotsPendientes.delete(g.slot);
        // la marca sigue hasta que el dibujo (que va un poquito atrasado) llegue a esta foto
        if (g.carta) this.ecos.push({ carta: g.carta, x: g.x, y: g.y, tt: f.tt });
      }
      this.gastoPendiente = this.gastoPendiente.filter((g) => g.k === null || f.k < g.k);
    }
  }

  // marcas de las jugadas que todavía no aparecen en las fotos
  fantasmas() {
    return [...this.gastoPendiente.filter((g) => g.carta), ...this.ecos].map((g) => ({ carta: g.carta, x: g.x, y: g.y, valida: true }));
  }

  // eventos que llegan aparte (por el canal seguro)
  recibirEventos(tt, ev) {
    if (!Number.isFinite(tt) || !Array.isArray(ev)) return;
    for (const e of ev) {
      if (!e || typeof e !== 'object') continue;
      if (this.primera && e.team === 0) {
        if (e.heroe || e.tipo === 'esquiva') continue; // esto ya lo mostré cuando pasó en mi pantalla
        if (e.tipo === 'acierto') { this.b.eventos.push(e); continue; } // "le pegaste": cuanto antes, mejor
      }
      this.pendEventos.push({ tt, e });
    }
  }

  // después de un corte: las jugadas que no tuvieron respuesta se dan por perdidas
  olvidarJugadas(soloViejas = false) {
    const ahora = performance.now();
    const quedan = soloViejas ? this.gastoPendiente.filter((g) => g.k !== null || ahora - g.cuando <= 4000) : this.gastoPendiente.filter((g) => g.k !== null);
    this.gastoPendiente = quedan;
    this.slotsPendientes = new Set(quedan.map((g) => g.slot));
  }

  // la jugada salió (o no) en el anfitrión
  respuesta(r) {
    const g = this.gastoPendiente.find((x) => x.n === r.n);
    if (!g) return;
    // la foto con la jugada puede llegar antes que la respuesta (van por canales distintos)
    if (r.res === 'ok' && !(this.ultima && this.ultima.k >= r.k)) { g.k = r.k; return; }
    if (r.res === 'ok' && g.carta && this.ultima) this.ecos.push({ carta: g.carta, x: g.x, y: g.y, tt: this.ultima.tt });
    this.slotsPendientes.delete(g.slot);
    this.gastoPendiente = this.gastoPendiente.filter((x) => x !== g);
  }

  anotarJugada(n, slot, costo, carta = null, x = 0, y = 0) {
    this.gastoPendiente.push({ n, slot, costo, k: null, cuando: performance.now(), carta, x, y });
    this.slotsPendientes.add(slot);
  }

  elixirActual(ahora) {
    const f = this.ultima;
    if (!f) return 5;
    const mult = f.m || (f.f === 1 ? 3 : f.r <= 60 ? 2 : 1);
    const corre = f.f === 2 || this.pausa ? 0 : Math.max(0, Math.min(1, (ahora - this.llegada) / 1000));
    const gasto = this.gastoPendiente.reduce((a, g) => a + g.costo, 0);
    return Math.max(0, Math.min(ELIXIR_MAX, f.el + (corre * mult) / SEG_ELIXIR) - gasto);
  }

  // Arma el estado para dibujar en este momento. Devuelve el "alpha" para el render.
  actualizar(ahora) {
    const b = this.b;
    const f = this.ultima;
    if (!f) return 1;
    const retraso = Math.min(RETRASO_MAX, Math.max(RETRASO_MIN, 0.058 + this.tirones));
    // nunca se dibuja para atrás (al frenarse o arrancar de nuevo la batalla)
    const rt = Math.max(ahora / 1000 - this.desfase - retraso, Math.min(this.rtPrev, this.fotos[this.fotos.length - 1].tt));
    this.rtPrev = rt;
    this.cuadros++;
    if (rt > this.fotos[this.fotos.length - 1].tt && f.f !== 2) this.hambre++;
    // fotos que rodean el momento a dibujar
    let s0 = this.fotos[0], s1 = this.fotos[0];
    for (let i = 0; i < this.fotos.length; i++) {
      if (this.fotos[i].tt <= rt) s0 = this.fotos[i];
      if (this.fotos[i].tt >= rt) { s1 = this.fotos[i]; break; }
      s1 = this.fotos[i];
    }
    if (s1.tt < s0.tt) s1 = s0;
    const k = s1.tt > s0.tt ? Math.max(0, Math.min(1, (rt - s0.tt) / (s1.tt - s0.tt))) : 1;
    if (this.ecos.length) this.ecos = this.ecos.filter((e) => e.tt > rt);
    while (this.fotos.length > 2 && this.fotos[1].tt <= rt - 1) this.fotos.shift();

    // eventos que ya "pasaron" en el momento dibujado
    const listos = this.pendEventos.filter((x) => x.tt <= rt + 0.001);
    if (listos.length) {
      this.pendEventos = this.pendEventos.filter((x) => !listos.includes(x));
      for (const { tt, e } of listos) {
        if (tt < rt - 0.5 && !IMPORTANTES.has(e.tipo)) continue;
        if (e.tipo === 'fin') { b.fase = 'fin'; b.ganador = e.ganador; b.motivo = e.motivo; }
        b.eventos.push(e);
      }
    }

    b.t = lerp(s0.tt, s1.tt, k);
    b.restante = f.r;
    if (b.fase !== 'fin' && f.f !== 2) b.fase = FASES[f.f]; // el fin llega con su evento
    b.coronas = [...f.co];
    const j = b.jug[0];
    j.elixir = this.elixirActual(ahora);
    j.mano = [...f.mn];
    j.cola = [f.sg];
    b.jug[1].elixir = 0;
    if (f.d) {
      // Defensa: oleada, pausa, enemigos y el elixir del compañero (el anfitrión)
      [b.oleada, b.superadas] = f.d;
      b.faseOla = f.d[2] ? 'ataque' : 'pausa';
      b.pausa = Math.max(0, f.d[3] - (f.d[2] || this.pausa ? 0 : Math.max(0, Math.min(1, (ahora - this.llegada) / 1000))));
      b.enemigos = f.d[4];
      b.jug[1].elixir = f.d[5];
      b.jefeVivo = !!f.d[6];
      b.carga[0] = (f.d[7] || 0) / 100; // en la vista, el jugador 0 soy yo
      b.fuerza = (f.d[8] || 0) / 100;
    }

    // torres
    for (const t of s1.tw) {
      const torre = b.torre(t[0], LADOS[t[1]]);
      if (!torre) continue;
      torre.hp = t[2];
      if (torre.viva && t[2] <= 0) torre.viva = false;
      torre.activa = !!t[3];
      torre.flash = t[4];
      torre.ultimoGolpe = t[5] <= b.t ? t[5] : torre.ultimoGolpe;
      torre.mira = t[6];
      torre.lentoT = t[7] || 0;
      torre.efecto = EFECTOS[t[8]] || null;
      torre.lentoF = torre.efecto === 'helada' || torre.efecto === 'aturde' ? 0 : 1;
    }

    // tropas y edificios
    const antes = new Map(s0.u.map((x) => [x[0], x]));
    const vivas = new Set();
    for (const a1 of s1.u) {
      if (!IDS[a1[1]]) continue;
      const id = a1[0];
      vivas.add(id);
      const a0 = antes.get(id) || a1;
      let u = this.unidades.get(id);
      if (!u) {
        u = this.nuevaUnidad(a1);
        this.unidades.set(id, u);
      }
      u.team = a1[2];
      u.hp = lerp(a0[6], a1[6], k);
      if (a1[19]) u.hpMax = a1[19];
      u.banda = a1[26] || 0;
      u.lentoT = a1[14];
      u.efecto = EFECTOS[a1[17]] || null;
      u.lentoF = u.efecto === 'mate' ? 1.4 : u.efecto === 'musica' ? 1.35 : u.efecto === 'helada' || u.efecto === 'aturde' ? 0 : 0.7;
      u.desplegando = lerp(a0[9], a1[9], k);
      if (u.desplegando > u.despliegueTotal) u.despliegueTotal = u.desplegando;
      u.flash = lerp(a0[15], a1[15], k);
      u.jefe = !!a1[20];
      u.escudo = a1[21] || 0; u.escudoMax = a1[22] || 0;
      u.venT = a1[23] ? 1 : 0; u.clon = !!a1[24]; u.enFuria = !!a1[25];
      u.heroe = !!a1[27]; u.pitch = lerp(a0[28] || 0, a1[28] || 0, k);
      u.tam = lerp(a0[29] || 1, a1[29] || 1, k); u.r = u.r0 * u.tam;
      const mc = a1[30];
      u.oculto = !!(mc & 1); u.inmune = mc & 4 ? 1 : 0;
      if (a1[31] && !u.modN) this.ponerMods(u, a1[31], u.tam < 0.7);
      u.aereo = u.aereo0 || !!(mc & 2);
      u.reflejoHasta = mc & 64 ? b.t + 0.2 : 0;
      if (u.ctrl) continue; // el que manejo yo se mueve en mi celular, sin esperar a la red (ver red1p.js)
      u.furiaHasta = mc & 8 ? b.t + 0.2 : 0; u.mateHasta = mc & 16 ? b.t + 0.2 : 0; u.filoHasta = mc & 32 ? b.t + 0.2 : 0; u.girando = !!(mc & 128);
      u.alto = u.heroe ? lerp(a0[32] || 0, a1[32] || 0, k) : 0;
      u.px = a0[4]; u.py = a0[5]; u.x = a1[4]; u.y = a1[5];
      u.estado = ESTADOS[(k < 0.5 ? a0 : a1)[7]] || 'mover';
      let ta = a1[8];
      if (a1[8] >= a0[8]) ta = lerp(a0[8], a1[8], k);
      else { ta = a0[8] + k * (a1[8] + u.cadencia - a0[8]); if (ta >= u.cadencia) ta -= u.cadencia; }
      u.tAtk = ta;
      if (u.heroe) {
        // al que maneja el amigo se lo ve girar suave
        const g0 = Math.atan2(a0[11], a0[10]), g = g0 + Math.atan2(Math.sin(Math.atan2(a1[11], a1[10]) - g0), Math.cos(Math.atan2(a1[11], a1[10]) - g0)) * k;
        u.dirX = Math.cos(g); u.dirY = Math.sin(g); u.mira = g;
      } else { u.dirX = a1[10]; u.dirY = a1[11]; u.mira = a1[12]; }
      // el paso llega dado vuelta cada 10π: no suavizar "para atrás" cuando pega la vuelta
      u.anda = lerp(a0[13], a1[13] < a0[13] - VUELTA_ANDA / 2 ? a1[13] + VUELTA_ANDA : a1[13], k);
      u.cargando = !!a1[18];
      u.ultimoGolpe = a1[16] <= b.t ? a1[16] : a0[16];
    }
    for (const [id, u] of this.unidades) if (!vivas.has(id)) { u.viva = false; this.unidades.delete(id); }

    // proyectiles
    const pAntes = new Map(s0.p.map((x) => [x[0], x]));
    const pVivos = new Set();
    for (const q1 of s1.p) {
      if (this.primera && q1[10] && q1[1] === 0) continue; // mis tiros ya los dibujé cuando apreté
      const q0 = pAntes.get(q1[0]);
      pVivos.add(q1[0]);
      let p = this.proys.get(q1[0]);
      if (!p) { p = { id: q1[0] }; this.proys.set(q1[0], p); }
      p.team = q1[1];
      p.x = q0 ? lerp(q0[2], q1[2], k) : q1[2];
      p.y = q0 ? lerp(q0[3], q1[3], k) : q1[3];
      p.tx = q1[4]; p.ty = q1[5]; p.z0 = q1[6]; p.total = q1[7];
      p.visual = VISUALES[q1[8]]; p.aereoObj = !!q1[9]; p.heroe = !!q1[10]; p.gran = !!q1[11];
    }
    for (const id of this.proys.keys()) if (!pVivos.has(id)) this.proys.delete(id);

    // hechizos
    const hAntes = new Map(s0.h.map((x) => [x[0], x]));
    const hVivos = new Set();
    for (const h1 of s1.h) {
      if (!IDS[h1[1]]) continue;
      const h0 = hAntes.get(h1[0]);
      hVivos.add(h1[0]);
      let h = this.hechizos.get(h1[0]);
      if (!h) {
        const tipo = IDS[h1[1]];
        h = { id: h1[0], tipo, s: statsCarta(tipo, 1) };
        this.hechizos.set(h1[0], h);
      }
      if (h.team === undefined && b.mods?.[h1[2]]?.[h.tipo]?.includes('enorme')) { if (h.s.area) h.s.area *= 1.6; if (h.s.ancho) h.s.ancho *= 1.7; }
      h.team = h1[2];
      h.x = h0 ? lerp(h0[3], h1[3], k) : h1[3];
      h.y = h0 ? lerp(h0[4], h1[4], k) : h1[4];
      h.t = h0 ? lerp(h0[5], h1[5], k) : h1[5];
      h.dur = h1[6]; h.x0 = h1[7]; h.y0 = h1[8];
    }
    for (const id of this.hechizos.keys()) if (!hVivos.has(id)) this.hechizos.delete(id);

    b.ents = [...b.ents.filter((e) => e.clase === 'torre'), ...this.unidades.values()];
    b.proys = [...this.proys.values(), ...this.misTiros];
    b.hechizos = [...this.hechizos.values()];
    return k;
  }

  // Modo Caos: lo que cambia el potenciador en los números (para que mi personaje se mueva y pegue igual que en el anfitrión)
  ponerMods(u, n, chico) {
    u.modN = n;
    const l = this.b.mods?.[u.team]?.[u.carta];
    u.md = {};
    for (const m of l ? l.slice(0, l.indexOf(MODS[n - 1]) + 1) : [MODS[n - 1]]) u.md[m] = true;
    numerosConMods(u, u.md);
    if (chico) u.vel *= 1.45;
  }

  nuevaUnidad(a) {
    const carta = IDS[a[1]];
    const c = CARTAS[carta];
    const s = statsCarta(carta, a[3]);
    const desp = s.despliegue ?? 1;
    return {
      id: a[0], team: a[2], clase: c.tipo === 'edificio' ? 'edificio' : 'tropa', carta, nivel: a[3],
      x: a[4], y: a[5], px: a[4], py: a[5], r: s.radio, r0: s.radio, tam: 1, masa: s.masa || 5, aereo: !!s.aereo, aereo0: !!s.aereo, cruzaRio: !!s.cruzaRio,
      hp: a[6], hpMax: s.hp, dano: s.dano, cadencia: s.cadencia, clon: !!a[24], heroe: false, espListo: 0, carga: s.carga, alcance: s.alcance, vel: s.vel || 0, area: s.area || 0,
      objetivos: s.objetivos, proyectil: s.proyectil || null, embestida: s.embestida || null, kamikaze: s.kamikaze || null, furia: s.furia || null, alturaVuelo: s.alturaVuelo || 1.1, recorrido: 0,
      desplegando: a[9], despliegueTotal: Math.max(desp, a[9]), estado: 'mover', tAtk: 0,
      dirX: a[10], dirY: a[11], mira: a[12], anda: a[13], lentoT: 0, lentoF: 1, flash: 0, ultimoGolpe: -9, viva: true, modN: 0, md: null, alto: 0,
    };
  }
}
