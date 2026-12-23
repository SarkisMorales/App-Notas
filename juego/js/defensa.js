// Modo Defensa: uno o dos jugadores del mismo lado (cada uno con su elixir y su mano)
// aguantan oleadas de enemigos que salen de tres portales en el fondo de la arena.
// Es una Batalla común con otras reglas: sin torres rivales, sin reloj y con oleadas cada vez más duras.
// Si aguantan las OLA_FINAL oleadas, ganan.

import { W, H, RIO_A, ELIXIR_MAX, posicionesTorres } from './config.js';
import { CARTAS, MAX_NIVEL } from './cartas.js';
import { Batalla } from './motor.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Los portales quedan donde estarían las torres rivales
export const PORTALES = Object.fromEntries(posicionesTorres(1).map((p) => [p.lado, { x: p.x, y: p.y + (p.tipo === 'rey' ? 0.4 : 0) }]));

export const PAUSA_INICIAL = 7; // para acomodarse antes de la primera oleada
export const PAUSA = 7; // respiro entre oleadas (las tropas vuelven al fuerte y se viene la próxima)
const PLAZO_EXTRA = 55; // si una oleada se estira mucho, la siguiente sale igual
const CURA_CADA = 5; // cada 5 oleadas las torres se curan bastante
const CURA = 0.35;
const CURA_OLA = 0.1; // y al terminar cada oleada, un poquito (si no, el desgaste solo ya hace imposible seguir)
const TOPE_TROPAS = 30; // tropas propias vivas por jugador
const VIDA_CLON = 15; // las copias del espejismo se desvanecen (acá no hay torres rivales que las rompan)
const TOPE_ENEMIGOS = 40; // con tantos enemigos vivos, los portales esperan (si no, el teléfono se pone lento)
const PERSIGUE_DESDE = 8.5; // las tropas propias no van a buscar enemigos que recién salen del portal
export const OLA_FINAL = 30; // superada esta, se gana la Defensa
// Al terminar cada oleada las tropas vuelven al fuerte (no quedan paradas ni se juntan de una oleada
// a otra) y devuelven parte de su elixir, según la vida que les quede.
const DEVUELVE = 0.5;
const VUELTA_MAX = 3.2; // segundos que tardan en irse
const PUNTO_VUELTA = { x: W / 2, y: H - 5.6 }; // frente a la torre del rey
// Extras para aguantar oleadas grandes: cada jefe vencido (cada 5 oleadas) hace más fuertes a tus
// cartas (CURVA.fuerzaJefe), el elixir carga más rápido (CURVA.elixir) y
// la Tormenta: se carga derrotando enemigos y cae sobre un área (golpea según la vida del enemigo y aturde)
export const TORMENTA = { area: 3.5, aturde: 2.2, parte: 0.55, parteJefe: 0.14, base: 120 };

// Enemigos posibles y desde qué oleada aparecen
const ENEMIGOS = [
  { id: 'pomberitos', desde: 1 },
  { id: 'ratas', desde: 1 },
  { id: 'escudero', desde: 1 },
  { id: 'honderos', desde: 2 },
  { id: 'abejas', desde: 2 },
  { id: 'tatu', desde: 3 },
  { id: 'condor', desde: 3 },
  { id: 'carpincho', desde: 4 },
  { id: 'yaguarete', desde: 4 },
  { id: 'buho', desde: 6 },
  { id: 'gauchos', desde: 6 },
  { id: 'hormiguero', desde: 7, max: 1 },
  { id: 'granadero', desde: 7 },
  { id: 'hechicera', desde: 8 },
  { id: 'globo', desde: 9, max: 2 },
  { id: 'mole', desde: 11, max: 1 },
  { id: 'nandu', desde: 2 },
  { id: 'murcielagos', desde: 3 },
  { id: 'yacare', desde: 5 },
  { id: 'llama', desde: 6 },
  { id: 'lobizon', desde: 8 },
  { id: 'luzMala', desde: 9 },
  { id: 'trochita', desde: 10, max: 1 },
  { id: 'gliptodonte', desde: 12, max: 1 },
  { id: 'motochorros', desde: 4 },
  { id: 'patrullero', desde: 8, max: 1 },
  { id: 'helicoptero', desde: 10, max: 1 },
  { id: 'tanque', desde: 14, max: 1 },
];
const JEFES = ['mole', 'globo', 'granadero', 'carpincho', 'yaguarete', 'lobizon', 'gliptodonte'];

