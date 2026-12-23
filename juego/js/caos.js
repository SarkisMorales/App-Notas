// Modo Caos: cada tanto la batalla se frena y cada jugador elige uno de dos potenciadores para una carta de su mazo.
// El potenciador queda pegado a esa carta hasta el final y se aplica a lo que tires de ahí en adelante.
import { W, H, RIO_A, RIO_B, DUR_EXTRA, SEG_ELIXIR, ELIXIR_MAX, FACTOR_TORRE } from './config.js';
import { CARTAS, IDS, multNivel } from './cartas.js';
import { Batalla } from './motor.js';

export const RONDAS = [3, 48, 93, 150]; // segundos de batalla; la quinta es en la muerte súbita
export const TIEMPO_ELEGIR = 10;
const TIEMPO_MOSTRAR = 1.9;
const MAX_TROPAS = 45; // tope por equipo, para que las copias no llenen la arena

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Qué cartas aceptan cada potenciador
const esH = (c) => c.tipo === 'hechizo', esT = (c) => c.tipo === 'tropa', esE = (c) => c.tipo === 'edificio';
const cant = (c) => (c.offsets || [0]).length;
const pega = (c) => !esH(c) && c.stats.dano > 0 && !c.stats.kamikaze && !c.stats.trampa;
const lejos = (c) => pega(c) && !!c.stats.proyectil;
const cambiaTam = (c) => esT(c) && !c.stats.crece;

