// Los personajes del modo Primera persona, en 3D y hechos con código. Miran hacia +z; la altura es y; los pies están en 0.
// Medidas en casillas (como los dibujos: 32 = 1). Las personas se arman de 1,5 de alto y después se llevan a su tamaño.
// Una carta nueva: agregar su función en HACER (y sus manos en MANOS, en manos3d.js).

import { BufferGeometry, BufferAttribute } from './vendor/tres.min.js';
import { Obra, conDetalle } from './taller3d.js';
import { ALTURA_SPRITE } from './dibujo.js';
import { pieza, METAL, ORO, PALO, NEGRO, CUERO } from './piezas3d.js';

const PI = Math.PI, H2 = PI / 2;
const PIEL = ['#ffd3a6', '#e9a874'], ZOM = ['#a8cc80', '#6f9a52'], ROCA = ['#c4c0d2', '#7f7a94'], PELO = ['#4a3226', '#2a1a14'], HUESO = ['#fbf8ea', '#cfc8ae'];

// ================================================================ esqueletos

function huesosPersona(m, dy = 0) {
  m.h('cadera', null, 0, 0.42 + dy, 0).h('torso', 'cadera', 0, 0.45 + dy, 0).h('cabeza', 'torso', 0, 0.86 + dy, 0);
  for (const [l, s] of [['I', 1], ['D', -1]]) m.h('brazo' + l, 'torso', 0.25 * s, 0.75 + dy, 0).h('ante' + l, 'brazo' + l, 0.3 * s, 0.57 + dy, 0).h('mano' + l, 'ante' + l, 0.31 * s, 0.37 + dy, 0.02);
  for (const [l, s] of [['I', 1], ['D', -1]]) m.h('pierna' + l, 'cadera', 0.12 * s, 0.42 + dy, 0).h('pant' + l, 'pierna' + l, 0.12 * s, 0.22 + dy, 0);
}

function ojos(m, o = {}) {
  const { y = 1.12, z = 0.235, x = 0.1, h = 'cabeza', r = 0.055, iris = '#241b30', blanco = '#ffffff', em = 0, dy = 0, cejas = true, ceja = '#2a1a14', furia = 0.25 } = o;
  m.e(h, blanco, x, y + dy, z, r, r * 1.15, r * 0.5, { par: true, em: em || 0.12, base: blanco });
  if (iris) m.e(h, iris, x * 0.93, y + dy - 0.004, z + r * 0.42, r * 0.55, r * 0.62, r * 0.3, { par: true, em });
  if (iris) m.e(h, '#ffffff', x * 0.93 + 0.012, y + dy + 0.016, z + r * 0.68, r * 0.17, r * 0.17, r * 0.12, { par: true, em: 1, base: '#ffffff' });
  if (cejas) m.k(h, ceja, x * 1.03, y + dy + r * 1.75, z + 0.012, r * 2.3, r * 0.55, r * 0.7, { r: [0, 0.25, furia], par: true });
}

// Persona cabezona. o: piel, ropa, manga, pantalon, bota, cinto, guante, cara (función o false), panza, pollera, dy
function persona(m, o = {}) {
  const { piel = PIEL, ropa = 'EQ', manga = ropa, pantalon = ['#5a6488', '#343c5c'], bota = CUERO, cinto = 'EQO', guante = piel, panza = 1, pollera = null, dy = 0, brazo = 1, ante = piel, cabeza = 1 } = o;
  huesosPersona(m, dy);
  const Y = (y) => y + dy;
  if (pollera) {
    m.g('cadera', pollera, 0, dy, 0, [[0, 0.03], [0.34, 0.03], [0.36, 0.07], [0.3, 0.25], [0.24, 0.42], [0.2, 0.5], [0, 0.52]], { n: 16 });
    m.k('piernaI', bota, 0.12, Y(0.05), 0.1, 0.15, 0.1, 0.25, { par: true });
  } else {
    m.l('piernaI', pantalon, 0.12, Y(0.32), 0, 0.1, 0.085, 0.24, { par: true });
    m.l('pantI', pantalon, 0.12, Y(0.16), 0, 0.085, 0.08, 0.17, { par: true });
    m.k('pantI', bota, 0.12, Y(0.065), 0.04, 0.17, 0.13, 0.28, { par: true, b: 0.055 });
  }
  m.g('torso', ropa, 0, dy, 0, [[0, 0.37], [0.19 * panza, 0.38], [0.235 * panza, 0.48], [0.235 * (1 + (panza - 1) * 0.8), 0.62], [0.185, 0.77], [0.09, 0.84], [0, 0.85]], { s: [1, 1, 0.86], n: 16 });
  if (cinto) m.g('torso', cinto, 0, dy, 0, [[0.2 * panza, 0.41], [0.25 * panza, 0.42], [0.255 * panza, 0.49], [0.2 * panza, 0.5]], { s: [1, 1, 0.87], n: 16 });
  if (brazo) {
    m.e('brazoI', manga, 0.255, Y(0.735), 0, 0.095, 0.09, 0.095, { par: true });
    m.l('brazoI', manga, 0.285, Y(0.655), 0, 0.078, 0.07, 0.19, { r: [0, 0, 0.2], par: true });
    m.l('anteI', ante, 0.307, Y(0.475), 0.01, 0.066, 0.058, 0.2, { par: true });
    m.e('manoI', guante, 0.312, Y(0.36), 0.02, 0.078, 0.082, 0.082, { par: true });
  }
  if (cabeza) {
    m.l('cabeza', piel, 0, Y(0.85), 0, 0.09, 0.1, 0.1);
    m.e('cabeza', piel, 0, Y(1.1), 0, 0.275, 0.26, 0.255);
    m.e('cabeza', piel, 0.27, Y(1.08), 0, 0.045, 0.06, 0.04, { par: true });
    if (o.cara !== false) { ojos(m, { dy, ...(o.ojos || {}) }); m.e('cabeza', piel, 0, Y(1.055), 0.262, 0.036, 0.034, 0.036); }
    if (o.boca !== false) m.k('cabeza', o.boca || '#7a3a34', 0, Y(0.965), 0.232, 0.1, 0.022, 0.03);
  }
}

const bigote = (m, c = PELO, dy = 0) => m.e('cabeza', c, 0.062, 1.01 + dy, 0.258, 0.072, 0.03, 0.03, { r: [0, 0.3, -0.3], par: true });
const sombrero = (m, c, cinta = 'EQ', dy = 0, ala = 0.44) => { m.g('cabeza', c, 0, dy, 0, [[0, 1.2], [ala * 0.8, 1.2], [ala, 1.245], [ala * 0.97, 1.27], [0.26, 1.245], [0.235, 1.43], [0.19, 1.475], [0, 1.45]], { n: 20 }); m.g('cabeza', cinta, 0, dy, 0, [[0.25, 1.25], [0.268, 1.255], [0.262, 1.315], [0.24, 1.32]], { n: 20 }); };
const gorra = (m, c, visera = c, dy = 0) => { m.g('cabeza', c, 0, dy, 0, [[0.283, 1.13], [0.29, 1.16], [0.27, 1.27], [0.17, 1.37], [0, 1.395]], { n: 18, s: [1, 1, 0.98] }); m.k('cabeza', visera, 0, 1.165 + dy, 0.33, 0.36, 0.035, 0.24, { r: [0.12, 0, 0], b: 0.017 }); m.e('cabeza', 'EQ', 0, 1.39 + dy, 0, 0.035, 0.02, 0.035); };
const pelo = (m, c = PELO, dy = 0) => { m.g('cabeza', c, 0, dy, -0.02, [[0.287, 1.12], [0.292, 1.16], [0.25, 1.3], [0.13, 1.39], [0, 1.4]], { n: 16 }); m.e('cabeza', c, 0, 1.08 + dy, -0.1, 0.27, 0.24, 0.2); };

