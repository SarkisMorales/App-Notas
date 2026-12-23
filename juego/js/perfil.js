// Progresión del jugador: trofeos, arenas, oro, cartas, niveles y cofres. Se guarda en el celular.

import { CARTAS, IDS, MAX_NIVEL, ZOMBIS, MAZO_ZOMBI } from './cartas.js';

const CLAVE = 'fortines-perfil-v1';
export const MAZO_INICIAL = ['escudero', 'honderos', 'ratas', 'gauchos', 'torreta', 'abejas', 'chispas', 'meteorito'];

export const ARENAS = [
  { id: 0, nombre: 'Pampa Verde', desde: 0, paleta: 'pampa' },
  { id: 1, nombre: 'Quebrada Roja', desde: 150, paleta: 'quebrada' },
  { id: 2, nombre: 'Glaciar Austral', desde: 400, paleta: 'glaciar' },
];

export const CARTAS_POR_NIVEL = [0, 2, 4, 10, 20, 50, 100, 200, 400];
export const ORO_POR_NIVEL = [0, 5, 20, 50, 150, 400, 1000, 2000, 4000];

export const TIPOS_COFRE = {
  madera: { nombre: 'Cofre de madera', seg: 15, oro: [25, 45], cartas: 6, tipos: 2 },
  plata: { nombre: 'Cofre de plata', seg: 60, oro: [60, 100], cartas: 16, tipos: 3 },
  oro: { nombre: 'Cofre de oro', seg: 180, oro: [160, 260], cartas: 40, tipos: 4 },
  // los dos de lujo: aseguran rarezas (asegura), y el del Sol además puede traer cartas de la arena que viene
  embrujado: { nombre: 'Cofre de la Salamanca', seg: 300, oro: [260, 400], cartas: 72, tipos: 5, asegura: { epica: 1, especial: 2 } },
  sol: { nombre: 'Cofre del Sol', seg: 600, oro: [500, 800], cartas: 150, tipos: 7, asegura: { epica: 2, especial: 2 }, adelanta: true },
};
const CICLO_COFRES = ['madera', 'madera', 'plata', 'madera', 'plata', 'madera', 'madera', 'oro', 'plata', 'madera', 'madera', 'plata', 'madera', 'embrujado', 'madera', 'plata', 'madera', 'oro', 'madera', 'plata'];

const NOMBRES_RIVAL = ['Toro Bravo', 'La Morocha', 'Chacarero', 'Pampero', 'Cacique', 'El Rayo', 'Tucu', 'La Flaca', 'Malevo', 'Puma', 'Quirquincho', 'Gaucha Brava', 'El Chino', 'Ñandú', 'Torito', 'La Tana', 'Cóndor', 'Yaguareté'];

function base() {
  const iniciales = IDS.filter((id) => CARTAS[id].arena === 0);
  const cartas = {};
  for (const id of iniciales) cartas[id] = { nivel: 1, cant: 0 };
  const mazo = [...MAZO_INICIAL];
  return {
    nombre: 'Vos',
    trofeos: 0,
    record: 0,
    oro: 100,
    cartas,
    mazo,
    mazos: [mazo, [...MAZO_INICIAL], [...MAZO_INICIAL]], // tres mazos guardados; "mazo" es siempre el que está en uso
    mazoActivo: 0,
    historial: [], // últimas partidas (lo más nuevo primero)
    contadores: {}, // totales para los logros: cofres abiertos, cartas tiradas, mejoras, amistosas...
    misiones: null, // misiones del día (progreso.js)
    logros: {}, // escalón de cada logro ya cobrado
    tienda: null, // ofertas compradas hoy
    racha: { dia: 0, ultimo: '' }, // regalo diario: día de la racha (1 a 7) y fecha del último cobrado
    cofres: [null, null, null, null],
    cicloCofre: 0,
    stats: { victorias: 0, derrotas: 0, empates: 0, coronas: 0, tresCoronas: 0 },
    nuevas: [],
    tutorial: true,
    defensa: { solo: 0, duo: 0, ganadas: 0 }, // mejor oleada superada en el modo Defensa y veces que se ganó
    mapa: 'arena', // 'arena' (el de tus trofeos) o 'villa' (mapa exclusivo con lluvia)
    mazoZombi: [...MAZO_ZOMBI], // las 8 cartas que usás cuando sos zombi
    rolZombi: 'zombi', // en el modo Zombis: 'zombi' o 'humano'
  };
}