// r: 1 común, 2 rara, 3 épica. No cambiar el orden: el número viaja en las fotos del online (los nuevos, al final).
export const POTENCIADORES = {
  doblegolpe: { n: 'Pasado de mate', i: '🧉', r: 2, d: 'Ataca el doble de rápido', va: pega },
  binoculares: { n: 'Ojo de lince', i: '🔭', r: 2, d: 'Le llega el tiro mucho más lejos', va: lejos },
  infinito: { n: 'Alcance infinito', i: '♾️', r: 3, d: 'Le pega a cualquiera en todo el mapa', va: (c) => lejos(c) && cant(c) <= 2 },
  colado: { n: 'Se coló uno', i: '➕', r: 1, d: 'Cae una tropa más', va: (c) => esT(c) && cant(c) <= 6 && c.costo <= 6 },
  mellizos: { n: 'Mellizos', i: '👯', r: 3, d: 'Cae otra igual en el otro carril', va: (c) => !esH(c) && c.costo <= 6 },
  bestia: { n: 'Mano pesada', i: '👊', r: 2, d: 'Pega el doble, pero tiene menos vida', va: pega },
  gigante: { n: 'Se fue de tamaño', i: '🦣', r: 2, d: 'Es enorme: mucha más vida y más daño', va: cambiaTam },
  enanitos: { n: 'Enanitos', i: '🤏', r: 2, d: 'Cae partida en 3 chiquitas rapidísimas', va: (c) => cambiaTam(c) && cant(c) === 1 && !c.stats.bajan },
  fantasma: { n: 'Fantasma', i: '👻', r: 2, d: 'No la ven hasta que pega el primer golpe', va: (c) => esT(c) && pega(c) },
  segunda: { n: 'Segunda vida', i: '💞', r: 3, d: 'La primera vez que muere, se levanta', va: esT },
  vampiro: { n: 'Chupasangre', i: '🧛', r: 1, d: 'Se cura con lo que pega', va: (c) => esT(c) && pega(c) },
  espinas: { n: 'Cactus', i: '🌵', r: 1, d: 'El que le pega también se lastima', va: (c) => !esH(c) },
  bomba: { n: 'Bomba de tiempo', i: '💣', r: 1, d: 'Cuando muere, explota', va: (c) => !esH(c) && !c.stats.kamikaze },
  paracaidas: { n: 'Paracaídas', i: '🪂', r: 2, d: 'La podés tirar en cualquier lado del mapa', va: (c) => !esH(c) && !c.dondeSea },
  liquidacion: { n: 'Liquidación', i: '🏷️', r: 3, d: 'Cuesta la mitad de elixir', va: (c) => c.costo >= 2 },
  rebote: { n: 'Pinball', i: '🎱', r: 2, d: 'Cada golpe rebota en 2 enemigos más', va: pega },
  hielo: { n: 'Manos frías', i: '🥶', r: 1, d: 'Lo que toca queda en cámara lenta', va: pega },
  freezer: { n: 'Freezer', i: '🧊', r: 3, d: 'Cada 3 golpes congela a la víctima', va: pega },
  veneno: { n: 'Empanada vencida', i: '🤢', r: 1, d: 'Sus golpes dejan envenenado', va: pega },
  pina: { n: 'Piña voladora', i: '🥊', r: 2, d: 'Cada golpe manda al rival a volar para atrás', va: pega },
  fotocopia: { n: 'Fotocopiadora', i: '🖨️', r: 3, d: 'Cada vez que mata, aparece otra igual', va: (c) => esT(c) && pega(c) },
  zombifica: { n: 'Mordida zombi', i: '🧟', r: 2, d: 'Los que mata se levantan zombis para vos', va: pega },
  blindaje: { n: 'Chapa y pintura', i: '🛡️', r: 1, d: 'Cae con un escudo encima', va: (c) => !esH(c) },
  alas: { n: 'Red Bull', i: '🦅', r: 2, d: 'Le salen alas: vuela', va: (c) => esT(c) && !c.stats.aereo && !c.stats.bajan && !c.stats.kamikaze },
  ojotas: { n: 'Patas de rana', i: '🐸', r: 1, d: 'Cruza el río nadando y va mucho más rápido', va: (c) => esT(c) && !c.stats.aereo && !c.stats.cruzaRio },
  rayo: { n: 'Mal presagio', i: '🌩️', r: 2, d: 'Cuando cae, cae un rayo con ella', va: (c) => !esH(c) },
  iman: { n: 'Imán', i: '🧲', r: 3, d: 'Atrae a los enemigos de cerca y aguanta más', va: (c) => !esH(c) },
  engranaje: { n: 'Se va calentando', i: '🔥', r: 2, d: 'Cada golpe sale más rápido que el anterior', va: pega },
  barrido: { n: 'Revoleo', i: '🌀', r: 2, d: 'Le pega a todos los que están juntos', va: (c) => pega(c) && !c.stats.area && !c.stats.cadena && !c.stats.quemaAlrededor },
  brasas: { n: 'Pata caliente', i: '👣', r: 1, d: 'Va dejando fuego por donde camina', va: esT },
  dios: { n: 'Modo dios', i: '😇', r: 3, d: 'Los primeros 5 segundos no le entra nada', va: esT },
  parturienta: { n: 'Está de parto', i: '👶', r: 2, d: 'Cada 5 segundos larga un pomberito', va: (c) => !esH(c) },
  herencia: { n: 'Seguro de vida', i: '💰', r: 1, d: 'Cuando muere te devuelve la mitad del elixir', va: (c) => !esH(c) },
  ladron: { n: 'Mano larga', i: '🥷', r: 2, d: 'Cada vez que mata le roba elixir al rival', va: pega },
  hinchada: { n: 'Hinchada propia', i: '📣', r: 2, d: 'Los tuyos que están cerca van a mil', va: (c) => !esH(c) },
  tresTiros: { n: 'Tres pájaros', i: '🎯', r: 2, d: 'Le tira a 3 enemigos a la vez', va: lejos },
  sorpresa: { n: 'Huevo Kinder', i: '🎁', r: 3, d: 'Cae acompañada de una carta sorpresa', va: () => true },
  albanil: { n: 'Albañil', i: '🧱', r: 1, d: 'Mientras vive, arregla tu torre más golpeada', va: (c) => !esH(c) },
  apagon: { n: 'Corte de luz', i: '🔌', r: 3, d: 'Cuando cae, las torres rivales se apagan 3 segundos', va: () => true },
  teleport: { n: 'Pestañeo', i: '✨', r: 2, d: 'Se teletransporta para adelante cada 3 segundos', va: esT },
  timba: { n: 'Timba', i: '🎲', r: 1, d: 'Cada golpe pega entre nada y ¡cuatro veces más!', va: pega },
  rabia: { n: 'Rabia acumulada', i: '😡', r: 1, d: 'Cuanta menos vida le queda, más fuerte pega', va: pega },
  labia: { n: 'Mucha labia', i: '🗣️', r: 3, d: 'A veces convence al rival y lo pasa a tu equipo', va: pega },
  impuesto: { n: 'La AFIP', i: '🧾', r: 2, d: 'Cuando cae le saca 1 de elixir al rival', va: () => true },
  mezcla: { n: 'Te mezclo todo', i: '🃏', r: 2, d: 'Cuando cae le cambia las cartas de la mano al rival', va: () => true },
  usina: { n: 'Usina', i: '⚡', r: 2, d: 'Mientras vive, tu elixir carga más rápido', va: (c) => !esH(c) },
  bolaNieve: { n: 'Bola de nieve', i: '⛄', r: 2, d: 'Crece y pega más fuerte a cada paso', va: (c) => cambiaTam(c) && pega(c) },
  escarcha: { n: 'Último frío', i: '❄️', r: 1, d: 'Cuando muere congela todo alrededor', va: (c) => !esH(c) },
  patas: { n: 'Le salieron patas', i: '🦿', r: 3, d: 'El edificio camina hasta la torre rival', va: (c) => esE(c) && !c.stats.trampa },
  eterno: { n: 'Patrimonio histórico', i: '🏛️', r: 2, d: 'El edificio no se gasta con el tiempo', va: (c) => esE(c) && !c.stats.trampa },
  fabrica: { n: 'Horas extra', i: '🏭', r: 2, d: 'Saca tropas el doble de rápido', va: (c) => esE(c) && !!c.stats.genera },
  eco: { n: 'Eco', i: '🔁', r: 2, d: 'El hechizo cae de nuevo un ratito después', va: esH },
  enorme: { n: 'Zoom', i: '🔍', r: 1, d: 'El hechizo agarra mucho más lugar', va: (c) => esH(c) && !!(c.stats.area || c.stats.ancho) },
  lluvia: { n: 'Tres por uno', i: '☔', r: 3, d: 'El hechizo cae en 3 lugares a la vez', va: esH },
  demoledor: { n: 'Demoledor', i: '🏚️', r: 2, d: 'El hechizo les pega fuerte a las torres', va: (c) => esH(c) && c.stats.dano > 0 },
  heladera: { n: 'Heladera', i: '🐧', r: 2, d: 'El hechizo congela lo que toca', va: (c) => esH(c) && c.stats.dano > 0 },
  sanguijuela: { n: 'Sanguijuela', i: '🩸', r: 1, d: 'Lo que pega el hechizo cura tus torres', va: (c) => esH(c) && c.stats.dano > 0 },
  // solo en primera persona (p1): cambian cómo se maneja el personaje
  resorte: { n: 'Patas de resorte', i: '🦘', r: 2, p1: true, d: 'Esquivás casi sin esperar', va: esT },
  sinrespiro: { n: 'Sin respiro', i: '⏱️', r: 2, p1: true, d: 'Tu especial carga más del doble de rápido', va: esT },
  repetido: { n: 'Dos al hilo', i: '✌️', r: 3, p1: true, d: 'Tu especial sale dos veces', va: esT },
  cowboy: { n: 'Puntería de cowboy', i: '🤠', r: 3, p1: true, d: 'Todos tus golpes son críticos', va: (c) => esT(c) && pega(c) },
  cazador: { n: 'Cazador', i: '🏹', r: 1, p1: true, d: 'Cada baja te devuelve un tercio de la vida', va: esT },
  airepuro: { n: 'Aire puro', i: '🍃', r: 1, p1: true, d: 'Cada vez que esquivás te curás', va: esT },
  bombitas: { n: 'Regalito', i: '🧨', r: 2, p1: true, d: 'Al esquivar dejás una explosión', va: esT },
};
// en primera persona algunos se sienten distinto cuando el personaje sos vos
const EN_PRIMERA = { teleport: 'Al esquivar, te teletransportás', fantasma: 'No te ven hasta que pegás el primer golpe', dios: 'Los primeros 5 segundos no te entra nada', alas: 'Le salen alas: volás', segunda: 'La primera vez que muere, se levanta y seguís vos' };
export const textoMod = (m, primera) => (primera && EN_PRIMERA[m]) || POTENCIADORES[m].d;
export const MODS = Object.keys(POTENCIADORES);
const NUMERO = Object.fromEntries(MODS.map((m, i) => [m, i + 1]));
export const potenciadorN = (n) => POTENCIADORES[MODS[n - 1]] || null;
export const RAREZA_MOD = ['', 'Común', 'Rara', 'Épica', 'Legendaria'];

