// Misiones del día, logros, tienda, regalo diario e historial de partidas. Todo se guarda en el perfil.

import { CARTAS, IDS, MAX_NIVEL } from './cartas.js';
import { perfil, guardar, abrirCofreYa, arenaActual } from './perfil.js';

// ---------------------------------------------------------------- fechas y azar del día

export function hoy(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function ayer() { const d = new Date(); d.setDate(d.getDate() - 1); return hoy(d); }
export function segundosAMañana() {
  const d = new Date(); const m = new Date(d); m.setHours(24, 0, 0, 0);
  return Math.max(1, Math.ceil((m - d) / 1000));
}
// azar repetible: el mismo día da las mismas misiones y ofertas
function azarDe(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- misiones del día

export const TIPOS_MISION = {
  victoria: { txt: (n) => `Ganá ${n} batalla${n > 1 ? 's' : ''}`, metas: [2, 3], oro: 45, emoji: '⚔️' },
  partida: { txt: (n) => `Jugá ${n} partidas`, metas: [3, 4], oro: 30, emoji: '🎮' },
  corona: { txt: (n) => `Tirá ${n} torres rivales`, metas: [4, 6], oro: 40, emoji: '👑' },
  carta: { txt: (n) => `Tirá ${n} cartas en batalla`, metas: [40, 60], oro: 30, emoji: '🃏' },
  elixir: { txt: (n) => `Gastá ${n} de elixir`, metas: [120, 180], oro: 35, emoji: '💧' },
  oleada: { txt: (n) => `Superá ${n} oleadas en Defensa`, metas: [6, 10], oro: 45, emoji: '🛡️' },
  tres: { txt: () => 'Ganá una batalla con 3 coronas', metas: [1], oro: 60, emoji: '🏆' },
  mejora: { txt: () => 'Mejorá una carta', metas: [1], oro: 35, emoji: '⬆️' },
  cofre: { txt: (n) => `Abrí ${n} cofres`, metas: [2, 3], oro: 30, emoji: '🧰' },
};
export const PREMIO_MISIONES = 'oro'; // cofre que se gana al cobrar las tres

export function misionesHoy() {
  const d = hoy();
  if (perfil.misiones && perfil.misiones.dia === d && Array.isArray(perfil.misiones.lista)) return perfil.misiones;
  const rnd = azarDe('misiones' + d);
  const tipos = Object.keys(TIPOS_MISION);
  const lista = [];
  while (lista.length < 3) {
    const t = tipos.splice(Math.floor(rnd() * tipos.length), 1)[0];
    const m = TIPOS_MISION[t];
    const meta = m.metas[Math.floor(rnd() * m.metas.length)];
    lista.push({ tipo: t, meta, prog: 0, oro: Math.round(m.oro * (meta / m.metas[0]) ** 0.5), cobrada: false });
  }
  perfil.misiones = { dia: d, lista, bonus: false };
  guardar();
  return perfil.misiones;
}

export function textoMision(m) { return TIPOS_MISION[m.tipo].txt(m.meta); }
export function emojiMision(m) { return TIPOS_MISION[m.tipo].emoji; }

// Anotar algo que pasó (suma a las misiones y a los totales de los logros)
export function anotar(tipo, n = 1) {
  if (!n) return;
  const ms = misionesHoy();
  for (const m of ms.lista) if (m.tipo === tipo && !m.cobrada) m.prog = Math.min(m.meta, m.prog + n);
  const c = perfil.contadores;
  c[tipo] = (c[tipo] || 0) + n;
  guardar();
}

export function cobrarMision(i) {
  const ms = misionesHoy();
  const m = ms.lista[i];
  if (!m || m.cobrada || m.prog < m.meta) return null;
  m.cobrada = true;
  perfil.oro += m.oro;
  guardar();
  return { oro: m.oro };
}

export function bonusListo() {
  const ms = misionesHoy();
  return !ms.bonus && ms.lista.every((m) => m.cobrada);
}
export function cobrarBonus() {
  if (!bonusListo()) return null;
  perfil.misiones.bonus = true;
  guardar();
  return abrirCofreYa(PREMIO_MISIONES);
}

// ---------------------------------------------------------------- logros

const maxNivel = () => Math.max(1, ...Object.values(perfil.cartas).map((c) => c.nivel || 1));
const cont = (k) => perfil.contadores[k] || 0;
export const LOGROS = [
  { id: 'victorias', nombre: 'Guerrero', emoji: '⚔️', txt: (n) => `Ganá ${n} batallas`, valor: () => perfil.stats.victorias, metas: [10, 50, 200], oro: [60, 200, 600] },
  { id: 'coronas', nombre: 'Rompetorres', emoji: '👑', txt: (n) => `Ganá ${n} coronas`, valor: () => perfil.stats.coronas, metas: [30, 150, 500], oro: [60, 200, 600] },
  { id: 'tres', nombre: 'Arrasador', emoji: '🏆', txt: (n) => `${n} victorias de 3 coronas`, valor: () => perfil.stats.tresCoronas, metas: [5, 25, 100], oro: [80, 250, 800] },
  { id: 'record', nombre: 'Leyenda', emoji: '🌟', txt: (n) => `Llegá a ${n} trofeos`, valor: () => perfil.record, metas: [400, 800, 1500], oro: [100, 300, 1000] },
  { id: 'coleccion', nombre: 'Coleccionista', emoji: '📚', txt: (n) => `Tené ${n} cartas`, valor: () => Object.keys(perfil.cartas).length, metas: [30, 45, IDS.length], oro: [80, 250, 800] },
  { id: 'nivel', nombre: 'Maestro', emoji: '⬆️', txt: (n) => `Subí una carta a nivel ${n}`, valor: maxNivel, metas: [4, 6, MAX_NIVEL], oro: [60, 250, 1000] },
  { id: 'defensa', nombre: 'Defensor', emoji: '🛡️', txt: (n) => `Superá ${n} oleadas seguidas`, valor: () => Math.max(perfil.defensa.solo, perfil.defensa.duo), metas: [10, 20, 30], oro: [80, 250, 800] },
  { id: 'cofres', nombre: 'Cazatesoros', emoji: '🧰', txt: (n) => `Abrí ${n} cofres`, valor: () => cont('cofres'), metas: [10, 50, 150], oro: [50, 150, 500] },
  { id: 'cartas', nombre: 'Estratega', emoji: '🃏', txt: (n) => `Tirá ${n} cartas en batalla`, valor: () => cont('carta'), metas: [150, 1000, 5000], oro: [50, 200, 600] },
  { id: 'amigos', nombre: 'Compinche', emoji: '🤝', txt: (n) => `Jugá ${n} partidas con amigos`, valor: () => cont('amigo'), metas: [1, 10, 50], oro: [50, 150, 500] },
];

export function estadoLogro(l) {
  const paso = Math.min(perfil.logros[l.id] || 0, l.metas.length);
  const valor = l.valor();
  const completo = paso >= l.metas.length;
  const meta = completo ? l.metas[l.metas.length - 1] : l.metas[paso];
  return { paso, valor, meta, completo, listo: !completo && valor >= meta, oro: completo ? 0 : l.oro[paso] };
}

export function cobrarLogro(id) {
  const l = LOGROS.find((x) => x.id === id);
  if (!l) return null;
  const e = estadoLogro(l);
  if (!e.listo) return null;
  perfil.logros[id] = e.paso + 1;
  perfil.oro += e.oro;
  guardar();
  return { oro: e.oro };
}

// Cuántas cosas hay para cobrar (para el globito de la pestaña)
export function pendientesMisiones() {
  const ms = misionesHoy();
  return ms.lista.filter((m) => !m.cobrada && m.prog >= m.meta).length + (bonusListo() ? 1 : 0) + LOGROS.filter((l) => estadoLogro(l).listo).length;
}

// ---------------------------------------------------------------- regalo diario (racha de 7 días)

export const REGALOS = [
  { oro: 40 },
  { cartas: 'comun', cant: 12 },
  { oro: 80 },
  { cofre: 'plata' },
  { oro: 140 },
  { cartas: 'especial', cant: 5 },
  { cofre: 'embrujado' },
];

export function estadoRegalo() {
  const r = perfil.racha;
  const d = hoy();
  const cobradoHoy = r.ultimo === d;
  // si ayer se cobró sigue la racha; si pasó más de un día, vuelve al día 1
  let dia = cobradoHoy ? r.dia : r.ultimo === ayer() ? (r.dia % 7) + 1 : 1;
  return { dia, cobradoHoy, listo: !cobradoHoy };
}

function cartaAlAzar(rareza, rnd = Math.random) {
  const arena = arenaActual().id;
  let lista = IDS.filter((id) => CARTAS[id].rareza === rareza && CARTAS[id].arena <= arena && (perfil.cartas[id]?.nivel || 1) < MAX_NIVEL);
  if (!lista.length) lista = IDS.filter((id) => CARTAS[id].arena <= arena);
  return lista[Math.floor(rnd() * lista.length)];
}

export function cobrarRegalo() {
  const e = estadoRegalo();
  if (!e.listo) return null;
  const premio = REGALOS[e.dia - 1];
  perfil.racha = { dia: e.dia, ultimo: hoy() };
  let res;
  if (premio.oro) { perfil.oro += premio.oro; res = { tipo: 'oro', oro: premio.oro, dia: e.dia }; }
  else if (premio.cofre) res = { tipo: 'cofre', cofre: abrirCofreYa(premio.cofre), dia: e.dia };
  else {
    const id = cartaAlAzar(premio.cartas);
    const nueva = !perfil.cartas[id];
    if (nueva) perfil.cartas[id] = { nivel: 1, cant: 0 };
    const { cant: antes, nivel } = perfil.cartas[id];
    perfil.cartas[id].cant += premio.cant;
    res = { tipo: 'cartas', id, cant: premio.cant, nueva, dia: e.dia, antes, nivel };
  }
  guardar();
  return res;
}

// ---------------------------------------------------------------- tienda

export const PRECIOS = { comun: { cant: 10, oro: 60 }, especial: { cant: 4, oro: 160 }, epica: { cant: 1, oro: 400 } };
export const COFRES_TIENDA = [
  { tipo: 'madera', oro: 50 },
  { tipo: 'plata', oro: 130 },
  { tipo: 'oro', oro: 360 },
  { tipo: 'embrujado', oro: 750 },
  { tipo: 'sol', oro: 1600 },
];

export function ofertasHoy() {
  const d = hoy();
  if (!perfil.tienda || perfil.tienda.dia !== d) perfil.tienda = { dia: d, compradas: [] };
  const rnd = azarDe('tienda' + d + ':' + arenaActual().id);
  const usadas = new Set();
  const lista = [];
  for (const rareza of ['comun', 'comun', 'comun', 'especial', 'especial', 'epica']) {
    let id = null;
    for (let k = 0; k < 12 && (!id || usadas.has(id)); k++) id = cartaAlAzar(rareza, rnd);
    if (!id || usadas.has(id)) continue;
    usadas.add(id);
    const r = PRECIOS[CARTAS[id].rareza];
    lista.push({ id, cant: r.cant, oro: r.oro, comprada: perfil.tienda.compradas.includes(id) });
  }
  return lista;
}

export function comprarOferta(id) {
  const o = ofertasHoy().find((x) => x.id === id);
  if (!o || o.comprada) return 'no';
  if (perfil.oro < o.oro) return 'oro';
  perfil.oro -= o.oro;
  const nueva = !perfil.cartas[id];
  if (nueva) perfil.cartas[id] = { nivel: 1, cant: 0 };
  const { cant: antes, nivel } = perfil.cartas[id];
  perfil.cartas[id].cant += o.cant;
  perfil.tienda.compradas.push(id);
  perfil.contadores.compras = (perfil.contadores.compras || 0) + 1;
  guardar();
  return { ...o, nueva, antes, nivel };
}

export function comprarCofre(tipo) {
  const c = COFRES_TIENDA.find((x) => x.tipo === tipo);
  if (!c) return 'no';
  if (perfil.oro < c.oro) return 'oro';
  perfil.oro -= c.oro;
  perfil.contadores.compras = (perfil.contadores.compras || 0) + 1;
  return abrirCofreYa(tipo);
}

export function hayRegaloTienda() { return estadoRegalo().listo; }

// ---------------------------------------------------------------- historial

// modo: 'ia' | 'amigo' | 'defensa' | 'defensa-duo'
export function anotarPartida(h) {
  perfil.historial.unshift({ t: Date.now(), ...h });
  perfil.historial.length = Math.min(perfil.historial.length, 15);
  guardar();
}