export let perfil = cargar();

function cargar() {
  try {
    const p = JSON.parse(localStorage.getItem(CLAVE));
    if (p && p.cartas && p.mazo) {
      if (!Array.isArray(p.mazos)) p.mazos = null; // perfil de antes de los 3 mazos: se arma con su mazo
      return reparar({ ...base(), ...p });
    }
  } catch (e) { /* perfil nuevo */ }
  return base();
}

// Mazo de 8 cartas válidas (que tengas) y sin repetir
function arreglarMazo(p, lista) {
  const mazo = [];
  for (const id of Array.isArray(lista) ? lista : []) if (p.cartas[id] && !mazo.includes(id) && mazo.length < 8) mazo.push(id);
  for (const id of [...MAZO_INICIAL, ...IDS]) if (mazo.length < 8 && p.cartas[id] && !mazo.includes(id)) mazo.push(id);
  return mazo;
}

// Pasar a otro de los tres mazos guardados
export function cambiarMazo(i) {
  if (![0, 1, 2].includes(i)) return;
  perfil.mazoActivo = i;
  perfil.mazo = perfil.mazos[i];
  guardar();
}

// Un perfil viejo o roto no tiene que trabar el juego: mazo de 8 cartas válidas y sin repetir, cofres en su lugar.
function reparar(p) {
  const b = base();
  p.stats = { ...b.stats, ...(p.stats || {}) };
  for (const id of Object.keys(p.cartas)) if (!IDS.includes(id)) delete p.cartas[id];
  const sumadas = [];
  for (const id of Object.keys(b.cartas)) if (!p.cartas[id]) { p.cartas[id] = { nivel: 1, cant: 0 }; sumadas.push(id); }
  if (!Array.isArray(p.mazos) || p.mazos.length !== 3) {
    const viejo = Array.isArray(p.mazo) ? p.mazo : b.mazo;
    p.mazos = [viejo, [...viejo], [...viejo]];
  }
  p.mazos = p.mazos.map((m) => arreglarMazo(p, m));
  p.mazoActivo = [0, 1, 2].includes(p.mazoActivo) ? p.mazoActivo : 0;
  p.mazo = p.mazos[p.mazoActivo];
  p.historial = Array.isArray(p.historial) ? p.historial.filter((h) => h && typeof h === 'object').slice(0, 15) : [];
  p.contadores = p.contadores && typeof p.contadores === 'object' ? p.contadores : {};
  p.logros = p.logros && typeof p.logros === 'object' ? p.logros : {};
  p.racha = p.racha && typeof p.racha === 'object' ? { dia: Math.max(0, Math.min(7, +p.racha.dia || 0)), ultimo: String(p.racha.ultimo || '') } : { dia: 0, ultimo: '' };
  const cofres = Array.isArray(p.cofres) ? p.cofres.slice(0, 4) : [];
  while (cofres.length < 4) cofres.push(null);
  p.cofres = cofres.map((c) => (c && TIPOS_COFRE[c.tipo] ? c : null));
  // cartas nuevas de una actualización: aparecen marcadas como nuevas (solo en perfiles que ya jugaban)
  if (p.historial.length || p.trofeos) for (const id of sumadas) if (!(p.nuevas || []).includes(id)) (p.nuevas = p.nuevas || []).push(id);
  p.nuevas = (p.nuevas || []).filter((id) => IDS.includes(id));
  const d = p.defensa && typeof p.defensa === 'object' ? p.defensa : {};
  p.defensa = { solo: Math.max(0, Math.floor(+d.solo) || 0), duo: Math.max(0, Math.floor(+d.duo) || 0), ganadas: Math.max(0, Math.floor(+d.ganadas) || 0) };
  for (const k of ['trofeos', 'record', 'oro']) p[k] = Math.max(0, Math.floor(+p[k]) || 0);
  if (p.mapa !== 'villa') p.mapa = 'arena';
  const mz = Array.isArray(p.mazoZombi) ? p.mazoZombi.filter((id, i, l) => ZOMBIS.includes(id) && l.indexOf(id) === i) : [];
  p.mazoZombi = mz.length === 8 ? mz : [...MAZO_ZOMBI];
  if (p.rolZombi !== 'humano') p.rolZombi = 'zombi';
  return p;
}