// Lo que cambia del lado del que juega (también lo usa el invitado, que solo recibe fotos)
// La lista de potenciadores de una tropa → lo que cambia en sus números (también lo usa el invitado con las fotos)
export function numerosConMods(u, md) {
  if (md.doblegolpe) { u.cadencia /= 2; u.carga /= 2; }
  if (md.binoculares) { u.alcance = u.alcance * 1.35 + 0.4; u.vision = Math.max(u.vision || 0, u.alcance + 0.5); }
  if (md.infinito) { u.alcance = u.vision = 60; if (u.proyectil) u.proyectil = { ...u.proyectil, vel: Math.max(16, u.proyectil.vel), fijo: false }; }
  if (md.gigante) u.vel *= 0.85;
  if (md.ojotas) { u.cruzaRio = true; u.vel *= 1.4; }
  if (md.barrido) u.area = 1.7;
  if (md.engranaje) u.cadBase = u.cadencia;
}
// "Se va calentando": cada golpe al mismo sale más rápido
export function calentar(u, id) { u.racha = u.ultBlanco === id ? (u.racha || 0) + 1 : Math.floor((u.racha || 0) / 2); u.ultBlanco = id; u.cadencia = u.cadBase * Math.max(0.28, 1 - 0.11 * u.racha); }

export const costoCaos = (mods, id) => (mods?.[id]?.includes('liquidacion') ? Math.ceil(CARTAS[id].costo / 2) : CARTAS[id].costo);
export const caeDondeSea = (mods, id) => !!mods?.[id]?.includes('paracaidas');

// Suerte de cada ronda: [común, rara, épica]
const SUERTE = [[0.7, 0.3, 0], [0.2, 0.7, 0.1], [0, 0.5, 0.5], [0, 0.2, 0.8], [0, 0, 1]];

// Todo lo que el invitado necesita saber del Caos, visto desde su lado
export function estadoCaos(b, espejo = true) {
  const E = b.eligiendo, d = (l) => (espejo ? [l[1], l[0]] : [...l]);
  return { t: 'caos', n: b.ronda, mods: d(b.mods), E: E ? { ronda: E.ronda, queda: Math.round(E.queda * 10) / 10, ofertas: d(E.ofertas), eligio: d(E.eligio), mostrar: E.mostrar } : null };
}

export class BatallaCaos extends Batalla {
  constructor(op) {
    super(op);
    this.modo = 'caos';
    this.mazos = op.mazos.map((m) => [...m]);
    this.auto = op.auto || [false, false]; // quién elige solo (la computadora)
    this.mods = [{}, {}]; // por jugador: carta → [potenciadores]
    this.ronda = 0;
    this.eligiendo = null; // {ronda, queda, ofertas: [[a, b], [a, b]], eligio: [n, n], mostrar}
    this.autor = null; // quién está pegando ahora
    this.hActual = null; // qué hechizo está pegando ahora
    this.enEfecto = false;
    this.ecos = [];
  }

  // ---------------------------------------------------------------- la elección