// Curva de dificultad. Los enemigos siguen el nivel de las cartas de quien defiende: arrancan 2 niveles
// abajo, suben uno cada 5 oleadas y nunca pasan de 1 nivel arriba. Desde ahí la dificultad sigue
// subiendo de a poco (más enemigos y un poco más de vida), sin un muro donde de golpe es imposible.
export const CURVA = {
  presupuestoBase: 4, presupuestoOla: 1.8,
  duo: 1.9, duoOla: 0.02, // de a dos: casi el doble de enemigos (cada uno tiene su elixir)
  nivelesAbajo: 2, olasPorNivel: 5, nivelesArriba: 1,
  vidaExtra: 0.025, // por oleada, desde que los enemigos llegan a su nivel tope
  vidaExtraDuo: 0.045, nivelesArribaDuo: 2, // de a dos se aguanta más: los enemigos pueden pasar 2 niveles
  dosJefesDesde: 30,
  // elixir enemigo por segundo que sale de los portales: apenas más que el tuyo, para que nunca largue todo de golpe
  ritmoBase: 0.45, ritmoOla: 0.015,
  // elixir de enemigos derrotados que llena la Tormenta (sube un poco con cada oleada); de a dos se llenan las dos
  cargaBase: 18, cargaOla: 0.9, cargaDuo: 1.6,
  elixir: [[6, 1.5], [12, 2], [22, 2.5]], // desde qué oleada tu elixir carga más rápido
  jefeVida: 2.4, jefeGolpe: 1.25,
  fuerzaJefe: 0.1, // cada jefe vencido: +10 % de vida y daño para tus cartas
};

export function nivelEnemigo(n, base = 3, duo = false) {
  const nv = base - CURVA.nivelesAbajo + Math.floor((n - 1) / CURVA.olasPorNivel);
  return clamp(nv, 1, Math.min(MAX_NIVEL, base + (duo ? CURVA.nivelesArribaDuo : CURVA.nivelesArriba)));
}

// oleada desde la que los enemigos ya están en su nivel tope
function olaTope(base, duo) {
  const tope = Math.min(MAX_NIVEL, base + (duo ? CURVA.nivelesArribaDuo : CURVA.nivelesArriba));
  return 1 + Math.max(0, tope - (base - CURVA.nivelesAbajo)) * CURVA.olasPorNivel;
}

// nivel promedio de las cartas de los que defienden
function nivelMazos(mazos, niveles, jugadores) {
  let suma = 0, n = 0;
  for (let j = 0; j < jugadores; j++) {
    for (const id of mazos[j] || []) { suma += (niveles[j] && niveles[j][id]) || 1; n++; }
  }
  if (!n) return 1;
  // mejorar las cartas sí ayuda: los enemigos suben solo 6 décimos de lo que suben tus cartas (desde nivel 3)
  const prom = suma / n;
  return clamp(Math.round(prom <= 3 ? prom : 3 + (prom - 3) * 0.6), 1, MAX_NIVEL);
}

export class Defensa extends Batalla {
  constructor({ mazos, niveles, semilla, jugadores = 1 }) {
    const m = mazos.length > 1 ? mazos : [mazos[0], mazos[0]];
    const nv = niveles && niveles.length > 1 ? niveles : [niveles?.[0] || {}, niveles?.[0] || {}];
    super({ mazos: m, niveles: nv, semilla });
    this.modo = 'defensa';
    this.jugadores = jugadores;
    this.nivelBase = nivelMazos(m, nv, Math.min(2, jugadores));
    this.ents = this.ents.filter((e) => e.team === 0); // no hay torres rivales
    this.portales = PORTALES;
    this.avisoDoble = true;
    this.restante = 0;
    this.oleada = 0; // la que está en juego (o la que viene, en la pausa)
    this.superadas = 0;
    this.faseOla = 'pausa'; // pausa | ataque
    this.pausa = PAUSA_INICIAL;
    this.tOla = 0;
    this.cola = [];
    this.finCola = 0;
    this.enemigos = 0;
    this.jefeVivo = false;
    this.fuerza = 0; // extra de vida y daño de tus tropas
    this.carga = [0, 0]; // Tormenta de cada jugador (1 = lista)
    this.tormentas = [0, 0];
  }