export function guardar() {
  if (Array.isArray(perfil.mazos)) perfil.mazos[perfil.mazoActivo] = perfil.mazo; // por si alguien cambió el mazo entero
  try { localStorage.setItem(CLAVE, JSON.stringify(perfil)); } catch (e) { /* sin espacio */ }
}

export function reiniciarPerfil() {
  perfil = base();
  guardar();
  return perfil;
}

// Mapa de las batallas: el de tu arena o la Villa (se elige en el menú de batalla)
export const VILLA = { id: -1, nombre: 'La Villa', paleta: 'villa' };
export function paletaElegida() {
  return perfil.mapa === 'villa' ? 'villa' : arenaActual().paleta;
}

export function arenaActual(trofeos = perfil.trofeos) {
  let a = ARENAS[0];
  for (const x of ARENAS) if (trofeos >= x.desde) a = x;
  return a;
}

export function siguienteArena() {
  const a = arenaActual();
  return ARENAS[a.id + 1] || null;
}

export function desbloquearPorArena() {
  const a = arenaActual();
  const nuevas = [];
  for (const id of IDS) {
    if (CARTAS[id].arena <= a.id && !perfil.cartas[id]) {
      perfil.cartas[id] = { nivel: 1, cant: 0 };
      nuevas.push(id);
    }
  }
  if (nuevas.length) perfil.nuevas = [...new Set([...(perfil.nuevas || []), ...nuevas])];
  return nuevas;
}

export function nivelesMazo() {
  const n = {};
  for (const id of perfil.mazo) n[id] = perfil.cartas[id]?.nivel || 1;
  return n;
}

export function puedeMejorar(id) {
  const c = perfil.cartas[id];
  if (!c || c.nivel >= MAX_NIVEL) return false;
  return c.cant >= CARTAS_POR_NIVEL[c.nivel] && perfil.oro >= ORO_POR_NIVEL[c.nivel];
}

export function mejorar(id) {
  if (!puedeMejorar(id)) return false;
  const c = perfil.cartas[id];
  c.cant -= CARTAS_POR_NIVEL[c.nivel];
  perfil.oro -= ORO_POR_NIVEL[c.nivel];
  c.nivel++;
  perfil.contadores.mejoras = (perfil.contadores.mejoras || 0) + 1;
  guardar();
  return true;
}

// ---------------------------------------------------------------- rival

export function armarRival(rng = Math.random) {
  const arena = arenaActual();
  const disponibles = IDS.filter((id) => CARTAS[id].arena <= arena.id);
  // siempre con un hechizo, algo antiaéreo y algo que ataque torres
  const elegir = (lista) => lista[Math.floor(rng() * lista.length)];
  const mazo = new Set();
  const hechizos = disponibles.filter((id) => CARTAS[id].tipo === 'hechizo' && CARTAS[id].stats.dano);
  mazo.add(elegir(hechizos));
  const ataque = disponibles.filter((id) => CARTAS[id].rol.includes('ataque') || CARTAS[id].rol.includes('tanque'));
  if (ataque.length && rng() < 0.85) mazo.add(elegir(ataque));
  const aereo = disponibles.filter((id) => CARTAS[id].stats.objetivos === 'ambos' && CARTAS[id].tipo === 'tropa');
  mazo.add(elegir(aereo));
  const resto = disponibles.filter((id) => !mazo.has(id));
  while (mazo.size < 8 && resto.length) mazo.add(resto.splice(Math.floor(rng() * resto.length), 1)[0]);
  const mios = Object.values(nivelesMazo());
  const prom = mios.reduce((a, b) => a + b, 0) / mios.length;
  const porTrofeos = 1 + Math.floor(perfil.trofeos / 180);
  const nivel = Math.max(1, Math.min(MAX_NIVEL, Math.round(Math.min(porTrofeos, prom + 0.5) + (rng() < 0.3 ? -1 : 0))));
  const niveles = {};
  for (const id of mazo) niveles[id] = nivel;
  const trofeos = Math.max(0, perfil.trofeos + Math.round((rng() - 0.5) * 60));
  const habilidad = Math.min(0.9, 0.38 + perfil.trofeos / 1200 + rng() * 0.1);
  return { nombre: elegir(NOMBRES_RIVAL), mazo: [...mazo], niveles, trofeos, nivel, habilidad };
}