// Zombi: piel verde, ojos disparejos, dientes y ropa rota
function zombi(m, o = {}) {
  const dy = o.dy || 0;
  persona(m, { piel: ZOM, ante: ZOM, pantalon: ['#57607c', '#33394e'], bota: ['#4a4a5a', '#2c2c38'], cara: false, boca: false, ...o });
  const Y = (y) => y + dy;
  if (o.cabeza === 0) return;
  m.e('cabeza', '#fffbe0', 0.105, Y(1.12), 0.225, 0.075, 0.082, 0.045, { em: 0.35 }); m.e('cabeza', '#c8202a', 0.1, Y(1.115), 0.262, 0.026, 0.028, 0.018, { em: 0.6 });
  m.e('cabeza', '#fffbe0', -0.105, Y(1.11), 0.232, 0.05, 0.052, 0.035, { em: 0.35 }); m.e('cabeza', '#c8202a', -0.1, Y(1.105), 0.26, 0.02, 0.022, 0.016, { em: 0.6 });
  m.k('cabeza', '#2b1820', 0, Y(0.965), 0.225, 0.2, 0.075, 0.05, { b: 0.02 });
  for (let i = 0; i < 4; i++) m.k('cabeza', '#f4eecb', -0.066 + i * 0.044, Y(i % 2 ? 0.985 : 0.95), 0.25, 0.03, 0.036, 0.02, { b: 0.008 });
  m.k('cabeza', ['#6f9a52', '#5b8043'], 0.02, Y(1.23), 0.215, 0.16, 0.02, 0.03, { r: [0, 0, 0.5] });
  if (o.mechas !== false) for (let i = 0; i < 6; i++) m.l('cabeza', ['#3f3a34', '#26221e'], -0.14 + i * 0.055, Y(1.35 - Math.abs(i - 2.5) * 0.02), -0.03 + (i % 2) * 0.06, 0.004, 0.05, 0.16, { r: [0.3 - (i % 3) * 0.3, 0, (i - 2.5) * -0.2], n: 6 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; m.f('cadera', Array.isArray(o.ropa) ? [o.ropa[1], o.ropa[1]] : 'EQO', Math.sin(a) * 0.19, Y(0.4), Math.cos(a) * 0.17, [-0.08, 0, 0.08, 0, 0.02, -0.13], 0.025, { r: [0, a, 0] }); }
}

// Animal de cuatro patas. L: largo, A: altura del lomo, G: grosor. Cabeza aparte.
function cuatroPatas(m, c, { L = 0.95, A = 0.62, G = 0.23, pata = 0.075, cola = null, panza = c, cuello = 0.18, casco = null, base = null, jinete = 0 }) {
  const zd = L * 0.36, zt = -L * 0.36, yl = A - G * 0.9;
  m.h('cuerpo', base, 0, A * 0.8, 0).h('cuello', 'cuerpo', 0, A * 0.95, zd * 1.05);
  for (const [n, z] of [['F', zd], ['T', zt]]) for (const [l, s] of [['I', 1], ['D', -1]]) m.h('pata' + n + l, 'cuerpo', G * 0.6 * s, yl, z).h('cana' + n + l, 'pata' + n + l, G * 0.6 * s, yl * 0.5, z);
  m.h('cola', 'cuerpo', 0, A * 0.95, -L * 0.5);
  m.e('cuerpo', c, 0, A - G * 0.62, 0, G, G * 0.92, L * 0.52, { n: 16 });
  if (panza !== c) m.e('cuerpo', panza, 0, A - G * 0.86, 0, G * 0.86, G * 0.76, L * 0.47);
  for (const n of ['F', 'T']) {
    const z = n === 'F' ? zd : zt;
    m.e(`pata${n}I`, c, G * 0.55, yl * 0.98, z, pata * 1.45, yl * 0.42, pata * 1.7, { par: true });
    m.l(`cana${n}I`, c, G * 0.6, yl * 0.28, z, pata, pata * 0.82, yl * 0.56, { par: true });
    m.k(`cana${n}I`, casco || c, G * 0.6, 0.045, z + 0.02, pata * 2.1, 0.09, pata * 2.6, { par: true, b: 0.035 });
  }
}

// Jinete sentado sobre la montura (persona sin piernas largas). y: altura de la montura
function jinete(m, y, z, o) {
  const k = o.k || 0.72;
  // se arma aparte y se pasa achicado al modelo de la montura
  const j = new Obra(); persona(j, { ...o, pollera: null }); if (o.extra) o.extra(j);
  const base = m.huesos.length;
  for (const h of j.huesos) { m.num[h.nombre] = m.huesos.length; m.huesos.push({ nombre: h.nombre, padre: h.padre < 0 ? m.num.cuerpo : h.padre + base, x: h.x * k, y: (h.y - 0.36) * k + y, z: h.z * k + z }); }
  const b0 = m.p.length / 3;
  for (let i = 0; i < j.p.length; i += 3) m.p.push(j.p[i] * k, (j.p[i + 1] - 0.36) * k + y, j.p[i + 2] * k + z);
  m.n.push(...j.n); m.b.push(...j.b); m.c.push(...j.c);
  for (let i = 0; i < j.a.length; i += 4) m.a.push(j.a[i] + base, j.a[i + 1], j.a[i + 2], j.a[i + 3]);
  for (const i of j.ix) m.ix.push(i + b0);
  m.jinete = true;
}

// Ave que vuela. e: envergadura de un ala
function ave(m, c, { R = 0.2, y = 0.35, ala = c, pecho = c, e = 0.6, cabeza = 0.16, cz = 0.2, cy = 0.2, patas = ORO, cola = true, plumas = 5, punta = null }) {
  m.h('cuerpo', null, 0, y, 0).h('cabeza', 'cuerpo', 0, y + cy * 0.6, cz * 0.6).h('cola', 'cuerpo', 0, y, -R * 1.2);
  for (const [l, s] of [['I', 1], ['D', -1]]) m.h('ala' + l, 'cuerpo', R * 0.7 * s, y + R * 0.35, 0).h('punta' + l, 'ala' + l, (R * 0.7 + e * 0.5) * s, y + R * 0.35, 0);
  m.e('cuerpo', c, 0, y, 0, R, R * 0.92, R * 1.45, { r: [-0.35, 0, 0] });
  m.e('cuerpo', pecho, 0, y - R * 0.14, R * 0.42, R * 0.8, R * 0.76, R * 0.98, { r: [-0.35, 0, 0] });
  const x0 = R * 0.7, ya = y + R * 0.35, h = e * 0.5;
  m.f('alaI', ala, x0, ya, 0, [-0.02, 0.1, h + 0.03, 0.16, h + 0.04, -0.26, 0, -0.2], 0.05, { r: [H2 * 0.96, 0, 0], par: true });
  for (let i = 0; i < plumas; i++) { const t = i / (plumas - 1); m.f('puntaI', punta && i > plumas - 3 ? punta : i % 2 ? ala : [Array.isArray(ala) ? ala[1] : ala, Array.isArray(ala) ? ala[1] : ala], x0 + h, ya + 0.004 * i, 0.09 - t * 0.12, [0, 0.06, h * (1.05 - t * 0.35), 0.02, h * (1.1 - t * 0.35), -0.05, 0, -0.07], 0.036, { r: [H2 * 0.96, 0, 0], s: [1, 1, 1], par: true }); }
  if (cola) for (let i = -1; i <= 1; i++) m.f('cola', ala, i * 0.05, y, -R * 1.1, [-0.05, 0, 0.05, 0, 0.07, -0.3, -0.07, -0.3], 0.035, { r: [H2 * 0.9, 0, i * 0.25] });
  if (patas) for (const s of [1]) { m.l('cuerpo', patas, R * 0.42, y - R * 1.05, 0.02, 0.022, 0.022, R * 0.8, { par: true, n: 6 }); m.k('cuerpo', patas, R * 0.42, y - R * 1.45, 0.05, 0.09, 0.03, 0.12, { par: true, b: 0.012 }); }
}

// Animal parado en dos patas (ratas, vizcachas, tatú, lobizón): usa los huesos de persona con otra cabeza
function hocico(m, c, { y = 1.08, z = 0.3, largo = 0.22, r = 0.11, nariz = '#2a1a24', punta = 0.5, h = 'cabeza' }) { m.l(h, c, 0, y, z, r * punta, r * 1.15, largo, { r: [H2, 0, 0] }); m.e(h, c, 0, y, z + largo * 0.5, r * punta * 1.02); m.e(h, nariz, 0, y + r * punta * 0.5, z + largo * 0.5 + r * punta * 0.75, r * 0.36, r * 0.3, r * 0.3); }

// ================================================================ cada carta

const HACER = {
  escudero(m) {
    persona(m, { ropa: 'EQ', manga: METAL, ante: METAL, guante: METAL, pantalon: ['#5a6078', '#363b52'], bota: ['#4a4f66', '#2a2d40'], cinto: CUERO, cara: false, boca: false });
    m.g('cabeza', METAL, 0, 0, 0, [[0.2, 0.83], [0.3, 0.88], [0.315, 1.06], [0.29, 1.26], [0.17, 1.39], [0, 1.42]], { me: 0.8, n: 18 });
    m.k('cabeza', '#1a1428', 0, 1.13, 0.27, 0.34, 0.06, 0.09, { b: 0.02 }); m.k('cabeza', '#1a1428', 0, 1.0, 0.288, 0.045, 0.2, 0.05, { b: 0.015 });
    m.e('cabeza', '#ffffff', 0.09, 1.13, 0.3, 0.035, 0.024, 0.03, { par: true, em: 0.9, base: '#ffffff' });
    m.k('cabeza', ORO, 0, 1.24, 0, 0.62, 0.035, 0.62, { b: 0.017, me: 0.6 });
    m.u('cabeza', 'EQ', [[0, 1.38, 0.1], [0, 1.58, -0.02], [0, 1.56, -0.26], [0, 1.3, -0.4]], (t) => 0.045 + Math.sin(t * PI) * 0.055, 0);
    m.e('brazoI', METAL, 0.27, 0.76, 0, 0.125, 0.1, 0.125, { par: true, me: 0.8 });
    pieza(m, 'manoD', 'espada', -0.312, 0.36, 0.03, 0.62);
    pieza(m, 'manoI', 'escudo', 0.36, 0.42, 0.06, 0.82);
  },
  honderos(m) {
    persona(m, { ropa: ['#86a857', '#5b7a34'], pantalon: ['#8a6a44', '#5f4629'], cinto: CUERO });
    m.g('cabeza', 'EQ', 0, 0, -0.02, [[0.3, 0.9], [0.325, 1.0], [0.32, 1.18], [0.25, 1.35], [0.1, 1.44], [0, 1.45]], { n: 16, s: [1, 1, 0.94] }); m.e('cabeza', PIEL, 0, 1.08, 0.1, 0.235, 0.215, 0.2); ojos(m, { z: 0.275 });
    m.g('torso', 'EQ', 0, 0, 0, [[0.27, 0.72], [0.25, 0.8], [0.13, 0.87]], { n: 16 }); m.l('cabeza', 'EQ', 0, 1.28, -0.34, 0.01, 0.11, 0.3, { r: [-1.9, 0, 0] });
    pieza(m, 'manoD', 'honda', -0.312, 0.36, 0.03, 0.7);
  },
  ratas(m) {
    const G = ['#a9a4b8', '#736d86'];
    persona(m, { piel: G, ropa: G, ante: G, pantalon: G, bota: ['#f0a8b8', '#c97a90'], guante: ['#f0a8b8', '#c97a90'], panza: 1.2, cara: false, boca: false, cinto: 'EQO' });
    m.e('torso', ['#d8d4e2', '#a8a4b8'], 0, 0.58, 0.1, 0.17, 0.17, 0.14);
    m.g('cabeza', 'EQ', 0, 0, 0, [[0.27, 1.05], [0.29, 1.08], [0.285, 1.2], [0.25, 1.22]], { n: 16, s: [1, 1, 0.97] }); m.f('cabeza', 'EQ', 0.05, 1.14, -0.25, [0, 0.04, 0.05, -0.02, 0.09, -0.26, -0.02, -0.2], 0.03, { r: [0.6, 0, 0.3] }); m.f('cabeza', 'EQ', -0.02, 1.14, -0.25, [0, 0.04, 0.05, -0.02, 0.03, -0.24, -0.07, -0.2], 0.03, { r: [0.8, 0, -0.2] });
    m.e('cabeza', '#ffffff', 0.1, 1.135, 0.245, 0.055, 0.045, 0.035, { par: true, em: 0.3 }); m.e('cabeza', '#1b1428', 0.09, 1.135, 0.275, 0.024, 0.028, 0.015, { par: true });
    hocico(m, G, { y: 1.02, z: 0.28, largo: 0.2, r: 0.11, nariz: '#ff8fb0', punta: 0.4 });
    m.k('cabeza', '#ffffff', 0, 0.955, 0.37, 0.05, 0.05, 0.02, { b: 0.006 });
    m.l('cabeza', G, 0.2, 1.33, -0.04, 0.14, 0.13, 0.05, { r: [H2 - 0.25, 0, -0.4], par: true, n: 14 }); m.l('cabeza', ['#ffb8c8', '#e08aa0'], 0.202, 1.33, -0.012, 0.095, 0.095, 0.04, { r: [H2 - 0.25, 0, -0.4], par: true, n: 12 });
    m.h('cola', 'cadera', 0, 0.42, -0.2); m.u('cola', ['#f0a8b8', '#d98aa0'], [[0, 0.42, -0.18], [0, 0.26, -0.42], [0, 0.34, -0.66], [0, 0.58, -0.76]], 0.045, 0.015);
    pieza(m, 'manoD', 'daga', -0.312, 0.36, 0.03, 0.72);
  },
  gauchos(m) {
    persona(m, { ropa: ['#f4f0e4', '#c9c1a8'], pantalon: ['#f4f0e4', '#d6cfbc'], cinto: null });
    m.g('torso', 'EQ', 0, 0, 0, [[0.39, 0.36], [0.4, 0.4], [0.33, 0.6], [0.23, 0.77], [0.1, 0.87], [0, 0.88]], { n: 18, s: [1, 1, 0.9] }); m.g('torso', '#ffffff', 0, 0, 0, [[0.375, 0.445], [0.387, 0.45], [0.372, 0.49], [0.36, 0.49]], { n: 18, s: [1, 1, 0.9] });
    m.e('torso', ['#e84a3a', '#a82a20'], 0, 0.84, 0.1, 0.13, 0.06, 0.09); pelo(m); sombrero(m, ['#5a3a28', '#33201a']); bigote(m); m.e('cabeza', PELO, 0, 0.93, 0.16, 0.13, 0.09, 0.1);
    pieza(m, 'manoD', 'facon', -0.312, 0.36, 0.03, 0.66);
  },
  pomberitos(m) {
    const p = ['#b0824e', '#7a5630'], v = ['#7a4f2c', '#4c2f1a'];
    persona(m, { piel: p, ropa: v, manga: v, ante: v, pantalon: v, bota: v, panza: 1.15, cinto: 'EQ', cara: false, boca: false });
    m.e('cabeza', v, 0, 0.93, 0.12, 0.23, 0.15, 0.17); for (let i = 0; i < 8; i++) { const a = -1.1 + i * 0.31; m.l('cabeza', v, Math.sin(a) * 0.21, 0.83, Math.cos(a) * 0.22, 0.045, 0.004, 0.15, { r: [0.2, a, 0], n: 6 }); }
    ojos(m, { blanco: '#fff2b0', iris: '#4a1a10', em: 0.3, ceja: '#3a2414', furia: 0.45 }); m.e('cabeza', p, 0, 1.05, 0.27, 0.06, 0.05, 0.05); m.k('cabeza', '#ffffff', 0, 0.97, 0.285, 0.11, 0.03, 0.02, { b: 0.008 });
    m.g('cabeza', ['#f2d27a', '#c99a3a'], 0, 0, 0, [[0, 1.18], [0.4, 1.16], [0.5, 1.2], [0.49, 1.23], [0.27, 1.25], [0.22, 1.42], [0, 1.46]], { n: 20 }); m.g('cabeza', 'EQ', 0, 0, 0, [[0.265, 1.25], [0.28, 1.26], [0.265, 1.32], [0.24, 1.32]], { n: 20 });
    pieza(m, 'manoD', 'lanzaCorta', -0.312, 0.36, 0.03, 0.62);
  },
  hechicera(m) {
    persona(m, { ropa: 'EQL', manga: ['#ffffff', '#c8dcf4'], pollera: 'EQ', cinto: ORO, ojos: { iris: '#2a6ad0', cejas: false } });
    m.g('cadera', ['#ffffff', '#d4e6ff'], 0, 0, 0, [[0.35, 0.02], [0.385, 0.06], [0.375, 0.13], [0.33, 0.14]], { n: 18 }); m.f('cadera', '#ffffff', 0, 0.44, 0.2, [-0.07, 0.03, 0.07, 0.03, 0.14, -0.38, -0.14, -0.38], 0.04, { r: [-0.36, 0, 0] });
    m.e('cabeza', ['#f8fbff', '#c4d8f0'], 0, 1.1, -0.06, 0.3, 0.29, 0.27); m.u('cabeza', ['#f8fbff', '#b8d0ee'], [[0, 1.2, -0.2], [0, 0.9, -0.3], [0, 0.6, -0.3], [0, 0.4, -0.24]], (t) => 0.23 - t * 0.17, 0); m.e('cabeza', PIEL, 0, 1.08, 0.06, 0.24, 0.23, 0.21); m.e('cabeza', ['#f8fbff', '#c4d8f0'], 0.17, 1.24, 0.13, 0.13, 0.07, 0.1, { r: [0, 0, -0.5], par: true });
    ojos(m, { iris: '#2a6ad0', cejas: false, z: 0.25 }); for (let i = -2; i <= 2; i++) m.l('cabeza', ['#d8f6ff', '#6fd0ff'], i * 0.09, 1.41 - Math.abs(i) * 0.025, 0.12 - Math.abs(i) * 0.03, 0.003, 0.05, 0.24 - Math.abs(i) * 0.05, { r: [0, 0, -i * 0.16], n: 6, em: 0.45, me: 0.5 });
    pieza(m, 'manoD', 'bastonHielo', -0.312, 0.36, 0.03, 0.8);
  },
  mole(m) {
    const P = { plano: true, n: 7 };
    huesosPersona(m);
    m.e('torso', ROCA, 0, 0.82, -0.02, 0.54, 0.6, 0.42, P); m.e('torso', ['#d8d4e4', '#9a95ab'], 0.05, 1.08, 0.05, 0.4, 0.36, 0.34, P);
    m.e('brazoI', ROCA, 0.56, 0.98, 0, 0.23, 0.22, 0.24, { ...P, par: true }); m.e('brazoI', ROCA, 0.63, 0.72, 0.02, 0.17, 0.22, 0.18, { ...P, par: true }); m.e('anteI', ['#d0ccdc', '#7f7a94'], 0.65, 0.38, 0.08, 0.23, 0.24, 0.25, { ...P, par: true });
    m.e('piernaI', ROCA, 0.24, 0.3, 0, 0.2, 0.22, 0.22, { ...P, par: true }); m.k('pantI', ['#9a95ab', '#5f5a74'], 0.24, 0.1, 0.05, 0.36, 0.22, 0.42, { par: true, b: 0.06 });
    m.k('torso', '#2a2438', 0, 1.18, 0.33, 0.46, 0.15, 0.12, { b: 0.05 }); m.e('torso', '#bff4ff', 0.11, 1.18, 0.39, 0.06, 0.045, 0.03, { par: true, em: 1, base: '#7fdcff' });
    m.k('torso', ['#aaa6bc', '#7f7a94'], 0, 1.29, 0.36, 0.52, 0.09, 0.16, { r: [0.2, 0, 0] });
    m.l('torso', 'EQL', 0, 0.86, 0.42, 0.002, 0.11, 0.15, { n: 4, em: 0.6 }); m.l('torso', 'EQL', 0, 0.71, 0.42, 0.11, 0.002, 0.15, { n: 4, em: 0.6 });
    for (const [x, y, z] of [[-0.3, 1.4, 0.02], [0.26, 1.42, -0.1], [0.62, 1.2, 0], [-0.1, 1.47, -0.1]]) m.e('torso', ['#8ed05a', '#4f8a32'], x, y - 0.06, z, 0.18, 0.055, 0.15);
    for (const [x, y, z, r] of [[-0.2, 0.55, 0.36, 0.09], [0.28, 0.62, 0.33, 0.07]]) m.e('torso', ['#8b86a0', '#6e6a84'], x, y, z, r, r, r * 0.6, P);
  },
  cerbatanera(m) {
    persona(m, { piel: ['#dba274', '#a9704a'], ropa: ['#86a857', '#567a30'], manga: ['#dba274', '#a9704a'], pantalon: ['#a86a3a', '#6e4424'], cinto: 'EQ' });
    m.e('cabeza', ['#33262a', '#1a1216'], 0, 1.13, -0.07, 0.3, 0.28, 0.27); m.u('cabeza', ['#33262a', '#1a1216'], [[0, 1.2, -0.22], [0, 0.95, -0.32], [0, 0.65, -0.28]], 0.2, 0.09); m.e('cabeza', ['#dba274', '#a9704a'], 0, 1.07, 0.07, 0.235, 0.215, 0.2); m.k('cabeza', ['#33262a', '#1a1216'], 0, 1.24, 0.21, 0.4, 0.08, 0.12, { b: 0.04 }); ojos(m, { z: 0.255, y: 1.1, cejas: false });
    m.t('cabeza', 'EQ', 0, 1.23, -0.02, 0.297, 0.032, { r: [H2, 0, 0] }); m.f('cabeza', ['#ff6a4a', '#b8321a'], -0.18, 1.3, -0.16, [-0.04, 0, 0.04, 0, 0.05, 0.28, 0, 0.38, -0.05, 0.28], 0.025, { r: [-0.25, 0, 0.35] }); m.f('cabeza', ['#ffffff', '#d8d8d8'], -0.09, 1.31, -0.19, [-0.035, 0, 0.035, 0, 0.04, 0.24, 0, 0.32, -0.04, 0.24], 0.025, { r: [-0.35, 0, 0.1] });
    m.k('cabeza', '#e84a3a', 0.17, 1.02, 0.215, 0.1, 0.025, 0.02, { r: [0, 0.7, 0], par: true }); m.t('torso', ORO, 0, 0.8, 0.02, 0.15, 0.025, { r: [H2 - 0.3, 0, 0] });
    pieza(m, 'manoD', 'cerbatana', -0.312, 0.36, 0.03, 0.72);
  },
  boleador(m) {
    persona(m, { ropa: ['#d8553c', '#8f2f22'], pantalon: ['#f4f0e4', '#cfc6b0'], cinto: ORO, manga: ['#f4f0e4', '#cfc6b0'] });
    m.g('torso', ['#d8553c', '#8f2f22'], 0, 0, 0, [[0.36, 0.42], [0.37, 0.46], [0.3, 0.64], [0.2, 0.79], [0.1, 0.87]], { n: 16, s: [1, 1, 0.88] }); m.g('torso', ORO, 0, 0, 0, [[0.352, 0.5], [0.362, 0.505], [0.348, 0.54], [0.33, 0.54]], { n: 16, s: [1, 1, 0.88] });
    pelo(m); m.t('cabeza', 'EQ', 0, 1.23, -0.02, 0.285, 0.045, { r: [H2 - 0.08, 0, 0] }); m.f('cabeza', 'EQ', 0.05, 1.22, -0.27, [0, 0.03, 0.06, 0, 0.12, -0.25, 0, -0.22], 0.03, { r: [0.5, 0, 0.3] }); bigote(m);
    pieza(m, 'manoD', 'boleadora', -0.312, 0.36, 0.03, 0.66);
  },
  payador(m) {
    persona(m, { ropa: ['#f4f0e4', '#cfc6b0'], pantalon: ['#3a3e58', '#20233a'], cinto: 'EQ', bota: ['#33262a', '#1a1216'] });
    m.g('torso', ['#3a3448', '#201c2c'], 0, 0, -0.012, [[0.25, 0.46], [0.265, 0.55], [0.25, 0.68], [0.17, 0.8]], { n: 16, s: [1.03, 1, 0.92] }); m.f('torso', ['#f4f0e4', '#d8d0bc'], 0, 0.62, 0.205, [-0.08, 0.18, 0.08, 0.18, 0.05, -0.16, -0.05, -0.16], 0.05, { r: [-0.08, 0, 0] }); m.e('torso', 'EQ', 0.05, 0.83, 0.17, 0.075, 0.04, 0.04, { par: true });
    pelo(m); sombrero(m, ['#383347', '#1c1826'], 'EQ', 0, 0.46); bigote(m);
    pieza(m, 'manoI', 'guitarra', 0.312, 0.36, 0.03, 0.62);
  },
  fogonero(m) {
    const T = ['#6a7a9c', '#414d6c'];
    persona(m, { ropa: T, pantalon: T, cinto: 'EQ', manga: ['#d8d2c4', '#a8a292'] });
    m.k('torso', T, 0, 0.62, 0.2, 0.26, 0.24, 0.05); m.k('torso', ORO, 0.09, 0.7, 0.23, 0.045, 0.045, 0.02, { par: true, b: 0.008 }); pelo(m, ['#33262a', '#1a1216']); gorra(m, ['#3c4258', '#22263a']); bigote(m); m.e('cabeza', '#5a4a44', 0.15, 1.02, 0.2, 0.05, 0.03, 0.03); m.e('cabeza', '#5a4a44', -0.05, 1.2, 0.235, 0.05, 0.025, 0.02);
    pieza(m, 'manoD', 'pala', -0.312, 0.36, 0.03, 0.66);
  },
  curandera(m) {
    persona(m, { piel: ['#e8b48a', '#b9805a'], ropa: 'EQ', manga: ['#ffffff', '#d8dce8'], pollera: ['#b0529a', '#6e2a62'], cinto: ORO });
    m.g('cadera', ORO, 0, 0, 0, [[0.345, 0.06], [0.367, 0.065], [0.352, 0.12], [0.33, 0.12]], { n: 16 });
    m.e('cabeza', ['#ffffff', '#ccd2e0'], 0, 1.12, -0.05, 0.305, 0.3, 0.275); m.e('cabeza', ['#e8b48a', '#b9805a'], 0, 1.07, 0.06, 0.235, 0.22, 0.21); m.u('cabeza', ['#d8dce8', '#a8aec0'], [[0.2, 1.05, -0.05], [0.24, 0.85, 0.05], [0.22, 0.62, 0.12]], 0.06, 0.035); m.u('cabeza', ['#d8dce8', '#a8aec0'], [[-0.2, 1.05, -0.05], [-0.24, 0.85, 0.05], [-0.22, 0.62, 0.12]], 0.06, 0.035); ojos(m, { z: 0.25, ceja: '#d8dce8', furia: -0.15 });
    m.k('cabeza', '#7a3a34', 0, 0.955, 0.265, 0.11, 0.025, 0.02); m.t('torso', ['#7ee04a', '#3f9a2a'], 0, 0.8, 0.03, 0.17, 0.035, { r: [H2 - 0.35, 0, 0] });
    pieza(m, 'manoD', 'yuyo', -0.312, 0.36, 0.03, 0.7);
  },
  fisura(m) {
    persona(m, { ropa: 'EQ', manga: 'EQ', ante: 'EQ', pantalon: ['#4a5068', '#2a2e42'], bota: ['#ffffff', '#c8ccd8'], cinto: null, ojos: { r: 0.045, y: 1.09, furia: 0.4 } });
    m.k('torso', ['#ffffff', '#d0d4e0'], 0, 0.6, 0.2, 0.05, 0.36, 0.03, { b: 0.01 }); m.k('brazoI', ['#ffffff', '#d0d4e0'], 0.355, 0.67, 0, 0.025, 0.2, 0.05, { r: [0, 0, 0.2], par: true, b: 0.01 }); m.k('piernaI', ['#ffffff', '#d0d4e0'], 0.215, 0.32, 0, 0.02, 0.2, 0.045, { par: true, b: 0.008 });
    m.t('torso', ORO, 0, 0.78, 0.06, 0.13, 0.02, { r: [H2 - 0.5, 0, 0], me: 0.8 }); m.e('torso', ORO, 0, 0.7, 0.21, 0.035, 0.04, 0.02, { me: 0.8 });
    pelo(m, ['#33262a', '#1a1216']); m.k('cabeza', '#33262a', 0, 0.985, 0.25, 0.14, 0.022, 0.02); m.e('cabeza', '#4a342c', 0, 0.9, 0.17, 0.12, 0.06, 0.09);
    gorra(m, ['#2e3040', '#16171f']); m.k('cabeza', '#ffffff', 0.03, 1.29, 0.235, 0.12, 0.05, 0.02, { r: [-0.5, 0, 0], b: 0.008 }); m.l('cabeza', ['#f4f0e4', '#c8c0ac'], 0.1, 0.97, 0.32, 0.013, 0.013, 0.13, { r: [H2 - 0.3, 0.4, 0], n: 6 }); m.e('cabeza', '#ff8a3a', 0.125, 0.99, 0.385, 0.016, 0.016, 0.016, { em: 1 });
    pieza(m, 'manoD', 'pistola', -0.312, 0.36, 0.03, 0.7);
  },
  milico(m) {
    const U = ['#3a3f58', '#20233a'];
    persona(m, { ropa: U, manga: U, ante: U, pantalon: U, bota: ['#262838', '#14151f'], cinto: ['#1c1d28', '#101018'], ojos: { furia: 0.4 } });
    m.k('torso', ['#2a2e44', '#181a2a'], 0, 0.63, 0.02, 0.44, 0.3, 0.42, { b: 0.07 }); m.k('torso', 'EQ', 0, 0.68, 0.225, 0.4, 0.05, 0.03); m.k('torso', ORO, 0, 0.455, 0.215, 0.07, 0.055, 0.03, { me: 0.8, b: 0.01 }); pelo(m, ['#33262a', '#1a1216']);
    m.g('cabeza', U, 0, 0, 0, [[0.27, 1.19], [0.275, 1.27], [0.33, 1.36], [0.3, 1.41], [0, 1.42]], { n: 18 }); m.g('cabeza', 'EQ', 0, 0, 0, [[0.272, 1.2], [0.288, 1.205], [0.287, 1.25], [0.272, 1.255]], { n: 18 }); m.k('cabeza', ['#1c1d28', '#0c0c12'], 0, 1.18, 0.3, 0.34, 0.035, 0.18, { r: [0.35, 0, 0], b: 0.015, me: 0.5 }); m.e('cabeza', ORO, 0, 1.32, 0.3, 0.045, 0.05, 0.02, { me: 0.8 }); bigote(m);
    pieza(m, 'manoD', 'fusil', -0.312, 0.36, 0.03, 0.62);
  },
  lobizon(m) {
    const L = ['#7a748c', '#474259'], C = ['#b4aec4', '#837c98'];
    persona(m, { piel: L, ropa: L, manga: L, ante: L, guante: L, pantalon: L, bota: L, panza: 1.12, cinto: 'EQ', cabeza: 0 });
    m.e('torso', C, 0, 0.62, 0.11, 0.19, 0.21, 0.15); m.e('torso', L, 0, 0.8, -0.05, 0.29, 0.14, 0.22); for (let i = 0; i < 7; i++) { const a = -1.3 + i * 0.43; m.l('torso', L, Math.sin(a) * 0.24, 0.82, -Math.cos(a) * 0.2, 0.004, 0.07, 0.18, { r: [-0.9, -a, 0], n: 6 }); }
    m.e('cabeza', L, 0, 1.1, 0.02, 0.24, 0.23, 0.24); hocico(m, C, { y: 1.02, z: 0.28, largo: 0.26, r: 0.13, punta: 0.55 }); m.h('boca', 'cabeza', 0, 0.98, 0.2); m.k('boca', C, 0, 0.935, 0.3, 0.15, 0.05, 0.26); for (const x of [0.05]) { m.l('boca', '#ffffff', x, 0.985, 0.4, 0.002, 0.016, 0.06, { par: true, n: 5 }); m.l('cabeza', '#ffffff', x + 0.02, 0.97, 0.36, 0.016, 0.002, 0.07, { par: true, n: 5 }); }
    m.l('cabeza', L, 0.14, 1.38, -0.04, 0.004, 0.09, 0.3, { r: [-0.1, 0, -0.2], par: true, n: 8 }); m.l('cabeza', '#4a3444', 0.14, 1.36, 0.005, 0.003, 0.05, 0.2, { r: [-0.1, 0, -0.2], par: true, n: 6 }); ojos(m, { y: 1.15, z: 0.215, blanco: '#ffd23f', iris: '#2a1010', em: 0.7, ceja: '#2c2838', furia: 0.5 });
    for (const x of [-0.045, 0, 0.045]) m.l('manoI', '#ffffff', 0.312 + x, 0.27, 0.05, 0.014, 0.002, 0.11, { par: true, n: 5 });
    m.h('cola', 'cadera', 0, 0.45, -0.2); m.u('cola', L, [[0, 0.46, -0.18], [0, 0.42, -0.4], [0, 0.3, -0.56]], (t) => 0.05 + Math.sin(t * PI) * 0.06, 0);
  },
  tatu(m) {
    const T = ['#d8b48a', '#a5794e'], C = ['#a58a72', '#6f5a48'];
    persona(m, { piel: T, ropa: T, manga: T, pantalon: T, bota: T, panza: 1.2, cinto: 'EQ', cabeza: 0 });
    m.e('torso', C, 0, 0.66, -0.08, 0.32, 0.33, 0.28); for (let i = 0; i < 4; i++) m.t('torso', ['#8a705a', '#5e4c3c'], 0, 0.62, -0.09, 0.325 - Math.abs(i - 1.5) * 0.03, 0.016, { r: [0, 0, 0], s: [1, 1, 1], arco: PI, n: 14 });
    m.e('cabeza', T, 0, 1.07, 0.04, 0.19, 0.18, 0.2); m.e('cabeza', C, 0, 1.15, -0.02, 0.19, 0.13, 0.2); hocico(m, T, { y: 1.01, z: 0.27, largo: 0.26, r: 0.09, punta: 0.45 }); m.e('cabeza', T, 0.1, 1.29, -0.04, 0.05, 0.1, 0.03, { par: true }); ojos(m, { y: 1.09, z: 0.19, x: 0.09, r: 0.042, cejas: false }); m.t('cabeza', 'EQ', 0, 1.18, 0, 0.19, 0.03, { r: [H2, 0, 0] });
    m.h('cola', 'cadera', 0, 0.42, -0.24); m.u('cola', C, [[0, 0.42, -0.22], [0, 0.22, -0.5], [0, 0.12, -0.8]], 0.075, 0.018);
    pieza(m, 'manoD', 'petardo', -0.312, 0.36, 0.03, 0.75);
  },
  vizcachas(m) {
    const G = ['#b3a78f', '#7c7260'];
    persona(m, { piel: G, ropa: G, manga: G, ante: G, guante: ['#e8c8b0', '#b8937a'], pantalon: G, bota: ['#e8c8b0', '#b8937a'], panza: 1.25, cinto: 'EQ', cara: false, boca: false });
    m.e('torso', ['#efe8d8', '#c4b8a0'], 0, 0.6, 0.12, 0.18, 0.2, 0.14); m.k('cabeza', '#3a342c', 0, 1.09, 0.2, 0.46, 0.09, 0.12, { b: 0.04 }); m.k('cabeza', '#f4efe2', 0, 1.18, 0.185, 0.44, 0.08, 0.12, { b: 0.04 });
    m.e('cabeza', ['#efe8d8', '#c4b8a0'], 0, 1.0, 0.24, 0.12, 0.09, 0.09); m.e('cabeza', '#2a1a24', 0, 1.045, 0.325, 0.03, 0.022, 0.02); m.k('cabeza', '#ffffff', 0, 0.925, 0.3, 0.07, 0.07, 0.02, { b: 0.008 }); m.e('cabeza', '#ffffff', 0.12, 1.1, 0.25, 0.05, 0.05, 0.03, { par: true, em: 0.3 }); m.e('cabeza', '#1b1428', 0.115, 1.1, 0.277, 0.026, 0.028, 0.014, { par: true });
    m.e('cabeza', G, 0.17, 1.36, -0.04, 0.075, 0.13, 0.04, { r: [0, 0, -0.25], par: true }); m.h('cola', 'cadera', 0, 0.42, -0.24); m.u('cola', G, [[0, 0.42, -0.22], [0, 0.36, -0.46], [0, 0.6, -0.62], [0, 0.8, -0.52]], (t) => 0.05 + t * 0.06, 0);
    m.l('manoI', '#ffffff', 0.312, 0.27, 0.05, 0.014, 0.002, 0.1, { par: true, n: 5 });
  },
  // ---------------------------------------------------------------- zombis
  caminantes(m) { zombi(m, { ropa: 'EQ', manga: 'EQ', cinto: null }); m.e('torso', '#8ab860', 0.07, 0.62, 0.19, 0.07, 0.06, 0.03); },
  corredor(m) { zombi(m, { ropa: ['#f2eee2', '#bfb8a4'], manga: ZOM, cinto: 'EQ' }); m.e('torso', '#a8202a', 0.05, 0.6, 0.19, 0.1, 0.07, 0.03); m.e('torso', '#a8202a', -0.09, 0.72, 0.17, 0.05, 0.05, 0.03); },
  enterrados(m) { zombi(m, { ropa: ['#94704a', '#5e452c'], manga: ['#94704a', '#5e452c'], cinto: 'EQ' }); for (const [x, y, z] of [[0.12, 0.66, 0.17], [-0.15, 0.52, 0.18], [0.05, 0.86, -0.17]]) m.e('torso', '#4a3420', x, y, z, 0.06, 0.045, 0.04); m.e('cabeza', '#6a4a2c', -0.12, 1.33, 0.05, 0.12, 0.05, 0.1); },
  escupidor(m) { zombi(m, { ropa: ['#7d6a44', '#4f4229'], manga: ['#7d6a44', '#4f4229'], cinto: 'EQ' }); m.e('cabeza', ['#dcff7a', '#8ed22a'], 0, 0.95, 0.27, 0.13, 0.11, 0.08, { em: 0.7 }); m.e('torso', ['#dcff7a', '#8ed22a'], 0, 0.8, 0.17, 0.12, 0.1, 0.07, { em: 0.5 }); m.l('cabeza', ['#dcff7a', '#8ed22a'], 0.05, 0.84, 0.3, 0.03, 0.012, 0.14, { em: 0.7, n: 6 }); },
  hinchado(m) { zombi(m, { ropa: ['#cdea86', '#8ab84a'], manga: ZOM, cinto: null, panza: 1.1 }); m.e('torso', ['#cdea86', '#86b448'], 0, 0.56, 0.04, 0.42, 0.37, 0.4); m.e('torso', '#f4ff9a', 0.2, 0.68, 0.33, 0.07, 0.07, 0.05, { em: 0.7 }); m.e('torso', '#f4ff9a', -0.24, 0.5, 0.32, 0.055, 0.055, 0.04, { em: 0.7 }); m.e('torso', '#f4ff9a', 0.05, 0.42, 0.42, 0.045, 0.045, 0.03, { em: 0.7 }); m.g('torso', 'EQ', 0, 0, 0, [[0.36, 0.76], [0.31, 0.86], [0.15, 0.9]], { n: 16 }); },
  blindado(m) { zombi(m, { ropa: ['#ff9a3a', '#cc6414'], manga: ZOM, cinto: 'EQ', mechas: false }); m.g('torso', '#f4f8ff', 0, 0, 0, [[0.232, 0.6], [0.248, 0.605], [0.243, 0.66], [0.22, 0.66]], { n: 16, s: [1, 1, 0.88], em: 0.3 }); m.g('cabeza', ORO, 0, 0, 0, [[0, 1.17], [0.35, 1.165], [0.37, 1.19], [0.3, 1.21], [0.285, 1.32], [0.17, 1.44], [0, 1.47]], { n: 18, me: 0.5 }); m.k('cabeza', '#e0a020', 0, 1.42, -0.02, 0.07, 0.09, 0.44, { b: 0.03 }); pieza(m, 'manoD', 'pala', -0.312, 0.36, 0.03, 0.62); },
  gigante(m) { zombi(m, { ropa: 'EQ', manga: ZOM, cinto: CUERO, panza: 1.25 }); m.k('torso', ['#2a3a6c', '#1a2448'], 0.12, 0.62, 0.02, 0.07, 0.42, 0.46, { par: true }); m.e('torso', ORO, 0.12, 0.72, 0.25, 0.03, 0.03, 0.02, { par: true }); m.e('brazoI', ZOM, 0.31, 0.68, 0, 0.12, 0.16, 0.13, { par: true }); m.e('anteI', ZOM, 0.315, 0.46, 0.01, 0.105, 0.14, 0.11, { par: true }); m.e('manoI', ZOM, 0.315, 0.32, 0.03, 0.12, 0.11, 0.12, { par: true }); },
  abominacion(m) {
    const A = ['#b8cc84', '#7d8f56'], R = ['#d8a08a', '#a86a5a'];
    zombi(m, { ropa: A, manga: A, ante: R, cinto: 'EQ', panza: 1.5, pantalon: ['#8a9668', '#5c6744'], mechas: false });
    m.e('torso', A, 0, 0.7, -0.08, 0.46, 0.36, 0.4); m.e('torso', R, 0.2, 0.62, 0.14, 0.22, 0.22, 0.2); for (let i = 0; i < 6; i++) m.k('torso', '#3a2a30', -0.06 + i * 0.012, 0.5 + i * 0.085, 0.335 - Math.abs(i - 2) * 0.03, 0.12, 0.018, 0.03, { b: 0.006 });
    m.e('brazoI', A, 0.42, 0.74, 0, 0.17, 0.2, 0.18, { par: true }); m.e('anteI', R, 0.4, 0.5, 0.02, 0.13, 0.18, 0.14, { par: true }); m.e('manoI', A, 0.38, 0.3, 0.04, 0.15, 0.14, 0.15, { par: true });
    m.h('extra', 'torso', -0.2, 0.9, -0.2); m.l('extra', A, -0.3, 1.0, -0.1, 0.07, 0.09, 0.36, { r: [0.5, 0, 0.5] }); m.e('extra', R, -0.4, 1.17, 0.0, 0.1, 0.1, 0.1); m.l('cabeza', METAL, 0.29, 1.05, 0, 0.035, 0.035, 0.09, { r: [0, 0, H2], par: true, me: 0.8, n: 8 });
  },
  nigromante(m) {
    const T = ['#5c3c7c', '#2f1c46'];
    persona(m, { piel: HUESO, ropa: T, manga: T, ante: T, guante: HUESO, pollera: T, cinto: 'EQ', cara: false, boca: false });
    m.g('cadera', 'EQ', 0, 0, 0, [[0.345, 0.03], [0.372, 0.05], [0.362, 0.1], [0.33, 0.11]], { n: 16 }); m.e('cabeza', T, 0, 1.14, -0.05, 0.335, 0.34, 0.31); m.e('cabeza', '#140c1c', 0, 1.07, 0.13, 0.225, 0.23, 0.18); m.e('cabeza', HUESO, 0, 1.08, 0.16, 0.175, 0.165, 0.14); m.k('cabeza', HUESO, 0, 0.95, 0.22, 0.17, 0.08, 0.12, { b: 0.03 });
    m.e('cabeza', '#140c1c', 0.07, 1.1, 0.285, 0.055, 0.06, 0.03, { par: true }); m.e('cabeza', '#7dff5a', 0.07, 1.1, 0.305, 0.03, 0.034, 0.02, { par: true, em: 1, base: '#7dff5a' }); m.l('cabeza', T, 0, 1.44, -0.16, 0.01, 0.14, 0.24, { r: [-0.8, 0, 0] });
    pieza(m, 'manoD', 'bastonCalavera', -0.312, 0.36, 0.03, 0.8);
  },
  vampiro(m) {
    const N = ['#38304c', '#1a1428'], P = ['#eef2f8', '#b8c0d0'];
    persona(m, { piel: P, ropa: N, manga: N, ante: N, guante: P, pantalon: N, bota: ['#262030', '#120e18'], cinto: 'EQ', ojos: { blanco: '#ff3a3a', iris: '#5a0008', em: 1, furia: 0.5 }, boca: '#5a0a14' });
    m.f('torso', '#ffffff', 0, 0.66, 0.2, [-0.06, 0.16, 0.06, 0.16, 0, -0.12], 0.04); m.l('cabeza', '#ffffff', 0.035, 0.935, 0.245, 0.012, 0.002, 0.05, { par: true, n: 5 }); m.g('cabeza', ['#2a2236', '#140e1c'], 0, 0, -0.03, [[0.285, 1.12], [0.292, 1.17], [0.25, 1.31], [0.13, 1.39], [0, 1.4]], { n: 16 }); m.f('cabeza', ['#2a2236', '#140e1c'], 0, 1.28, 0.23, [-0.1, 0.06, 0.1, 0.06, 0, -0.08], 0.05, { r: [-0.3, 0, 0] }); m.l('cabeza', P, 0.29, 1.14, -0.02, 0.005, 0.045, 0.16, { r: [0, 0, -0.6], par: true, n: 6 });
    for (const [l, s] of [['I', 1], ['D', -1]]) m.h('ala' + l, 'torso', 0.12 * s, 0.76, -0.17).h('punta' + l, 'ala' + l, 0.55 * s, 0.86, -0.2);
    m.f('alaI', 'EQO', 0.12, 0.76, -0.19, [0, 0.06, 0.43, 0.2, 0.4, -0.2, 0.2, -0.12, 0.06, -0.3], 0.03, { par: true }); m.f('puntaI', 'EQO', 0.55, 0.86, -0.19, [0, 0.1, 0.36, 0.14, 0.42, -0.26, 0.22, -0.16, 0.0, -0.3], 0.03, { par: true }); m.u('alaI', N, [[0.1, 0.78, -0.18], [0.34, 0.95, -0.2], [0.55, 0.97, -0.19]], 0.03, 0.022, { par: true }); m.u('puntaI', N, [[0.55, 0.97, -0.19], [0.8, 1.01, -0.19], [0.94, 0.92, -0.19]], 0.022, 0.01, { par: true });
    m.f('torso', N, 0.1, 0.85, -0.06, [-0.1, -0.06, 0.2, -0.1, 0.24, 0.16, 0.05, 0.06], 0.04, { r: [0, 0.7, 0], par: true });
  },
  llorona(m) {
    const B = ['#ffffff', '#bcd0e6'], P = ['#dcecf8', '#a4bcd4'], N = ['#2c2a3a', '#14121c'];
    persona(m, { piel: P, ropa: B, manga: B, ante: B, pollera: B, cinto: 'EQ', cara: false, boca: false });
    m.e('cabeza', N, 0, 1.12, -0.06, 0.305, 0.3, 0.27); m.u('cabeza', N, [[0, 1.2, -0.2], [0, 0.85, -0.28], [0, 0.45, -0.26], [0, 0.2, -0.3]], (t) => 0.25 - t * 0.13, 0); m.u('cabeza', N, [[0.22, 1.22, 0.06], [0.27, 0.95, 0.1], [0.24, 0.62, 0.16]], 0.075, 0.03, { par: true }); m.e('cabeza', P, 0, 1.07, 0.06, 0.225, 0.22, 0.2);
    m.e('cabeza', '#1a1830', 0.09, 1.1, 0.225, 0.055, 0.07, 0.035, { par: true }); m.e('cabeza', '#aef0ff', 0.088, 1.1, 0.25, 0.022, 0.026, 0.015, { par: true, em: 1 }); m.e('cabeza', '#1a1830', 0, 0.955, 0.225, 0.045, 0.06, 0.03); m.u('cabeza', '#8fdcff', [[0.095, 1.05, 0.255], [0.1, 0.97, 0.245], [0.1, 0.9, 0.21]], 0.014, 0.018, { par: true, em: 0.7 });
    m.g('cadera', B, 0, 0, 0, [[0.36, 0.0], [0.42, 0.03], [0.36, 0.12], [0.3, 0.14]], { n: 16 });
  },
  perrosZ(m) {
    const C = ['#92a372', '#5c6b44'];
    cuatroPatas(m, C, { L: 0.85, A: 0.56, G: 0.17, pata: 0.05 });
    for (let i = 0; i < 4; i++) m.t('cuerpo', HUESO, 0, 0.44, -0.12 + i * 0.1, 0.165, 0.016, { arco: PI, n: 12 });
    m.g('cuerpo', 'EQ', 0, 0.45, 0.26, [[0.15, -0.03], [0.18, -0.02], [0.18, 0.03], [0.15, 0.04]], { r: [H2, 0, 0] });
    m.h('cabeza', 'cuello', 0, 0.62, 0.42).h('boca', 'cabeza', 0, 0.58, 0.48); m.l('cuello', C, 0, 0.58, 0.37, 0.09, 0.12, 0.22, { r: [0.9, 0, 0] }); m.e('cabeza', C, 0, 0.67, 0.47, 0.14, 0.13, 0.16); hocico(m, C, { y: 0.63, z: 0.62, largo: 0.2, r: 0.085, punta: 0.7 }); m.k('boca', C, 0, 0.555, 0.62, 0.11, 0.04, 0.22);
    for (let i = 0; i < 3; i++) m.l('cabeza', '#ffffff', 0.045, 0.59, 0.6 + i * 0.05, 0.012, 0.002, 0.05, { par: true, n: 5 }); m.l('cabeza', C, 0.09, 0.81, 0.42, 0.003, 0.05, 0.15, { r: [-0.2, 0, -0.35], par: true, n: 6 }); m.e('cabeza', '#ff4a3a', 0.075, 0.7, 0.59, 0.03, 0.032, 0.02, { par: true, em: 1 }); m.u('cola', C, [[0, 0.52, -0.4], [0, 0.62, -0.56], [0, 0.82, -0.6]], 0.03, 0.01);
  },
  cuervosZ(m) { const N = ['#4a4e5e', '#23252f']; ave(m, N, { R: 0.13, y: 0.3, e: 0.42, ala: N, patas: ['#7a6a4a', '#5a4c32'], plumas: 4 }); m.g('cuerpo', 'EQ', 0, 0.3, 0, [[0.12, -0.02], [0.136, 0], [0.12, 0.03]], { r: [H2 - 0.3, 0, 0] }); m.e('cabeza', N, 0, 0.42, 0.17, 0.11, 0.1, 0.11); m.l('cabeza', ['#ffb03a', '#c8701a'], 0, 0.4, 0.31, 0.002, 0.04, 0.17, { r: [H2, 0, 0], n: 6 }); m.e('cabeza', '#ff3a3a', 0.06, 0.44, 0.25, 0.032, 0.032, 0.02, { par: true, em: 1 }); m.l('cabeza', N, 0, 0.53, 0.12, 0.003, 0.03, 0.12, { r: [-0.6, 0, 0], n: 5 }); },
  // ---------------------------------------------------------------- jinetes
  carpincho(m) {
    const C = ['#b98250', '#7d5130'];
    cuatroPatas(m, C, { L: 1.35, A: 0.82, G: 0.36, pata: 0.1, casco: ['#5a3a24', '#3a2416'] });
    m.h('cabeza', 'cuello', 0, 0.82, 0.62); m.e('cuello', C, 0, 0.74, 0.55, 0.26, 0.27, 0.28); m.k('cabeza', C, 0, 0.86, 0.82, 0.38, 0.38, 0.5, { b: 0.14 }); m.k('cabeza', ['#8a5c38', '#5e3c22'], 0, 0.82, 1.06, 0.33, 0.28, 0.12, { b: 0.06 }); m.e('cabeza', '#2a1a14', 0.075, 0.88, 1.12, 0.03, 0.022, 0.02, { par: true }); m.e('cabeza', C, 0.16, 1.07, 0.66, 0.06, 0.07, 0.04, { par: true });
    m.e('cabeza', '#ffffff', 0.18, 0.96, 0.86, 0.03, 0.05, 0.05, { par: true, em: 0.2 }); m.e('cabeza', '#1b1428', 0.197, 0.96, 0.87, 0.02, 0.032, 0.032, { par: true }); m.k('cuerpo', 'EQ', 0, 0.83, 0, 0.56, 0.09, 0.44, { b: 0.04 });
    const cap = m.num.cabeza; jinete(m, 0.9, -0.02, { ropa: 'EQ', cinto: ORO, k: 0.74, extra: (j) => { j.g('cabeza', 'EQO', 0, 0, 0, [[0.283, 1.12], [0.295, 1.15], [0.27, 1.28], [0.16, 1.38], [0, 1.4]], { n: 16 }); bigote(j); pieza(j, 'manoD', 'maza', -0.312, 0.36, 0.03, 0.72); } }); m.num.testa = cap;
  },
  granadero(m) { caballo(m, ['#8f5c38', '#5a3720'], PELO); const c = m.num.cabeza; jinete(m, 1.02, -0.06, { ropa: 'EQ', manga: 'EQ', cinto: ORO, pantalon: ['#ffffff', '#c8ccd8'], bota: ['#2a2838', '#14131c'], guante: ['#ffffff', '#d0d4e0'], k: 0.7, extra: (j) => { j.f('torso', '#ffffff', 0, 0.62, 0.21, [-0.09, 0.17, 0.09, 0.17, 0.04, -0.14, -0.04, -0.14], 0.03); j.g('cabeza', ['#2e3044', '#17182a'], 0, 0, 0, [[0.27, 1.18], [0.285, 1.2], [0.25, 1.52], [0.27, 1.56], [0, 1.57]], { n: 16 }); j.g('cabeza', ORO, 0, 0, 0, [[0.28, 1.19], [0.295, 1.195], [0.288, 1.235], [0.27, 1.24]], { n: 16, me: 0.7 }); j.e('cabeza', 'EQL', 0, 1.6, 0.16, 0.06, 0.09, 0.06); j.e('cabeza', ORO, 0, 1.38, 0.25, 0.055, 0.06, 0.02, { me: 0.8 }); j.k('cabeza', ['#1c1d28', '#0c0c12'], 0, 1.17, 0.29, 0.32, 0.03, 0.16, { r: [0.35, 0, 0], b: 0.012 }); bigote(j); j.e('torso', ORO, 0.24, 0.8, 0, 0.11, 0.04, 0.1, { par: true, me: 0.7 }); pieza(j, 'manoD', 'lanza', -0.312, 0.36, 0.03, 0.85); } }); m.num.testa = c; },
  pampero(m) { caballo(m, ['#fbfcff', '#c0c8d8'], ['#b8e4ff', '#6fb0e8']); const c = m.num.cabeza; jinete(m, 1.02, -0.06, { ropa: 'EQ', manga: 'EQ', cinto: ORO, pantalon: ['#f4f0e4', '#cfc6b0'], k: 0.7, extra: (j) => { pelo(j); sombrero(j, ['#4a332a', '#2a1c18']); bigote(j); j.f('torso', 'EQL', 0, 0.8, -0.2, [-0.18, 0, 0.18, 0, 0.3, -0.5, -0.3, -0.5], 0.03, { r: [0.5, 0, 0] }); pieza(j, 'manoD', 'facon', -0.312, 0.36, 0.03, 0.72); } }); m.num.testa = c; },
  jinete(m) { caballo(m, ['#5a566c', '#322f40'], ['#7dff6a', '#2f9a2c'], true); const c = m.num.cabeza; jinete(m, 1.02, -0.06, { ropa: ['#3a3248', '#1e1828'], manga: ['#3a3248', '#1e1828'], ante: ['#3a3248', '#1e1828'], guante: HUESO, pantalon: ['#3a3248', '#1e1828'], cinto: 'EQ', cabeza: 0, k: 0.72, extra: (j) => { j.e('torso', ['#c8303a', '#7a141c'], 0, 0.87, 0, 0.1, 0.04, 0.09); j.g('torso', ['#3a3248', '#1e1828'], 0, 0, 0, [[0.14, 0.82], [0.2, 0.93], [0.17, 0.93], [0.11, 0.84]], { n: 14 }); j.f('torso', 'EQ', 0, 0.82, -0.2, [-0.2, 0, 0.2, 0, 0.34, -0.6, -0.34, -0.6], 0.03, { r: [0.45, 0, 0] }); pieza(j, 'manoD', 'guadana', -0.312, 0.36, 0.03, 0.8); } }); m.num.testa = c; },
  motochorros(m) {
    m.h('cuerpo', null, 0, 0.3, 0).h('ruedaF', 'cuerpo', 0, 0.24, 0.56).h('ruedaT', 'cuerpo', 0, 0.24, -0.5).h('manubrio', 'cuerpo', 0, 0.7, 0.4);
    for (const [n, z] of [['ruedaF', 0.56], ['ruedaT', -0.5]]) { m.t(n, ['#34364a', '#1c1d2a'], 0, 0.24, z, 0.185, 0.06, { r: [0, H2, 0] }); m.l(n, METAL, 0, 0.24, z, 0.07, 0.07, 0.09, { r: [0, 0, H2], me: 0.8 }); for (let i = 0; i < 3; i++) m.k(n, METAL, 0, 0.24, z, 0.03, 0.34, 0.025, { r: [(i * PI) / 3, 0, 0], me: 0.6, b: 0.01 }); }
    m.k('cuerpo', ['#5a6078', '#2c3042'], 0, 0.33, 0.02, 0.2, 0.24, 0.42, { me: 0.5 }); m.e('cuerpo', 'EQ', 0, 0.56, 0.18, 0.13, 0.11, 0.22, { me: 0.4 }); m.k('cuerpo', ['#2a2838', '#14131c'], 0, 0.56, -0.24, 0.2, 0.09, 0.62, { b: 0.04 }); m.l('cuerpo', METAL, 0.13, 0.24, -0.34, 0.045, 0.035, 0.5, { r: [H2 - 0.1, 0, 0], me: 0.9 }); m.l('manubrio', METAL, 0.05, 0.47, 0.49, 0.022, 0.022, 0.52, { r: [-0.3, 0, 0], par: true, me: 0.8, n: 8 }); m.l('manubrio', METAL, 0, 0.74, 0.38, 0.02, 0.02, 0.46, { r: [0, 0, H2], me: 0.8, n: 8 }); m.e('manubrio', '#fff6c0', 0, 0.64, 0.5, 0.08, 0.08, 0.05, { em: 0.9 }); m.k('cuerpo', 'EQ', 0, 0.47, 0.56, 0.13, 0.03, 0.34, { r: [0.1, 0, 0] });
    // el de atrás (tira piedras) y el que maneja
    const pibe = (z, y, o) => jinete(m, y, z, { ropa: o.c, manga: o.c, ante: o.c, pantalon: ['#4a5068', '#2a2e42'], bota: ['#ffffff', '#c8ccd8'], cinto: null, k: 0.62, extra: o.x });
    pibe(-0.02, 0.62, { c: ['#3c4258', '#22263a'], x: (j) => { j.g('cabeza', ['#e84a3a', '#8f2018'], 0, 0, 0, [[0.3, 0.92], [0.33, 1.0], [0.32, 1.2], [0.22, 1.38], [0, 1.44]], { n: 16, me: 0.6 }); j.k('cabeza', ['#2a3a5a', '#101828'], 0, 1.11, 0.22, 0.42, 0.16, 0.2, { b: 0.06, me: 0.9 }); } });
    for (const n of ['cadera', 'torso', 'cabeza', 'brazoI', 'brazoD', 'anteI', 'anteD', 'manoI', 'manoD', 'piernaI', 'piernaD', 'pantI', 'pantD']) { m.num['c_' + n] = m.num[n]; }
    pibe(-0.4, 0.66, { c: 'EQ', x: (j) => { pelo(j, ['#33262a', '#1a1216']); gorra(j, ['#2e3040', '#16171f']); pieza(j, 'manoD', 'piedra', -0.312, 0.36, 0.03, 0.8); } });
  },
  // ---------------------------------------------------------------- animales
  yaguarete(m) {
    const C = ['#ffb84a', '#d07f1e'], P = ['#fff0cc', '#e0c48a'];
    cuatroPatas(m, C, { L: 1.25, A: 0.76, G: 0.25, pata: 0.082, panza: P });
    m.h('cabeza', 'cuello', 0, 0.8, 0.56).h('boca', 'cabeza', 0, 0.74, 0.66); m.e('cuello', C, 0, 0.72, 0.5, 0.18, 0.19, 0.2); m.e('cabeza', C, 0, 0.88, 0.7, 0.21, 0.19, 0.2); m.e('cabeza', P, 0.055, 0.81, 0.87, 0.075, 0.062, 0.07, { par: true }); m.e('cabeza', '#3a1a1a', 0, 0.86, 0.93, 0.036, 0.026, 0.025); m.e('boca', P, 0, 0.755, 0.83, 0.085, 0.045, 0.09); for (const x of [0.045]) m.l('cabeza', '#ffffff', x, 0.77, 0.905, 0.014, 0.002, 0.075, { par: true, n: 5 });
    m.e('cabeza', C, 0.15, 1.05, 0.64, 0.06, 0.065, 0.035, { par: true }); m.e('cabeza', '#3a2414', 0.15, 1.05, 0.665, 0.035, 0.04, 0.02, { par: true }); ojos(m, { y: 0.92, z: 0.865, x: 0.1, r: 0.045, blanco: '#d8ff7a', iris: '#1a1a10', em: 0.35, ceja: '#7a4414' });
    const r = [[0.2, 0.78, 0.2], [0.235, 0.66, 0.02], [0.2, 0.8, -0.14], [0.24, 0.62, -0.3], [0.225, 0.62, 0.3], [0.14, 0.86, 0.05], [0.13, 0.86, -0.3], [0.2, 0.74, -0.42]]; for (const [x, y, z] of r) m.e('cuerpo', '#4a2a12', x * 0.98, y, z, 0.05, 0.05, 0.06, { par: true }); for (const [x, y, z] of r.slice(0, 5)) m.e('cuerpo', '#e08a22', x * 1.03, y, z, 0.028, 0.03, 0.035, { par: true }); m.e('cabeza', '#4a2a12', 0.05, 1.035, 0.74, 0.024, 0.02, 0.03, { par: true });
    m.g('cuello', 'EQ', 0, 0.76, 0.54, [[0.18, -0.03], [0.205, -0.02], [0.205, 0.03], [0.18, 0.04]], { r: [0.9, 0, 0] }); m.u('cola', C, [[0, 0.72, -0.58], [0, 0.66, -0.86], [0, 0.86, -1.08], [0, 1.08, -1.0]], 0.05, 0.04); m.e('cola', '#4a2a12', 0, 1.09, -0.98, 0.055, 0.06, 0.055);
  },
  llama(m) {
    const C = ['#fffaf0', '#d6c8ac'];
    cuatroPatas(m, C, { L: 0.98, A: 0.86, G: 0.27, pata: 0.066, casco: ['#8a7458', '#5e4c38'] });
    for (const [x, y, z] of [[0.18, 0.75, 0.25], [0.2, 0.72, -0.05], [0.18, 0.74, -0.33], [0, 0.95, 0.3], [0, 0.93, -0.35]]) m.e('cuerpo', C, x, y, z, 0.14, 0.13, 0.15, x ? { par: true } : {});
    m.h('cabeza', 'cuello', 0, 1.34, 0.5); m.u('cuello', C, [[0, 0.72, 0.36], [0, 1.0, 0.45], [0, 1.36, 0.46]], 0.19, 0.12); m.e('cabeza', C, 0, 1.4, 0.52, 0.14, 0.13, 0.16); hocico(m, C, { y: 1.35, z: 0.68, largo: 0.16, r: 0.09, punta: 0.75 }); m.e('cabeza', C, 0, 1.53, 0.48, 0.11, 0.08, 0.1); m.l('cabeza', C, 0.09, 1.59, 0.43, 0.012, 0.045, 0.24, { r: [-0.1, 0, -0.2], par: true, n: 7 }); m.l('cabeza', '#e8b4a0', 0.09, 1.58, 0.45, 0.006, 0.025, 0.16, { r: [-0.1, 0, -0.2], par: true, n: 6 }); ojos(m, { y: 1.43, z: 0.63, x: 0.09, r: 0.034, cejas: false });
    m.k('cuerpo', 'EQ', 0, 0.85, -0.05, 0.6, 0.2, 0.5, { b: 0.08 }); m.k('cuerpo', ORO, 0, 0.79, -0.05, 0.615, 0.045, 0.51, { b: 0.02 }); m.t('cuello', 'EQ', 0, 1.12, 0.455, 0.15, 0.03, { r: [H2, 0, 0] }); m.e('cola', C, 0, 0.8, -0.52, 0.09, 0.12, 0.1);
  },
  mula(m) {
    const C = ['#8f7466', '#5c4840'];
    cuatroPatas(m, C, { L: 1.05, A: 0.8, G: 0.25, pata: 0.068, casco: ['#33262a', '#1a1216'], panza: ['#c8b4a4', '#98806e'] });
    m.h('cabeza', 'cuello', 0, 1.0, 0.54); m.u('cuello', C, [[0, 0.68, 0.38], [0, 0.88, 0.5], [0, 1.02, 0.54]], 0.18, 0.12); m.e('cabeza', C, 0, 1.05, 0.6, 0.13, 0.13, 0.17); m.k('cabeza', ['#d8c8b8', '#a89484'], 0, 0.99, 0.78, 0.17, 0.16, 0.18, { b: 0.07 }); m.l('cabeza', C, 0.08, 1.28, 0.52, 0.01, 0.05, 0.32, { r: [-0.15, 0, -0.18], par: true, n: 8 }); ojos(m, { y: 1.09, z: 0.72, x: 0.095, r: 0.036, furia: -0.3 }); m.f('cuello', ['#33262a', '#1a1216'], 0, 1.0, 0.38, [-0.06, -0.24, 0.05, -0.2, 0.08, 0.2, -0.03, 0.2], 0.05, { r: [0, H2, 0] });
    for (const s of [0.19]) { m.l('cuerpo', ['#a8663a', '#6e4022'], s, 0.98, -0.02, 0.13, 0.13, 0.34, { r: [H2, 0, 0], par: true, n: 12 }); for (const z of [-0.12, 0.08]) m.t('cuerpo', ['#4d536b', '#2b2f42'], s, 0.98, z, 0.132, 0.016, { par: true }); } m.k('cuerpo', 'EQ', 0, 0.8, -0.02, 0.56, 0.12, 0.42, { b: 0.05 }); m.u('cuerpo', '#e8dcb8', [[0, 1.06, -0.02], [0.03, 1.2, 0.02], [-0.02, 1.32, 0]], 0.018, 0.014); m.e('cuerpo', '#fff2a0', -0.02, 1.34, 0, 0.05, 0.05, 0.05, { em: 1 }); m.u('cola', ['#33262a', '#1a1216'], [[0, 0.74, -0.5], [0, 0.6, -0.62], [0, 0.42, -0.6]], (t) => 0.02 + t * 0.045, 0);
  },
  gliptodonte(m) {
    const C = ['#d0ae7c', '#8f6f44'], P = ['#a88a62', '#6e5538'];
    cuatroPatas(m, P, { L: 1.5, A: 0.7, G: 0.42, pata: 0.14, casco: ['#e8dcc0', '#b8a888'] });
    m.g('cuerpo', C, 0, 0, 0, [[0.62, 0.32], [0.68, 0.36], [0.66, 0.62], [0.52, 0.95], [0.28, 1.15], [0, 1.22]], { n: 20, s: [1, 1, 1.35] }); m.g('cuerpo', 'EQ', 0, 0, 0, [[0.62, 0.36], [0.7, 0.37], [0.7, 0.44], [0.62, 0.46]], { n: 20, s: [1, 1, 1.35] });
    for (let a = 0; a < 3; a++) for (let i = 0; i < 9 - a * 2; i++) { const t = (i / (9 - a * 2)) * PI * 2 + a * 0.35, R = [0.655, 0.53, 0.34][a], y = [0.62, 0.92, 1.1][a]; m.e('cuerpo', ['#e8c890', '#b08c58'], Math.sin(t) * R, y, Math.cos(t) * R * 1.35, 0.13, 0.12, 0.15, { n: 7, plano: true }); }
    m.h('cabeza', 'cuello', 0, 0.55, 0.86); m.e('cabeza', P, 0, 0.55, 0.98, 0.2, 0.19, 0.22); m.k('cabeza', C, 0, 0.68, 0.94, 0.3, 0.1, 0.32, { b: 0.05 }); hocico(m, P, { y: 0.5, z: 1.18, largo: 0.14, r: 0.12, punta: 0.8 }); ojos(m, { y: 0.6, z: 1.15, x: 0.12, r: 0.04 }); m.u('cola', P, [[0, 0.45, -0.85], [0, 0.4, -1.15], [0, 0.5, -1.4]], 0.13, 0.08); m.e('cola', C, 0, 0.52, -1.48, 0.17, 0.17, 0.17); for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; m.l('cola', HUESO, Math.cos(a) * 0.2, 0.52 + Math.sin(a) * 0.2, -1.48, 0.003, 0.05, 0.16, { r: [0, 0, a - H2], n: 6 }); }
  },
  yacare(m) {
    const C = ['#82a850', '#4d6a2c'], P = ['#d8d898', '#a8a868'];
    m.h('cuerpo', null, 0, 0.26, 0).h('cabeza', 'cuerpo', 0, 0.32, 0.55).h('boca', 'cabeza', 0, 0.26, 0.62).h('cola', 'cuerpo', 0, 0.26, -0.55).h('cola2', 'cola', 0, 0.26, -1.0);
    for (const [n, z] of [['F', 0.34], ['T', -0.4]]) for (const [l, s] of [['I', 1], ['D', -1]]) m.h('pata' + n + l, 'cuerpo', 0.24 * s, 0.24, z).h('cana' + n + l, 'pata' + n + l, 0.34 * s, 0.16, z);
    m.e('cuerpo', C, 0, 0.3, 0, 0.29, 0.2, 0.68); m.e('cuerpo', P, 0, 0.22, 0, 0.25, 0.15, 0.62); for (const n of ['F', 'T']) { const z = n === 'F' ? 0.34 : -0.4; m.e(`pata${n}I`, C, 0.3, 0.22, z, 0.12, 0.09, 0.1, { par: true }); m.l(`cana${n}I`, C, 0.36, 0.12, z, 0.06, 0.05, 0.18, { par: true }); m.k(`cana${n}I`, C, 0.37, 0.035, z + 0.05, 0.14, 0.06, 0.2, { par: true, b: 0.025 }); }
    m.k('cabeza', C, 0, 0.36, 0.76, 0.34, 0.16, 0.34, { b: 0.07 }); m.k('cabeza', C, 0, 0.35, 1.12, 0.24, 0.1, 0.52, { b: 0.045 }); m.k('boca', P, 0, 0.255, 1.0, 0.23, 0.07, 0.74, { b: 0.03 }); m.e('cabeza', C, 0.05, 0.41, 1.33, 0.035, 0.03, 0.04, { par: true }); m.e('cabeza', C, 0.12, 0.45, 0.72, 0.07, 0.07, 0.08, { par: true }); m.e('cabeza', '#ffe04a', 0.14, 0.47, 0.77, 0.045, 0.045, 0.04, { par: true, em: 0.5 }); m.e('cabeza', '#1a1a10', 0.15, 0.47, 0.805, 0.012, 0.035, 0.014, { par: true });
    for (let i = 0; i < 6; i++) { m.l('cabeza', '#ffffff', 0.108, 0.285, 0.92 + i * 0.075, 0.018, 0.002, 0.06, { par: true, n: 5 }); if (i < 5) m.l('boca', '#ffffff', 0.095, 0.305, 0.96 + i * 0.075, 0.002, 0.016, 0.05, { par: true, n: 5 }); }
    for (let i = 0; i < 6; i++) m.l('cuerpo', ['#5f8038', '#466028'], 0.09, 0.5 - Math.abs(i - 2.5) * 0.012, 0.42 - i * 0.17, 0.003, 0.05, 0.11, { par: true, n: 4 }); m.k('cuerpo', 'EQ', 0, 0.44, 0.1, 0.36, 0.1, 0.2, { b: 0.04 }); m.u('cola', C, [[0, 0.28, -0.5], [0, 0.24, -0.8], [0, 0.18, -1.02]], 0.19, 0.12); m.u('cola2', C, [[0, 0.18, -1.0], [0, 0.13, -1.3], [0, 0.1, -1.6]], 0.12, 0.02); for (let i = 0; i < 4; i++) m.l(i < 2 ? 'cola' : 'cola2', ['#5f8038', '#466028'], 0, 0.42 - i * 0.055, -0.68 - i * 0.2, 0.003, 0.05, 0.13, { n: 4 });
  },
  yarara(m) {
    const C = ['#a89a5a', '#6b6034']; const n = 7;
    for (let i = 0; i < n; i++) m.h('a' + i, i ? 'a' + (i - 1) : null, 0, 0.12, 0.5 - i * 0.24);
    for (let i = 0; i < n; i++) { const z = 0.5 - i * 0.24, r = 0.13 * (1 - Math.pow(i / n, 2) * 0.7); m.u('a' + i, C, [[0, 0.13, z + 0.05], [0, 0.13, z - 0.12], [0, 0.13, z - 0.3]], r, r * 0.92); if (i < n - 1) for (const s of [0, 1]) m.e('a' + i, '#4a3a20', s ? 0.06 : -0.06, 0.13 + r * 0.75, z - 0.05 - s * 0.12, 0.07, 0.035, 0.05); }
    m.h('cabeza', 'a0', 0, 0.16, 0.55).h('boca', 'cabeza', 0, 0.4, 0.72); m.u('a0', C, [[0, 0.13, 0.48], [0, 0.28, 0.62], [0, 0.42, 0.62]], 0.13, 0.1); m.e('cabeza', C, 0, 0.5, 0.72, 0.15, 0.09, 0.2); m.e('boca', ['#e8dca0', '#b8a868'], 0, 0.43, 0.74, 0.12, 0.04, 0.17); m.l('cabeza', '#ffffff', 0.05, 0.42, 0.85, 0.012, 0.002, 0.09, { par: true, n: 5 }); m.e('cabeza', '#ffd23f', 0.1, 0.54, 0.8, 0.035, 0.032, 0.03, { par: true, em: 0.6 }); m.e('cabeza', '#1a1010', 0.115, 0.54, 0.823, 0.01, 0.026, 0.012, { par: true }); m.u('boca', '#ff4a5a', [[0, 0.45, 0.88], [0, 0.45, 1.0], [0.03, 0.47, 1.08]], 0.012, 0.006); m.t('a0', 'EQ', 0, 0.36, 0.63, 0.115, 0.03, { r: [H2 - 0.2, 0, 0] });
  },
  sapo(m) {
    const C = ['#8fe052', '#4f9a2c'], P = ['#f4ffc0', '#c8dc80'];
    m.h('cuerpo', null, 0, 0.16, 0).h('cabeza', 'cuerpo', 0, 0.3, 0.1).h('boca', 'cabeza', 0, 0.26, 0.2); for (const [l, s] of [['I', 1], ['D', -1]]) m.h('pata' + l, 'cuerpo', 0.22 * s, 0.14, -0.1).h('mano' + l, 'cuerpo', 0.18 * s, 0.14, 0.15);
    m.e('cuerpo', C, 0, 0.23, -0.02, 0.27, 0.2, 0.28); m.e('cuerpo', P, 0, 0.19, 0.08, 0.21, 0.15, 0.21); m.e('cabeza', C, 0, 0.34, 0.14, 0.24, 0.13, 0.19); m.k('boca', '#5a1a24', 0, 0.3, 0.26, 0.34, 0.03, 0.14, { b: 0.012 }); m.e('cabeza', C, 0.13, 0.47, 0.14, 0.085, 0.085, 0.08, { par: true }); m.e('cabeza', '#ffffff', 0.135, 0.485, 0.19, 0.06, 0.062, 0.045, { par: true, em: 0.3 }); m.e('cabeza', '#1b1428', 0.13, 0.485, 0.225, 0.032, 0.036, 0.02, { par: true });
    m.e('pataI', C, 0.25, 0.13, -0.12, 0.1, 0.12, 0.17, { r: [-0.5, 0.3, 0], par: true }); m.k('pataI', C, 0.29, 0.03, 0.0, 0.14, 0.05, 0.24, { par: true, b: 0.02 }); m.l('manoI', C, 0.2, 0.1, 0.18, 0.04, 0.035, 0.18, { par: true, n: 8 }); m.k('manoI', C, 0.21, 0.025, 0.22, 0.12, 0.045, 0.12, { par: true, b: 0.018 }); for (const [x, z] of [[0.1, -0.12], [-0.12, -0.05], [0.02, -0.2]]) m.e('cuerpo', ['#5fae34', '#3f7c22'], x, 0.4, z, 0.045, 0.03, 0.045); m.g('cuerpo', 'EQ', 0, 0.2, 0, [[0.265, 0], [0.285, 0.02], [0.272, 0.06], [0.25, 0.06]], { s: [1, 1, 1.03] });
  },
  hormiga(m) {
    const C = ['#c8503a', '#7a2418'];
    m.h('cuerpo', null, 0, 0.25, 0).h('cabeza', 'cuerpo', 0, 0.3, 0.22).h('boca', 'cabeza', 0, 0.28, 0.4); for (let i = 0; i < 3; i++) for (const [l, s] of [['I', 1], ['D', -1]]) m.h('p' + i + l, 'cuerpo', 0.08 * s, 0.24, 0.12 - i * 0.12);
    m.e('cuerpo', C, 0, 0.26, 0.02, 0.12, 0.11, 0.17); m.e('cuerpo', C, 0, 0.32, -0.32, 0.19, 0.18, 0.24); m.g('cuerpo', 'EQ', 0, 0.32, -0.32, [[0.17, -0.04], [0.2, -0.03], [0.2, 0.04], [0.17, 0.05]], { r: [H2, 0, 0], s: [1, 1, 0.95] }); m.e('cabeza', C, 0, 0.33, 0.33, 0.16, 0.14, 0.15); ojos(m, { y: 0.38, z: 0.44, x: 0.085, r: 0.042, furia: 0.4 }); m.u('boca', ['#4a1a14', '#2a0e0a'], [[0.07, 0.27, 0.43], [0.11, 0.26, 0.54], [0.03, 0.26, 0.6]], 0.03, 0.008, { par: true }); m.u('cabeza', C, [[0.06, 0.44, 0.38], [0.12, 0.6, 0.44], [0.16, 0.62, 0.6]], 0.016, 0.012, { par: true });
    for (let i = 0; i < 3; i++) m.u(`p${i}I`, C, [[0.08, 0.24, 0.12 - i * 0.12], [0.26, 0.32, 0.18 - i * 0.18], [0.36, 0.02, 0.24 - i * 0.24]], 0.028, 0.018, { par: true, n: 6 });
  },
  // ---------------------------------------------------------------- los que vuelan
  buho(m) { const C = ['#ff9a4a', '#d8551e'], A = ['#e85a24', '#a83210']; ave(m, C, { R: 0.27, y: 0.45, e: 0.85, ala: A, pecho: ['#ffe0a0', '#ffb45a'], punta: ORO, patas: ORO }); m.g('cuerpo', 'EQ', 0, 0.38, 0.02, [[0.25, -0.03], [0.278, -0.02], [0.278, 0.03], [0.25, 0.04]], { r: [-0.15, 0, 0] }); m.e('cabeza', C, 0, 0.78, 0.12, 0.26, 0.23, 0.23); m.l('cabeza', A, 0.17, 1.02, 0.08, 0.004, 0.08, 0.24, { r: [0, 0, -0.35], par: true, n: 7 }); m.e('cabeza', ['#ffe8b8', '#ffc87a'], 0.105, 0.8, 0.29, 0.115, 0.115, 0.06, { par: true }); m.e('cabeza', '#ffd23f', 0.105, 0.8, 0.325, 0.08, 0.08, 0.045, { par: true, em: 0.7 }); m.e('cabeza', '#1b1428', 0.1, 0.8, 0.36, 0.045, 0.05, 0.02, { par: true }); m.l('cabeza', ORO, 0, 0.7, 0.36, 0.004, 0.05, 0.13, { r: [H2 + 0.7, 0, 0], n: 6 }); },
  condor(m) { const N = ['#454154', '#211f2c']; ave(m, N, { R: 0.23, y: 0.42, e: 1.15, ala: N, pecho: N, punta: ['#f4f6fb', '#c4c9d6'], patas: ['#e8c890', '#b8944a'], plumas: 6 }); m.t('cuerpo', ['#ffffff', '#d4d8e4'], 0, 0.62, 0.16, 0.12, 0.055, { r: [H2 - 0.5, 0, 0] }); m.g('cuerpo', 'EQ', 0, 0.42, 0, [[0.2, -0.02], [0.238, 0], [0.2, 0.04]], { r: [-0.3, 0, 0] }); m.u('cabeza', ['#f09a8a', '#b8564a'], [[0, 0.6, 0.18], [0, 0.72, 0.28], [0, 0.78, 0.36]], 0.08, 0.075); m.e('cabeza', ['#f09a8a', '#c05a4c'], 0, 0.8, 0.39, 0.105, 0.1, 0.115); m.e('cabeza', '#d84a4a', 0, 0.9, 0.42, 0.03, 0.05, 0.07); m.u('cabeza', ['#fff4d8', '#d8b87a'], [[0, 0.79, 0.47], [0, 0.8, 0.6], [0, 0.71, 0.66]], 0.05, 0.012); ojos(m, { y: 0.83, z: 0.465, x: 0.065, r: 0.026, furia: 0.5 }); },
  tucan(m) { const N = ['#3c3a4e', '#1a1824']; ave(m, N, { R: 0.19, y: 0.36, e: 0.55, ala: N, pecho: ['#ffffff', '#e0e4ec'], patas: 'EQL', plumas: 4 }); m.e('cabeza', N, 0, 0.58, 0.14, 0.15, 0.14, 0.15); m.e('cabeza', '#ffffff', 0, 0.55, 0.2, 0.115, 0.1, 0.1); m.u('cabeza', ['#ffc23a', '#f0621a'], [[0, 0.6, 0.26], [0, 0.65, 0.42], [0, 0.6, 0.6], [0, 0.5, 0.68]], (t) => 0.085 * (1 - t * 0.7), 0); m.e('cabeza', '#1b1428', 0, 0.505, 0.685, 0.035, 0.05, 0.035); m.e('cabeza', '#5ad0ff', 0.1, 0.62, 0.235, 0.045, 0.045, 0.03, { par: true, em: 0.4 }); m.e('cabeza', '#1b1428', 0.11, 0.62, 0.256, 0.022, 0.024, 0.015, { par: true }); },
  murcielagos(m) { const C = ['#7a5a9c', '#46305e']; m.h('cuerpo', null, 0, 0.3, 0); for (const [l, s] of [['I', 1], ['D', -1]]) m.h('ala' + l, 'cuerpo', 0.1 * s, 0.34, 0).h('punta' + l, 'ala' + l, 0.38 * s, 0.36, 0); m.e('cuerpo', C, 0, 0.32, 0, 0.17, 0.17, 0.16); m.l('cuerpo', C, 0.1, 0.53, 0, 0.004, 0.065, 0.19, { r: [0, 0, -0.25], par: true, n: 6 }); m.e('cuerpo', '#ffe04a', 0.065, 0.36, 0.14, 0.045, 0.048, 0.03, { par: true, em: 0.9 }); m.e('cuerpo', '#1b1428', 0.06, 0.36, 0.167, 0.018, 0.022, 0.012, { par: true }); m.k('cuerpo', '#2a1430', 0, 0.255, 0.14, 0.14, 0.05, 0.04, { b: 0.015 }); m.l('cuerpo', '#ffffff', 0.04, 0.245, 0.165, 0.014, 0.002, 0.06, { par: true, n: 5 }); m.g('cuerpo', 'EQ', 0, 0.2, 0, [[0.12, -0.02], [0.15, 0], [0.13, 0.03]], {}); m.f('alaI', C, 0.1, 0.34, 0, [0, 0.08, 0.28, 0.16, 0.3, -0.14, 0.14, -0.08, 0.02, -0.14], 0.028, { par: true }); m.f('puntaI', C, 0.38, 0.36, 0, [0, 0.14, 0.28, 0.08, 0.32, -0.16, 0.14, -0.09, 0.02, -0.16], 0.028, { par: true }); },
  abejas(m) { m.h('cuerpo', null, 0, 0.28, 0); for (const [l, s] of [['I', 1], ['D', -1]]) m.h('ala' + l, 'cuerpo', 0.05 * s, 0.42, -0.02); for (let i = 0; i < 5; i++) { const r = [0.09, 0.15, 0.17, 0.14, 0.08][i]; m.e('cuerpo', i % 2 ? ['#3a3040', '#1c1620'] : ['#ffd84a', '#e09a1a'], 0, 0.28, -0.16 + i * 0.075, r, r * 0.95, 0.075); } m.l('cuerpo', '#1c1620', 0, 0.27, -0.3, 0.003, 0.03, 0.14, { r: [-H2, 0, 0], n: 5 }); m.e('cuerpo', ['#3a3040', '#1c1620'], 0, 0.3, 0.22, 0.12, 0.115, 0.1); m.e('cuerpo', '#ffffff', 0.07, 0.32, 0.29, 0.05, 0.055, 0.03, { par: true, em: 0.4 }); m.e('cuerpo', '#1b1428', 0.06, 0.32, 0.315, 0.022, 0.026, 0.012, { par: true }); m.u('cuerpo', 'EQ', [[0.05, 0.4, 0.24], [0.07, 0.5, 0.3], [0.1, 0.5, 0.38]], 0.014, 0.022, { par: true }); m.f('alaI', ['#f4fbff', '#c4e0f8'], 0.05, 0.42, -0.02, [0, 0.02, 0.2, 0.12, 0.3, 0.04, 0.24, -0.08, 0.05, -0.06], 0.02, { r: [H2 - 0.3, 0, 0.35], par: true, em: 0.35 }); },
  luzMala(m) { const C = ['#f2fff8', '#6affc8']; m.h('cuerpo', null, 0, 0.45, 0).h('cola', 'cuerpo', 0, 0.32, 0).h('cola2', 'cola', 0, 0.16, -0.08); m.e('cuerpo', C, 0, 0.62, 0, 0.27, 0.27, 0.25, { em: 0.75 }); m.u('cola', C, [[0, 0.5, 0], [0, 0.32, -0.02], [0, 0.18, -0.08]], 0.22, 0.12, { em: 0.7 }); m.u('cola2', C, [[0, 0.18, -0.08], [0, 0.04, -0.16], [0, 0.02, -0.32]], 0.12, 0.015, { em: 0.7 }); m.e('cuerpo', '#123c34', 0.1, 0.66, 0.215, 0.055, 0.075, 0.035, { par: true }); m.e('cuerpo', '#ffffff', 0.09, 0.69, 0.245, 0.018, 0.02, 0.01, { par: true, em: 1 }); m.e('cuerpo', '#123c34', 0, 0.53, 0.225, 0.045, 0.055, 0.03); m.g('cuerpo', 'EQ', 0, 0.45, 0, [[0.225, -0.03], [0.255, -0.01], [0.24, 0.04]]); },
  globo(m) {
    m.h('cuerpo', null, 0, 1.3, 0).h('canasta', 'cuerpo', 0, 0.9, 0).h('manoD', 'canasta', 0, 0.2, 0);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; m.mete(gajo(a, 0.62), 'cuerpo', i % 2 ? '#f6f8ff' : 'EQ', 0, 1.42, 0, {}); } m.g('cuerpo', ORO, 0, 0, 0, [[0.2, 0.82], [0.235, 0.83], [0.24, 0.88], [0.2, 0.89]]);
    for (const [x, z] of [[0.17, 0.17], [-0.17, 0.17], [0.17, -0.17], [-0.17, -0.17]]) m.l('canasta', '#d8c090', x, 0.66, z, 0.012, 0.012, 0.42, { n: 5 }); m.k('canasta', ['#c8904a', '#8a5a2a'], 0, 0.38, 0, 0.46, 0.28, 0.46, { b: 0.06 }); m.k('canasta', ['#e0b06a', '#b07a3a'], 0, 0.52, 0, 0.5, 0.06, 0.5, { b: 0.025 }); m.e('canasta', PIEL, 0, 0.64, 0, 0.13, 0.13, 0.12); m.g('canasta', 'EQ', 0, 0, 0, [[0.135, 0.66], [0.14, 0.69], [0.1, 0.77], [0, 0.79]]); ojos(m, { h: 'canasta', y: 0.645, z: 0.112, x: 0.05, r: 0.028, cejas: false }); m.k('canasta', '#33262a', 0, 0.59, 0.12, 0.12, 0.025, 0.02, { b: 0.008 }); m.e('manoD', ['#4d536b', '#1a1c2a'], 0, 0.12, 0, 0.11, 0.11, 0.11, { me: 0.6 });
  },
  // ---------------------------------------------------------------- el ñandú y los vehículos
  nandu(m) {
    const G = ['#a8a2b4', '#6e687e'], B = ['#e8c890', '#b08a4a'];
    m.h('cuerpo', null, 0, 0.72, 0).h('cuello', 'cuerpo', 0, 0.84, 0.24).h('cabeza', 'cuello', 0, 1.3, 0.34).h('cola', 'cuerpo', 0, 0.78, -0.34); for (const [l, s] of [['I', 1], ['D', -1]]) m.h('pierna' + l, 'cuerpo', 0.12 * s, 0.6, 0).h('pant' + l, 'pierna' + l, 0.12 * s, 0.34, -0.04);
    m.e('cuerpo', G, 0, 0.78, -0.02, 0.26, 0.24, 0.38, { r: [-0.15, 0, 0] }); m.e('cuerpo', ['#8a8498', '#5a5468'], 0.2, 0.8, -0.06, 0.1, 0.17, 0.32, { par: true }); for (let i = -2; i <= 2; i++) m.f('cola', G, i * 0.05, 0.82, -0.32, [-0.05, 0, 0.05, 0, 0.06, -0.26, -0.06, -0.26], 0.04, { r: [1.9, 0, i * 0.3] });
    m.e('piernaI', G, 0.12, 0.52, 0, 0.09, 0.15, 0.1, { par: true }); m.l('piernaI', B, 0.12, 0.4, -0.02, 0.035, 0.03, 0.16, { par: true, n: 8 }); m.l('pantI', B, 0.12, 0.19, -0.02, 0.032, 0.028, 0.34, { r: [-0.1, 0, 0], par: true, n: 8 }); m.k('pantI', B, 0.12, 0.03, 0.06, 0.12, 0.05, 0.24, { par: true, b: 0.02 });
    m.u('cuello', G, [[0, 0.82, 0.24], [0, 1.02, 0.4], [0, 1.2, 0.36], [0, 1.34, 0.36]], 0.11, 0.055); m.t('cuello', 'EQ', 0, 1.0, 0.385, 0.085, 0.03, { r: [H2 + 0.5, 0, 0] }); m.e('cabeza', G, 0, 1.37, 0.4, 0.09, 0.085, 0.12); m.l('cabeza', B, 0, 1.35, 0.57, 0.004, 0.05, 0.2, { r: [H2, 0, 0], n: 7 }); m.e('cabeza', '#ffffff', 0.065, 1.4, 0.44, 0.035, 0.038, 0.035, { par: true, em: 0.3 }); m.e('cabeza', '#1b1428', 0.085, 1.4, 0.455, 0.018, 0.024, 0.02, { par: true }); for (let i = 0; i < 3; i++) m.l('cabeza', G, (i - 1) * 0.03, 1.48, 0.34, 0.003, 0.018, 0.12, { r: [-0.5, 0, -(i - 1) * 0.4], n: 5 });
  },
  trochita(m) {
    const N = ['#4d536b', '#262a3a'], R = ['#d8403a', '#8f1c22'];
    m.h('cuerpo', null, 0, 0.4, 0); for (let i = 0; i < 3; i++) m.h('rueda' + i, 'cuerpo', 0, 0.22, 0.42 - i * 0.42);
    m.k('cuerpo', N, 0, 0.36, 0, 0.62, 0.14, 1.75, { b: 0.05 }); m.l('cuerpo', N, 0, 0.72, 0.28, 0.3, 0.3, 0.98, { r: [H2, 0, 0], n: 18, me: 0.5 }); for (const z of [0, 0.35, 0.68]) m.t('cuerpo', z === 0.35 ? 'EQ' : ORO, 0, 0.72, z, 0.305, 0.022, { me: 0.6 }); m.l('cuerpo', ['#5f667e', '#343a4e'], 0, 0.72, 0.79, 0.26, 0.26, 0.05, { r: [H2, 0, 0], n: 18 }); m.e('cuerpo', '#fff6c0', 0, 0.86, 0.83, 0.1, 0.1, 0.05, { em: 1 }); m.t('cuerpo', ORO, 0, 0.86, 0.83, 0.105, 0.02, { me: 0.8 });
    m.e('cuerpo', '#ffffff', 0.09, 0.67, 0.815, 0.05, 0.05, 0.02, { par: true }); m.e('cuerpo', '#1b1428', 0.085, 0.67, 0.832, 0.022, 0.026, 0.01, { par: true });
    m.g('cuerpo', N, 0, 1.0, 0.55, [[0.09, 0], [0.09, 0.2], [0.15, 0.32], [0.13, 0.34], [0, 0.3]]); m.l('cuerpo', ORO, 0, 1.06, 0.2, 0.09, 0.1, 0.13, { me: 0.8 }); m.k('cuerpo', R, 0, 0.86, -0.52, 0.66, 0.72, 0.5, { b: 0.05 }); m.k('cuerpo', N, 0, 1.26, -0.52, 0.78, 0.08, 0.66, { b: 0.035 }); m.k('cuerpo', '#bfe6ff', 0.33, 1.0, -0.52, 0.03, 0.24, 0.3, { par: true, em: 0.4 }); m.k('cuerpo', '#bfe6ff', 0.17, 1.02, -0.26, 0.2, 0.2, 0.03, { par: true, em: 0.4 }); m.f('cuerpo', R, 0, 0.3, 0.9, [-0.34, 0.1, 0.34, 0.1, 0.42, -0.2, -0.42, -0.2], 0.12, { r: [-0.5, 0, 0] });
    for (let i = 0; i < 3; i++) { const z = 0.42 - i * 0.42, h = 'rueda' + i; m.l(h, ['#6a7088', '#3a3f54'], 0.3, 0.2, z, 0.2, 0.2, 0.09, { r: [0, 0, H2], par: true, n: 16 }); m.t(h, METAL, 0.345, 0.2, z, 0.165, 0.025, { r: [0, H2, 0], par: true, me: 0.8 }); for (let k = 0; k < 2; k++) m.k(h, METAL, 0.35, 0.2, z, 0.02, 0.32, 0.035, { r: [k * H2, 0, 0], par: true, b: 0.008 }); } m.k('cuerpo', METAL, 0.385, 0.2, 0, 0.03, 0.05, 0.9, { par: true, me: 0.8, b: 0.012 });
  },
  tanque(m) {
    const V = ['#8aa056', '#516130'], O = ['#4a5236', '#2a2f1e'];
    m.h('cuerpo', null, 0, 0.4, 0).h('torreta', 'cuerpo', 0, 0.86, -0.05).h('canon', 'torreta', 0, 1.02, 0.3); for (let i = 0; i < 5; i++) m.h('rueda' + i, 'cuerpo', 0, 0.26, 0.72 - i * 0.36);
    m.k('cuerpo', O, 0.56, 0.28, 0, 0.34, 0.5, 2.0, { par: true, b: 0.2 }); for (let i = 0; i < 5; i++) { m.l('rueda' + i, ['#7a8262', '#454b32'], 0.73, 0.26, 0.72 - i * 0.36, 0.15, 0.15, 0.08, { r: [0, 0, H2], par: true, n: 12 }); m.k('rueda' + i, '#2a2f1e', 0.775, 0.26, 0.72 - i * 0.36, 0.02, 0.2, 0.04, { par: true, b: 0.008 }); m.e('rueda' + i, METAL, 0.775, 0.26, 0.72 - i * 0.36, 0.03, 0.05, 0.05, { par: true, me: 0.6 }); } for (let i = 0; i < 9; i++) m.k('cuerpo', '#2a2f1e', 0.56, 0.53, 0.8 - i * 0.2, 0.36, 0.03, 0.06, { par: true, b: 0.01 });
    m.k('cuerpo', V, 0, 0.58, 0, 0.98, 0.34, 1.84, { b: 0.1 }); m.k('cuerpo', V, 0, 0.66, 0.86, 0.92, 0.2, 0.4, { r: [0.6, 0, 0], b: 0.05 }); m.k('cuerpo', 'EQ', 0.5, 0.66, 0, 0.03, 0.07, 1.6, { par: true, b: 0.012 }); m.k('cuerpo', '#fff6c0', 0.34, 0.6, 1.02, 0.14, 0.09, 0.06, { par: true, em: 0.8 });
    m.g('torreta', V, 0, 0, -0.08, [[0.46, 0.8], [0.5, 0.86], [0.46, 1.06], [0.3, 1.18], [0, 1.2]], { n: 18, s: [1, 1, 1.15] }); m.g('torreta', 'EQ', 0, 0, -0.08, [[0.48, 0.87], [0.51, 0.88], [0.502, 0.94], [0.47, 0.95]], { n: 18, s: [1, 1, 1.15] }); m.l('torreta', O, 0.14, 1.2, -0.16, 0.16, 0.18, 0.09, { n: 14 }); m.l('canon', V, 0, 1.0, 0.98, 0.075, 0.09, 1.2, { r: [H2, 0, 0], n: 12 }); m.l('canon', O, 0, 1.0, 1.62, 0.115, 0.115, 0.22, { r: [H2, 0, 0], n: 12 }); m.k('canon', V, 0, 1.0, 0.42, 0.32, 0.26, 0.24, { b: 0.08 }); m.l('torreta', '#2a2f1e', -0.3, 1.5, -0.4, 0.01, 0.014, 0.7, { n: 5 }); m.f('torreta', 'EQ', -0.3, 1.74, -0.4, [0, 0.1, 0, -0.1, -0.34, 0], 0.025, { r: [0, H2, 0] });
    m.e('torreta', '#ffffff', 0.17, 1.07, 0.36, 0.075, 0.08, 0.05, { par: true, em: 0.2 }); m.e('torreta', '#1b1428', 0.16, 1.07, 0.405, 0.035, 0.042, 0.02, { par: true });
  },
  helicoptero(m) {
    m.h('cuerpo', null, 0, 0.5, 0).h('rotor', 'cuerpo', 0, 1.02, 0).h('rotor2', 'cuerpo', 0.08, 0.72, -1.25).h('canon', 'cuerpo', 0, 0.3, 0.5);
    m.e('cuerpo', 'EQ', 0, 0.56, 0.05, 0.38, 0.36, 0.56, { me: 0.4 }); m.e('cuerpo', ['#cfeeff', '#6fb4e8'], 0, 0.62, 0.28, 0.33, 0.27, 0.37, { me: 1, em: 0.15 }); m.u('cuerpo', 'EQ', [[0, 0.62, -0.4], [0, 0.66, -0.85], [0, 0.72, -1.25]], 0.16, 0.06); m.f('cuerpo', 'EQO', 0, 0.74, -1.25, [-0.08, 0.36, 0.1, 0.3, 0.14, -0.04, -0.1, -0.04], 0.05, { r: [0, H2, 0] }); m.f('cuerpo', 'EQO', 0, 0.7, -1.05, [-0.3, 0, 0.3, 0, 0.24, -0.14, -0.24, -0.14], 0.04, { r: [H2, 0, 0] });
    m.l('cuerpo', ['#5a6078', '#343a4e'], 0, 0.95, 0, 0.05, 0.08, 0.16); m.e('rotor', ['#5a6078', '#343a4e'], 0, 1.04, 0, 0.09, 0.05, 0.09); for (let i = 0; i < 2; i++) m.k('rotor', ['#4a5068', '#2a2e42'], 0, 1.06, 0, 2.5, 0.025, 0.13, { r: [0, i * H2, 0], b: 0.01 }); for (let i = 0; i < 2; i++) m.k('rotor2', ['#4a5068', '#2a2e42'], 0.08, 0.74, -1.25, 0.02, 0.5, 0.06, { r: [i * H2, 0, 0], b: 0.008 });
    m.u('cuerpo', METAL, [[0.3, 0.1, -0.5], [0.3, 0.05, -0.3], [0.3, 0.05, 0.4], [0.3, 0.14, 0.6]], 0.03, 0.03, { par: true, me: 0.8 }); for (const z of [-0.2, 0.25]) m.l('cuerpo', METAL, 0.27, 0.16, z, 0.022, 0.022, 0.24, { r: [0, 0, 0.3], par: true, n: 6 }); m.l('canon', ['#4d536b', '#2b2f42'], 0.22, 0.28, 0.52, 0.045, 0.045, 0.44, { r: [H2, 0, 0], par: true, me: 0.6 }); m.k('cuerpo', '#ffffff', 0.37, 0.52, -0.08, 0.03, 0.08, 0.34, { par: true, b: 0.012 });
  },
  patrullero(m) {
    m.h('cuerpo', null, 0, 0.35, 0).h('ruedaF', 'cuerpo', 0, 0.2, 0.62).h('ruedaT', 'cuerpo', 0, 0.2, -0.62);
    m.k('cuerpo', ['#ffffff', '#c4cbda'], 0, 0.42, 0, 0.98, 0.34, 2.1, { b: 0.13, me: 0.4 }); m.k('cuerpo', 'EQ', 0, 0.42, 0, 1.0, 0.11, 2.0, { b: 0.04 }); m.k('cuerpo', ['#ffffff', '#c4cbda'], 0, 0.72, -0.1, 0.82, 0.34, 1.05, { b: 0.14, me: 0.4 }); m.k('cuerpo', ['#a8dcf8', '#4a7ca8'], 0, 0.72, 0.36, 0.7, 0.24, 0.2, { r: [-0.5, 0, 0], b: 0.05, me: 1 }); m.k('cuerpo', ['#a8dcf8', '#4a7ca8'], 0.4, 0.73, -0.1, 0.05, 0.2, 0.74, { par: true, b: 0.02, me: 1 }); m.k('cuerpo', ['#a8dcf8', '#4a7ca8'], 0, 0.72, -0.6, 0.66, 0.2, 0.1, { b: 0.04, me: 1 });
    m.k('cuerpo', ['#33364a', '#1c1e2a'], 0, 0.92, -0.05, 0.56, 0.05, 0.18, { b: 0.02 }); m.k('cuerpo', '#ff3a3a', 0.15, 0.97, -0.05, 0.22, 0.1, 0.15, { em: 1, b: 0.04 }); m.k('cuerpo', '#3a7aff', -0.15, 0.97, -0.05, 0.22, 0.1, 0.15, { em: 1, b: 0.04 }); m.e('cuerpo', '#fff6c0', 0.34, 0.46, 1.03, 0.1, 0.075, 0.05, { par: true, em: 1 }); m.k('cuerpo', '#ff4a4a', 0.36, 0.47, -1.04, 0.16, 0.08, 0.04, { par: true, em: 0.7 }); m.k('cuerpo', ['#5a6078', '#343a4e'], 0, 0.31, 1.03, 0.9, 0.1, 0.1, { b: 0.04 }); m.k('cuerpo', ['#33364a', '#1c1e2a'], 0, 0.42, 1.045, 0.4, 0.07, 0.03, { b: 0.012 });
    for (const [n, z] of [['ruedaF', 0.62], ['ruedaT', -0.62]]) { m.l(n, ['#34364a', '#1c1d2a'], 0.42, 0.2, z, 0.2, 0.2, 0.16, { r: [0, 0, H2], par: true, n: 16 }); m.l(n, METAL, 0.49, 0.2, z, 0.11, 0.11, 0.05, { r: [0, 0, H2], par: true, n: 12, me: 0.8 }); m.k(n, '#4a5068', 0.52, 0.2, z, 0.015, 0.18, 0.035, { par: true, b: 0.006 }); }
  },
  // ---------------------------------------------------------------- las del barrio (v3.3)
  bondi(m) {
    m.h('cuerpo', null, 0, 0.35, 0).h('ruedaF', 'cuerpo', 0, 0.22, 0.72).h('ruedaT', 'cuerpo', 0, 0.22, -0.72).h('bandera', 'cuerpo', 0.55, 1.35, -0.2); const V = ['#a8dcf8', '#4a7ca8'];
    m.k('cuerpo', ['#ffffff', '#c4cbda'], 0, 0.86, 0, 1.02, 0.94, 2.3, { b: 0.14 }); m.k('cuerpo', 'EQ', 0, 0.56, 0, 1.05, 0.3, 2.32, { b: 0.1 }); m.k('cuerpo', 'EQL', 0, 1.3, 0, 0.94, 0.1, 2.1, { b: 0.04 }); m.k('cuerpo', V, 0, 1.0, 1.13, 0.86, 0.44, 0.08, { b: 0.03, me: 1 }); m.k('cuerpo', V, 0, 1.0, -1.13, 0.7, 0.34, 0.08, { b: 0.03, me: 1 });
    for (let i = 0; i < 4; i++) m.k('cuerpo', V, 0.5, 1.0, -0.72 + i * 0.46, 0.06, 0.32, 0.36, { par: true, b: 0.02, me: 1 }); m.k('cuerpo', '#1d1a28', 0, 1.26, 1.15, 0.6, 0.12, 0.05, { b: 0.015 }); for (let i = 0; i < 3; i++) m.k('cuerpo', '#ffb03a', -0.14 + i * 0.14, 1.26, 1.18, 0.08, 0.07, 0.02, { em: 1, b: 0.008 });
    m.e('cuerpo', '#fff6c0', 0.36, 0.56, 1.16, 0.1, 0.09, 0.05, { par: true, em: 1 }); m.k('cuerpo', '#ff4a4a', 0.38, 0.56, -1.16, 0.12, 0.1, 0.04, { par: true, em: 0.7 }); m.k('cuerpo', ['#5a6078', '#343a4e'], 0, 0.38, 1.14, 1.0, 0.1, 0.12, { b: 0.04 });
    for (const [n, z] of [['ruedaF', 0.72], ['ruedaT', -0.72]]) { m.l(n, ['#34364a', '#1c1d2a'], 0.44, 0.22, z, 0.22, 0.22, 0.18, { r: [0, 0, H2], par: true, n: 16 }); m.l(n, METAL, 0.52, 0.22, z, 0.11, 0.11, 0.05, { r: [0, 0, H2], par: true, n: 12, me: 0.8 }); m.k(n, '#4a5068', 0.55, 0.22, z, 0.015, 0.2, 0.035, { par: true, b: 0.006 }); }
    // los hinchas van asomados por el techo
    for (const [x, z, c, b] of [[0.22, 0.35, PIEL, 'EQ'], [-0.24, -0.1, ['#dba274', '#a9704a'], '#ffffff'], [0.2, -0.6, PIEL, 'EQL']]) { m.e('cuerpo', 'EQ', x, 1.42, z, 0.15, 0.14, 0.12); m.e('cuerpo', c, x, 1.66, z, 0.13, 0.13, 0.125); m.g('cuerpo', b, x, 1.66, z, [[0.135, 0.02], [0.14, 0.06], [0.08, 0.14], [0, 0.155]], { n: 12 }); m.l('cuerpo', c, x + 0.16, 1.62, z, 0.03, 0.035, 0.3, { r: [0, 0, -0.5] }); for (const s of [1, -1]) m.e('cuerpo', '#241b30', x + s * 0.045, 1.67, z + 0.12, 0.018, 0.022, 0.012); m.k('cuerpo', '#5a1420', x, 1.6, z + 0.118, 0.06, 0.04, 0.02, { b: 0.008 }); }
    m.l('cuerpo', PALO, 0.55, 1.55, -0.2, 0.02, 0.024, 1.0, { n: 7 }); m.f('bandera', 'EQ', 0.57, 1.88, -0.2, [0, 0.17, 0, 0.06, 0.62, 0.06, 0.62, 0.17], 0.03, { r: [0, H2, 0] }); m.f('bandera', '#ffffff', 0.57, 1.88, -0.2, [0, 0.06, 0, -0.06, 0.62, -0.06, 0.62, 0.06], 0.03, { r: [0, H2, 0] }); m.f('bandera', 'EQ', 0.57, 1.88, -0.2, [0, -0.06, 0, -0.17, 0.62, -0.17, 0.62, -0.06], 0.03, { r: [0, H2, 0] });
  },
  hincha(m) {
    persona(m, { ropa: 'EQ', manga: '#ffffff', pantalon: ['#5a78b8', '#34477a'], bota: ['#ffffff', '#b8c0d0'], cinto: null, boca: '#5a1420' }); pelo(m, ['#3a2a22', '#1c1412']); m.k('torso', '#ffffff', 0, 0.62, 0, 0.12, 0.42, 0.42, { b: 0.03 });
    for (const x of [-0.09, 0, 0.09]) m.k('cabeza', x ? 'EQ' : '#ffffff', x, 1.24, 0.2, 0.09, 0.06, 0.12, { b: 0.02 }); m.t('torso', 'EQL', 0, 0.83, 0, 0.17, 0.055, { r: [H2, 0, 0], n: 18 }); m.k('torso', 'EQL', 0.1, 0.66, 0.19, 0.09, 0.3, 0.05, { r: [-0.12, 0, 0.12], b: 0.02 }); pieza(m, 'manoD', 'palo', -0.312, 0.36, 0.03, 0.8);
  },
  abuela(m) {
    const G = ['#f2f2f8', '#b4b6c8']; persona(m, { ropa: 'EQ', manga: 'EQL', pollera: 'EQ', bota: ['#c88a9a', '#8a5060'], cinto: null, panza: 1.12, ojos: { ceja: '#c8c8d4', furia: 0.4 }, boca: '#9a3a4a' });
    m.g('cadera', '#ffffff', 0, 0, 0.012, [[0.33, 0.1], [0.345, 0.1], [0.25, 0.42], [0.22, 0.48]], { n: 10 }); m.g('cabeza', G, 0, 0, -0.02, [[0.285, 1.1], [0.295, 1.16], [0.25, 1.3], [0.12, 1.39], [0, 1.4]], { n: 14 }); m.e('cabeza', G, 0, 1.44, -0.08, 0.13, 0.12, 0.13); m.e('cabeza', G, 0.235, 1.18, 0.05, 0.08, 0.1, 0.1, { par: true });
    m.t('cabeza', ORO, 0.1, 1.12, 0.262, 0.075, 0.012, { par: true, n: 16, me: 0.8 }); m.k('cabeza', ORO, 0, 1.13, 0.275, 0.05, 0.012, 0.012, { b: 0.004 }); m.e('torso', '#ffffff', 0, 0.8, 0.14, 0.13, 0.05, 0.08); for (let i = 0; i < 5; i++) m.e('torso', '#fffaf0', -0.1 + i * 0.05, 0.77 - Math.sin((i / 4) * PI) * 0.045, 0.175, 0.024, 0.024, 0.024, { me: 0.8 }); pieza(m, 'manoD', 'chancleta', -0.312, 0.34, 0.03, 0.95);
  },
  parrillero(m) {
    persona(m, { ropa: '#ffffff', manga: '#ffffff', pantalon: ['#5a6488', '#343c5c'], bota: ['#3a3a48', '#1e1e2a'], cinto: null, panza: 1.22 }); bigote(m, ['#5a3a2a', '#33201a']); m.g('torso', 'EQ', 0, 0, 0.02, [[0.27, 0.42], [0.297, 0.48], [0.285, 0.62], [0.2, 0.76]], { n: 16, s: [0.98, 1, 0.9] }); m.g('cadera', 'EQ', 0, 0, 0.02, [[0.3, 0.2], [0.31, 0.2], [0.27, 0.44], [0.24, 0.46]], { n: 16, s: [0.9, 1, 0.9] });
    m.g('cabeza', '#26242e', 0, 0, 0, [[0.284, 1.17], [0.29, 1.2], [0.33, 1.27], [0.27, 1.36], [0, 1.4]], { n: 18, s: [1, 1, 1.05] }); m.k('cabeza', '#26242e', 0, 1.2, 0.27, 0.34, 0.04, 0.16, { r: [0.2, 0, 0], b: 0.018 }); m.k('torso', ['#ffffff', '#d0d4e0'], 0.06, 0.6, 0.27, 0.12, 0.09, 0.02, { b: 0.01 }); pieza(m, 'manoD', 'pinza', -0.312, 0.36, 0.03, 0.9);
  },
  arquero(m) {
    const B = ['#ffe14a', '#d89a1a'], G = ['#ff8a4a', '#c8421a']; persona(m, { ropa: B, manga: B, ante: B, pantalon: ['#2e3248', '#181a28'], bota: ['#e8f05a', '#9aa81e'], cinto: 'EQ', guante: G, boca: '#5a1420', ojos: { furia: 0.45 } }); pelo(m, ['#5a3a22', '#33200f']);
    m.g('cabeza', 'EQ', 0, 0, 0, [[0.284, 1.2], [0.302, 1.21], [0.296, 1.27], [0.27, 1.28]], { n: 18 }); m.k('torso', '#1d1a28', 0, 0.66, -0.2, 0.05, 0.2, 0.02, { b: 0.008 }); m.k('torso', '#1d1a28', 0.03, 0.66, 0.205, 0.05, 0.18, 0.02, { b: 0.008 }); m.e('manoI', G, 0.32, 0.32, 0.03, 0.12, 0.14, 0.085, { par: true }); for (let i = 0; i < 4; i++) m.e('manoI', G, 0.24 + i * 0.05, 0.2 - (i === 1 || i === 2 ? 0.015 : 0), 0.04, 0.034, 0.07, 0.04, { par: true }); m.k('manoI', '#ffffff', 0.32, 0.33, 0.11, 0.1, 0.1, 0.02, { par: true, b: 0.01 });
  },
  chatarrero(m) {
    // el caballito tira del carro lleno de fierros
    m.h('carro', null, 0, 0.4, -0.62).h('ruedaF', 'carro', 0, 0.3, -0.42).h('ruedaT', 'carro', 0, 0.3, -1.02); const C = new Obra(); caballo(C, ['#b87a4c', '#74452a'], ['#3a2a22', '#1c1412']); sumar3(m, C, 0.82, 0, 0, 0.55);
    m.k('carro', PALO, 0, 0.5, -0.72, 0.82, 0.12, 1.06, { b: 0.03 }); for (const s of [1]) m.k('carro', ['#c0463a', '#7a221c'], 0.41, 0.66, -0.72, 0.06, 0.26, 1.08, { par: true, b: 0.02 }); for (const z of [-0.2, -1.24]) m.k('carro', ['#c0463a', '#7a221c'], 0, 0.64, z, 0.84, 0.22, 0.06, { b: 0.02 }); m.u('carro', PALO, [[0.3, 0.5, -0.2], [0.27, 0.62, 0.3], [0.25, 0.66, 0.75]], 0.026, 0.024, { par: true });
    for (const [n, z] of [['ruedaF', -0.42], ['ruedaT', -1.02]]) { m.l(n, ['#34364a', '#1c1d2a'], 0.5, 0.26, z, 0.25, 0.25, 0.11, { r: [0, 0, H2], par: true, n: 16 }); m.l(n, METAL, 0.555, 0.26, z, 0.12, 0.12, 0.03, { r: [0, 0, H2], par: true, n: 10, me: 0.7 }); m.k(n, '#4a5068', 0.575, 0.26, z, 0.015, 0.22, 0.04, { par: true, b: 0.006 }); }
    m.k('carro', ['#ffffff', '#c4cbda'], -0.16, 0.92, -1.0, 0.34, 0.68, 0.34, { r: [0, 0.2, 0.08], b: 0.04 }); m.k('carro', '#8f9ab4', -0.03, 0.98, -0.82, 0.03, 0.2, 0.03, { b: 0.01 }); m.l('carro', METAL, 0.2, 0.84, -0.98, 0.17, 0.17, 0.3, { r: [0.4, 0, 0.3], n: 14, me: 0.8 }); m.t('carro', NEGRO, 0.26, 0.98, -0.66, 0.15, 0.05, { r: [1.0, 0.4, 0], n: 16 }); m.u('carro', METAL, [[-0.35, 0.7, -0.5], [-0.42, 1.1, -0.8], [-0.3, 1.38, -1.2]], 0.03, 0.03, { me: 0.8 });
    const j = new Obra(); persona(j, { ropa: 'EQ', manga: 'EQL', pantalon: ['#6a5a4a', '#40342a'], bota: ['#4a3a30', '#2a1e18'] }); bigote(j, ['#4a3a32', '#2a1e1a']); gorra(j, 'EQO', 'EQO'); pieza(j, 'manoD', 'fierro', -0.312, 0.36, 0.03, 0.8); sumar(m, j, 'carro', 0.7, 0, 0.34, -0.36);
    const N = m.num; for (const l of ['I', 'D']) { const h = m.huesos[N['pierna' + l]]; void h; }
  },
  pombero(m) {
    // todo negro y deforme: joroba, un brazo larguísimo, el otro cortito, cabeza ladeada con un bulto
    const N = ['#1a1424', '#050308'], Q = ['#241a32', '#0a060f'];
    huesosPersona(m); m.h('mandibula', 'cabeza', 0.02, 1.0, 0.12);
    m.e('torso', N, 0, 0.6, 0, 0.27, 0.27, 0.22); m.e('torso', Q, 0.12, 0.8, -0.14, 0.24, 0.2, 0.2); m.e('cadera', N, 0, 0.42, 0, 0.22, 0.14, 0.18); m.e('torso', Q, -0.16, 0.5, 0.1, 0.12, 0.13, 0.1);
    for (let i = 0; i < 6; i++) m.l('torso', N, 0.02 + (i % 2 ? 0.1 : 0), 0.62 + i * 0.07, -0.26 + i * 0.012, 0.004, 0.045, 0.2 + (i % 2) * 0.07, { r: [-1.0 + i * 0.12, 0, (i % 2 ? -0.35 : 0.2)], n: 6 });
    m.l('piernaI', N, 0.12, 0.32, 0, 0.09, 0.06, 0.26); m.l('pantI', N, 0.13, 0.13, 0, 0.06, 0.05, 0.22); m.k('pantI', Q, 0.13, 0.04, 0.07, 0.15, 0.08, 0.3, { b: 0.035 }); m.l('piernaD', N, -0.13, 0.3, 0, 0.13, 0.1, 0.26); m.l('pantD', N, -0.13, 0.13, 0, 0.11, 0.09, 0.2); m.k('pantD', Q, -0.13, 0.04, 0.05, 0.22, 0.08, 0.26, { b: 0.035 });
    m.l('brazoI', N, 0.28, 0.66, 0, 0.055, 0.045, 0.2); m.l('anteI', N, 0.3, 0.5, 0.01, 0.045, 0.04, 0.16); m.e('manoI', Q, 0.31, 0.4, 0.02, 0.055, 0.06, 0.05); for (let i = 0; i < 3; i++) m.l('manoI', N, 0.27 + i * 0.04, 0.31, 0.03, 0.02, 0.003, 0.13, { n: 5 });
    m.l('brazoD', N, -0.29, 0.62, 0, 0.1, 0.075, 0.34); m.l('anteD', N, -0.31, 0.36, 0.01, 0.085, 0.07, 0.4); m.e('manoD', Q, -0.315, 0.16, 0.03, 0.12, 0.11, 0.1); for (let i = 0; i < 4; i++) m.l('manoD', N, -0.4 + i * 0.06, 0.02, 0.05 + (i % 2) * 0.03, 0.03, 0.003, 0.26, { r: [-0.25, 0, (i - 1.5) * 0.12], n: 6 });
    m.e('cabeza', N, 0.02, 1.1, 0.02, 0.27, 0.25, 0.25); m.e('cabeza', Q, 0.2, 1.24, -0.03, 0.15, 0.14, 0.15); m.l('cabeza', N, -0.22, 1.36, -0.02, 0.004, 0.08, 0.32, { r: [0, 0, 0.55], n: 6 }); m.l('cabeza', N, 0.05, 1.42, -0.06, 0.004, 0.06, 0.2, { r: [-0.3, 0, -0.1], n: 6 });
    m.e('cabeza', '#fff4f8', 0.12, 1.15, 0.225, 0.085, 0.095, 0.05, { em: 0.9 }); m.e('cabeza', '#ff1020', 0.12, 1.145, 0.272, 0.03, 0.034, 0.02, { em: 1 }); m.e('cabeza', '#fff4f8', -0.1, 1.11, 0.24, 0.05, 0.055, 0.035, { em: 0.9 }); m.e('cabeza', '#ff1020', -0.1, 1.108, 0.27, 0.02, 0.022, 0.016, { em: 1 });
    m.k('cabeza', '#4a0610', 0.02, 0.985, 0.2, 0.3, 0.06, 0.1, { b: 0.025, em: 0.25 }); m.e('mandibula', N, 0.02, 0.93, 0.1, 0.19, 0.07, 0.16); for (let i = 0; i < 6; i++) { m.l('cabeza', HUESO, -0.1 + i * 0.048, 0.97 - (i % 2) * 0.012, 0.255, 0.018, 0.002, 0.07 + (i % 2) * 0.03, { n: 5 }); if (i < 5) m.l('mandibula', HUESO, -0.075 + i * 0.048, 0.975, 0.24, 0.002, 0.017, 0.05 + (i % 2) * 0.025, { n: 5 }); }
  },
  cuevaPombero(m) {
    const C = ['#6a6280', '#3a3448'], P = { plano: true, n: 7 }; m.h('cuerpo', null, 0, 0, 0).h('extra', 'cuerpo', 0, 0.4, 0);
    for (const [x, y, z, a, b, c] of [[-0.62, 0.35, 0, 0.42, 0.55, 0.6], [0.62, 0.32, 0, 0.42, 0.5, 0.6], [0, 0.95, -0.05, 0.72, 0.36, 0.62], [0, 0.5, -0.55, 0.7, 0.7, 0.36], [-0.42, 0.8, 0.12, 0.34, 0.36, 0.42], [0.46, 0.76, 0.1, 0.34, 0.34, 0.42], [-0.2, 1.22, -0.12, 0.3, 0.24, 0.3]]) m.e('cuerpo', C, x, y, z, a, b, c, P);
    m.e('cuerpo', '#040207', 0, 0.36, 0.2, 0.4, 0.5, 0.34); m.l('cuerpo', '#2a2434', 0, 0.02, 0.1, 0.95, 1.0, 0.05, { n: 14 }); for (const [x, h] of [[-0.26, 0.24], [-0.1, 0.15], [0.12, 0.2], [0.28, 0.27]]) m.l('cuerpo', C, x, 0.8 - h * 0.5, 0.42, 0.07, 0.004, h, { n: 6, plano: true });
    m.e('extra', '#ff2a2a', -0.12, 0.42, 0.52, 0.045, 0.05, 0.03, { em: 1 }); m.e('extra', '#ff2a2a', 0.1, 0.4, 0.53, 0.06, 0.066, 0.03, { em: 1 }); for (const [x, z] of [[-0.78, 0.6], [0.8, 0.55]]) { m.e('cuerpo', HUESO, x, 0.12, z, 0.12, 0.11, 0.11); for (const s of [1, -1]) m.e('cuerpo', '#120a18', x + s * 0.045, 0.13, z + 0.1, 0.03, 0.034, 0.02); } bandera(m, 0.75, -0.3, 0.35);
  },
  // ---------------------------------------------------------------- edificios
  torreta(m) { m.h('cuerpo', null, 0, 0.2, 0).h('torreta', 'cuerpo', 0, 0.45, 0).h('canon', 'torreta', 0, 0.62, 0); m.g('cuerpo', PALO, 0, 0, 0, [[0.92, 0], [0.95, 0.08], [0.88, 0.2], [0.5, 0.26], [0, 0.27]], { n: 20 }); m.g('cuerpo', ['#5a3a24', '#3a2416'], 0, 0, 0, [[0.9, 0.09], [0.965, 0.1], [0.94, 0.16], [0.88, 0.17]], { n: 20 }); for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; m.e('cuerpo', METAL, Math.sin(a) * 0.76, 0.23, Math.cos(a) * 0.76, 0.045, 0.035, 0.045, { me: 0.8 }); } for (const x of [0.27]) m.k('torreta', NEGRO, x, 0.45, 0, 0.11, 0.42, 0.34, { par: true, me: 0.4 }); m.l('canon', NEGRO, 0, 0.66, 0.3, 0.19, 0.24, 0.95, { r: [H2 - 0.2, 0, 0], n: 16, me: 0.6 }); m.e('canon', NEGRO, 0, 0.58, -0.16, 0.24, 0.24, 0.22, { me: 0.6 }); m.t('canon', ['#6a7090', '#3a3f56'], 0, 0.755, 0.76, 0.2, 0.045, { r: [-0.2, 0, 0], me: 0.6 }); m.e('canon', '#0e0c14', 0, 0.76, 0.78, 0.15, 0.15, 0.03, { r: [-0.2, 0, 0] }); m.e('torreta', 'EQ', 0.34, 0.6, 0, 0.05, 0.11, 0.11, { par: true, em: 0.2 }); bandera(m, 0.6, 0.55); },
  catapulta(m) { m.h('cuerpo', null, 0, 0.2, 0).h('torreta', 'cuerpo', 0, 0.3, 0).h('canon', 'torreta', 0, 0.46, -0.25); m.k('torreta', PALO, 0.34, 0.36, 0, 0.13, 0.14, 1.5, { par: true, b: 0.04 }); for (const z of [-0.6, 0.6]) m.k('torreta', PALO, 0, 0.36, z, 0.66, 0.12, 0.13, { b: 0.04 }); for (const z of [-0.45, 0.45]) { m.l('torreta', ['#8a5c38', '#54361f'], 0.47, 0.24, z, 0.24, 0.24, 0.1, { r: [0, 0, H2], par: true, n: 14 }); m.t('torreta', ['#4d536b', '#2b2f42'], 0.47, 0.24, z, 0.235, 0.03, { r: [0, H2, 0], par: true }); m.e('torreta', METAL, 0.53, 0.24, z, 0.03, 0.06, 0.06, { par: true, me: 0.8 }); } m.k('torreta', PALO, 0.34, 0.68, 0.2, 0.12, 0.6, 0.14, { r: [0.15, 0, 0], par: true, b: 0.04 }); m.l('torreta', PALO, 0, 0.94, 0.24, 0.08, 0.08, 0.84, { r: [0, 0, H2], n: 10 }); m.l('canon', PALO, 0, 0.6, -0.55, 0.05, 0.065, 1.05, { r: [-H2 + 0.35, 0, 0], n: 8 }); m.g('canon', ['#7d5530', '#54361f'], 0, 0.72, -1.02, [[0, -0.06], [0.16, -0.05], [0.24, 0.07], [0.2, 0.08], [0, 0.0]]); m.e('canon', ROCA, 0, 0.84, -1.02, 0.18, 0.17, 0.18, { plano: true, n: 7 }); bandera(m, 0.36, -0.62, 0.4); },
  hormiguero(m) { m.h('cuerpo', null, 0, 0, 0); m.g('cuerpo', ['#c08a58', '#74482a'], 0, 0, 0, [[1.0, 0], [1.0, 0.1], [0.85, 0.35], [0.6, 0.75], [0.4, 1.02], [0.24, 1.12], [0.1, 1.08], [0, 0.98]], { n: 14, plano: true }); for (const [a, y, R, r] of [[0.3, 0.42, 0.78, 0.18], [2.2, 0.6, 0.65, 0.15], [3.9, 0.35, 0.82, 0.17], [5.2, 0.75, 0.55, 0.12]]) { m.e('cuerpo', '#d8a870', Math.sin(a) * R, y, Math.cos(a) * R, r * 1.25, r * 1.1, r * 0.8, { r: [0, a, 0] }); m.e('cuerpo', '#2a160e', Math.sin(a) * (R + 0.06), y, Math.cos(a) * (R + 0.06), r * 0.85, r * 0.75, r * 0.6, { r: [0, a, 0] }); } m.g('cuerpo', 'EQ', 0, 0, 0, [[0.95, 0.12], [0.99, 0.12], [0.965, 0.18], [0.92, 0.19]], { n: 14 }); m.e('cuerpo', '#2a160e', 0, 1.1, 0, 0.15, 0.03, 0.15); bandera(m, 0.45, -0.3, 0.75); },
  cepo(m) { m.h('cuerpo', null, 0, 0, 0).h('quijadaI', 'cuerpo', 0, 0.06, 0).h('quijadaD', 'cuerpo', 0, 0.06, 0); m.l('cuerpo', ['#8a5c38', '#54361f'], 0, 0.04, 0, 0.5, 0.55, 0.08, { n: 18 }); m.l('cuerpo', 'EQ', 0, 0.09, 0, 0.13, 0.15, 0.05, { n: 14, em: 0.3 }); m.t('quijadaI', METAL, 0, 0.1, 0, 0.42, 0.035, { r: [H2 - 0.45, 0, 0], arco: PI, me: 0.8 }); m.t('quijadaD', METAL, 0, 0.1, 0, 0.42, 0.035, { r: [-H2 - 0.45 + 0.9, PI, 0], arco: PI, me: 0.8 }); for (let i = 1; i < 9; i++) { const a = (i / 9) * PI; for (const s of [1, -1]) m.l(s > 0 ? 'quijadaI' : 'quijadaD', METAL, Math.cos(a) * 0.4, 0.2 + Math.sin(a) * 0.12, Math.sin(a) * 0.37 * s, 0.003, 0.035, 0.13, { n: 5, me: 0.8 }); } m.u('cuerpo', METAL, [[0.5, 0.05, 0], [0.66, 0.08, 0.06], [0.8, 0.04, 0]], 0.03, 0.03, { me: 0.8 }); },
  mangrullo(m) { m.h('cuerpo', null, 0, 0, 0).h('torreta', 'cuerpo', 0, 1.3, 0); for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) m.u('cuerpo', PALO, [[x * 0.62, 0, z * 0.62], [x * 0.5, 0.65, z * 0.5], [x * 0.42, 1.3, z * 0.42]], 0.07, 0.06); for (const s of [1, -1]) { m.k('cuerpo', PALO, 0, 0.6, s * 0.51, 1.25, 0.07, 0.05, { r: [0, 0, 0.75], b: 0.02 }); m.k('cuerpo', PALO, 0, 0.6, s * 0.52, 1.25, 0.07, 0.05, { r: [0, 0, -0.75], b: 0.02 }); m.k('cuerpo', PALO, s * 0.51, 0.6, 0, 0.05, 0.07, 1.25, { r: [0.75, 0, 0], b: 0.02 }); m.k('cuerpo', PALO, s * 0.52, 0.6, 0, 0.05, 0.07, 1.25, { r: [-0.75, 0, 0], b: 0.02 }); } m.k('cuerpo', PALO, 0, 1.32, 0, 1.2, 0.1, 1.2, { b: 0.03 }); for (const s of [1, -1]) { m.k('cuerpo', ['#8a5c38', '#54361f'], 0, 1.56, s * 0.56, 1.2, 0.22, 0.06, { b: 0.02 }); m.k('cuerpo', ['#8a5c38', '#54361f'], s * 0.56, 1.56, 0, 0.06, 0.22, 1.2, { b: 0.02 }); } bandera(m, 0.5, -0.5, 1.4);
    const j = new Obra(); persona(j, { ropa: 'EQ', cinto: ORO }); j.g('cabeza', PELO, 0, 0, 0, [[0.283, 1.12], [0.295, 1.15], [0.27, 1.28], [0.1, 1.38], [0, 1.38]]); pieza(j, 'manoI', 'arco', 0.312, 0.36, 0.03, 0.75); sumar(m, j, 'torreta', 0.62, 0, 1.36, 0); },
  fogon(m) { m.h('cuerpo', null, 0, 0, 0).h('fuego', 'cuerpo', 0, 0.12, 0).h('olla', 'cuerpo', 0, 1.15, 0); for (let i = 0; i < 11; i++) { const a = (i / 11) * PI * 2; m.e('cuerpo', ROCA, Math.sin(a) * 0.78, 0.11, Math.cos(a) * 0.78, 0.2, 0.15, 0.17, { r: [0, a, 0], plano: true, n: 7 }); } m.l('cuerpo', '#33262a', 0, 0.03, 0, 0.7, 0.75, 0.06, { n: 16 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; m.l('cuerpo', ['#7a4a2a', '#3a2014'], Math.sin(a) * 0.24, 0.17, Math.cos(a) * 0.24, 0.06, 0.07, 0.6, { r: [Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1], n: 8 }); } for (const [x, z, k, c] of [[0, 0, 1, ['#ffd84a', '#ff7a1e']], [0.17, 0.08, 0.7, ['#ff9a2e', '#f0481a']], [-0.17, 0.06, 0.75, ['#ff9a2e', '#f0481a']], [0.02, -0.18, 0.7, ['#ff9a2e', '#f0481a']], [0, 0.12, 0.55, ['#fff6c0', '#ffd23f']]]) m.g('fuego', c, x, 0.12, z, [[0, 0], [0.17 * k, 0.05], [0.19 * k, 0.2 * k], [0.1 * k, 0.5 * k], [0, 0.85 * k]], { em: 1, n: 9 }); for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + 0.5; m.u('cuerpo', PALO, [[Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62], [0, 1.42, 0], [-Math.sin(a) * 0.06, 1.6, -Math.cos(a) * 0.06]], 0.045, 0.035); } m.g('olla', NEGRO, 0, 0.92, 0, [[0, -0.02], [0.2, 0], [0.24, 0.14], [0.19, 0.26], [0.22, 0.28], [0, 0.26]], { me: 0.6 }); m.l('olla', METAL, 0, 1.3, 0, 0.01, 0.01, 0.26, { n: 5 }); bandera(m, 0.62, -0.62, 0.1); },
  yerbatal(m) { m.h('cuerpo', null, 0, 0, 0).h('mate', 'cuerpo', 0, 0.3, 0); m.g('cuerpo', ['#8a5a34', '#54361f'], 0, 0, 0, [[0.98, 0], [1.0, 0.08], [0.9, 0.16], [0, 0.18]], { n: 18 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, R = i % 2 ? 0.75 : 0.62; m.e('cuerpo', ['#6fc84a', '#2f7a2a'], Math.sin(a) * R, 0.27, Math.cos(a) * R, 0.21, 0.2, 0.21, { n: 8, plano: true }); m.e('cuerpo', ['#a8f07a', '#5fae3a'], Math.sin(a) * R + 0.05, 0.4, Math.cos(a) * R + 0.05, 0.09, 0.08, 0.09, { n: 7, plano: true }); } m.g('mate', ['#e09a48', '#9a5a24'], 0, 0.2, 0, [[0, 0], [0.2, 0.02], [0.34, 0.2], [0.35, 0.4], [0.25, 0.6], [0.28, 0.66], [0.22, 0.67], [0, 0.62]], { n: 18, me: 0.3 }); m.g('mate', 'EQ', 0, 0.2, 0, [[0.34, 0.28], [0.365, 0.3], [0.36, 0.38], [0.34, 0.4]], { n: 18 }); m.g('mate', METAL, 0, 0.2, 0, [[0.25, 0.62], [0.295, 0.63], [0.295, 0.68], [0.25, 0.69]], { n: 18, me: 0.9 }); m.e('mate', ['#7fcf4a', '#4f9a2c'], 0, 0.85, 0, 0.23, 0.07, 0.23); m.u('mate', METAL, [[0.05, 0.8, 0], [0.16, 1.15, 0], [0.26, 1.34, 0]], 0.03, 0.035, { me: 0.9 }); },
  lapida(m) { m.h('cuerpo', null, 0, 0, 0).h('extra', 'cuerpo', 0.5, 0.1, 0.3); m.g('cuerpo', ['#7a5438', '#452c1c'], 0, 0, 0, [[0.98, 0], [0.98, 0.1], [0.8, 0.22], [0, 0.26]], { n: 16, plano: true }); m.k('cuerpo', ROCA, 0, 0.62, -0.14, 0.68, 0.8, 0.24, { b: 0.05 }); m.l('cuerpo', ROCA, 0, 1.0, -0.14, 0.34, 0.34, 0.24, { r: [H2, 0, 0], n: 18 }); m.k('cuerpo', ['#7f7a94', '#5f5a74'], 0, 0.86, -0.005, 0.1, 0.44, 0.05, { b: 0.015 }); m.k('cuerpo', ['#7f7a94', '#5f5a74'], 0, 0.94, -0.005, 0.3, 0.09, 0.05, { b: 0.015 }); m.k('cuerpo', 'EQ', 0, 0.42, -0.14, 0.72, 0.08, 0.28, { b: 0.02 }); m.k('cuerpo', '#5f5a74', 0.2, 1.1, -0.01, 0.02, 0.26, 0.02, { r: [0, 0, 0.5], b: 0.005 }); m.l('extra', ZOM, 0.5, 0.28, 0.35, 0.06, 0.07, 0.34, { r: [0.15, 0, -0.1] }); for (let i = 0; i < 4; i++) m.l('extra', ZOM, 0.45 + i * 0.045, 0.54, 0.37, 0.018, 0.022, 0.15, { r: [0.25, 0, (1.5 - i) * 0.18], n: 6 }); m.e('extra', ZOM, 0.515, 0.45, 0.36, 0.085, 0.08, 0.055); for (const [x, z] of [[-0.6, 0.35], [0.7, -0.2], [-0.5, -0.45]]) m.e('cuerpo', ROCA, x, 0.17, z, 0.12, 0.09, 0.1, { plano: true, n: 7 }); m.e('cuerpo', HUESO, -0.38, 0.3, 0.42, 0.11, 0.1, 0.1); m.e('cuerpo', '#1a1420', -0.35, 0.31, 0.51, 0.026, 0.03, 0.02); m.e('cuerpo', '#1a1420', -0.42, 0.31, 0.505, 0.026, 0.03, 0.02); },
};