  get multElixir() {
    let m = 1;
    for (const [desde, x] of CURVA.elixir) if (this.oleada >= desde) m = x;
    return m;
  }

  paso(dt) {
    if (this.fase === 'fin') return;
    for (const e of this.ents) {
      if (!e.clon || !e.viva) continue;
      if (e.tClon === undefined) e.tClon = this.t;
      else if (this.t - e.tClon > VIDA_CLON) e.hp = 0;
    }
    super.paso(dt);
    this.irse();
    if (this.fase !== 'fin') this.olas(dt);
  }

  chequearTiempo() { /* sin reloj: se juega hasta que cae el rey */ }

  // Tope de tropas propias en el campo por jugador: acá no hay torres rivales donde se gasten,
  // así que sin tope se juntan cientos y el teléfono se pone lento.
  // Entre oleadas no se tiran cartas: las tropas vuelven al fuerte y se espera la próxima.
  jugar(team, slot, x, y, quien = team) {
    const id = this.jug[quien]?.mano[slot];
    const c = id && CARTAS[id];
    if (this.fase !== 'fin' && this.faseOla === 'pausa') return 'espera';
    if (c && this.fase !== 'fin' && (c.tipo === 'tropa' || c.stats.invoca) && this.tropasDe(quien) >= TOPE_TROPAS) return 'lleno';
    const desde = this.sigId;
    const r = super.jugar(team, slot, x, y, quien);
    if (r === 'ok' && c.tipo !== 'hechizo') {
      // lo que vale cada unidad (para devolver elixir cuando vuelven al fuerte)
      const nuevas = this.ents.filter((e) => e.id >= desde && e.team === team && e.clase !== 'torre');
      for (const u of nuevas) u.valor = c.costo / nuevas.length;
    }
    return r;
  }

  // Tus tropas, edificios y hechizos ganan fuerza con cada jefe vencido
  crearUnidad(team, id, nivel, x, y, extra = 0) {
    const u = super.crearUnidad(team, id, nivel, x, y, extra);
    if (team === 0 && this.fuerza > 0) {
      const f = 1 + this.fuerza;
      u.hp = u.hpMax = Math.round(u.hpMax * f);
      u.dano = Math.round(u.dano * f);
      if (u.dmgMuerte) u.dmgMuerte = { ...u.dmgMuerte, dano: Math.round(u.dmgMuerte.dano * f) };
    }
    return u;
  }

  lanzarHechizo(team, id, nivel, x, y, quien = team) {
    super.lanzarHechizo(team, id, nivel, x, y, quien);
    const h = this.hechizos[this.hechizos.length - 1];
    if (team === 0 && this.fuerza > 0 && h && h.s.dano) h.s = { ...h.s, dano: Math.round(h.s.dano * (1 + this.fuerza)) };
  }

  // ---------------------------------------------------------------- Tormenta

  cargaNecesaria() {
    const n = Math.max(1, this.oleada);
    return (CURVA.cargaBase + n * CURVA.cargaOla) * (this.jugadores > 1 ? CURVA.cargaDuo : 1);
  }

  // cada enemigo derrotado carga la Tormenta de los dos jugadores
  limpiarMuertos() {
    for (const e of this.ents) {
      if (!e.viva || e.hp > 0 || e.team !== 1 || e.clase === 'torre') continue;
      const c = CARTAS[e.carta];
      const v = (c.costo / (c.offsets || [0]).length) * (e.jefe ? 2.5 : 1);
      const k = v / this.cargaNecesaria();
      for (let q = 0; q < this.jugadores; q++) this.carga[q] = Math.min(1, this.carga[q] + k);
    }
    super.limpiarMuertos();
  }