// ---------------------------------------------------------------- resultado y cofres

export function registrarResultado(ganador, coronas) {
  const r = { trofeos: 0, oro: 0, cofre: null, arenaNueva: null, cartasNuevas: [] };
  const arenaAntes = arenaActual();
  perfil.stats.coronas += coronas[0];
  if (ganador === 0) {
    perfil.stats.victorias++;
    if (coronas[0] === 3) perfil.stats.tresCoronas++;
    r.trofeos = 28 + Math.floor(Math.random() * 5);
    r.oro = 12 + coronas[0] * 4 + Math.floor(Math.random() * 6);
    const libre = perfil.cofres.findIndex((c) => !c);
    if (libre >= 0) {
      const tipo = CICLO_COFRES[perfil.cicloCofre % CICLO_COFRES.length];
      perfil.cicloCofre++;
      perfil.cofres[libre] = { tipo, estado: 'cerrado', fin: 0, arena: arenaActual().id };
      r.cofre = { tipo, slot: libre };
    }
  } else if (ganador === 1) {
    perfil.stats.derrotas++;
    r.trofeos = -Math.min(perfil.trofeos - arenaActual().desde, 17 + Math.floor(Math.random() * 5));
  } else {
    perfil.stats.empates++;
  }
  perfil.trofeos = Math.max(0, perfil.trofeos + r.trofeos);
  perfil.record = Math.max(perfil.record, perfil.trofeos);
  perfil.oro += r.oro;
  const arenaDespues = arenaActual();
  if (arenaDespues.id > arenaAntes.id) {
    r.arenaNueva = arenaDespues;
    r.cartasNuevas = desbloquearPorArena();
  }
  guardar();
  return r;
}

export function abriendoAlguno() {
  return perfil.cofres.some((c) => c && c.estado === 'abriendo' && c.fin > Date.now());
}

export function estadoCofre(c) {
  if (!c) return null;
  if (c.estado === 'abriendo' && Date.now() >= c.fin) c.estado = 'listo';
  return c.estado;
}

export function empezarCofre(slot) {
  const c = perfil.cofres[slot];
  if (!c || c.estado !== 'cerrado' || abriendoAlguno()) return false;
  c.estado = 'abriendo';
  c.fin = Date.now() + TIPOS_COFRE[c.tipo].seg * 1000;
  guardar();
  return true;
}

export function abrirCofre(slot) {
  const c = perfil.cofres[slot];
  if (!c || estadoCofre(c) !== 'listo') return null;
  perfil.cofres[slot] = null;
  return premiosCofre(c.tipo, c.arena ?? 0);
}

// Un cofre que se abre en el momento (comprado en la tienda o premio de misiones y regalos)
export function abrirCofreYa(tipo) {
  if (!TIPOS_COFRE[tipo]) return null;
  return premiosCofre(tipo, arenaActual().id);
}