// Un gajo de la tela del globo
function gajo(a0, R) {
  const p = [], no = [], ix = [], N = 8, K = 4, da = PI / 4;
  for (let j = 0; j <= N; j++) { const t = j / N, y = Math.cos(t * PI * 0.86) * R, r = Math.sin(t * PI * 0.86) * R * (t > 0.7 ? 1 - (t - 0.7) * 0.4 : 1); for (let i = 0; i <= K; i++) { const a = a0 + (i / K) * da; p.push(Math.sin(a) * r, y, Math.cos(a) * r); const l = Math.hypot(r, y) || 1; no.push((Math.sin(a) * r) / l, y / l, (Math.cos(a) * r) / l); } }
  for (let j = 0; j < N; j++) for (let i = 0; i < K; i++) { const a = j * (K + 1) + i, b = a + K + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(no), 3)); g.setIndex(ix); return g;
}

// Suma un muñeco armado aparte, achicado y colgado de un hueso
function sumar(m, j, padre, k, dx, dy, dz) {
  const base = m.huesos.length, b0 = m.p.length / 3, P = padre === null ? -1 : m.num[padre];
  for (const h of j.huesos) { m.num[h.nombre] = m.huesos.length; m.huesos.push({ nombre: h.nombre, padre: h.padre < 0 ? P : h.padre + base, x: h.x * k + dx, y: h.y * k + dy, z: h.z * k + dz }); }
  for (let i = 0; i < j.p.length; i += 3) m.p.push(j.p[i] * k + dx, j.p[i + 1] * k + dy, j.p[i + 2] * k + dz);
  for (const v of j.n) m.n.push(v); for (const v of j.b) m.b.push(v); for (const v of j.c) m.c.push(v);
  for (let i = 0; i < j.a.length; i += 4) m.a.push(j.a[i] + base, j.a[i + 1], j.a[i + 2], j.a[i + 3]);
  for (const i of j.ix) m.ix.push(i + b0);
}