  oferta(p) {
    const mios = this.mods[p], r = Math.min(this.ronda, SUERTE.length - 1), op = [];
    const libres = this.mazos[p].filter((c) => !mios[c]);
    // desde la cuarta ronda, la primera carta que potenciaste puede llevarse un segundo potenciador
    const primera = this.mazos[p].filter((c) => mios[c]?.length === 1).sort((a, b) => mios[a].orden - mios[b].orden)[0];
    if (r >= 3 && primera) {
      const m = this.sortear(p, primera, 3, mios[primera]) || this.sortear(p, primera, 2, mios[primera]);
      if (m) op.push({ carta: primera, mod: m, combo: true, ya: [...mios[primera]] });
    }
    let vueltas = 0;
    while (op.length < 2 && vueltas++ < 200) {
      const bolsa = libres.length ? libres : this.mazos[p];
      const carta = bolsa[Math.floor(this.rng() * bolsa.length)];
      if (op.some((o) => o.carta === carta) && bolsa.length > 1) continue;
      let q = this.rng(), rar = 1;
      for (const k of SUERTE[r]) { if (q < k) break; q -= k; rar++; }
      const m = this.sortear(p, carta, Math.min(3, rar), [...(mios[carta] || []), ...op.map((o) => o.mod)]);
      if (m) op.push({ carta, mod: m });
    }
    return op;
  }

  sortear(p, carta, rar, fuera) {
    const c = CARTAS[carta];
    let l = MODS.filter((m) => POTENCIADORES[m].r === rar && !fuera.includes(m) && (!POTENCIADORES[m].p1 || this.primera[p]) && POTENCIADORES[m].va(c));
    if (fuera.length && fuera.includes('gigante')) l = l.filter((m) => m !== 'enanitos' && m !== 'bolaNieve');
    return l.length ? l[Math.floor(this.rng() * l.length)] : null;
  }

  abrirRonda() {
    this.eligiendo = { ronda: this.ronda, queda: TIEMPO_ELEGIR, ofertas: [this.oferta(0), this.oferta(1)], eligio: [-1, -1], mostrar: 0, piensa: 1.4 + this.rng() * 2.2 };
    for (const e of [...this.ents, ...this.proys]) { e.px = e.x; e.py = e.y; }
    this.ev('caosOferta', { ronda: this.ronda });
  }

  elegir(p, i) {
    const E = this.eligiendo;
    if (!E || E.eligio[p] >= 0 || !E.ofertas[p][i]) return false;
    E.eligio[p] = i;
    this.ev('caosListo', { p });
    if (E.eligio[0] >= 0 && E.eligio[1] >= 0) this.revelar();
    return true;
  }

  revelar() {
    const E = this.eligiendo;
    E.mostrar = TIEMPO_MOSTRAR;
    for (const p of [0, 1]) {
      const o = E.ofertas[p][E.eligio[p]], m = this.mods[p];
      if (!m[o.carta]) { m[o.carta] = []; m[o.carta].orden = this.ronda; }
      m[o.carta].push(o.mod);
    }
    this.ronda++;
    this.ev('caosElegido', { ronda: E.ronda });
  }

  pasoEleccion(dt) {
    const E = this.eligiendo;
    if (E.mostrar > 0) { E.mostrar -= dt; if (E.mostrar <= 0) { this.eligiendo = null; this.ev('caosSigue'); } return; }
    E.queda -= dt;
    for (const p of [0, 1]) {
      if (E.eligio[p] >= 0) continue;
      if (E.queda <= 0 || (this.auto[p] && TIEMPO_ELEGIR - E.queda > E.piensa)) {
        // la máquina prefiere la más rara; si se acabó el tiempo, a suerte
        const o = E.ofertas[p], i = this.auto[p] && o.length > 1 && this.rng() < 0.75 ? (POTENCIADORES[o[1].mod].r > POTENCIADORES[o[0].mod].r ? 1 : 0) : Math.floor(this.rng() * o.length);
        this.elegir(p, i);
        if (!this.eligiendo || this.eligiendo.mostrar) return;
      }
    }
  }

  paso(dt) {
    if (this.fase === 'fin') return;
    if (this.eligiendo) { this.pasoEleccion(dt); return; }
    super.paso(dt);
    if (this.fase === 'fin') return;
    if (this.ecos.length) {
      const ya = this.ecos.filter((e) => this.t >= e.t);
      if (ya.length) { this.ecos = this.ecos.filter((e) => this.t < e.t); for (const e of ya) { this.fx('eco', e.x, e.y, e.team); this.tirarHechizo(e.team, e.id, e.nivel, e.x, e.y, e.quien, e.md); } }
    }
    const r = this.ronda;
    if (r < RONDAS.length ? this.fase === 'normal' && this.t >= RONDAS[r] : r === RONDAS.length && this.fase === 'extra' && this.restante <= DUR_EXTRA - 1.5) this.abrirRonda();
    else if (r < RONDAS.length && this.fase === 'extra') this.ronda = RONDAS.length;
  }

  // ---------------------------------------------------------------- tirar la carta

  tiene(p, id) { return this.mods[p]?.[id] || null; }
  costoDe(quien, id) { return costoCaos(this.mods[quien], id); }

  zonaValida(team, id, x, y) {
    if (super.zonaValida(team, id, x, y)) return true;
    if (!caeDondeSea(this.mods[team], id)) return false;
    if (x < 0 || x > W || y < 0 || y > H || (y > RIO_A && y < RIO_B)) return false;
    return !this.ents.some((t) => t.clase === 'torre' && t.viva && Math.abs(x - t.x) < t.medio && Math.abs(y - t.y) < t.medio);
  }

  numeroMod(m) { return NUMERO[m]; }
  fx(mod, x, y, team, extra) { this.ev('caosFx', { mod: NUMERO[mod], x, y, team, ...extra }); }

