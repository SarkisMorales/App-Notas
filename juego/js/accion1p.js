// Primera persona: lo que hace que manejar un personaje sea otra cosa. Especiales, golpes críticos, rachas,
// cosas para agarrar y camas elásticas. Son reglas (no dibuja nada): las usa el motor cuando hay un personaje manejado a mano.
//
// Con un amigo, el invitado corre en su celular solo lo que lo mueve a él (b.espejo); el daño lo hace siempre el anfitrión.

import { W, H, RIO_A, RIO_B, PUENTES, ELIXIR_MAX } from './config.js';
import { multNivel } from './cartas.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ================================================================ el especial de cada personaje

// cd: segundos de espera. d: lo que hace, para mostrarlo.
export const TIPOS_ESP = {
  torbellino: { cd: 10, d: 'Girás pegándole a todo lo que tenés alrededor' },
  salto: { cd: 9, d: 'Saltás adonde mirás y aplastás al caer' },
  embate: { cd: 8, d: 'Salís disparado y te llevás puesto a todos' },
  rafaga: { cd: 10, d: 'Ocho tiros seguidos' },
  bomba: { cd: 11, d: 'Un tiro enorme que explota donde apuntás' },
  helar: { cd: 13, d: 'Congela a todos los que tenés cerca' },
  curar: { cd: 14, d: 'Te curás vos y a los tuyos de cerca' },
  escudo: { cd: 13, d: 'Escudo, y los tiros rebotan' },
  humo: { cd: 11, d: 'No te ven, y el próximo golpe pega x2,5' },
  refuerzo: { cd: 17, d: 'Llegan refuerzos que pelean con vos' },
  gancho: { cd: 8, d: 'Traés al que apuntás (si es muy pesado, vas vos)' },
  iman: { cd: 11, d: 'Atrae a todos los de alrededor' },
  grito: { cd: 13, d: 'Deja duros del susto a los de cerca' },
  rayo: { cd: 10, d: 'Cae un rayo donde apuntás' },
  furia: { cd: 13, d: 'Cinco segundos corriendo y pegando a mil' },
};