  tormenta(quien, x, y) {
    if (this.fase === 'fin') return 'fin';
    if (this.faseOla === 'pausa') return 'espera';
    if (!(this.carga[quien] >= 1)) return 'carga';
    if (!Number.isFinite(x) || !Number.isFinite(y)) return 'zona';
    x = clamp(x, 0, W); y = clamp(y, 0, H);
    this.carga[quien] = 0;
    this.tormentas[quien]++;
    for (const e of this.ents) {
      if (!e.viva || e.team !== 1 || e.clase === 'torre') continue;
      if (Math.hypot(e.x - x, e.y - y) - e.r > TORMENTA.area) continue;
      this.danar(e, e.hpMax * (e.jefe ? TORMENTA.parteJefe : TORMENTA.parte) + TORMENTA.base, 0);
      if (e.viva) this.aplicarEfecto(e, 0, TORMENTA.aturde, 'aturde');
    }
    this.ev('tormenta', { x, y, area: TORMENTA.area, p: quien });
    return 'ok';
  }

  // ---------------------------------------------------------------- vuelta al fuerte

  actTropa(u, dt) {
    if (u.vuelve) { this.volver(u, dt); return; }
    super.actTropa(u, dt);
  }

  actEdificio(e, dt) {
    if (e.vuelve) return;
    super.actEdificio(e, dt);
  }

  volver(u, dt) {
    u.tVuelve += dt;
    u.desplegando = 0;
    this.pasarEfecto(u, dt);
    const d = Math.hypot(PUNTO_VUELTA.x - u.x, PUNTO_VUELTA.y - u.y);
    if (d < 1.8 || u.tVuelve > VUELTA_MAX || !(u.vel > 0)) { u.seFue = true; return; }
    u.estado = 'mover';
    u.obj = null;
    this.moverHacia(u, PUNTO_VUELTA, dt, Math.max(1, 3.2 / u.vel));
  }

  // terminó la oleada: todo lo propio vuelve al fuerte y devuelve parte del elixir
  llamarTropas() {
    const devuelto = [0, 0];
    for (const u of this.ents) {
      if (!u.viva || u.team !== 0 || u.clase === 'torre' || u.vuelve) continue;
      u.vuelve = true;
      u.tVuelve = 0;
      u.embestida = null; u.cargando = false;
      if (u.clase === 'edificio') u.seFue = true;
      const q = u.quien ?? 0;
      if (u.valor && q < 2) devuelto[q] += u.valor * DEVUELVE * Math.max(0, Math.min(1, u.hp / u.hpMax));
    }
    for (let q = 0; q < 2; q++) {
      const cant = Math.round(devuelto[q] * 10) / 10;
      if (cant < 0.1) continue;
      const j = this.jug[q];
      j.elixir = Math.min(ELIXIR_MAX, j.elixir + cant);
      this.ev('devuelto', { p: q, cant });
    }
  }

  irse() {
    let alguno = false;
    for (const u of this.ents) {
      if (!u.seFue || !u.viva) continue;
      u.viva = false;
      alguno = true;
      this.ev('vuelve', { x: u.x, y: u.y, aereo: u.aereo, clase: u.clase, r: u.r });
    }
    if (!alguno) return;
    this.ents = this.ents.filter((e) => e.viva || e.clase === 'torre');
    for (const e of this.ents) if (e.obj && !e.obj.viva) e.obj = null;
  }

  tropasDe(quien) {
    let n = 0;
    for (const e of this.ents) if (e.viva && e.team === 0 && e.clase === 'tropa' && (e.quien ?? 0) === quien) n++;
    return n;
  }

  // Las tropas que solo van a edificios igual sirven para defender: le pegan a todo lo de tierra
  puedeAtacar(u, e) {
    if (u.team === 0 && u.objetivos === 'edificios') return e.viva && e.team !== u.team && !e.aereo;
    return super.puedeAtacar(u, e);
  }

