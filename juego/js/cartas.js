// Todas las cartas del juego. Para balancear, se cambian estos números.
//
// hp: vida · dano: daño por golpe · cadencia: segundos entre golpes · carga: demora del primer golpe
// alcance: casillas (de borde a borde) · vel: casillas por segundo · vision: hasta dónde busca enemigos
// objetivos: 'tierra' | 'ambos' (tierra y aire) | 'edificios' · area: radio del daño en área
// radio y masa: tamaño y peso para empujarse · despliegue: segundos que tarda en entrar a pelear

export const RAREZAS = {
  comun: { nombre: 'Común', color: '#9fb4cf' },
  especial: { nombre: 'Especial', color: '#ffa53a' },
  epica: { nombre: 'Épica', color: '#c167ff' },
};

export const CARTAS = {
  escudero: {
    nombre: 'Escudero', costo: 3, rareza: 'comun', tipo: 'tropa', arena: 0,
    desc: 'Guerrero de escudo y espada. Aguanta golpes y pega firme. Ideal para frenar ataques.',
    rol: ['tanqueChico', 'defensa'],
    stats: { hp: 1450, dano: 160, cadencia: 1.2, carga: 0.5, alcance: 0.6, vel: 1.0, vision: 5.5, objetivos: 'tierra', radio: 0.45, masa: 6, despliegue: 1 },
  },
  honderos: {
    nombre: 'Honderos', costo: 3, rareza: 'comun', tipo: 'tropa', arena: 0, cantidad: 2,
    offsets: [[-0.65, 0], [0.65, 0]],
    desc: 'Dos tiradores con honda. Le pegan a lo que vuela y a lo que camina, desde lejos.',
    rol: ['apoyo', 'antiaereo', 'distancia'],
    stats: { hp: 300, dano: 92, cadencia: 1.0, carga: 0.4, alcance: 5.0, vel: 1.0, vision: 5.5, objetivos: 'ambos', radio: 0.35, masa: 3, despliegue: 1, proyectil: { vel: 10, visual: 'piedra' } },
  },
  ratas: {
    nombre: 'Ratas ninja', costo: 2, rareza: 'comun', tipo: 'tropa', arena: 0, cantidad: 3,
    offsets: [[0, -0.45], [-0.5, 0.35], [0.5, 0.35]],
    desc: 'Tres ratas veloces con dagas. Baratas y con mucho daño, pero caen con cualquier daño en área.',
    rol: ['dps', 'enjambre', 'barata'],
    stats: { hp: 190, dano: 105, cadencia: 1.0, carga: 0.3, alcance: 0.5, vel: 2.0, vision: 5.5, objetivos: 'tierra', radio: 0.3, masa: 2, despliegue: 1 },
  },
  gauchos: {
    nombre: 'Gauchos', costo: 5, rareza: 'especial', tipo: 'tropa', arena: 0, cantidad: 3,
    offsets: [[0, -0.55], [-0.6, 0.4], [0.6, 0.4]],
    desc: 'Tres gauchos con facón. Pelean cuerpo a cuerpo y derriten a las tropas grandes.',
    rol: ['dps', 'defensa', 'grupo'],
    stats: { hp: 760, dano: 170, cadencia: 1.3, carga: 0.5, alcance: 0.6, vel: 1.0, vision: 5.5, objetivos: 'tierra', radio: 0.45, masa: 6, despliegue: 1 },
  },
  torreta: {
    nombre: 'Torreta', costo: 3, rareza: 'comun', tipo: 'edificio', arena: 0,
    desc: 'Cañón defensivo. Dura 30 segundos y atrae a las tropas que solo atacan edificios.',
    rol: ['edificio', 'defensa'],
    stats: { hp: 950, dano: 135, cadencia: 0.9, carga: 0.3, alcance: 5.5, objetivos: 'tierra', radio: 0.95, masa: 99, vida: 30, despliegue: 1, proyectil: { vel: 12, visual: 'bala' } },
  },
  abejas: {
    nombre: 'Enjambre de abejas', costo: 3, rareza: 'comun', tipo: 'tropa', arena: 0, cantidad: 6,
    offsets: [[0, -0.6], [-0.55, -0.2], [0.55, -0.2], [-0.35, 0.4], [0.35, 0.4], [0, 0.05]],
    desc: 'Seis abejas que vuelan y pican rápido. Pasan por arriba del río y de las tropas de tierra.',
    rol: ['enjambre', 'antiaereo', 'aereo', 'dps'],
    stats: { hp: 95, dano: 78, cadencia: 1.0, carga: 0.3, alcance: 0.4, vel: 2.0, vision: 5.5, objetivos: 'ambos', aereo: true, radio: 0.25, masa: 1, despliegue: 1 },
  },
  chispas: {
    nombre: 'Lluvia de chispas', costo: 3, rareza: 'comun', tipo: 'hechizo', arena: 0,
    desc: 'Tres oleadas de chispas en un área grande. Limpia enjambres en un segundo.',
    rol: ['hechizo', 'antienjambre'],
    stats: { dano: 112, pulsos: 3, intervalo: 0.33, area: 3.5, demora: 0.45 },
  },
  meteorito: {
    nombre: 'Meteorito', costo: 4, rareza: 'especial', tipo: 'hechizo', arena: 0,
    desc: 'Una roca en llamas que cae del cielo. Mucho daño en área y empuja a las tropas.',
    rol: ['hechizo', 'remate'],
    stats: { dano: 560, area: 2.5, empuje: 1.2, velViaje: 14 },
  },
  carpincho: {
    nombre: 'Jinete de carpincho', costo: 4, rareza: 'especial', tipo: 'tropa', arena: 1,
    desc: 'Rápido y duro. Solo ataca edificios y cruza el río nadando por donde quiera.',
    rol: ['ataque', 'rapido'],
    stats: { hp: 1500, dano: 245, cadencia: 1.5, carga: 0.6, alcance: 0.7, vel: 2.0, vision: 9.5, objetivos: 'edificios', radio: 0.6, masa: 8, despliegue: 1, cruzaRio: true },
  },
  buho: {
    nombre: 'Búho de fuego', costo: 4, rareza: 'especial', tipo: 'tropa', arena: 1,
    desc: 'Vuela y escupe bolas de fuego que queman en área. Gran defensa contra grupos.',
    rol: ['area', 'antiaereo', 'aereo', 'apoyo'],
    stats: { hp: 980, dano: 118, cadencia: 1.6, carga: 0.5, alcance: 3.5, vel: 1.5, vision: 5.5, objetivos: 'ambos', area: 1.1, aereo: true, radio: 0.55, masa: 5, despliegue: 1, proyectil: { vel: 8, visual: 'fuego' } },
  },
  hechicera: {
    nombre: 'Hechicera de hielo', costo: 5, rareza: 'epica', tipo: 'tropa', arena: 2,
    desc: 'Lanza cristales de hielo que dañan en área y ralentizan a todos los que toca.',
    rol: ['area', 'antiaereo', 'apoyo', 'distancia'],
    stats: { hp: 640, dano: 160, cadencia: 1.4, carga: 0.5, alcance: 5.5, vel: 1.0, vision: 5.5, objetivos: 'ambos', area: 1.4, lento: { factor: 0.65, dur: 2.0 }, radio: 0.4, masa: 4, despliegue: 1, proyectil: { vel: 9, visual: 'hielo' } },
  },
  mole: {
    nombre: 'Mole de roca', costo: 6, rareza: 'epica', tipo: 'tropa', arena: 2,
    desc: 'Un gigante de piedra lento y casi indestructible. Solo va a los edificios y al caer revienta en pedazos.',
    rol: ['tanque', 'ataque'],
    stats: { hp: 4000, dano: 210, cadencia: 1.5, carga: 0.6, alcance: 0.75, vel: 0.75, vision: 7, objetivos: 'edificios', radio: 0.85, masa: 20, despliegue: 3, dmgMuerte: { dano: 220, area: 2.2 } },
  },
};

export const IDS = Object.keys(CARTAS);
export const MAX_NIVEL = 9;

// Cada nivel suma 10% de vida y daño
export function multNivel(nivel) {
  return Math.pow(1.1, Math.max(0, (nivel || 1) - 1));
}

export function statsCarta(id, nivel = 1) {
  const c = CARTAS[id];
  const s = { ...c.stats };
  const m = multNivel(nivel);
  if (s.hp) s.hp = Math.round(s.hp * m);
  if (s.dano) s.dano = Math.round(s.dano * m);
  if (s.dmgMuerte) s.dmgMuerte = { ...s.dmgMuerte, dano: Math.round(s.dmgMuerte.dano * m) };
  return s;
}

export function puedeAereo(id) {
  const c = CARTAS[id];
  return c.tipo === 'hechizo' || c.stats.objetivos === 'ambos';
}

export const TEXTO_OBJETIVOS = { tierra: 'Tierra', ambos: 'Aire y tierra', edificios: 'Edificios' };

export function textoVel(v) {
  if (!v) return '—';
  if (v <= 0.8) return 'Lenta';
  if (v <= 1.1) return 'Media';
  if (v <= 1.6) return 'Rápida';
  return 'Muy rápida';
}