// carta: [tipo, nombre, dibujito, dato extra]
const E = {
  escudero: ['torbellino', 'Trompo', '🌪️'], honderos: ['rafaga', 'Lluvia de piedras', '🪨'], ratas: ['humo', 'Bomba de humo', '💨'], gauchos: ['torbellino', 'Revoleo', '🌪️'],
  abejas: ['furia', 'Enjambre furioso', '🐝'], carpincho: ['salto', 'Carpinchazo', '🦫'], buho: ['bomba', 'Bola de fuego', '🔥', 'fuego'], hechicera: ['helar', 'Nevada', '❄️'],
  mole: ['salto', 'Terremoto', '💥'], pomberitos: ['embate', 'Estampida', '⚡'], tatu: ['bomba', 'Petardo gigante', '🧨', 'petardo'], condor: ['embate', 'Picada', '🦅'],
  yaguarete: ['embate', 'Zarpazo', '🐆'], granadero: ['embate', 'Carga final', '🐎'], hormiga: ['refuerzo', 'Hormiguero', '🐜', ['hormiga', 3]], globo: ['bomba', 'Bombardeo', '💣', 'bomba'],
  nandu: ['furia', 'Pique', '🏃'], tucan: ['rafaga', 'Semillazo', '🌱'], murcielagos: ['humo', 'Nube negra', '🦇'], cerbatanera: ['rafaga', 'Ráfaga de dardos', '🎯'],
  llama: ['bomba', 'Gargajo', '💦', 'escupida'], vizcachas: ['salto', 'Madriguera', '🕳️'], boleador: ['gancho', 'Enlazada', '🪢'], yarara: ['gancho', 'Abrazo', '🐍'],
  mula: ['furia', 'A los pedos', '💨'], sapo: ['salto', 'Gran salto', '🐸'], payador: ['curar', 'Chacarera', '🎸'], yacare: ['gancho', 'Tarascón', '🐊'],
  luzMala: ['rayo', 'Mal de ojo', '⚡'], trochita: ['embate', 'A todo vapor', '🚂'], fogonero: ['torbellino', 'Paleada', '🌪️'], curandera: ['curar', 'Yuyo bendito', '🌿'],
  gliptodonte: ['escudo', 'Caparazón', '🛡️'], lobizon: ['furia', 'Luna llena', '🌕'], pampero: ['embate', 'Ventarrón', '🌬️'], fisura: ['grito', 'Rescatate', '📢'],
  tanque: ['bomba', 'Cañonazo', '💥', 'obus'], helicoptero: ['rafaga', 'Barrido', '🔫'], patrullero: ['refuerzo', 'Pedir refuerzos', '🚨', ['milico', 2]], milico: ['rafaga', 'A mansalva', '🔫'],
  motochorros: ['furia', 'Willy', '🏍️'], bondi: ['embate', 'Sin frenos', '🚌'], hincha: ['furia', 'Aguante', '📣'], abuela: ['curar', 'Caldito', '🍲'],
  parrillero: ['bomba', 'Achura voladora', '🥩', 'brasa'], arquero: ['escudo', 'Arco cerrado', '🧤'], chatarrero: ['iman', 'Imán', '🧲'], pombero: ['grito', 'Susto', '👹'],
  caminantes: ['refuerzo', 'La horda', '🧟', ['caminantes', 2]], corredor: ['furia', 'Rabia', '😡'], perrosZ: ['embate', 'A la yugular', '🐕'], cuervosZ: ['humo', 'Bandada', '🐦'],
  escupidor: ['rafaga', 'Vómito', '🤮'], hinchado: ['bomba', 'Eructo', '🤢', 'acido'], blindado: ['escudo', 'Casco puesto', '⛑️'], gigante: ['salto', 'Aplastar', '🦶'],
  nigromante: ['refuerzo', 'Levantar muertos', '⚰️', ['caminantes', 2]], enterrados: ['gancho', 'Manos de tumba', '🖐️'], jinete: ['embate', 'Cabalgata', '🐴'], vampiro: ['humo', 'Niebla', '🧛'],
  llorona: ['grito', 'Lamento', '😭'], abominacion: ['torbellino', 'Desgarro', '🌪️'], torre: ['bomba', 'Cañonazo del rey', '💥', 'bala'],
};
export const ESPECIALES = Object.fromEntries(Object.entries(E).map(([id, [tipo, n, i, dato]]) => [id, { tipo, n, i, dato, cd: id === 'torre' ? 12 : TIPOS_ESP[tipo].cd, d: TIPOS_ESP[tipo].d }]));
const COMUN = { tipo: 'furia', n: 'Furia', i: '😤', cd: 13, d: TIPOS_ESP.furia.d };
export const especialDe = (u) => ESPECIALES[u.clase === 'torre' ? 'torre' : u.carta] || COMUN;

// Cuánto falta para el especial, de 1 (recién usado) a 0 (listo)
export const faltaEspecial = (b, u) => clamp(((u.espListo ?? 0) - b.t) / (u.espCd || 10), 0, 1);

// Con qué fuerza pega el especial: según lo que pega el personaje por segundo, sin extremos
function potencia(u) {
  const m = multNivel(u.nivel || 1) * (u.hk ? u.hk.dano : 1);
  return u.clase === 'torre' ? 130 : clamp(u.dano / u.cadencia, 80 * m, 190 * m);
}

export const heroeDe = (b, team) => b.ents.find((e) => e.ctrl && e.viva && e.team === team);

// ritmo de golpes y velocidad del que se maneja a mano (mate, furia)
export const cadHeroe = (b, u) => Math.max(0.45, (b.t < (u.furiaHasta || 0) ? 0.55 : 1) * (b.t < (u.mateHasta || 0) ? 0.75 : 1));
export const velHeroe = (b, u) => Math.min(1.6, (b.t < (u.furiaHasta || 0) ? 1.35 : 1) * (b.t < (u.mateHasta || 0) ? 1.3 : 1));