  jugar(team, slot, x, y, quien = team) {
    if (this.eligiendo) return 'pausa';
    const id = this.jug[quien]?.mano[slot], md = this.tiene(quien, id), sig = this.sigId;
    const r = super.jugar(team, slot, x, y, quien);
    if (r !== 'ok' || !md) return r;
    const ev = this.eventos[this.eventos.length - 1], c = CARTAS[id], nivel = this.jug[quien].niveles[id] || 1;
    ev.mod = NUMERO[md[md.length - 1]];
    [x, y] = [ev.x, ev.y];
    const nuevos = this.ents.filter((u) => u.id >= sig && u.carta === id);
    const otra = (u, dx, dy, k = {}) => { const o = this.crearUnidad(team, id, nivel, clamp(u.x + dx, 0.4, W - 0.4), clamp(u.y + dy, 0.4, H - 0.4), k.demora || 0); o.quien = quien; return o; };
    if (md.includes('enanitos')) {
      const u = nuevos[0];
      for (const o of [u, otra(u, -0.9, 0.3, { demora: 0.06 }), otra(u, 0.9, 0.3, { demora: 0.12 })]) this.achicar(o);
    }
    if (md.includes('colado')) otra(nuevos[0], nuevos.length > 1 ? 0 : 0.9, team === 0 ? 1 : -1, { demora: 0.15 });
    // en primera persona, los que caen juntos te siguen
    if (nuevos[0] && nuevos[0].banda) for (const u of this.ents) if (u.id >= sig && u.carta === id) u.banda = nuevos[0].banda;
    if (md.includes('mellizos')) {
      const lista = this.ents.filter((u) => u.id >= sig && u.carta === id);
      for (const u of lista) { const o = otra(u, W - 2 * u.x, 0, { demora: 0.2 }); if (md.includes('enanitos')) this.achicar(o); if (c.stats.casa) this.hacerCasa(o, c.stats.casa); }
      this.ev('jugar', { team, p: quien, carta: id, x: W - x, y, muda: true });
    }
    if (md.includes('rayo')) {
      this.areaDano(team, x, y, 2.4, 170 * multNivel(nivel), 'ambos', { factorTorre: FACTOR_TORRE, aturde: 0.8 });
      this.ev('rayo', { x, y, area: 2.4, team });
    }
    if (md.includes('apagon')) {
      for (const t of this.ents) if (t.clase === 'torre' && t.viva && t.team !== team) { this.aplicarEfecto(t, 0, 3, 'aturde'); this.fx('apagon', t.x, t.y, team); }
    }
    if (md.includes('impuesto')) { const j = this.jug[1 - quien], q = Math.min(1, j.elixir); j.elixir -= q; this.fx('impuesto', x, y, team, { cant: -Math.round(q) }); }
    if (md.includes('mezcla')) {
      const j = this.jug[1 - quien], n = Math.min(j.mano.length, j.cola.length);
      for (let i = 0; i < n; i++) { const v = j.mano[i]; j.mano[i] = j.cola.shift(); j.cola.push(v); }
      this.fx('mezcla', x, y, team);
    }
    if (md.includes('sorpresa')) this.colada(team, nivel, x, y, quien);
    return r;
  }

  achicar(u) {
    u.tam = 0.62; u.r *= 0.66; u.masa *= 0.5; u.vel *= 1.45;
    u.hp = u.hpMax = Math.max(1, Math.round(u.hpMax * 0.46)); u.dano *= 0.46;
    if (u.escudo) u.escudo = u.escudoMax = Math.round(u.escudo * 0.42);
  }

  // carta sorpresa: una tropa cualquiera de 3 a 5 de elixir
  colada(team, nivel, x, y, quien) {
    const l = IDS.filter((i) => CARTAS[i].tipo === 'tropa' && CARTAS[i].costo >= 3 && CARTAS[i].costo <= 5);
    const id = l[Math.floor(this.rng() * l.length)], lado = x < W / 2 ? 1 : -1;
    for (const [ox, oy] of CARTAS[id].offsets || [[0, 0]]) { const u = this.nace(team, id, nivel, x + ox + lado * 1.4, y + (team === 0 ? oy : -oy)); if (u) { u.quien = quien; u.desplegando = u.despliegueTotal = 0.8; } }
    this.fx('sorpresa', x + lado * 1.4, y, team, { carta: id });
  }

  // aparece una tropa sin potenciadores (copias, zombis, crías)
  nace(team, id, nivel, x, y, desp = 0.35) {
    let n = 0;
    for (const e of this.ents) if (e.viva && e.team === team && e.clase === 'tropa') n++;
    if (n >= MAX_TROPAS) return null;
    this.sinMods = true;
    const u = this.crearUnidad(team, id, nivel, clamp(x, 0.4, W - 0.4), clamp(y, 0.4, H - 0.4));
    this.sinMods = false;
    u.desplegando = u.despliegueTotal = desp;
    if (!u.aereo && !u.cruzaRio) this.salirDelRio(u);
    return u;
  }