// Suma otro modelo suelto (sin colgarlo de nadie)
function sumar3(m, j, k, dx, dy, dz) { sumar(m, j, null, k, dx, dy, dz); }

function bandera(m, x, z, y = 0.1) { m.l('cuerpo', ['#7d5530', '#54361f'], x, y + 0.5, z, 0.028, 0.035, 1.0, { n: 7 }); m.h('bandera', 'cuerpo', x, y + 0.86, z); m.f('bandera', 'EQ', x, y + 0.84, z, [0, 0.15, 0, -0.15, 0.46, 0], 0.035, {}); m.e('cuerpo', ORO, x, y + 1.02, z, 0.045, 0.045, 0.045, { me: 0.7 }); }

function caballo(m, C, crin, huesos = false) {
  cuatroPatas(m, C, { L: 1.25, A: 1.0, G: 0.28, pata: 0.07, casco: ['#33262a', '#1a1216'] });
  m.h('cabeza', 'cuello', 0, 1.36, 0.72); m.u('cuello', C, [[0, 0.86, 0.45], [0, 1.12, 0.6], [0, 1.4, 0.72]], 0.21, 0.12); m.e('cabeza', C, 0, 1.42, 0.78, 0.13, 0.14, 0.17); m.l('cabeza', C, 0, 1.34, 0.97, 0.085, 0.12, 0.32, { r: [H2 + 0.3, 0, 0] }); m.e('cabeza', C, 0, 1.29, 1.11, 0.09, 0.085, 0.08); m.e('cabeza', '#2a1a14', 0.045, 1.31, 1.175, 0.02, 0.018, 0.015, { par: true }); m.l('cabeza', C, 0.075, 1.6, 0.72, 0.006, 0.045, 0.17, { r: [-0.1, 0, -0.1], par: true, n: 7 });
  if (huesos) { m.e('cabeza', '#ff4a3a', 0.105, 1.45, 0.86, 0.035, 0.035, 0.035, { par: true, em: 1 }); for (let i = 0; i < 4; i++) m.t('cuerpo', HUESO, 0, 0.83, -0.15 + i * 0.13, 0.272, 0.018, { arco: PI, n: 14 }); } else { m.e('cabeza', '#ffffff', 0.1, 1.45, 0.86, 0.032, 0.04, 0.04, { par: true, em: 0.2 }); m.e('cabeza', '#1b1428', 0.118, 1.45, 0.87, 0.02, 0.028, 0.026, { par: true }); }
  for (let i = 0; i < 6; i++) { const t = i / 5; m.e('cuello', crin, (i % 2 ? 0.03 : -0.03), 1.56 - t * 0.54, 0.62 - t * 0.3, 0.05, 0.11, 0.09, { r: [0.5, 0, 0], em: huesos ? 0.7 : 0 }); }
  m.u('cola', crin, [[0, 0.92, -0.6], [0, 0.86, -0.8], [0, 0.5, -0.88], [0, 0.32, -0.8]], (t) => 0.03 + Math.sin(t * PI) * 0.09, 0, { em: huesos ? 0.7 : 0 }); m.k('cuerpo', 'EQ', 0, 1.0, -0.06, 0.52, 0.09, 0.46, { b: 0.04 }); m.k('cuerpo', CUERO, 0, 1.05, -0.06, 0.34, 0.08, 0.36, { b: 0.035 }); m.t('cabeza', CUERO, 0, 1.33, 0.99, 0.112, 0.014, { r: [0.3, 0, 0] });
}