const areaMia = (b, u, x, y, area, dano, op = {}) => {
  b.porHeroe = 1 + u.team;
  b.areaDano(u.team, x, y, area, dano, op.tierra ? 'tierra' : 'ambos', { factorTorre: 0.45, ...op });
  b.porHeroe = 0;
};

export function usarEspecial(b, u, deRed = false) {
  const c = u && u.ctrl;
  if (!c || b.fase === 'fin' || b.eligiendo || u.desplegando > 0 || c.imp || c.torb || c.raf || (u.lentoT > 0 && u.lentoF === 0)) return false;
  if (b.t < (u.espListo ?? 0) - (deRed ? 0.8 : 0)) return false;
  const e = especialDe(u), md = u.md || {};
  u.espCd = e.cd * (md.sinrespiro ? 0.4 : 1);
  u.espListo = b.t + u.espCd;
  b.espLibre[u.team] = b.t + Math.min(u.espCd, 7); // cambiar de personaje no lo recarga
  b.ev('especial', { team: u.team, x: u.x, y: u.y, id: u.id, carta: u.clase === 'torre' ? 'torre' : u.carta, sub: e.tipo, ang: c.ang, heroe: true });
  if (u.oculto && e.tipo !== 'humo') { u.oculto = false; u.humoHasta = 0; }
  hacer(b, u, e);
  if (md.repetido) c.otra = { t: b.t + 1.1, e };
  return true;
}

// Empujón: por un rato va solo para un lado (salto, embestida, cama elástica)
function impulso(u, tipo, ang, dist, dur, alto = 0) {
  u.ctrl.imp = { tipo, t: 0, dur, dx: Math.cos(ang), dy: Math.sin(ang), vel: dist / dur, alto, tocados: new Set() };
  u.ctrl.esquivando = 0; u.recorrido = 0; u.cargando = false;
}