  crearUnidad(team, id, nivel, x, y, extra = 0) {
    const u = super.crearUnidad(team, id, nivel, x, y, extra);
    const l = !this.sinMods && this.tiene(team, id);
    if (!l) return u;
    const md = (u.md = {}), mul = (k, v) => { u[k] *= v; if (u.creceBase && u.creceBase[k]) u.creceBase[k] *= v; if (k === 'hp') { u.hpMax = Math.round(u.hpMax * v); u.hp = u.hpMax; } };
    for (const m of l) md[m] = true;
    u.modN = NUMERO[l[l.length - 1]];
    u.nivelCaos = multNivel(nivel);
    numerosConMods(u, md);
    if (md.infinito) mul('dano', 0.42);
    if (md.bestia) { mul('dano', 2); mul('hp', 0.85); }
    if (md.gigante) { u.tam = 1.5; u.r *= 1.4; u.masa *= 3; mul('hp', 1.55); mul('dano', 1.2); }
    if (md.blindaje) u.escudo = u.escudoMax = Math.round(Math.max(150, u.hpMax * 0.6));
    if (md.alas) { u.aereo = u.vuela = true; }
    if (md.fantasma) u.oculto = true;
    if (md.dios) u.inmune = 5 + u.despliegueTotal;
    if (md.eterno) u.vida = 1e9;
    if (md.fabrica && u.genera) u.genera = { ...u.genera, cada: u.genera.cada / 2 };
    if (md.tresTiros) mul('dano', 0.8);
    if (md.iman) mul('hp', 1.4);
    if (md.pina) mul('dano', 1.15);
    if (md.bolaNieve) { u.nieve = 0; u.base0 = { dano: u.dano, r: u.r }; }
    if (md.patas) { u.vel = 0.75; }
    u.tMod = 1.5;
    return u;
  }

  // ---------------------------------------------------------------- mientras pelea

  actTropa(u, dt) {
    super.actTropa(u, dt);
    if (u.inmune > 0) { u.inmune -= dt; if (u.inmune <= 0) u.inmune = 0; }
    if (u.md && u.desplegando <= 0 && u.hp > 0) this.actMods(u, dt);
  }

  actEdificio(e, dt) {
    super.actEdificio(e, dt);
    if (!e.md || e.desplegando > 0 || e.hp <= 0) return;
    this.actMods(e, dt);
    if (e.md.patas && e.estado !== 'ataque') {
      const o = this.torreCarril(e), f = e.lentoT > 0 ? e.lentoF : 1;
      if (o && Math.hypot(o.x - e.x, o.y - e.y) - o.r - e.r > Math.max(0.4, (e.dano > 0 ? e.alcance : 3) - 0.3)) {
        this.moverHacia(e, o, dt, f);
        this.chocarFijos(e, this.ents.filter((t) => t !== e && t.viva && t.clase !== 'tropa'));
      }
    }
  }

  actMods(u, dt) {
    const md = u.md, f = u.lentoT > 0 ? u.lentoF : 1;
    if (md.usina) { const j = this.jug[u.quien ?? u.team]; j.elixir = Math.min(ELIXIR_MAX, j.elixir + (dt * 0.28 * this.multElixir) / SEG_ELIXIR / (CARTAS[u.carta].offsets || [0]).length); }
    if (md.iman) {
      for (const e of this.ents) {
        if (!e.viva || e.team === u.team || e.clase !== 'tropa') continue;
        const dx = u.x - e.x, dy = u.y - e.y, d = Math.hypot(dx, dy);
        if (d - e.r > 4.2 || d < u.r + e.r + 0.15) continue;
        const k = Math.min(d, ((e.ctrl ? 0.8 : 2.0) * dt) / Math.sqrt(Math.max(1, e.masa / 6)));
        e.x += (dx / d) * k; e.y += (dy / d) * k;
        if (!e.aereo && !e.cruzaRio) this.salirDelRio(e);
      }
    }
    if (md.bolaNieve && u.estado === 'mover' && u.nieve < 1) {
      u.nieve = Math.min(1, u.nieve + (dt * f) / 11);
      u.tam = 1 + 0.8 * u.nieve; u.r = u.base0.r * (1 + 0.6 * u.nieve); u.dano = u.base0.dano * (1 + 1.6 * u.nieve);
    }
    u.tMod -= dt;
    if (md.albanil) {
      u.tAlb = (u.tAlb || 0) + dt;
      if (u.tAlb >= 0.5) {
        u.tAlb = 0; let t = null;
        for (const e of this.ents) if (e.clase === 'torre' && e.team === u.team && e.viva && e.hp < e.hpMax && (!t || e.hp / e.hpMax < t.hp / t.hpMax)) t = e;
        if (t) { t.hp = Math.min(t.hpMax, t.hp + 11 / (CARTAS[u.carta].offsets || [0]).length); u.nAlb = (u.nAlb || 0) + 1; if (u.nAlb % 4 === 1) this.fx('albanil', t.x, t.y, u.team); }
      }
    }
    if (md.brasas && u.estado === 'mover') {
      u.tBra = (u.tBra || 0) + dt;
      if (u.tBra >= 0.4) { u.tBra = 0; this.enEfecto = true; this.areaDano(u.team, u.x, u.y, 1.3, 34 * u.nivelCaos, 'tierra', { factorTorre: FACTOR_TORRE }); this.enEfecto = false; this.ev('caosFuego', { x: u.x, y: u.y, team: u.team }); }
    }
    if (md.hinchada) {
      u.tHin = (u.tHin || 0) - dt;
      if (u.tHin <= 0) { u.tHin = 0.5; for (const e of this.ents) if (e.viva && e.team === u.team && e.clase === 'tropa' && e !== u && Math.hypot(e.x - u.x, e.y - u.y) < 4 && !(e.lentoT > 0 && e.lentoF < 1)) this.aplicarEfecto(e, 1.45, 0.7, 'musica'); this.ev('musica', { team: u.team, x: u.x, y: u.y, area: 4 }); }
    }
    if (u.tMod > 0) return;
    if (md.parturienta) {
      u.tMod = 5;
      const a = this.rng() * 6.28, c = this.nace(u.team, 'pomberitos', u.nivel, u.x + Math.cos(a) * (u.r + 0.4), u.y + Math.sin(a) * (u.r + 0.4));
      if (c) { c.quien = u.quien; if (u.ctrl) c.banda = u.banda || (u.banda = this.sigId++); this.fx('parturienta', u.x, u.y, u.team); }
    } else if (md.teleport && !u.ctrl) {
      u.tMod = 0.3;
      if (u.estado === 'mover' && f > 0) {
        u.tMod = 3;
        const y0 = u.y, x0 = u.x, k = 3.2;
        u.x += u.dirX * k; u.y += u.dirY * k;
        this.chocarFijos(u, this.ents.filter((t) => t.viva && t.clase !== 'tropa'));
        u.px = u.x; u.py = u.y;
        this.fx('teleport', x0, y0, u.team, { tx: u.x, ty: u.y });
      }
    } else u.tMod = 1;
  }