// ================================================================ armado (una sola vez por carta)

const PERSONAS = new Set(['escudero', 'honderos', 'ratas', 'gauchos', 'pomberitos', 'hechicera', 'mole', 'cerbatanera', 'boleador', 'payador', 'fogonero', 'curandera', 'fisura', 'milico', 'lobizon', 'tatu', 'vizcachas', 'caminantes', 'corredor', 'enterrados', 'escupidor', 'hinchado', 'blindado', 'gigante', 'abominacion', 'nigromante', 'vampiro', 'llorona', 'hincha', 'abuela', 'parrillero', 'arquero', 'pombero']);
// largos de más: se achican enteros
const TALLE = { bondi: 0.92, chatarrero: 0.86, yacare: 0.76, yarara: 0.8, gliptodonte: 0.86, tanque: 0.86, jinete: 0.88, yaguarete: 0.92, perrosZ: 0.9 };
const hechos = new Map();
export const hayModelo = (carta) => !!HACER[carta];
export function modelo(carta) {
  let m = hechos.get(carta);
  if (m) return m;
  const armar = () => { const o = new Obra(); (HACER[carta] || HACER.torreta)(o); return o; };
  const o = armar(), geo = o.geo(), lejos = conDetalle(0.5, armar).geo(), alto = ALTURA_SPRITE[carta] || 1.3;
  m = { carta, geo, lejos, huesos: o.huesos, num: o.num, k: PERSONAS.has(carta) ? alto / 1.42 : TALLE[carta] || 1, giros: o.giros || {}, persona: PERSONAS.has(carta), jinete: !!o.jinete };
  hechos.set(carta, m);
  return m;
}
export function soltarModelos() { for (const m of hechos.values()) { m.geo.dispose(); m.lejos.dispose(); } hechos.clear(); }
export const CARTAS_3D = Object.keys(HACER);