function hacer(b, u, e) {
  const c = u.ctrl, P = potencia(u), t = b.t, real = !b.espejo;
  switch (e.tipo) {
    case 'torbellino': c.torb = { hasta: t + 1.5, sig: t + 0.08 }; break;
    case 'salto': impulso(u, 'salto', c.ang, clamp(c.dist, 2.5, 6.5), 0.62, 2.1); break;
    case 'embate': impulso(u, 'embate', c.ang, 6.2, 0.42); break;
    case 'rafaga': c.raf = { n: 8, sig: t }; break;
    case 'furia': u.furiaHasta = t + 5; break;
    case 'humo': u.oculto = true; u.humoHasta = t + 3.8; u.golpeX = 2.5; break;
    case 'escudo': u.reflejoHasta = t + 4.5; if (real) { u.escudo = Math.max(u.escudo || 0, Math.round(u.hpMax * 0.45)); u.escudoMax = Math.max(u.escudoMax || 0, u.escudo); } break;
    case 'curar': {
      u.mateHasta = Math.max(u.mateHasta || 0, t + 4);
      if (!real) break;
      for (const o of b.ents) {
        if (!o.viva || o.team !== u.team || o.clon || o.clase === 'edificio' || Math.hypot(o.x - u.x, o.y - u.y) - o.r > 4.5) continue;
        o.hp = Math.min(o.hpMax, o.hp + (o === u ? o.hpMax * 0.5 : o.clase === 'torre' ? 130 : o.hpMax * 0.35));
      }
      b.ev('cura', { team: u.team, x: u.x, y: u.y, area: 4.5 });
      break;
    }
    case 'bomba': if (real) tirar(b, u, { visual: e.dato, dano: P * 2.6, area: 2.6, alc: u.clase === 'torre' ? 15 : 11, vel: 11, gran: true }); break;
    case 'helar': if (real) { areaMia(b, u, u.x, u.y, 3.7, P * 1.1, { congela: 1.7 }); b.ev('helada', { team: u.team, x: u.x, y: u.y, area: 3.7 }); } break;
    case 'grito': if (real) { areaMia(b, u, u.x, u.y, 4.2, P * 1.1, { aturde: 1.4, empuje: 1 }); b.ev('grito', { team: u.team, x: u.x, y: u.y, area: 4.2, carta: u.carta }); } break;
    case 'rayo': {
      if (!real) break;
      const p = punto(b, u, 10);
      areaMia(b, u, p.x, p.y, 2.3, P * 2.6, { aturde: 0.7 }); b.ev('rayo', { team: u.team, x: p.x, y: p.y, area: 2.3 });
      break;
    }
    case 'refuerzo': {
      if (!real) break;
      const [carta, n] = e.dato;
      if (!u.banda) u.banda = b.sigId++;
      for (let i = 0; i < n; i++) {
        const a = c.ang + (i - (n - 1) / 2) * 1.5, m = b.crearUnidad(u.team, carta, u.nivel, clamp(u.x + Math.cos(a) * (u.r + 1), 0.4, W - 0.4), clamp(u.y + Math.sin(a) * (u.r + 1), 0.4, H - 0.4), i * 0.1);
        m.quien = u.quien; m.banda = u.banda; m.md = null; m.modN = 0;
        if (!m.aereo && !m.cruzaRio) b.salirDelRio(m);
      }
      b.ev('bajan1p', { team: u.team, x: u.x, y: u.y });
      break;
    }
    case 'gancho': {
      const o = b.blancoMira(u, 9);
      if (!o) { u.espListo = t + 1.2; if (real) b.ev('gancho', { team: u.team, x: u.x, y: u.y, tx: u.x + Math.cos(c.ang) * 8, ty: u.y + Math.sin(c.ang) * 8, falla: 1 }); break; }
      const D = Math.hypot(o.x - u.x, o.y - u.y);
      if (o.clase !== 'tropa' || o.masa >= 14) impulso(u, 'enganche', Math.atan2(o.y - u.y, o.x - u.x), Math.max(0.2, D - o.r - u.r - 0.25), clamp(D * 0.05, 0.12, 0.45), 0.5);
      else if (real) { b.jalones.push({ de: u, a: o, t: 0.4 }); b.porHeroe = 1 + u.team; b.danar(o, P * 1.3, u.team); b.porHeroe = 0; if (o.viva) b.aplicarEfecto(o, 0, 1, 'aturde'); }
      if (real) b.ev('gancho', { team: u.team, x: u.x, y: u.y, tx: o.x, ty: o.y });
      break;
    }
    case 'iman': {
      if (!real) break;
      for (const o of b.ents) if (o.viva && o.team !== u.team && o.clase === 'tropa' && Math.hypot(o.x - u.x, o.y - u.y) - o.r < 5.5) { b.jalones.push({ de: u, a: o, t: 0.45 }); b.aplicarEfecto(o, 0, 0.7, 'aturde'); }
      areaMia(b, u, u.x, u.y, 5.5, P * 1.1);
      b.ev('iman', { team: u.team, x: u.x, y: u.y, area: 5.5 });
      break;
    }
  }
}

// adónde apunta: el que está en la mira o el lugar del piso
function punto(b, u, max) {
  const c = u.ctrl, o = b.blancoMira(u, max);
  if (o) return { x: o.x, y: o.y, o };
  const d = clamp(c.dist, 2, max);
  return { x: clamp(u.x + Math.cos(c.ang) * d, 0, W), y: clamp(u.y + Math.sin(c.ang) * d, 0, H), o: null };
}