  // Las tropas propias sin nadie cerca salen a buscar al enemigo más cercano que ya viene en camino;
  // si no hay ninguno, se quedan firmes donde están.
  torreCarril(u) {
    if (u.team === 1) return super.torreCarril(u);
    let mejor = null, md = Infinity;
    for (const e of this.ents) {
      if (e.team !== 1 || e.y < PERSIGUE_DESDE || !this.puedeAtacar(u, e)) continue;
      const d = Math.hypot(e.x - u.x, e.y - u.y);
      if (d < md) { md = d; mejor = e; }
    }
    return mejor;
  }

  // ---------------------------------------------------------------- oleadas

  olas(dt) {
    if (this.faseOla === 'pausa') {
      this.pausa -= dt;
      this.contarEnemigos();
      if (this.pausa <= 0) this.empezarOla();
      return;
    }
    if (this.contarEnemigos() < TOPE_ENEMIGOS) {
      this.tOla += dt;
      while (this.cola.length && this.cola[0].t <= this.tOla) this.soltar(this.cola.shift());
    }
    const vivos = this.contarEnemigos();
    if (!this.cola.length && !vivos) this.terminarOla();
    else if (!this.cola.length && this.tOla > this.finCola + PLAZO_EXTRA && this.oleada < OLA_FINAL) this.empezarOla();
  }

  contarEnemigos() {
    let vivos = 0;
    this.jefeVivo = false;
    for (const e of this.ents) {
      if (e.team !== 1 || !e.viva) continue;
      vivos++;
      if (e.jefe) this.jefeVivo = true;
    }
    this.enemigos = vivos + this.cola.reduce((a, g) => a + g.cant, 0);
    return vivos;
  }

  empezarOla() {
    this.oleada++;
    this.faseOla = 'ataque';
    this.tOla = 0;
    this.cola = this.armarOla(this.oleada);
    this.finCola = this.cola.length ? this.cola[this.cola.length - 1].t : 0;
    this.contarEnemigos();
    this.ev('olaInicio', { n: this.oleada, jefe: this.cola.some((g) => g.jefe), enemigos: this.enemigos });
  }

  terminarOla() {
    this.superadas = this.oleada;
    if (this.oleada >= OLA_FINAL) { this.terminar(0, 'victoria'); return; }
    this.faseOla = 'pausa';
    this.pausa = PAUSA;
    const cura = this.oleada % CURA_CADA === 0;
    for (const t of this.ents) {
      if (t.clase !== 'torre' || !t.viva) continue;
      t.hp = Math.min(t.hpMax, t.hp + t.hpMax * (cura ? CURA : CURA_OLA));
    }
    // cada jefe vencido, tus tropas se hacen más fuertes
    const antes = this.fuerza;
    this.fuerza = Math.round(CURVA.fuerzaJefe * Math.floor(this.superadas / 5) * 100) / 100;
    const fuerza = this.fuerza > antes;
    this.llamarTropas();
    this.ev('olaFin', { n: this.oleada, cura, fuerza: fuerza ? Math.round(this.fuerza * 100) : 0 });
  }