// ================================================================ lo que vuela por el aire (para adelante es +z)

const TIRO = {
  dardo(p) { p.l('b', ['#efd992', '#b18c40'], 0, 0, 0, 0.012, 0.016, 0.42, { r: [H2, 0, 0], n: 6 }); p.l('b', METAL, 0, 0, 0.27, 0.002, 0.03, 0.14, { r: [H2, 0, 0], n: 6, me: 0.8 }); p.f('b', 'EQL', 0, 0, -0.2, [-0.08, -0.07, 0, 0.1, 0.08, -0.07], 0.02, { r: [H2, 0, 0] }); },
  flecha(p) { p.l('b', PALO, 0, 0, 0, 0.018, 0.018, 0.72, { r: [H2, 0, 0], n: 6 }); p.l('b', METAL, 0, 0, 0.42, 0.002, 0.05, 0.16, { r: [H2, 0, 0], n: 6, me: 0.8 }); for (const a of [0, H2]) p.f('b', 'EQL', 0, 0, -0.32, [-0.08, -0.1, -0.02, 0.1, 0.02, 0.1, 0.08, -0.1], 0.015, { r: [H2, a, 0] }); },
  virote(p) { p.l('b', PALO, 0, 0, 0, 0.03, 0.03, 0.8, { r: [H2, 0, 0], n: 7 }); p.l('b', METAL, 0, 0, 0.5, 0.002, 0.08, 0.24, { r: [H2, 0, 0], n: 6, me: 0.8 }); for (const a of [0, H2]) p.f('b', 'EQL', 0, 0, -0.36, [-0.12, -0.12, -0.03, 0.12, 0.03, 0.12, 0.12, -0.12], 0.02, { r: [H2, a, 0] }); },
  chancleta(p) { p.k('b', ['#ff6a9a', '#c02a60'], 0, 0, 0, 0.15, 0.05, 0.4, { b: 0.025 }); p.k('b', '#ffc0d8', 0, 0.02, 0, 0.12, 0.03, 0.35, { b: 0.012 }); p.t('b', '#ffffff', 0, 0.02, 0.05, 0.075, 0.018, { arco: PI, n: 10 }); },
  brasa(p) { p.e('b', ['#4a3034', '#1e1216'], 0, 0, 0, 0.13, 0.11, 0.13, { plano: true, n: 7 }); p.e('b', '#ff7a2a', 0.03, 0.03, 0.04, 0.1, 0.09, 0.1, { em: 1, plano: true, n: 6 }); },
  chatarra(p) { p.l('b', METAL, 0, 0, 0, 0.17, 0.17, 0.07, { r: [H2, 0, 0], n: 14, me: 0.8 }); for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; p.k('b', METAL, Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0, 0.08, 0.08, 0.065, { r: [0, 0, a], b: 0.01, me: 0.8 }); } p.l('b', '#4a3a34', 0, 0, 0, 0.06, 0.06, 0.08, { r: [H2, 0, 0], n: 8 }); },
  bala(p) { p.e('b', '#fff2b0', 0, 0, 0, 0.045, 0.045, 0.24, { em: 1 }); },
  metralla(p) { p.e('b', '#fff2b0', 0, 0, 0, 0.055, 0.055, 0.34, { em: 1 }); },
  obus(p) { p.l('b', NEGRO, 0, 0, -0.05, 0.11, 0.11, 0.3, { r: [H2, 0, 0], n: 12, me: 0.7 }); p.e('b', ORO, 0, 0, 0.1, 0.11, 0.11, 0.17, { me: 0.8 }); p.e('b', '#ffd23f', 0, 0, -0.24, 0.08, 0.08, 0.13, { em: 1 }); },
  bomba(p) { p.e('b', NEGRO, 0, 0, 0, 0.24, 0.24, 0.24, { me: 0.7 }); p.l('b', ORO, 0, 0.24, 0, 0.06, 0.07, 0.07, { me: 0.7 }); p.u('b', '#d8c9a0', [[0, 0.27, 0], [0.05, 0.35, 0], [0.01, 0.42, 0]], 0.018, 0.018); p.e('b', '#fff2a0', 0.01, 0.44, 0, 0.06, 0.06, 0.06, { em: 1 }); },
  piedra(p) { p.e('b', ROCA, 0, 0, 0, 0.14, 0.12, 0.13, { plano: true, n: 7 }); },
  roca(p) { p.e('b', ROCA, 0, 0, 0, 0.42, 0.38, 0.4, { plano: true, n: 8 }); p.e('b', ['#aaa6bc', '#7f7a94'], 0.22, 0.12, 0.12, 0.2, 0.2, 0.2, { plano: true, n: 7 }); },
  petardo(p) { p.l('b', ['#ff6a5a', '#b8221f'], 0, 0, 0, 0.07, 0.07, 0.36, { n: 12 }); for (const y of [-0.1, 0.1]) p.l('b', ORO, 0, y, 0, 0.074, 0.074, 0.04, { n: 12 }); p.u('b', '#d8c9a0', [[0, 0.18, 0], [0.03, 0.26, 0], [0, 0.32, 0]], 0.012, 0.012); p.e('b', '#fff2a0', 0, 0.34, 0, 0.055, 0.055, 0.055, { em: 1 }); },
  boleadora(p) { for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2, x = Math.cos(a) * 0.32, z = Math.sin(a) * 0.32; p.u('b', '#6b432a', [[0, 0, 0], [x * 0.5, 0.03, z * 0.5], [x, 0, z]], 0.016, 0.016); p.e('b', ROCA, x, 0, z, 0.1, 0.1, 0.1); } },
  hielo(p) { p.l('b', ['#f2fdff', '#7fdcff'], 0, 0, 0.12, 0.002, 0.12, 0.4, { r: [H2, 0, 0], n: 5, em: 0.75, me: 0.6 }); p.l('b', ['#d8f8ff', '#5fc8ff'], 0, 0, -0.16, 0.12, 0.002, 0.18, { r: [H2, 0, 0], n: 5, em: 0.75, me: 0.6 }); },
  lagrima(p) { p.e('b', ['#e6fbff', '#6fd0ff'], 0, 0, 0.05, 0.12, 0.12, 0.13, { em: 0.7, me: 0.8 }); p.l('b', ['#e6fbff', '#6fd0ff'], 0, 0, -0.13, 0.002, 0.105, 0.24, { r: [-H2, 0, 0], n: 10, em: 0.7 }); },
  fuego(p) { p.e('b', '#ff9a2e', 0, 0, 0, 0.2, 0.2, 0.22, { em: 1, base: '#ff5a1a' }); p.e('b', '#fff2a0', 0, 0, 0.08, 0.13, 0.13, 0.15, { em: 1 }); },
  calavera(p) { p.e('b', HUESO, 0, 0.03, 0, 0.17, 0.165, 0.165, { em: 0.35 }); p.k('b', HUESO, 0, -0.12, 0.06, 0.17, 0.1, 0.15, { b: 0.03, em: 0.35 }); p.e('b', '#7dff5a', 0.065, 0.04, 0.14, 0.045, 0.05, 0.04, { par: true, em: 1 }); },
  acido(p) { p.e('b', ['#dcff7a', '#8ed22a'], 0, 0, 0, 0.16, 0.16, 0.2, { em: 0.7 }); p.e('b', ['#eaffb0', '#a8e04a'], 0.09, 0.06, -0.15, 0.08, 0.08, 0.08, { em: 0.7 }); },
  escupida(p) { p.e('b', ['#f4ffe0', '#b8e08a'], 0, 0, 0, 0.12, 0.11, 0.16, { em: 0.4 }); p.e('b', ['#f4ffe0', '#b8e08a'], 0.06, 0.03, -0.14, 0.06, 0.06, 0.06, { em: 0.4 }); },
  hoja(p) { p.f('b', ['#a6f06a', '#4f9a3a'], 0, 0, 0, [-0.03, -0.24, 0.12, -0.08, 0.1, 0.12, 0, 0.28, -0.1, 0.12, -0.12, -0.08], 0.03, { r: [H2, 0, 0], em: 0.3 }); },
  semilla(p) { p.e('b', ['#ffb03a', '#e05a1a'], 0, 0, 0, 0.09, 0.09, 0.13, { em: 0.3 }); },
};
const tiros = new Map();
export function modeloTiro(visual) {
  let g = tiros.get(visual);
  if (!g) { const o = new Obra(); o.h('b', null, 0, 0, 0); (TIRO[visual] || TIRO.piedra)(o); tiros.set(visual, g = o.geo()); }
  return g;
}