// tiro del especial (se ve en los dos celulares, por eso no va marcado como "del héroe")
function tirar(b, u, { visual, dano, area = 0, alc, vel, gran = false, desvio = 0 }) {
  const c = u.ctrl, p = desvio ? { x: u.x + Math.cos(c.ang + desvio) * alc, y: u.y + Math.sin(c.ang + desvio) * alc, o: null } : punto(b, u, alc);
  const q = {
    id: b.sigId++, de: u.id, team: u.team, x: u.x, y: u.y, x0: u.x, y0: u.y, z0: u.clase === 'torre' ? u.altura : u.aereo ? u.alturaVuelo : 0.8, obj: gran ? null : p.o, tx: clamp(p.x, 0, W), ty: clamp(p.y, 0, H),
    vel, visual, dano, area, factorTorre: gran ? 0.45 : 0.6, objetivos: 'ambos', aereoObj: !!(p.o && p.o.aereo), fin: false, libre: !gran && !p.o, esp: true, gran,
  };
  q.total = Math.max(0.5, Math.hypot(q.tx - q.x, q.ty - q.y));
  b.proys.push(q);
  b.ev('disparo', { team: u.team, x: u.x, y: u.y, visual, clase: u.clase });
}

// Lo que sigue haciendo el especial paso a paso. Devuelve true si mientras tanto no puede pegar normal.
export function pasoEspecial(b, u) {
  const c = u.ctrl, t = b.t, real = !b.espejo;
  if (u.humoHasta && t >= u.humoHasta) { u.humoHasta = 0; u.golpeX = 0; if (!(u.md && u.md.fantasma && !u.nGolpe)) u.oculto = false; }
  if (c.otra && t >= c.otra.t && !c.imp && !c.torb && !c.raf) { const { e } = c.otra; c.otra = null; b.ev('especial', { team: u.team, x: u.x, y: u.y, id: u.id, carta: u.clase === 'torre' ? 'torre' : u.carta, sub: e.tipo, ang: c.ang, otra: 1, heroe: true }); hacer(b, u, e); }
  if (c.torb) {
    if (t >= c.torb.hasta) c.torb = null;
    else if (real && t >= c.torb.sig) { c.torb.sig += 0.25; u.ultimoGolpe = t; areaMia(b, u, u.x, u.y, 2.1 + u.r * 0.4, potencia(u) * 0.5, { empuje: 0.12 }); b.ev('trompo', { team: u.team, x: u.x, y: u.y, area: 2.3 }); }
    return true;
  }
  if (c.raf) {
    if (t >= c.raf.sig) {
      c.raf.sig += 0.1; c.raf.n--; u.ultimoGolpe = t;
      if (real) tirar(b, u, { visual: u.proyectil ? u.proyectil.visual : 'piedra', dano: potencia(u) * 0.42, alc: Math.max(6, u.alcance + 1.5), vel: 15, desvio: b.blancoMira(u, Math.max(6, u.alcance + 1.5)) ? 0 : (b.rng() - 0.5) * 0.2 || 0.01 });
      if (c.raf.n <= 0) c.raf = null;
    }
    return true;
  }
  return !!c.imp;
}