  atacar(u, o) {
    const md = u.md;
    if (u.oculto) { u.oculto = false; this.fx('fantasma', u.x, u.y, u.team); }
    const antes = this.autor;
    this.autor = u;
    if (md) {
      u.nGolpe = (u.nGolpe || 0) + 1;
      if (md.engranaje) calentar(u, o.id);
    }
    super.atacar(u, o);
    if (md && md.tresTiros && u.proyectil) {
      const otros = this.ents.filter((e) => e !== o && this.puedeAtacar(u, e) && Math.hypot(e.x - u.x, e.y - u.y) - u.r - e.r <= u.alcance + 1.5)
        .sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y)).slice(0, 2);
      for (const e of otros) super.atacar(u, e);
    }
    this.autor = antes;
  }

  danar(v, cant, deTeam, sinFlash = false) {
    if (!v.viva) return;
    if (v.inmune > 0) { if (!sinFlash && this.t - (v.tInm || 0) > 0.6) { v.tInm = this.t; this.fx('dios', v.x, v.y, v.team); } return; }
    if (this.enEfecto || deTeam < 0) return super.danar(v, cant, deTeam, sinFlash);
    const h = this.hActual;
    if (h) {
      const m = h.md;
      if (m && m.includes('demoledor') && v.clase === 'torre') cant *= 2.4;
      const v0 = v.hp;
      super.danar(v, cant, deTeam, sinFlash);
      if (m && m.includes('heladera') && v.viva && v.hp > 0 && !h.helados?.has(v.id)) { (h.helados = h.helados || new Set()).add(v.id); this.aplicarEfecto(v, 0, 1.6, 'helada'); }
      if (m && m.includes('sanguijuela')) this.curarTorre(h.team, Math.min(cant, Math.max(0, v0)) * 0.6);
      return;
    }
    const u = this.autor, md = u && u.team !== v.team ? u.md : null;
    if (md) {
      if (md.timba) { const k = [0, 0.5, 1, 2, 4][Math.floor(this.rng() * 5)]; cant *= k; if (k === 4 || k === 0) this.fx('timba', v.x, v.y, u.team, { cant: k }); }
      if (md.rabia) cant *= 1 + 2.2 * (1 - Math.max(0, u.hp) / u.hpMax);
    }
    const hp0 = v.hp, vivo = v.hp > 0;
    super.danar(v, cant, deTeam, sinFlash);
    if (!u || u.team === v.team) return;
    this.enEfecto = true;
    if (v.md && v.md.espinas && u.viva && u.hp > 0) { super.danar(u, cant * 0.45, v.team); if (this.t - (v.tEsp || -9) > 1) { v.tEsp = this.t; this.fx('espinas', u.x, u.y, v.team); } }
    if (md) this.alPegar(u, v, cant, md, vivo, hp0);
    this.enEfecto = false;
  }

  alPegar(u, v, cant, md, vivo, hp0) {
    const tropa = v.clase === 'tropa', fijo = v.clase === 'torre';
    if (md.vampiro && u.viva && u.hp > 0) u.hp = Math.min(u.hpMax, u.hp + Math.min(cant, hp0) * 0.55);
    if (md.hielo && !fijo && v.hp > 0) this.aplicarEfecto(v, 0.5, 1.8, 'lento');
    if (md.freezer && !fijo && u.nGolpe % 3 === 0 && v.hp > 0) { this.aplicarEfecto(v, 0, 1.5, 'helada'); this.fx('freezer', v.x, v.y, u.team); }
    if (md.veneno && !fijo) this.envenenar(v, { dur: 4, dps: 38 * u.nivelCaos });
    if (md.pina && tropa && v.hp > 0) {
      const dx = v.x - u.x, dy = v.y - u.y, L = Math.hypot(dx, dy) || 1, k = Math.min(3, 2.4 / Math.sqrt(Math.max(1, v.masa / 4))) * Math.min(1, u.cadencia);
      v.x = clamp(v.x + (dx / L) * k, 0.4, W - 0.4); v.y = clamp(v.y + (dy / L) * k, 0.4, H - 0.4);
      if (!v.aereo && !v.cruzaRio) this.salirDelRio(v);
      v.estado = 'mover';
    }
    if (md.rebote) {
      const pts = [[v.x, v.y]], ya = new Set([v]);
      let ult = v;
      for (let i = 0; i < 2; i++) {
        let sig = null, m = 3.6;
        for (const e of this.ents) { if (ya.has(e) || !e.viva || e.hp <= 0 || !this.puedeAtacar(u, e)) continue; const d = Math.hypot(e.x - ult.x, e.y - ult.y) - e.r; if (d < m) { m = d; sig = e; } }
        if (!sig) break;
        ya.add(sig); super.danar(sig, cant * 0.6 * (sig.clase === 'torre' ? 0.6 : 1), u.team); pts.push([sig.x, sig.y]); ult = sig;
      }
      if (pts.length > 1) this.ev('cadena', { team: u.team, x: v.x, y: v.y, pts, aereo: v.aereo });
    }
    if (md.labia && tropa && v.hp > 0 && !v.clon && !v.ctrl && this.rng() < 0.16 * Math.min(1.6, u.cadencia)) {
      v.team = u.team; v.quien = u.quien; v.obj = null; v.estado = 'mover'; v.md = null; v.modN = 0; v.oculto = false; v.lentoT = 0; v.lentoF = 1;
      this.fx('labia', v.x, v.y, u.team);
    }
    if (!vivo || v.hp > 0 || (v.md && v.md.segunda && !v.revivio)) return;
    // lo mató
    if (md.ladron) { const r = this.jug[1 - u.team], q = Math.min(1, r.elixir), j = this.jug[u.quien ?? u.team]; r.elixir -= q; j.elixir = Math.min(ELIXIR_MAX, j.elixir + 1); this.fx('ladron', v.x, v.y, u.team, { cant: 1 }); }
    if (fijo) return;
    if (md.fotocopia && u.viva && (u.copias || 0) < 4) {
      const c = this.nace(u.team, u.carta, u.nivel, u.x + (this.rng() - 0.5) * 1.6, u.y + (u.team === 0 ? 0.8 : -0.8));
      if (c) { u.copias = (u.copias || 0) + 1; c.quien = u.quien; if (u.ctrl) c.banda = u.banda || (u.banda = this.sigId++); this.fx('fotocopia', c.x, c.y, u.team); }
    }
    if (md.zombifica && tropa) { const c = this.nace(u.team, 'caminantes', u.nivel, v.x, v.y, 0.6); if (c) { c.quien = u.quien; this.fx('zombifica', v.x, v.y, u.team); } }
  }

  curarTorre(team, cant) {
    let t = null;
    for (const e of this.ents) if (e.clase === 'torre' && e.team === team && e.viva && (!t || e.hp / e.hpMax < t.hp / t.hpMax)) t = e;
    if (t) t.hp = Math.min(t.hpMax, t.hp + cant);
  }

  // ---------------------------------------------------------------- cuando muere

  limpiarMuertos() {
    for (let v = 0; v < 4; v++) {
      const l = this.ents.filter((e) => e.viva && e.hp <= 0 && e.md && !e.despedido);
      if (!l.length) break;
      for (const u of l) {
        const md = u.md;
        if (md.segunda && !u.revivio && !u.clon) {
          u.revivio = true; u.caido = false; u.hp = Math.round(u.hpMax * 0.55); u.venT = 0; u.desplegando = u.despliegueTotal = 0.7; u.aparecio = true;
          this.fx('segunda', u.x, u.y, u.team);
          continue;
        }
        u.despedido = true;
        const n = (CARTAS[u.carta].offsets || [0]).length, chico = Math.max(0.35, 1 / Math.sqrt(n));
        this.enEfecto = true;
        if (md.bomba) { this.areaDano(u.team, u.x, u.y, 2.3, 230 * u.nivelCaos * chico, 'ambos', { factorTorre: 0.6, empuje: 0.8 }); this.ev('explosion', { x: u.x, y: u.y, area: 2.3, sub: 'polvora', team: u.team }); }
        this.enEfecto = false;
        if (md.escarcha) { this.areaDano(u.team, u.x, u.y, 2.6, 0, 'ambos', { congela: 1 + 1.4 * chico }); this.ev('helada', { x: u.x, y: u.y, area: 2.6, team: u.team }); }
        if (md.herencia && !u.clon) { const j = this.jug[u.quien ?? u.team], q = CARTAS[u.carta].costo / 2 / n; j.elixir = Math.min(ELIXIR_MAX, j.elixir + q); this.fx('herencia', u.x, u.y, u.team, { cant: Math.round(q * 10) / 10 }); }
      }
    }
    super.limpiarMuertos();
  }

  // ---------------------------------------------------------------- hechizos

  lanzarHechizo(team, id, nivel, x, y, quien = team) {
    const md = this.tiene(quien, id);
    this.tirarHechizo(team, id, nivel, x, y, quien, md);
    if (!md) return;
    if (md.includes('lluvia')) for (const s of [-1, 1]) this.tirarHechizo(team, id, nivel, clamp(x + s * 4.2, 0.6, W - 0.6), clamp(y + (team === 0 ? 1.4 : -1.4), 0.6, H - 0.6), quien, md);
    if (md.includes('eco')) this.ecos.push({ t: this.t + 1.6, team, id, nivel, x, y, quien, md });
  }

  tirarHechizo(team, id, nivel, x, y, quien, md) {
    super.lanzarHechizo(team, id, nivel, x, y, quien);
    const h = this.hechizos[this.hechizos.length - 1], ev = this.eventos[this.eventos.length - 1];
    h.md = md;
    if (md && md.includes('enorme')) { if (h.s.area) { h.s.area *= 1.6; ev.area = h.s.area; } if (h.s.ancho) h.s.ancho *= 1.7; }
  }

  actHechizos(dt) {
    const todos = this.hechizos, quedan = [];
    for (const h of todos) { this.hechizos = [h]; this.hActual = h; super.actHechizos(dt); quedan.push(...this.hechizos); }
    this.hActual = null;
    this.hechizos = quedan;
  }
}