function premiosCofre(tipo, arena) {
  const t = TIPOS_COFRE[tipo];
  const arenaId = Math.max(arena, 0);
  const oro = Math.round((t.oro[0] + Math.random() * (t.oro[1] - t.oro[0])) * (1 + arenaId * 0.25));
  const disponibles = IDS.filter((id) => CARTAS[id].arena <= arenaActual().id + (t.adelanta ? 1 : 0));
  const elegidas = [];
  const pool = [...disponibles];
  const sacar = (l) => { const id = l[Math.floor(Math.random() * l.length)]; elegidas.push(id); pool.splice(pool.indexOf(id), 1); };
  for (const [rareza, n] of Object.entries(t.asegura || {})) {
    for (let i = 0; i < n; i++) { const l = pool.filter((id) => CARTAS[id].rareza === rareza); if (l.length) sacar(l); }
  }
  while (elegidas.length < t.tipos && pool.length) sacar(pool);
  // repartir la cantidad (las épicas valen más: salen menos)
  const total = Math.round(t.cartas * (1 + arenaId * 0.3));
  const pesos = elegidas.map((id) => (CARTAS[id].rareza === 'epica' ? 0.25 : CARTAS[id].rareza === 'especial' ? 0.6 : 1));
  const suma = pesos.reduce((a, b) => a + b, 0);
  const premios = elegidas.map((id, i) => ({ id, cant: Math.max(1, Math.round((total * pesos[i]) / suma)) }));
  for (const p of premios) {
    if (!perfil.cartas[p.id]) { perfil.cartas[p.id] = { nivel: 1, cant: 0 }; p.nueva = true; }
    p.antes = perfil.cartas[p.id].cant; p.nivel = perfil.cartas[p.id].nivel; // para la barra que se llena al mostrarla
    perfil.cartas[p.id].cant += p.cant;
  }
  perfil.oro += oro;
  perfil.contadores.cofres = (perfil.contadores.cofres || 0) + 1;
  guardar();
  return { tipo, oro, premios };
}

export function segundosRestantes(c) {
  return Math.max(0, Math.ceil((c.fin - Date.now()) / 1000));
}

export function textoTiempo(seg) {
  if (seg >= 3600) return `${Math.floor(seg / 3600)}h ${Math.floor((seg % 3600) / 60)}m`;
  if (seg >= 60) return seg % 60 ? `${Math.floor(seg / 60)}m ${seg % 60}s` : `${seg / 60} min`;
  return `${seg}s`;
}

export function elixirPromedio(mazo = perfil.mazo) {
  return (mazo.reduce((a, id) => a + CARTAS[id].costo, 0) / mazo.length).toFixed(1);
}

// Fin de una partida de Defensa: récord y un poco de oro por cada oleada superada.
// Si se superan todas las oleadas: un premio enorme y todas las cartas desbloqueadas.
export const ORO_POR_OLEADA = 3;
export const ORO_MAX_DEFENSA = 60;
export const PREMIO_DEFENSA = { trofeos: 300, oro: 2500 };
export function registrarDefensa(superadas, duo, gano = false) {
  const clave = duo ? 'duo' : 'solo';
  const antes = perfil.defensa[clave];
  const record = superadas > antes;
  if (record) perfil.defensa[clave] = superadas;
  const r = { oro: Math.min(ORO_MAX_DEFENSA, superadas * ORO_POR_OLEADA), trofeos: 0, record, antes, mejor: perfil.defensa[clave], gano, cartasNuevas: [], arenaNueva: null };
  if (gano) {
    const arenaAntes = arenaActual();
    perfil.defensa.ganadas = (perfil.defensa.ganadas || 0) + 1;
    r.trofeos = PREMIO_DEFENSA.trofeos;
    r.oro += PREMIO_DEFENSA.oro;
    perfil.trofeos += r.trofeos;
    perfil.record = Math.max(perfil.record, perfil.trofeos);
    if (arenaActual().id > arenaAntes.id) r.arenaNueva = arenaActual();
    r.cartasNuevas = desbloquearTodas();
  }
  perfil.oro += r.oro;
  guardar();
  return r;
}

// Todas las cartas que falten pasan a la colección (a nivel 1)
export function desbloquearTodas() {
  const nuevas = [];
  for (const id of IDS) {
    if (perfil.cartas[id]) continue;
    perfil.cartas[id] = { nivel: 1, cant: 0 };
    nuevas.push(id);
  }
  if (nuevas.length) perfil.nuevas = [...new Set([...(perfil.nuevas || []), ...nuevas])];
  return nuevas;
}