// Un paso del empujón. El invitado lo corre igual en su celular.
export function pasoImpulso(b, u, dt) {
  const c = u.ctrl, i = c.imp, real = !b.espejo;
  i.t += dt;
  const k = Math.min(1, i.t / i.dur), paso = i.vel * dt;
  if (i.tipo === 'cama') {
    // en el aire se puede corregir un poco el rumbo
    i.dx += c.mx * dt * 0.7; i.dy += c.my * dt * 0.7; const L = Math.hypot(i.dx, i.dy); if (L > 1.15) { i.dx *= 1.15 / L; i.dy *= 1.15 / L; }
  }
  u.x = clamp(u.x + i.dx * paso, u.r * 0.6, W - u.r * 0.6); u.y = clamp(u.y + i.dy * paso, u.r * 0.6, H - u.r * 0.6);
  if (c.remoto) { const ex = c.rx - u.x, ey = c.ry - u.y, D = Math.hypot(ex, ey), max = (i.vel * 0.6 + 1) * dt; if (D > 0.001 && D < 5) { const q = Math.min(D * Math.min(1, dt * 9), max) / D; u.x += ex * q; u.y += ey * q; } }
  u.alto = i.alto * 4 * k * (1 - k);
  u.dirX = Math.cos(c.ang); u.dirY = Math.sin(c.ang); u.anda += paso * 2; u.estado = 'mover';
  if (real && i.tipo === 'embate') {
    for (const o of b.ents) {
      if (!o.viva || o.team === u.team || i.tocados.has(o) || Math.hypot(o.x - u.x, o.y - u.y) - o.r - u.r > 0.75) continue;
      i.tocados.add(o); u.ultimoGolpe = b.t;
      b.porHeroe = 1 + u.team; b.danar(o, potencia(u) * 1.9 * (o.clase === 'torre' ? 0.45 : 1), u.team); b.porHeroe = 0;
      if (o.clase === 'tropa') { const q = 1.3 / Math.sqrt(Math.max(1, o.masa / 5)); o.x += i.dx * q; o.y += i.dy * q; if (o.viva && o.hp > 0) b.aplicarEfecto(o, 0, 0.35, 'aturde'); }
      b.ev('golpe', { team: u.team, x: o.x, y: o.y, carta: u.carta, aereo: o.aereo, ox: u.x, oy: u.y, area: 0, a: o.id });
    }
  }
  if (k < 1) return;
  c.imp = null; u.alto = 0;
  if (!u.aereo && !u.cruzaRio) b.salirDelRio(u);
  if (!real) return;
  if (i.tipo === 'salto') { u.ultimoGolpe = b.t; areaMia(b, u, u.x, u.y, 2.7, potencia(u) * 2.2, { empuje: 1.5, aturde: 0.6, tierra: true }); b.ev('planchazo', { team: u.team, x: u.x, y: u.y, area: 2.7 }); }
  if (i.tipo === 'cama') { areaMia(b, u, u.x, u.y, 1.8, potencia(u) * 0.9, { empuje: 1, tierra: true }); b.ev('planchazo', { team: u.team, x: u.x, y: u.y, area: 1.8 }); }
}

// ================================================================ camas elásticas

export const CAMAS = [{ x: 9, y: 19.4 }, { x: 9, y: 12.6 }];

// avisada: la pisó el amigo en su celular (acá puede estar un pelito más atrás)
export function pisarCama(b, u, avisada = false) {
  const c = u.ctrl;
  if (u.aereo || c.imp || b.t < (c.tCama || 0) - (avisada ? 0.6 : 0)) return;
  for (const q of CAMAS) {
    if (Math.hypot(u.x - q.x, u.y - q.y) > (avisada ? 2.6 : 0.95)) continue;
    const L = Math.hypot(c.mx, c.my), ang = L > 0.3 ? Math.atan2(c.my, c.mx) : c.ang;
    c.tCama = b.t + 1.6;
    impulso(u, 'cama', ang, 7.6, 0.95, 2.9);
    b.ev('cama', { team: u.team, x: q.x, y: q.y, heroe: true });
    return;
  }
}

// ================================================================ cosas para agarrar

export const COSAS = {
  empanada: { i: '🥟', n: 'Empanada', d: 'Recuperás la mitad de la vida', col: '#ffb45a' },
  mate: { i: '🧉', n: 'Mate', d: 'Más rápido por 8 segundos', col: '#8fdc4a' },
  poncho: { i: '🛡️', n: 'Escudo', d: 'Aguantás más golpes', col: '#ffd66e' },
  facon: { i: '🔪', n: 'Facón afilado', d: 'Pegás mucho más fuerte por 8 segundos', col: '#ff7a6a' },
  elixir: { i: '💧', n: 'Elixir', d: '+2 de elixir', col: '#f07aff' },
  pila: { i: '🔋', n: 'Pila', d: 'Tu especial, listo', col: '#7ad8ff' },
};
const LUGARES = [[{ x: PUENTES[0].x, y: 16 }, { x: PUENTES[1].x, y: 16 }], [{ x: 9, y: 23.5 }, { x: 9, y: 8.5 }], [{ x: 1.3, y: 19 }, { x: 1.3, y: 13 }], [{ x: 16.7, y: 19 }, { x: 16.7, y: 13 }]];

