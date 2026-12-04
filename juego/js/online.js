// Sincronización de la batalla online.
// El anfitrión corre la batalla de verdad y manda "fotos" ~15 veces por segundo.
// El invitado arma con esas fotos una batalla espejada (él abajo, de azul) y la dibuja suavizada.

import { H, ELIXIR_MAX, SEG_ELIXIR } from './config.js';
import { CARTAS, TODAS as IDS, statsCarta } from './cartas.js';
import { Batalla } from './motor.js';
import { Defensa } from './defensa.js';

export const NIVEL_AMISTOSO = 3; // en las amistosas todas las cartas juegan a este nivel
export const PASOS_POR_FOTO = 4; // a 60 pasos por segundo: 15 fotos por segundo
// El invitado dibuja un poquito en el pasado para poder suavizar entre fotos.
// Ese retraso se agranda solo si la conexión llega a los tirones.
const RETRASO_MIN = 0.1, RETRASO_MAX = 0.4;

const ESTADOS = ['mover', 'ataque', 'quieto'];
const VISUALES = ['piedra', 'bala', 'virote', 'hielo', 'fuego', 'petardo', 'roca', 'bomba', 'dardo', 'semilla', 'escupida', 'boleadora', 'hoja', 'flecha'];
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

// Lo que ve el otro: equipos cambiados y arena dada vuelta (arriba ↔ abajo).
export function espejarEvento(e) {
  const o = { ...e };
  if ('team' in o) o.team = 1 - o.team;
  if ('y' in o) o.y = H - o.y;
  if ('oy' in o) o.oy = H - o.oy;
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
      ]);
    }
  }
  for (const q of B.proys) {
    p.push([q.id, tm(q.team), r2(q.x), r2(yy(q.y)), r2(q.tx), r2(yy(q.ty)), r2(q.z0), r2(q.total), VISUALES.indexOf(q.visual), q.aereoObj ? 1 : 0]);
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
    f.d = [B.oleada, B.superadas, B.faseOla === 'pausa' ? 0 : 1, r2(B.pausa), B.enemigos, r2(B.jug[0].elixir), B.jefeVivo ? 1 : 0];
  }
  return f;
}

// ================================================================ invitado

export class Vista {
  constructor({ mazos, niveles, defensa = false }) {
    // batalla "de mentira": tiene las torres, las reglas de dónde se puede tirar y lo que lee el dibujo
    this.b = defensa ? new Defensa({ mazos, niveles, semilla: 1, jugadores: 2 }) : new Batalla({ mazos, niveles, semilla: 1 });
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
  }

  recibir(f, ahora) {
    const o = ahora / 1000 - f.tt;
    if (this.desfase === null || o < this.desfase) this.desfase = o;
    else {
      this.tirones = Math.max(this.tirones * 0.995, o - this.desfase);
      this.desfase += (o - this.desfase) * 0.02; // se acomoda solo si el otro se trabó
    }
    for (const e of f.ev || []) this.pendEventos.push({ tt: f.tt, e });
    if (!this.ultima || f.k > this.ultima.k) {
      this.ultima = f;
      this.llegada = ahora;
      if (!this.fotos.length || f.tt > this.fotos[this.fotos.length - 1].tt) this.fotos.push(f);
      if (this.fotos.length > 30) this.fotos.splice(0, this.fotos.length - 30);
      // las jugadas que ya se ven en esta foto dejan de contar aparte
      for (const g of this.gastoPendiente) if (g.k !== null && f.k >= g.k) this.slotsPendientes.delete(g.slot);
      this.gastoPendiente = this.gastoPendiente.filter((g) => g.k === null || f.k < g.k);
    }
  }

  // la jugada salió (o no) en el anfitrión
  respuesta(r) {
    const g = this.gastoPendiente.find((x) => x.n === r.n);
    if (!g) return;
    if (r.res === 'ok') { g.k = r.k; return; }
    this.slotsPendientes.delete(g.slot);
    this.gastoPendiente = this.gastoPendiente.filter((x) => x !== g);
  }

  anotarJugada(n, slot, costo) {
    this.gastoPendiente.push({ n, slot, costo, k: null });
    this.slotsPendientes.add(slot);
  }

  elixirActual(ahora) {
    const f = this.ultima;
    if (!f) return 5;
    const mult = f.m || (f.f === 1 ? 3 : f.r <= 60 ? 2 : 1);
    const corre = f.f === 2 ? 0 : Math.max(0, Math.min(1, (ahora - this.llegada) / 1000));
    const gasto = this.gastoPendiente.reduce((a, g) => a + g.costo, 0);
    return Math.max(0, Math.min(ELIXIR_MAX, f.el + (corre * mult) / SEG_ELIXIR) - gasto);
  }