  armarOla(n) {
    const rnd = this.rng;
    const duo = this.jugadores > 1;
    const nivel = nivelEnemigo(n, this.nivelBase, duo);
    // pasado su nivel tope, los enemigos siguen ganando un poco de vida
    const mult = 1 + Math.max(0, n - olaTope(this.nivelBase, duo)) * (duo ? CURVA.vidaExtraDuo : CURVA.vidaExtra);
    let presupuesto = (CURVA.presupuestoBase + n * CURVA.presupuestoOla) * (this.jugadores > 1 ? CURVA.duo + n * CURVA.duoOla : 1);
    const elegidas = [];
    const jefe = n % 5 === 0;
    if (jefe) {
      const cuantos = n >= CURVA.dosJefesDesde ? 2 : 1;
      for (let i = 0; i < cuantos; i++) {
        const id = JEFES[(n / 5 - 1 + i) % JEFES.length];
        elegidas.push({ id, jefe: true });
        presupuesto -= CARTAS[id].costo * 1.2;
      }
    }
    const pool = ENEMIGOS.filter((e) => e.desde <= n);
    const usadas = {};
    let vueltas = 0;
    while (presupuesto >= 1 && vueltas++ < 200) {
      const posibles = pool.filter((e) => CARTAS[e.id].costo <= presupuesto + 0.5 && (!e.max || (usadas[e.id] || 0) < e.max));
      if (!posibles.length) break;
      // al principio salen más cartas baratas; después, más pesadas
      const peso = (e) => 1 + (CARTAS[e.id].costo - 2) * Math.min(1, n / 12) * 0.6 + (e.desde >= n - 1 && n > 1 ? 0.8 : 0);
      let tot = 0;
      for (const e of posibles) tot += Math.max(0.2, peso(e));
      let r = rnd() * tot, el = posibles[0];
      for (const e of posibles) { r -= Math.max(0.2, peso(e)); if (r <= 0) { el = e; break; } }
      elegidas.push({ id: el.id, jefe: false });
      usadas[el.id] = (usadas[el.id] || 0) + 1;
      presupuesto -= CARTAS[el.id].costo;
    }
    // mezclar (el jefe va primero) y repartir en grupos que salen de a poco
    const resto = elegidas.filter((e) => !e.jefe);
    for (let i = resto.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [resto[i], resto[j]] = [resto[j], resto[i]];
    }
    // Los enemigos salen a un ritmo parejo (elixir por segundo), apenas más rápido que el elixir de
    // quien defiende: las oleadas grandes duran más, en vez de largar todo de golpe.
    const ritmo = (CURVA.ritmoBase + n * CURVA.ritmoOla) * (duo ? CURVA.duo + n * CURVA.duoOla : 1);
    const cola = [];
    let t = 0.6;
    for (const e of elegidas.filter((x) => x.jefe)) {
      cola.push(this.itemCola(e, t, 'centro', nivel, mult));
      t += Math.max(1.2, (CARTAS[e.id].costo * CURVA.jefeVida * 0.5) / ritmo);
    }
    const tamGrupo = n < 4 ? 1 : n < 10 ? 2 : 3;
    for (let i = 0; i < resto.length; i += tamGrupo) {
      const lado = rnd() < 0.5 ? 'izq' : 'der';
      const grupo = resto.slice(i, i + tamGrupo);
      grupo.forEach((e, k) => {
        const aereo = !!CARTAS[e.id].stats.aereo;
        const portal = aereo && rnd() < 0.4 ? 'centro' : lado;
        cola.push(this.itemCola(e, t + k * 0.35, portal, nivel, mult));
      });
      t += Math.max(0.9, grupo.reduce((a, e) => a + CARTAS[e.id].costo, 0) / ritmo);
    }
    cola.sort((a, b) => a.t - b.t);
    return cola;
  }

  itemCola(e, t, portal, nivel, mult) {
    const c = CARTAS[e.id];
    const cant = (c.offsets || [[0, 0]]).length;
    return { t, id: e.id, portal, nivel, mult, jefe: e.jefe, cant };
  }

  soltar(g) {
    const c = CARTAS[g.id];
    const p = this.portales[g.portal];
    const x = clamp(p.x + (this.rng() - 0.5) * 1.2, 1, W - 1);
    const y = p.y + 0.6;
    const offs = c.offsets || [[0, 0]];
    offs.forEach(([ox, oy], i) => {
      const u = this.crearUnidad(1, g.id, g.nivel, clamp(x + ox, 0.4, W - 0.4), clamp(y - oy, 0.4, RIO_A - 1), 0.3 + i * 0.04);
      let vida = g.mult, golpe = 1;
      if (g.jefe) { vida *= CURVA.jefeVida; golpe = CURVA.jefeGolpe; u.jefe = true; }
      u.hp = u.hpMax = Math.round(u.hp * vida);
      u.dano = Math.round(u.dano * golpe);
      if (u.dmgMuerte) u.dmgMuerte = { ...u.dmgMuerte, dano: Math.round(u.dmgMuerte.dano * golpe) };
    });
    this.ev('portal', { x, y, lado: g.portal, jefe: g.jefe, carta: g.id });
  }

  // Resumen para la pantalla final
  resumen() {
    return { oleada: this.oleada, superadas: this.superadas, gano: this.ganador === 0 && this.motivo === 'victoria', jugadas: this.stats.map((s) => s.jugadas) };
  }
}