// Aparecen de a dos iguales, uno a la misma distancia de cada lado (o uno en cada puente): es parejo para los dos
export function pasoArena1p(b, dt) {
  for (const j of b.jalones) {
    j.t -= dt;
    const { de: u, a: o } = j;
    if (!u.viva || !o.viva) { j.t = 0; continue; }
    const dx = u.x - o.x, dy = u.y - o.y, D = Math.hypot(dx, dy), falta = D - u.r - o.r - 0.35;
    if (falta <= 0.05) { j.t = 0; continue; }
    const p = Math.min(falta, 24 * dt); o.x += (dx / D) * p; o.y += (dy / D) * p;
    if (j.t <= 0.02 && !o.aereo && !o.cruzaRio) b.salirDelRio(o);
  }
  if (b.jalones.length) b.jalones = b.jalones.filter((j) => j.t > 0);
  b.tCosas -= dt;
  if (b.tCosas <= 0) {
    b.tCosas = 13;
    const ids = Object.keys(COSAS), libres = LUGARES.filter((l) => !b.cosas.some((c) => l.some((q) => q.x === c.x && q.y === c.y)));
    if (libres.length) {
      const sub = ids[Math.floor(b.rng() * ids.length)], l = libres[b.rng() < 0.5 ? 0 : Math.floor(b.rng() * libres.length)];
      for (const q of l) { const c = { id: b.sigId++, sub, x: q.x, y: q.y, hasta: b.t + 24 }; b.cosas.push(c); b.ev('cosaSale', { id: c.id, sub, x: c.x, y: c.y }); }
    }
  }
  for (const c of b.cosas) {
    if (b.t >= c.hasta) { c.fin = true; b.ev('cosaFin', { id: c.id }); continue; }
    for (const u of b.ents) {
      if (!u.ctrl || !u.viva || u.clase !== 'tropa' || u.hp <= 0 || u.desplegando > 0 || (u.alto || 0) > 1.2 || Math.hypot(u.x - c.x, u.y - c.y) > u.r + 0.85) continue;
      c.fin = true;
      agarrar(b, u, c.sub);
      b.ev('cosaVa', { id: c.id, sub: c.sub, team: u.team, uid: u.id, x: c.x, y: c.y });
      break;
    }
  }
  if (b.cosas.some((c) => c.fin)) b.cosas = b.cosas.filter((c) => !c.fin);
}

export function agarrar(b, u, sub) {
  const real = !b.espejo;
  if (sub === 'mate') u.mateHasta = b.t + 8;
  else if (sub === 'facon') u.filoHasta = b.t + 8;
  else if (sub === 'pila') u.espListo = b.t;
  else if (!real) return;
  else if (sub === 'empanada') u.hp = Math.min(u.hpMax, u.hp + u.hpMax * 0.5);
  else if (sub === 'poncho') { u.escudo = Math.max(u.escudo || 0, Math.round(Math.max(220, u.hpMax * 0.4))); u.escudoMax = Math.max(u.escudoMax || 0, u.escudo); }
  else if (sub === 'elixir') { const j = b.jug[u.quien ?? u.team]; j.elixir = Math.min(ELIXIR_MAX, j.elixir + 2); }
}

// ================================================================ golpes que valen más