  // Arma el estado para dibujar en este momento. Devuelve el "alpha" para el render.
  actualizar(ahora) {
    const b = this.b;
    const f = this.ultima;
    if (!f) return 1;
    const retraso = Math.min(RETRASO_MAX, Math.max(RETRASO_MIN, 0.075 + this.tirones));
    const rt = ahora / 1000 - this.desfase - retraso;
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
      b.pausa = Math.max(0, f.d[3] - (f.d[2] ? 0 : Math.max(0, Math.min(1, (ahora - this.llegada) / 1000))));
      b.enemigos = f.d[4];
      b.jug[1].elixir = f.d[5];
      b.jefeVivo = !!f.d[6];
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
      u.px = a0[4]; u.py = a0[5]; u.x = a1[4]; u.y = a1[5];
      u.hp = lerp(a0[6], a1[6], k);
      u.estado = ESTADOS[(k < 0.5 ? a0 : a1)[7]] || 'mover';
      let ta = a1[8];
      if (a1[8] >= a0[8]) ta = lerp(a0[8], a1[8], k);
      else { ta = a0[8] + k * (a1[8] + u.cadencia - a0[8]); if (ta >= u.cadencia) ta -= u.cadencia; }
      u.tAtk = ta;
      u.desplegando = lerp(a0[9], a1[9], k);
      if (u.desplegando > u.despliegueTotal) u.despliegueTotal = u.desplegando;
      u.dirX = a1[10]; u.dirY = a1[11]; u.mira = a1[12];
      u.anda = lerp(a0[13], a1[13], k);
      u.lentoT = a1[14];
      u.efecto = EFECTOS[a1[17]] || null;
      u.lentoF = u.efecto === 'mate' ? 1.4 : u.efecto === 'musica' ? 1.35 : u.efecto === 'helada' || u.efecto === 'aturde' ? 0 : 0.7;
      u.cargando = !!a1[18];
      u.flash = lerp(a0[15], a1[15], k);
      u.ultimoGolpe = a1[16] <= b.t ? a1[16] : a0[16];
      if (a1[19]) u.hpMax = a1[19];
      u.jefe = !!a1[20];
      u.escudo = a1[21] || 0; u.escudoMax = a1[22] || 0;
      u.venT = a1[23] ? 1 : 0; u.clon = !!a1[24]; u.enFuria = !!a1[25];
    }
    for (const id of this.unidades.keys()) if (!vivas.has(id)) this.unidades.delete(id);

    // proyectiles
    const pAntes = new Map(s0.p.map((x) => [x[0], x]));
    const pVivos = new Set();
    for (const q1 of s1.p) {
      const q0 = pAntes.get(q1[0]);
      pVivos.add(q1[0]);
      let p = this.proys.get(q1[0]);
      if (!p) { p = { id: q1[0] }; this.proys.set(q1[0], p); }
      p.team = q1[1];
      p.x = q0 ? lerp(q0[2], q1[2], k) : q1[2];
      p.y = q0 ? lerp(q0[3], q1[3], k) : q1[3];
      p.tx = q1[4]; p.ty = q1[5]; p.z0 = q1[6]; p.total = q1[7];
      p.visual = VISUALES[q1[8]]; p.aereoObj = !!q1[9];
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
      h.team = h1[2];
      h.x = h0 ? lerp(h0[3], h1[3], k) : h1[3];
      h.y = h0 ? lerp(h0[4], h1[4], k) : h1[4];
      h.t = h0 ? lerp(h0[5], h1[5], k) : h1[5];
      h.dur = h1[6]; h.x0 = h1[7]; h.y0 = h1[8];
    }
    for (const id of this.hechizos.keys()) if (!hVivos.has(id)) this.hechizos.delete(id);

    b.ents = [...b.ents.filter((e) => e.clase === 'torre'), ...this.unidades.values()];
    b.proys = [...this.proys.values()];
    b.hechizos = [...this.hechizos.values()];
    return k;
  }

  nuevaUnidad(a) {
    const carta = IDS[a[1]];
    const c = CARTAS[carta];
    const s = statsCarta(carta, a[3]);
    const desp = s.despliegue ?? 1;
    return {
      id: a[0], team: a[2], clase: c.tipo === 'edificio' ? 'edificio' : 'tropa', carta, nivel: a[3],
      x: a[4], y: a[5], px: a[4], py: a[5], r: s.radio, aereo: !!s.aereo, cruzaRio: !!s.cruzaRio,
      hp: a[6], hpMax: s.hp, cadencia: s.cadencia, carga: s.carga, alcance: s.alcance,
      desplegando: a[9], despliegueTotal: Math.max(desp, a[9]), estado: 'mover', tAtk: 0,
      dirX: a[10], dirY: a[11], mira: a[12], anda: a[13], lentoT: 0, flash: 0, ultimoGolpe: -9, viva: true,
    };
  }
}