// Cuánto se multiplica este golpe y por qué: en la cabeza (a distancia), por la espalda, o el tercero seguido
export function golpeHeroe(b, u, o) {
  const c = u.ctrl, md = u.md || {};
  let k = b.t < (u.filoHasta || 0) ? 1.7 : 1, sub = '';
  if (u.golpeX > 1) { k *= u.golpeX; sub = 'sorpresa'; u.golpeX = 0; }
  if (!o) return { k, sub: '' };
  const tropa = o.clase === 'tropa', lejos = u.alcance >= 2;
  if (tropa && !sub) {
    if (lejos) { if (c.cabeza) { k *= 1.6; sub = 'marulo'; } } else {
      const a = Math.atan2(o.y - u.y, o.x - u.x), mira = o.ctrl ? o.ctrl.ang : o.estado === 'ataque' ? o.mira : Math.atan2(o.dirY, o.dirX);
      if (Math.cos(a - mira) > 0.4) { k *= 1.5; sub = 'espalda'; }
    }
  }
  if (!lejos && !u.kamikaze) {
    c.combo = b.t - (c.tCombo ?? -9) < u.cadencia * 1.5 + 0.6 ? (c.combo || 0) + 1 : 1; c.tCombo = b.t;
    if (c.combo % 3 === 0) { k *= 1.5; sub = sub || 'remate'; }
  }
  if (md.cowboy && !sub && tropa) { k *= 1.6; sub = 'marulo'; }
  return { k: Math.min(4, k), sub };
}

// ================================================================ rachas

export const RACHAS = [[3, '¡EN RACHA!', 'Pegás a mil'], [5, '¡IMPARABLE!', 'Escudo de regalo'], [8, '¡BESTIAL!', 'Especial listo y +2 de elixir'], [12, '¡LEYENDA DEL BARRIO!', 'Vida llena y golpes más fuertes']];

export function sumarBaja(b, team, v) {
  const u = heroeDe(b, team), j = b.jug[team], antes = Math.floor(b.rachas[team]);
  b.rachas[team] += v.hpMax < 150 ? 0.5 : 1;
  const n = Math.floor(b.rachas[team]);
  if (v.ctrl) { j.elixir = Math.min(ELIXIR_MAX, j.elixir + 2); b.ev('bajoHeroe', { team, x: v.x, y: v.y, carta: v.carta }); }
  if (!u || u.clase === 'torre') return;
  u.espListo = (u.espListo ?? 0) - 1.2;
  if (u.md && u.md.cazador) u.hp = Math.min(u.hpMax, u.hp + u.hpMax * 0.35);
  if (n === antes || !(RACHAS.some((r) => r[0] === n) || (n > 12 && n % 5 === 0))) return;
  premioRacha(b, u, n);
  b.ev('racha', { team, n, uid: u.id });
}
export function premioRacha(b, u, n) {
  const real = !b.espejo;
  if (n === 3) u.furiaHasta = Math.max(u.furiaHasta || 0, b.t + 5);
  else if (n === 5) { if (real) { u.escudo = Math.max(u.escudo || 0, Math.round(u.hpMax * 0.35)); u.escudoMax = Math.max(u.escudoMax || 0, u.escudo); } } else if (n === 12) { u.filoHasta = b.t + 10; if (real) u.hp = u.hpMax; } else { u.espListo = b.t; if (real) { const j = b.jug[u.team]; j.elixir = Math.min(ELIXIR_MAX, j.elixir + 2); } }
}

// ================================================================ esquivar con potenciadores (modo Caos)

export function alEsquivar(b, u) {
  const md = u.md, c = u.ctrl;
  if (!md) return;
  if (md.resorte) c.tEsq = 0.7;
  if (md.teleport) { impulso(u, 'pestaneo', Math.atan2(c.ey, c.ex), 5, 0.05); b.ev('caosFx', { mod: b.numeroMod ? b.numeroMod('teleport') : 0, x: u.x, y: u.y, team: u.team, tx: u.x, ty: u.y }); }
  if (b.espejo) return;
  if (md.airepuro) u.hp = Math.min(u.hpMax, u.hp + u.hpMax * 0.2);
  if (md.bombitas) { areaMia(b, u, u.x, u.y, 2.2, potencia(u) * 1.4, { empuje: 0.8 }); b.ev('explosion', { x: u.x, y: u.y, area: 2.2, sub: 'polvora', team: u.team }); }
}
