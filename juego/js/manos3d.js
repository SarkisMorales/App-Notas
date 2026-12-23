// Modo Primera persona: lo que ves de tu propio personaje (manos, armas, alas, hocicos...), en 3D y por delante del mundo.
// Medidas: 1 = 100 px en un teléfono parado de 390 de ancho. El origen es el medio del borde de abajo (arriba de las cartas);
// la derecha es +x, arriba +y, y para adelante es -z. Las armas son las mismas que llevan los personajes (piezas3d.js).

import { Scene, PerspectiveCamera, Color, Vector2, Vector3 } from './vendor/tres.min.js';
import { Obra, Muneco } from './taller3d.js';
import { pieza, METAL, NEGRO, ORO, CUERO, PALO } from './piezas3d.js';

const PI = Math.PI, H2 = PI / 2, LEJOS = 4.2;
const PIEL = ['#ffd3a6', '#e29a66'], ZOM = ['#a8cc80', '#648a48'], PALIDA = ['#e6edf4', '#a4b2c4'], ROCA = ['#c4c0d2', '#77728c'], HUESO = ['#fbf8ea', '#cfc8ae'];
const mix = (a, b, k) => a + (b - a) * k, suave = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

// ================================================================ piezas del cuerpo

// l: 1 derecha, -1 izquierda
const lado = (m, h, l) => ({
  e: (c, x, y, z, a, b, d, o = {}) => m.e(h, c, x * l, y, z, a, b, d, gira(o, l)), k: (c, x, y, z, a, b, d, o = {}) => m.k(h, c, x * l, y, z, a, b, d, gira(o, l)),
  l: (c, x, y, z, a, b, d, o = {}) => m.l(h, c, x * l, y, z, a, b, d, gira(o, l)), t: (c, x, y, z, a, b, o = {}) => m.t(h, c, x * l, y, z, a, b, gira(o, l)),
  u: (c, p, a, b, o = {}) => m.u(h, c, p.map((q) => [q[0] * l, q[1], q[2]]), a, b, o), f: (c, x, y, z, p, g, o = {}) => m.f(h, c, x * l, y, z, p.map((v, i) => (i % 2 ? v : v * l)), g, gira(o, l)),
});
const gira = (o, l) => (l < 0 && o.r ? { ...o, r: [o.r[0], -o.r[1], -o.r[2]] } : o);

// Antebrazo: va aparte de la mano (hueso "b" + mano), porque siempre apunta a tu hombro, gire como gire la mano
const HOMBRO = [1.05, -1.75, 3.1];
function brazo(m, h, l, piel, manga, k = 1) {
  m.h('b' + h, 'raiz', 0, 0, 0);
  const p = lado(m, 'b' + h, l);
  p.u(piel, [[0, 0, 0.08], [0, 0, 0.5], [0, 0, 1.3], [0, 0, 3.6]], (t) => (0.155 + t * 0.2) * k, 0, { n: 16 });
  if (manga) { p.u(manga, [[0, 0, 0.62], [0, 0, 1.3], [0, 0, 2.4], [0, 0, 3.8]], (t) => (0.25 + t * 0.24) * k, 0, { n: 18 }); p.t(manga, 0, 0, 0.64, 0.24 * k, 0.055 * k, { n: 20 }); }
}
// puño cerrado: el mango pasa por el medio, para arriba
function puno(m, h, l, piel, k = 1) {
  const p = lado(m, h, l);
  p.k(piel, 0.03 * k, 0, 0.05 * k, 0.46 * k, 0.42 * k, 0.36 * k, { b: 0.15 * k });
  for (let i = 0; i < 4; i++) p.e(piel, (-0.165 + i * 0.112) * k, (0.12 + (i === 1 || i === 2 ? 0.03 : 0)) * k, -0.1 * k, 0.068 * k, 0.14 * k, 0.16 * k);
  p.e(piel, -0.2 * k, 0.05 * k, 0.05 * k, 0.085 * k, 0.17 * k, 0.12 * k, { r: [0, 0, 0.5] });
}
function garra(m, h, l, piel, una, n = 4, k = 1) {
  const p = lado(m, h, l);
  p.e(piel, 0, -0.02, 0.04 * k, 0.33 * k, 0.26 * k, 0.32 * k);
  for (let i = 0; i < n; i++) { const c = Math.sin((i / (n - 1)) * PI), x = (-0.24 + (i * 0.48) / (n - 1)) * k, y = (0.14 + c * 0.07) * k; p.e(piel, x, y, -0.12 * k, 0.1 * k, 0.15 * k, 0.15 * k); p.l(una, x * 1.12, y + 0.24 * k, -0.24 * k, 0.003, 0.062 * k, 0.36 * k, { r: [-0.6, 0, -x * 0.5], n: 8, me: 0.5 }); }
}
function abierta(m, h, l, piel, una, k = 1) {
  const p = lado(m, h, l);
  p.k(piel, 0, 0, 0, 0.44 * k, 0.4 * k, 0.24 * k, { b: 0.1 * k });
  for (let i = 0; i < 4; i++) { const x = (-0.165 + i * 0.112) * k, a = (i - 1.5) * 0.09, L = (0.42 - Math.abs(i - 1.5) * 0.05) * k; p.u(piel, [[x, 0.14 * k, 0], [x + a * k, 0.14 * k + L * 0.55, -0.06 * k], [x + a * 1.9 * k, 0.14 * k + L * 0.95, -0.2 * k]], 0.066 * k, 0.052 * k, { n: 9 }); p.e(una || piel, x + a * 1.95 * k, 0.15 * k + L * 0.97, -0.21 * k, 0.05 * k, 0.05 * k, 0.05 * k); }
  p.u(piel, [[-0.18 * k, -0.08 * k, 0], [-0.34 * k, 0.06 * k, -0.04 * k], [-0.38 * k, 0.24 * k, -0.12 * k]], 0.078 * k, 0.055 * k, { n: 9 });
}
function piedras(m, h, l) {
  const p = lado(m, h, l), P = { plano: true, n: 7 };
  p.e(ROCA, 0, 0.02, 0, 0.42, 0.38, 0.4, P); p.e(['#d6d2e2', '#8e89a4'], -0.2, 0.2, -0.16, 0.22, 0.2, 0.22, P); p.e(ROCA, 0.22, 0.2, -0.14, 0.2, 0.2, 0.22, P); p.e(['#8ed05a', '#4f8a32'], 0.06, 0.36, 0.05, 0.24, 0.07, 0.18);
  m.h('b' + h, 'raiz', 0, 0, 0); const b = lado(m, 'b' + h, l);
  b.e(ROCA, 0, 0, 0.75, 0.38, 0.36, 0.5, P); b.e(ROCA, 0, 0, 1.6, 0.5, 0.48, 0.6, P); b.e(['#8ed05a', '#4f8a32'], 0.05, 0.34, 0.8, 0.22, 0.07, 0.24);
}
function fogonazo(m, padre, x, y, z, k = 1) { m.h('fogo', padre, x, y, z); m.e('fogo', '#ffffff', x, y, z, 0.14 * k, 0.14 * k, 0.14 * k, { em: 1, base: '#fff2b0' }); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; m.l('fogo', i % 2 ? '#ffc23a' : '#ffe88a', x + Math.cos(a) * 0.22 * k, y + Math.sin(a) * 0.22 * k, z, 0.002, 0.085 * k, 0.4 * k, { r: [0, 0, a - H2], n: 6, em: 1 }); } m.l('fogo', '#ffe88a', x, y, z - 0.3 * k, 0.002, 0.12 * k, 0.6 * k, { r: [-H2, 0, 0], n: 7, em: 1 }); }

// ================================================================ qué se ve con cada uno

const M = ['#5a68a0', '#333c66'];
const MANOS = {
  escudero: { t: 'filo', arma: 'espada', k: 2.2, piel: METAL, manga: METAL, escudo: true }, ratas: { t: 'filo', arma: 'daga', k: 2.3, piel: ['#f0a8b8', '#c97a90'], manga: ['#a9a4b8', '#6d6780'] }, gauchos: { t: 'filo', arma: 'facon', k: 2.3, manga: ['#f4f0e4', '#c4bca4'] },
  carpincho: { t: 'filo', arma: 'maza', k: 2.0, manga: 'EQ', monta: 'carpincho' }, pomberitos: { t: 'lanza', arma: 'lanzaCorta', k: 1.7, piel: ['#b0824e', '#6e4a28'], manga: ['#7a4f2c', '#4c2f1a'] }, granadero: { t: 'lanza', arma: 'lanza', k: 1.5, piel: ['#ffffff', '#c8d0e0'], manga: 'EQ', monta: 'caballo', col: ['#8f5c38', '#5a3720'], crin: ['#4a3226', '#2a1a14'] },
  pampero: { t: 'filo', arma: 'facon', k: 2.4, manga: 'EQ', monta: 'caballo', col: ['#fbfcff', '#b8c2d4'], crin: ['#b8e4ff', '#6fb0e8'] }, jinete: { t: 'filo', arma: 'guadana', k: 1.7, piel: HUESO, manga: ['#3a3248', '#1e1828'], monta: 'caballo', col: ['#5a566c', '#322f40'], crin: ['#7dff6a', '#2f9a2c'] },
  fogonero: { t: 'filo', arma: 'pala', k: 1.7, manga: ['#d8d2c4', '#a09a8a'] }, blindado: { t: 'filo', arma: 'pala', k: 1.8, piel: ZOM, manga: ['#ff9a3a', '#cc6414'] }, patrullero: { t: 'filo', arma: 'cachiporra', k: 2.2, manga: ['#3a4a88', '#222c58'] },
  honderos: { t: 'honda', arma: 'honda', k: 1.9, manga: ['#86a857', '#5b7a34'] }, boleador: { t: 'honda', arma: 'boleadora', k: 1.6, manga: ['#f4f0e4', '#c4bca4'] },
  tatu: { t: 'tirar', arma: 'petardo', k: 2.4, piel: ['#d8b48a', '#a07a50'], manga: ['#a58a72', '#6f5a48'] }, globo: { t: 'tirar', arma: 'bomba', k: 1.9, manga: 'EQ' }, motochorros: { t: 'tirar', arma: 'piedra', k: 2.6, manga: 'EQ', monta: 'moto' },
  fisura: { t: 'pistola', arma: 'pistola', k: 3.0, manga: 'EQ' }, milico: { t: 'fusil', arma: 'fusil', k: 3.0, manga: ['#3a3f58', '#20233a'] }, cerbatanera: { t: 'cerbatana', arma: 'cerbatana', k: 2.5, piel: ['#dba274', '#a9704a'] },
  hechicera: { t: 'baston', arma: 'bastonHielo', k: 1.7, manga: ['#ffffff', '#b8cce8'], orbe: ['#e6fbff', '#6fd0ff'] }, nigromante: { t: 'baston', arma: 'bastonCalavera', k: 1.7, piel: HUESO, manga: ['#5c3c7c', '#2f1c46'], orbe: ['#e8ffd8', '#5ae048'] }, curandera: { t: 'baston', arma: 'yuyo', k: 1.9, piel: ['#e8b48a', '#b9805a'], manga: ['#ffffff', '#c8cce0'] },
  llorona: { t: 'magia', piel: PALIDA, manga: ['#ffffff', '#b4c8e0'], orbe: ['#ffffff', '#8fd8ff'] }, luzMala: { t: 'magia', piel: ['#d8fff0', '#6affc8'], orbe: ['#f0fff8', '#5affc0'], em: 0.6 }, escupidor: { t: 'magia', piel: ZOM, manga: ['#7d6a44', '#4f4229'], orbe: ['#f0ffb0', '#8ed22a'] },
  payador: { t: 'guitarra', arma: 'guitarra', k: 1.9, manga: ['#f4f0e4', '#c4bca4'] },
  mole: { t: 'manos', mano: 'roca', k: 1 }, yaguarete: { t: 'manos', mano: 'garra', piel: ['#ffb84a', '#c87a20'], manchas: '#4a2a12' }, lobizon: { t: 'manos', mano: 'garra', piel: ['#7a748c', '#403b50'], k: 1.1 }, vizcachas: { t: 'manos', mano: 'garra', piel: ['#c4b89e', '#80755f'], k: 0.85 }, gliptodonte: { t: 'manos', mano: 'garra', piel: ['#c8a878', '#8a6c44'], k: 1.25, dedos: 3 }, vampiro: { t: 'manos', mano: 'garra', piel: PALIDA, una: '#c8303a', manga: ['#38304c', '#1a1428'] },
  caminantes: { t: 'manos', mano: 'abierta', piel: ZOM, manga: 'EQ' }, corredor: { t: 'manos', mano: 'abierta', piel: ZOM }, enterrados: { t: 'manos', mano: 'abierta', piel: ZOM, manga: ['#94704a', '#5e452c'] }, hinchado: { t: 'manos', mano: 'abierta', piel: ['#cdea86', '#7aa83c'], k: 1.15 }, gigante: { t: 'manos', mano: 'puno', piel: ZOM, k: 1.4 }, abominacion: { t: 'manos', mano: 'puno', piel: ['#b8cc84', '#7d8f56'], k: 1.45, otra: ['#d8a08a', '#a86a5a'] },
  buho: { t: 'pico', pico: ORO, cara: ['#ff9a4a', '#d8551e'], ala: ['#e85a24', '#a83210'], punta: ORO, escupe: true }, abejas: { t: 'pico', pico: NEGRO, cara: ['#ffd84a', '#e09a1a'], ala: ['#f4fbff', '#c4e0f8'], rap: 34, corto: true }, condor: { t: 'pico', pico: ['#fff4d8', '#d8b87a'], cara: ['#f09a8a', '#b8564a'], ala: ['#454154', '#211f2c'], punta: ['#f4f6fb', '#c4c9d6'], rap: 6 }, nandu: { t: 'pico', pico: ['#e8c890', '#b08a4a'], cara: ['#a8a2b4', '#6e687e'] }, tucan: { t: 'pico', pico: ['#ffc23a', '#f0621a'], cara: ['#ffffff', '#d0d4e0'], ala: ['#3c3a4e', '#1a1824'], escupe: true, rap: 13, gordo: 1.35 }, llama: { t: 'pico', pico: ['#fffaf0', '#d0c0a0'], cara: ['#fffaf0', '#d6c8ac'], escupe: true, morro: true }, cuervosZ: { t: 'pico', pico: ['#ffb03a', '#c8701a'], cara: ['#4a4e5e', '#23252f'], ala: ['#4a4e5e', '#23252f'], rap: 22 },
  hormiga: { t: 'boca', piel: ['#c8503a', '#7a2418'], pinzas: true, k: 0.9 }, murcielagos: { t: 'boca', piel: ['#7a5a9c', '#46305e'], k: 0.8, ala: ['#7a5a9c', '#46305e'], rap: 16 }, yarara: { t: 'boca', piel: ['#a89a5a', '#6b6034'], lengua: true, k: 0.9 }, sapo: { t: 'boca', piel: ['#8fe052', '#4f9a2c'], lengua: true, k: 0.9, sinDientes: true }, yacare: { t: 'boca', piel: ['#82a850', '#4d6a2c'], k: 1.15 }, perrosZ: { t: 'boca', piel: ['#92a372', '#5c6b44'], k: 0.95, nariz: '#2a1a24' },
  hincha: { t: 'filo', arma: 'palo', k: 2.0, manga: 'EQ' }, abuela: { t: 'tirar', arma: 'chancleta', k: 2.6, manga: 'EQL' }, parrillero: { t: 'tirar', arma: 'pinza', k: 2.2, manga: ['#ffffff', '#c8ccd8'] },
  arquero: { t: 'manos', mano: 'abierta', piel: ['#ff8a4a', '#c8421a'], manga: ['#ffe14a', '#d89a1a'], k: 1.25 }, chatarrero: { t: 'tirar', arma: 'fierro', k: 2.2, manga: 'EQL', monta: 'caballo', col: ['#b87a4c', '#74452a'], crin: ['#3a2a22', '#1c1412'] },
  pombero: { t: 'manos', mano: 'garra', piel: ['#231a30', '#08050c'], una: ['#3a3046', '#120c18'], k: 1.0 }, bondi: { t: 'filo', arma: 'palo', k: 2.0, manga: 'EQ' },
  mula: { t: 'barril' }, trochita: { t: 'maquina' }, tanque: { t: 'canon', tanque: true }, helicoptero: { t: 'rafaga' }, torre: { t: 'canon' },
};
export const tieneManos = (id) => !!MANOS[id];

// ---------------------------------------------------------------- armado

const MONTA = {
  caballo(m, d) {
    m.h('monta', 'raiz', -0.6, -0.4, 0.6); const C = d.col, x = -0.6;
    m.u('monta', C, [[x, -1.3, 1.1], [x, -0.5, 0.45], [x, 0.4, -0.3]], 0.6, 0.3, { n: 16 }); m.e('monta', C, x, 0.62, -0.5, 0.34, 0.34, 0.42); m.l('monta', C, x, 0.44, -1.05, 0.2, 0.3, 0.9, { r: [-H2 - 0.3, 0, 0] });
    for (const s of [-1, 1]) { m.l('monta', C, x + s * 0.2, 1.1, -0.38, 0.012, 0.115, 0.52, { r: [-0.12, 0, -s * 0.2], n: 9 }); m.l('monta', '#4a3434', x + s * 0.2, 1.08, -0.31, 0.008, 0.06, 0.34, { r: [-0.12, 0, -s * 0.2], n: 7 }); m.u('monta', CUERO, [[x + s * 0.27, 0.35, -1.0], [x + s * 0.46, 0.0, -0.1], [x + s * 0.62, -0.6, 0.9]], 0.032, 0.04); }
    for (let i = 0; i < 9; i++) { const t = i / 8; m.e('monta', d.crin, x + (i % 2 ? 0.07 : -0.07), 0.95 - t * 1.35, -0.35 + t * 0.95, 0.15, 0.24, 0.2, { r: [0.5, 0, (i % 2 ? -1 : 1) * 0.35] }); } m.t('monta', CUERO, x, 0.44, -0.95, 0.29, 0.03, { r: [0.3, 0, 0] });
  },
  carpincho(m) { m.h('monta', 'raiz', -0.5, -0.2, 0); const C = ['#b98250', '#7d5130'], x = -0.5; m.k('monta', C, x, -0.1, -0.1, 1.15, 0.95, 1.5, { b: 0.4 }); m.k('monta', ['#8a5c38', '#5e3c22'], x, -0.05, -0.9, 0.95, 0.7, 0.3, { b: 0.14 }); for (const s of [-1, 1]) m.e('monta', C, x + s * 0.42, 0.42, 0.2, 0.15, 0.17, 0.09); },
  moto(m) { m.h('monta', 'raiz', 0, 0.2, 0); for (const s of [-1, 1]) { m.u('monta', METAL, [[0, 0.32, -0.5], [s * 0.7, 0.42, -0.35], [s * 1.15, 0.26, 0]], 0.055, 0.055, { me: 0.8 }); m.l('monta', NEGRO, s * 1.28, 0.21, 0.1, 0.085, 0.085, 0.42, { r: [0.3, 0, H2 - s * 0.3] }); m.l('monta', METAL, s * 0.9, 0.7, -0.32, 0.02, 0.02, 0.45, { r: [0, 0, -s * 0.3], n: 6 }); m.e('monta', ['#4d536b', '#23263a'], s * 1.0, 0.98, -0.32, 0.2, 0.14, 0.05); m.e('monta', ['#d8f0ff', '#88b4d8'], s * 1.0, 0.98, -0.28, 0.16, 0.105, 0.03, { me: 1 }); } m.k('monta', ['#3a3f56', '#1c1e2c'], 0, 0.28, -0.42, 0.75, 0.3, 0.3, { b: 0.1 }); for (const s of [-1, 1]) { m.l('monta', '#ffffff', s * 0.18, 0.36, -0.25, 0.13, 0.13, 0.06, { r: [H2 - 0.3, 0, 0], n: 16, em: 0.5 }); m.k('monta', '#ff4a3a', s * 0.18 + 0.03, 0.4, -0.2, 0.02, 0.12, 0.02, { r: [-0.3, 0, -0.6], em: 0.7, b: 0.006 }); } m.e('monta', 'EQ', 0, -0.35, 0.5, 0.55, 0.42, 0.9, { me: 0.4 }); m.l('monta', METAL, 0, 0.05, 0.4, 0.13, 0.14, 0.06, { me: 0.8 }); },
};

const HACER = {
  una(m, d, arma = d.arma) { m.h('D', 'raiz', 0, 0, 0); brazo(m, 'D', 1, d.piel || PIEL, d.manga === undefined ? d.piel ? null : M : d.manga); puno(m, 'D', 1, d.piel || PIEL); if (arma) pieza(m, 'D', arma, 0, 0, -0.03, d.k || 2); },
  izq(m, d, tipo = 'puno') { m.h('I', 'raiz', 0, 0, 0); brazo(m, 'I', -1, d.piel || PIEL, d.manga === undefined ? d.piel ? null : M : d.manga); (tipo === 'puno' ? puno : abierta)(m, 'I', -1, d.piel || PIEL); },
  filo(m, d) { HACER.una(m, d); if (d.escudo) { m.h('escudo', 'raiz', 0, 0, 0); m.l('escudo', 'EQ', 0, 0, 0, 0.78, 0.78, 0.14, { r: [H2, 0, 0], n: 32 }); m.t('escudo', ORO, 0, 0, 0.03, 0.74, 0.085, { n: 36, me: 0.8 }); m.t('escudo', 'EQL', 0, 0, 0.06, 0.46, 0.035, { n: 30 }); for (const y of [0.2, -0.2]) m.k('escudo', CUERO, 0, y, 0.13, 0.7, 0.12, 0.08, { b: 0.03 }); m.u('escudo', METAL, [[0.1, 0, 0.2], [-0.35, -0.4, 0.6], [-0.7, -1.3, 1.6]], 0.2, 0.32, { me: 0.6 }); } },
  lanza(m, d) { HACER.una(m, d); if (!d.monta) HACER.izq(m, d); }, honda(m, d) { HACER.una(m, d); }, tirar(m, d) { HACER.una(m, d); },
  pistola(m, d) { HACER.una(m, d); HACER.izq(m, d); fogonazo(m, 'arma', 0, 0.55 * d.k, -0.05 * d.k, 1.2); }, fusil(m, d) { HACER.una(m, d); HACER.izq(m, d); fogonazo(m, 'arma', 0, 1.12 * d.k, -0.05 * d.k, 1.5); }, cerbatana(m, d) { HACER.una(m, d); HACER.izq(m, d); },
  baston(m, d) { HACER.una(m, d); HACER.izq(m, d, 'abierta'); if (d.orbe) { m.h('orbe', 'raiz', 0, 0, 0); m.e('orbe', d.orbe[0], 0, 0, 0, 0.15, 0.15, 0.15, { em: 1, base: d.orbe[1] }); m.t('orbe', d.orbe[1], 0, 0, 0, 0.24, 0.02, { r: [0.6, 0.3, 0], em: 0.9 }); } },
  magia(m, d) { for (const [h, l] of [['I', -1], ['D', 1]]) { m.h(h, 'raiz', 0, 0, 0); brazo(m, h, l, d.piel, d.manga); abierta(m, h, l, d.piel); } m.h('orbe', 'raiz', 0, 0, 0); m.e('orbe', d.orbe[0], 0, 0, 0, 0.24, 0.24, 0.24, { em: 1, base: d.orbe[1] }); for (const r of [[0.6, 0.3, 0], [-0.5, 0.8, 0.4]]) m.t('orbe', d.orbe[1], 0, 0, 0, 0.36, 0.022, { r, em: 0.9 }); },
  guitarra(m, d) { HACER.una(m, d, null); pieza(m, 'raiz', 'guitarra', 0, 0, 0, d.k); HACER.izq(m, d); },
  manos(m, d) {
    for (const [h, l] of [['I', -1], ['D', 1]]) {
      m.h(h, 'raiz', 0, 0, 0); const p = l > 0 && d.otra ? d.otra : d.piel, k = d.k || 1;
      if (d.mano === 'roca') { piedras(m, h, l); continue; }
      brazo(m, h, l, p, d.manga, k); if (d.mano === 'garra') garra(m, h, l, p, d.una || '#f6f2e6', d.dedos, k); else if (d.mano === 'abierta') abierta(m, h, l, p, null, k); else puno(m, h, l, p, k);
      if (d.manchas) for (const [x, y, z] of [[0.02, 0.2, 0.08], [0.16, 0.12, 0.16], [0.05, -0.18, 0.34], [0.2, -0.42, 0.56], [0.02, -0.5, 0.72]]) m.e(h, d.manchas, x * l, y, z, 0.07, 0.06, 0.07);
    }
  },
  pico(m, d) {
    m.h('cab', 'raiz', 0, 0, 0).h('mand', 'cab', 0, -0.12, -0.1); const g = d.gordo || 1;
    m.e('cab', d.cara, 0, -0.5, 0.45, 0.72, 0.42, 0.7);
    if (d.morro) { m.e('cab', d.pico, 0, -0.02, -0.4, 0.34, 0.26, 0.55); m.e('mand', d.pico, 0, -0.24, -0.35, 0.26, 0.14, 0.48); for (const s of [-1, 1]) m.e('cab', '#3a2a2a', s * 0.12, 0.12, -0.86, 0.045, 0.035, 0.05); } else {
      m.u('cab', d.pico, [[0, -0.05, 0.1], [0, 0.12, -0.5], [0, 0.02, -1.05], [0, -0.14, -1.25]], (t) => 0.36 * g * (1 - t * t * 0.92), 0, { n: 14 }); m.u('mand', d.pico, [[0, -0.22, 0.1], [0, -0.18, -0.45], [0, -0.2, -0.9]], 0.24 * g, 0.03, { n: 12 });
      for (const s of [-1, 1]) m.e('cab', '#2a1a14', s * 0.13 * g, 0.29 * g, -0.12, 0.035, 0.03, 0.07);
    }
    if (d.ala) alas(m, d);
  },
  // el hocico se ve abajo; al morder, los dientes se cierran delante de la mira
  boca(m, d) {
    const k = d.k, C = d.piel, largo = d.pinzas || d.sinDientes || d.ala ? 0.75 : 1; m.h('cab', 'raiz', 0, 0, 0);
    m.e('cab', C, 0, -0.42, 0.45, 0.85 * k, 0.5 * k, 0.8); m.u('cab', C, [[0, -0.34, 0.5], [0, -0.12, -0.2], [0, -0.06, -0.75 * largo], [0, -0.1, -1.05 * largo]], (t) => (0.52 - t * 0.31) * k, 0, { n: 18 }); m.e('cab', C, 0, -0.02, -1.0 * largo, 0.3 * k, 0.2 * k, 0.22 * k);
    if (d.nariz) { m.e('cab', d.nariz, 0, 0.24 * k, -0.98 * largo, 0.21 * k, 0.15 * k, 0.2 * k, { me: 0.5 }); for (const s of [-1, 1]) m.l('cab', C, s * 0.52 * k, 0.12, 0.35, 0.01, 0.17 * k, 0.55 * k, { r: [-0.2, 0, -s * 0.45], n: 9 }); } else for (const s of [-1, 1]) m.e('cab', '#2a1a14', s * 0.13 * k, 0.29 * k, -0.72 * largo, 0.055, 0.045, 0.08);
    if (!d.sinDientes) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) m.l('cab', ['#ffffff', '#e0d8c0'], s * (0.45 - i * 0.07) * k, -0.2, (-0.25 - i * 0.3) * largo, 0.06 * k, 0.004, 0.24 * k, { r: [0, 0, s * 0.35], n: 7 });
    for (const [h, v] of [['sup', 1], ['inf', -1]]) {
      m.h(h, 'raiz', 0, 0, 0); const n = d.sinDientes ? 0 : 4;
      m.u(h, [C[0], C[1]], [[-1.15 * k, v * 0.02, 0.45], [-0.75 * k, v * 0.2, 0], [0, v * 0.28, -0.2], [0.75 * k, v * 0.2, 0], [1.15 * k, v * 0.02, 0.45]], (t) => (0.1 + Math.sin(t * PI) * 0.12) * k, 0, { n: 12 }); m.u(h, ['#d86a7a', '#8a2a3a'], [[-0.95 * k, v * 0.0, 0.3], [-0.6 * k, v * 0.12, 0.02], [0, v * 0.18, -0.14], [0.6 * k, v * 0.12, 0.02], [0.95 * k, v * 0.0, 0.3]], 0.1 * k, 0.1 * k, { n: 10 });
      for (let i = -n; i <= n; i++) { const x = (i / 4.4) * 0.9 * k, z = -0.12 + (i * i) / 40, L = (Math.abs(i) === 2 ? 0.44 : 0.28) * k; m.l(h, ['#ffffff', '#e6dcc4'], x, v * (0.12 - i * i * 0.007) - v * L * 0.5, z, v > 0 ? 0.075 * k : 0.004, v > 0 ? 0.004 : 0.075 * k, L, { n: 8 }); }
    }
    if (d.lengua) { m.h('leng', 'cab', 0, -0.1, 0); m.u('leng', ['#ff9ab0', '#d84a6a'], [[0, -0.1, 0.2], [0, 0.0, -0.9], [0, 0.1, -2.6]], 0.12 * k, 0.1 * k, { n: 10 }); m.e('leng', ['#ff9ab0', '#d84a6a'], 0, 0.1, -2.65, 0.19 * k, 0.13 * k, 0.19 * k); }
    if (d.pinzas) for (const [h, s] of [['I', -1], ['D', 1]]) { m.h(h, 'cab', s * 0.42, 0, -0.35); m.u(h, ['#5a1c14', '#2a0e0a'], [[s * 0.42, -0.1, -0.3], [s * 0.78, 0.05, -0.8], [s * 0.55, 0.12, -1.35], [s * 0.18, 0.14, -1.6]], 0.15, 0.02); }
    if (d.ala) alas(m, d);
  },
  canon(m, d) {
    const C = d.tanque ? ['#8aa056', '#465426'] : NEGRO; m.h('canon', 'raiz', 0, 0, 0);
    m.l('canon', C, 0, 0.42, -1.0, 0.2, 0.36, 2.6, { r: [-H2 + 0.2, 0, 0], n: 22, me: 0.5 }); m.l('canon', C, 0, 0.72, -2.4, 0.3, 0.3, 0.5, { r: [-H2 + 0.2, 0, 0], n: 22, me: 0.5 }); m.t('canon', d.tanque ? ['#a8b878', '#5d6d3a'] : ORO, 0, 0.35, -0.55, 0.36, 0.05, { r: [0.2, 0, 0], n: 24, me: 0.7 }); m.t('canon', 'EQ', 0, 0.27, -0.2, 0.385, 0.06, { r: [0.2, 0, 0], n: 24 }); fogonazo(m, 'canon', 0, 0.82, -2.9, 2.6);
    if (d.tanque) { m.k('raiz', C, 0, -0.42, 0.1, 3.6, 0.7, 1.2, { b: 0.2 }); m.k('raiz', C, 0, 0.0, -0.1, 1.9, 0.4, 0.9, { b: 0.16 }); for (const x of [-1.3, -0.75, 0.75, 1.3]) m.e('raiz', ['#a8b878', '#5d6d3a'], x, -0.05, 0.1, 0.08, 0.06, 0.08); m.k('raiz', 'EQ', 0, -0.2, 0.72, 3.4, 0.1, 0.05, { b: 0.02 }); } else { m.k('raiz', PALO, 0, -0.35, 0.1, 2.6, 0.5, 1.1, { b: 0.12 }); for (const s of [-1, 1]) m.k('raiz', PALO, s * 0.52, 0.12, -0.2, 0.2, 0.75, 0.9, { b: 0.07 }); for (const x of [-1.05, 1.05]) m.e('raiz', METAL, x, -0.1, 0.2, 0.08, 0.06, 0.08, { me: 0.8 }); }
  },
  rafaga(m) { for (const [h, s] of [['I', -1], ['D', 1]]) { m.h(h, 'raiz', 0, 0, 0); m.k(h, NEGRO, s * 1.0, 0.2, -0.3, 0.42, 0.38, 1.5, { b: 0.08, me: 0.5 }); for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2; m.l(h, NEGRO, s * 1.0 + Math.cos(a) * 0.1, 0.25 + Math.sin(a) * 0.1, -1.4, 0.055, 0.055, 1.0, { r: [-H2, 0, 0], n: 9, me: 0.7 }); } } m.h('fogo', 'raiz', 0, 0, 0); for (const s of [-1, 1]) { m.e('fogo', '#ffe88a', s * 1.0, 0.27, -2.0, 0.24, 0.24, 0.3, { em: 1 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; m.l('fogo', '#ffc23a', s * 1.0 + Math.cos(a) * 0.3, 0.27 + Math.sin(a) * 0.3, -2, 0.002, 0.09, 0.42, { r: [0, 0, a - H2], n: 5, em: 1 }); } } m.k('raiz', 'EQ', 0, -0.42, 0.1, 4.2, 0.75, 1.0, { b: 0.25 }); m.k('raiz', ['#3a3f56', '#1c1e2c'], 0, -0.03, 0.1, 1.9, 0.42, 0.6, { r: [-0.35, 0, 0], b: 0.12 }); for (const x of [-0.6, 0, 0.6]) { m.l('raiz', '#7dff8a', x, 0.05, 0.42, 0.17, 0.17, 0.05, { r: [H2 - 0.35, 0, 0], n: 18, em: 0.5, base: '#2a8a4a' }); m.t('raiz', METAL, x, 0.05, 0.42, 0.18, 0.025, { r: [-0.35, 0, 0], me: 0.8 }); m.k('raiz', '#ffffff', x + 0.03, 0.09, 0.47, 0.02, 0.15, 0.02, { r: [-0.35, 0, -0.6], em: 0.8, b: 0.006 }); } },
  barril(m) { m.h('cab', 'raiz', 0, 0, 0); m.l('cab', ['#b8743f', '#6e4022'], 0, 0.05, 0, 0.66, 0.7, 1.4, { n: 22 }); for (const y of [-0.35, 0.45]) m.t('cab', NEGRO, 0, y, 0, 0.7, 0.05, { r: [H2, 0, 0], n: 26, me: 0.6 }); m.l('cab', ['#c98a50', '#8a5a34'], 0, 0.76, 0, 0.6, 0.62, 0.05, { n: 22 }); m.k('cab', 'EQ', 0, 0.05, 0.62, 0.55, 0.5, 0.16, { b: 0.05 }); m.f('cab', '#ffe27a', 0, 0.05, 0.74, [0.02, 0.2, -0.14, -0.03, -0.02, -0.03, -0.05, -0.2, 0.13, 0.05, 0.02, 0.05], 0.03, { em: 0.8 }); m.u('cab', '#e8dcb8', [[0, 0.78, 0], [0.08, 1.0, 0.05], [-0.04, 1.2, 0]], 0.035, 0.03); m.e('cab', '#fff2a0', -0.05, 1.24, 0, 0.1, 0.1, 0.1, { em: 1 }); for (const s of [-1, 1]) { m.l('cab', ['#8f7466', '#5c4840'], s * 0.95, 0.35, -0.6, 0.02, 0.14, 0.95, { r: [-0.2, 0, -s * 0.2], n: 9 }); m.l('cab', '#e8b4a0', s * 0.95, 0.32, -0.54, 0.01, 0.08, 0.7, { r: [-0.2, 0, -s * 0.2], n: 7 }); } },
  maquina(m) { const N = ['#4d536b', '#262a3a']; m.h('cab', 'raiz', 0, 0, 0); m.l('cab', N, 0, 0.15, -0.6, 0.72, 0.86, 2.4, { r: [-H2 + 0.12, 0, 0], n: 28, me: 0.6 }); for (const z of [0.2, -0.7, -1.5]) m.t('cab', ORO, 0, 0.18 - z * 0.1, z, 0.8 + z * 0.05, 0.05, { r: [0.12, 0, 0], n: 30, me: 0.8 }); m.g('cab', N, 0, 0.85, -1.2, [[0.2, 0], [0.2, 0.45], [0.34, 0.72], [0.28, 0.75], [0, 0.65]]); m.l('cab', ORO, 0, 1.0, -0.35, 0.2, 0.24, 0.3, { me: 0.8 }); m.u('cab', '#e8dcb8', [[0.35, 0.95, 0.3], [0.6, 0.6, 0.6], [0.7, -0.4, 1]], 0.03, 0.03); m.k('cab', ['#d8403a', '#8f1c22'], 0, -0.75, 0.4, 3.0, 0.7, 0.7, { b: 0.12 }); for (const s of [-1, 1]) { m.l('cab', '#ffffff', s * 0.55, -0.32, 0.72, 0.15, 0.15, 0.06, { r: [H2, 0, 0], n: 18, em: 0.4 }); m.t('cab', ORO, s * 0.55, -0.32, 0.74, 0.16, 0.025, { me: 0.8 }); m.k('cab', '#d8403a', s * 0.55 + 0.03, -0.28, 0.77, 0.02, 0.13, 0.02, { r: [0, 0, -0.6], b: 0.006 }); } },
};
// Las alas asoman a los costados, abiertas en abanico
function alas(m, d) {
  for (const [h, s] of [['alaI', -1], ['alaD', 1]]) {
    m.h(h, 'raiz', s * 0.95, -0.3, 0.4); const p = lado(m, h, s);
    if (d.corto) { p.e(d.ala, 1.5, 0.45, 0.1, 0.32, 0.72, 0.04, { r: [-0.4, 0, -0.75], em: 0.4 }); p.e(d.ala, 1.62, 0.0, 0.15, 0.24, 0.5, 0.04, { r: [-0.4, 0, -1.35], em: 0.4 }); continue; }
    for (let i = 0; i < 6; i++) { const a = 0.35 + i * 0.27, L = 0.92 - Math.abs(i - 2) * 0.07; p.e(i % 2 ? d.ala : [d.ala[1], d.ala[1]], 1.0 + Math.sin(a) * L * 0.85, -0.25 + Math.cos(a) * L * 0.85, 0.35 - i * 0.035, 0.155, L * 0.62, 0.045, { r: [-0.25, 0, -a] }); if (d.punta) p.e(d.punta, 1.0 + Math.sin(a) * L * 1.28, -0.25 + Math.cos(a) * L * 1.28, 0.32 - i * 0.035, 0.115, L * 0.24, 0.05, { r: [-0.25, 0, -a] }); }
    p.e(d.ala, 1.12, -0.12, 0.45, 0.34, 0.3, 0.14, { r: [-0.25, 0, -0.8] });
  }
}

const hechos = new Map();
function modelo(id) {
  let m = hechos.get(id);
  if (!m) { const d = MANOS[id] || { t: 'manos', mano: 'puno', piel: PIEL, manga: M }, o = new Obra(); o.h('raiz', null, 0, 0, 0); if (d.monta) MONTA[d.monta](o, d); HACER[d.t](o, d); m = { carta: id, geo: o.geo(), huesos: o.huesos, num: o.num, k: 1, d }; hechos.set(id, m); }
  return m;
}

// ================================================================ movimiento
// a.golpe va de 1 a 0 mientras dura el golpe; a.listo, de 0 a 1 mientras se recarga

function mover(P, d, a, num) {
  const g = a.golpe, q = 1 - g, t = a.t;
  // descanso -> atrás -> golpe -> descanso
  const f = (r, u, h) => (g <= 0 ? r : q < 0.16 ? mix(r, u, suave(q / 0.16)) : q < 0.46 ? mix(u, h, suave((q - 0.16) / 0.3)) : mix(h, r, suave((q - 0.46) / 0.54)));
  const pos = (h, x, y, z, rx = 0, ry = 0, rz = 0) => {
    P.mv(h, x, y, z).g(h, rx, ry, rz);
    if (num['b' + h] === undefined) return;
    const vx = (h === 'D' ? 1 : -1) * HOMBRO[0] * (h === 'D' && x < 0 ? 1.5 : 1) - x, vy = HOMBRO[1] - y, vz = HOMBRO[2] - z;
    P.mv('b' + h, x, y, z).g('b' + h, Math.atan2(-vy, vz), Math.asin(vx / Math.hypot(vx, vy, vz)), 0);
  };
  const vai = a.vai * 0.05, otro = a.combo % 2 === 0;
  if (d.monta && num.monta !== undefined) { P.mv('monta', vai * 0.8, -Math.abs(a.vai) * 0.09 + (d.monta === 'moto' ? Math.sin(t * 40) * 0.006 : 0), 0); P.g('monta', d.monta === 'caballo' ? Math.sin(a.anda) * 0.05 * a.mov : 0, 0, d.monta === 'moto' ? -a.gira * 0.12 : 0); }
  const tapar = (h) => P.mv(h, 0, 0, 60); // atrás de la cámara: no se ve
  const fogo = (k) => (k > 0 ? P.esc('fogo', 0.6 + k * 0.7).g('fogo', 0, 0, a.combo * 1.1) : tapar('fogo'));
  switch (d.t) {
    case 'filo': {
      const c = d.arma === 'guadana' ? 0.25 : 0;
      if (otro) pos('D', f(1.0, 1.35, -0.45) + vai, f(0.42, 1.25, 0.55), f(0, 0.35, -0.75), f(-0.5, 0.3, -1.25), f(0.2, -0.25, 0.55), f(0.1, -0.55, 1.2) + c);
      else pos('D', f(1.0, -0.35, 1.35) + vai, f(0.42, 1.0, 0.4), f(0, 0.15, -0.6), f(-0.5, 0.05, -1.2), f(0.2, 0.4, -0.35), f(0.1, 1.15, -0.95) + c);
      if (d.escudo) pos('escudo', f(-1.15, -1.35, -1.0) - vai, f(0.26, 0.15, 0.4), 0.1, -0.1, f(0.35, 0.5, 0.2), 0.08); break;
    }
    case 'lanza': pos('D', f(0.85, 1.05, 0.5) + vai, f(0.3, 0.32, 0.62), f(0.2, 0.95, -1.35), f(-0.95, -1.38, -1.4), 0, f(0.18, 0.12, 0.05)); pos('I', f(-0.7, -0.35, -0.6) - vai, f(0.02, 0.25, 0.15), f(0.3, 0.1, 0.3), -0.7, 0, -0.35); break;
    case 'honda': { const gira = g > 0 ? 0 : t * 11; pos('D', f(0.92, 1.1, 0.35) + vai, f(0.62, 1.15, 0.85), f(0, 0.4, -0.8), f(-0.35, 0.35, -1.2), 0, f(0.1, -0.3, 0.3)); P.g('arma', Math.sin(gira) * 0.4, 0, Math.cos(gira) * 0.4); break; }
    case 'tirar': { const vuelve = 1 - a.listo; pos('D', f(0.95, 1.1, 0.4) + vai, f(0.5, 1.3, 0.75) - vuelve * 0.35 * (g > 0 ? 0 : 1), f(0, 0.5, -0.9), f(-0.3, 0.45, -1.3), 0, f(0.12, -0.2, 0.3)); if ((g > 0 && q > 0.35) || (g <= 0 && a.listo < 0.35)) tapar('arma'); break; }
    case 'pistola': pos('D', 0.5 + vai * 0.6, 0.38 + g * 0.2, 0.1 + g * 0.35, 0.1 + g * 0.3, 0.06, 0.02); P.g('arma', -1.42 + g * 0.2, 0, 0).mv('arma', -0.02, 0.2, 0); pos('I', 0.2 + vai * 0.6, 0.22 + g * 0.2, 0.05 + g * 0.35, -0.1, 0.25, -0.5); fogo(g > 0.62 ? (g - 0.62) / 0.38 : 0); break;
    case 'fusil': pos('D', 0.62 + vai * 0.6, 0.22 + g * 0.05, 0.5 + g * 0.3, 0.1, 0.04, 0.03); P.g('arma', -1.42 + g * 0.04, 0.06, 0.02).mv('arma', -0.05, 0.3, 0); pos('I', 0.36 + vai * 0.6, 0.3 + g * 0.05, -0.75 + g * 0.3, -0.2, 0.2, -0.5); fogo(g > 0.6 ? (g - 0.6) / 0.4 : 0); break;
    case 'cerbatana': pos('D', 0.35 + vai * 0.5, 0.36, 0.25 + g * 0.18, 0, 0, 0.35); P.g('arma', -1.22 + g * 0.05, 0, -0.35).mv('arma', -0.05, 0.12, 0); pos('I', 0.1 + vai * 0.5, 0.5, -0.65 + g * 0.18, -0.2, 0, -0.55); break;
    case 'baston': pos('D', f(0.98, 1.05, 0.7) + vai, f(0.42, 0.75, 0.75), f(0.1, 0.35, -0.7), f(-0.2, 0.2, -0.85), 0, f(0.14, 0, 0.12)); pos('I', f(-0.95, -0.85, -0.55) - vai, f(0.3, 0.6, 0.75), f(0.1, 0.2, -0.5), f(-0.75, -0.5, -0.2), 0.2, 0.15); if (num.orbe !== undefined) { P.mv('orbe', f(-0.95, -0.85, -0.55), f(1.0, 1.35, 1.2) + Math.sin(t * 2.6) * 0.05, -0.35).g('orbe', t * 1.4, t * 2, 0).esc('orbe', g > 0 ? f(1, 1.5, 0.1) : 0.35 + a.listo * 0.65); } break;
    case 'magia': { const s = Math.sin(t * 2.2) * 0.04; for (const [h, l] of [['I', -1], ['D', 1]]) pos(h, l * f(0.82, 0.62, 0.5) + vai, f(0.35, 0.65, 0.85) + s * l, f(0.1, 0.35, -0.7), f(-0.45, -0.2, -0.95), 0, l * f(0.25, 0.4, 0.05)); P.mv('orbe', 0, f(0.95, 1.15, 1.2) + s, f(-0.4, -0.1, -1.6)).g('orbe', t * 1.5, t * 2.2, 0).esc('orbe', g > 0 ? f(1, 1.45, 0.1) : 0.3 + a.listo * 0.7); break; }
    case 'guitarra': { const r = Math.sin(t * 28) * g * 0.1; pos('D', 0.62 + r, 0.2 + g * 0.1, 0.45, -0.35, 0, 0.6); pos('arma', -0.55, 0.15, -0.15, 0.1, -0.2, 0.5); pos('I', -0.95 - vai, 0.75, 0.0, -0.4, 0, 0.35); break; }
    case 'manos': { const zo = d.mano === 'abierta', big = d.mano === 'roca' || (d.k || 1) >= 1.3; for (const [h, l] of [['I', -1], ['D', 1]]) { const mio = (l > 0) === otro || (big && d.mano === 'roca'), F = mio ? f : (r) => r; pos(h, l * F(big ? 1.2 : 1.0, big ? 1.35 : 1.25, big ? 0.45 : -0.15) + vai, F(zo ? 0.62 : 0.4, big ? 1.5 : 1.1, big ? 0.55 : 0.6) + Math.sin(t * 1.9 + l) * 0.025 + a.vai * 0.06 * l, F(0, 0.45, -1.1), F(zo ? -0.5 : -0.1, 0.35, d.mano === 'garra' ? -0.75 : -1.05), 0, l * F(0.12, -0.35, d.mano === 'garra' ? 0.75 : 0.25)); } break; }
    case 'pico': { const w = Math.sin(t * (d.rap || 9)), ab = d.escupe ? Math.max(0, Math.sin(Math.min(1, q * 1.6) * PI)) * (g > 0 ? 0.55 : 0) : f(0.04, 0.6, 0.02); pos('cab', vai * 0.6, f(0.12, -0.05, 0.3), f(0, 0.35, d.escupe ? -0.1 : -0.55), f(0.05, 0.25, d.escupe ? 0.05 : -0.15)); P.g('mand', ab); for (const [h, l] of [['alaI', -1], ['alaD', 1]]) P.g(h, 0, 0, l * (w * 0.32 + 0.05)).mv(h, 0, w * 0.1, 0); break; }
    case 'boca': {
      const w = Math.sin(t * (d.rap || 9)), traga = d.lengua; pos('cab', vai * 0.6, f(0.1, 0.0, 0.2), f(0, 0.35, -0.25), f(0, 0.18, -0.05));
      const ab = g <= 0 ? 0 : q < 0.42 ? mix(1.15, 0, suave(q / 0.42)) : mix(0, 1.3, suave((q - 0.42) / 0.58)), ve = g > 0 && !d.sinDientes;
      if (ve) P.mv('sup', 0, 1.62 + ab, -0.3).mv('inf', 0, 1.42 - ab, -0.3); else { tapar('sup'); tapar('inf'); }
      if (traga) P.esc('leng', 1, 1, g > 0 ? Math.max(0.02, Math.sin(Math.min(1, q * 1.3) * PI)) : 0.02); if (d.pinzas) P.g('I', 0, f(0, 0.4, -0.3), 0).g('D', 0, f(0, -0.4, 0.3), 0);
      for (const [h, l] of [['alaI', -1], ['alaD', 1]]) P.g(h, 0, 0, l * (w * 0.3 + 0.05)); break;
    }
    case 'canon': P.mv('canon', 0, 0, g * g * 0.75); P.g('canon', g * g * 0.06); if (d.tanque) P.mv('raiz', 0, Math.sin(t * 34) * 0.006, 0); fogo(g > 0.6 ? (g - 0.6) / 0.4 : 0); break;
    case 'rafaga': { const tr = a.fuego ? Math.sin(t * 70) * 0.025 : 0; P.mv('I', 0, tr, a.fuego ? Math.abs(tr) * 3 : 0).mv('D', 0, -tr, a.fuego ? Math.abs(tr) * 3 : 0); fogo(g > 0.35 ? g * 0.8 : 0); break; }
    case 'barril': P.g('cab', 0, 0, Math.sin(t * 3) * 0.03 + a.vai * 0.04).mv('cab', vai, 0.1, 0); break;
    case 'maquina': P.mv('cab', Math.sin(t * 22) * 0.006, 0.12 + f(0, -0.05, 0.25), f(0, 0.2, -0.7)); break;
  }
}

// ================================================================ la segunda pasada: tus manos van siempre por delante del mundo

export class Manos {
  constructor(luz, eq) {
    this.escena = new Scene(); this.cam = new PerspectiveCamera(60, 1, 0.15, 40);
    this.eq = eq; this.act = null; this.guardadas = new Map();
    this.comun = { luz: { value: luz }, niebla: { value: new Color(0, 0, 0) }, fnf: { value: new Vector2(900, 1000) }, cielo: { value: new Color('#d4e0f8').multiplyScalar(0.62) }, piso: { value: new Color('#9a8a7a').multiplyScalar(0.5) }, sol: { value: new Color('#fff0d6').multiplyScalar(0.78) }, dirSol: { value: new Vector3(-0.5, 0.72, 0.5).normalize() } };
  }
  de(id) {
    let m = this.guardadas.get(id);
    if (!m) { m = new Muneco(modelo(id), this.comun, this.eq, { linea: 0.0085, cerca: 0.014 }); this.guardadas.set(id, m); }
    return m;
  }
  // w, h: pantalla; base: dónde termina lo que se ve; esc: px por unidad de 390
  dibujar(r, id, a, w, h, base, esc) {
    const m = this.de(id);
    if (this.act !== m) { if (this.act) this.escena.remove(this.act.g); this.escena.add(m.g); this.act = m; }
    const alto = h / (100 * esc), fov = (2 * Math.atan(alto / 2 / LEJOS) * 180) / PI, c = this.cam;
    if (Math.abs(c.fov - fov) > 0.01 || Math.abs(c.aspect - w / h) > 0.001) { c.fov = fov; c.aspect = w / h; c.updateProjectionMatrix(); }
    const bx = Math.cos(a.anda) * 0.07 * a.mov, by = Math.abs(Math.sin(a.anda)) * 0.09 * a.mov;
    m.g.position.set(bx - a.giraX * 0.26 + (a.apaisado ? 0.34 : -0.16), (h / 2 - base) / (100 * esc) - by - a.baja * 2.3 - a.giraY * 0.18 + (a.apaisado ? 0.58 : 0.26), -LEJOS);
    m.g.rotation.set(a.giraY * 0.04, a.giraX * 0.07, -(a.incl || 0));
    mover(m.pose.cero(), m.mod.d, a, m.mod.num);
    m.piel.u.brillo.value = 0;
    m.aplicar();
    r.autoClear = false; r.clearDepth(); r.render(this.escena, c); r.autoClear = true;
  }
  soltar() { for (const m of this.guardadas.values()) { m.soltar(); m.mod.geo.dispose(); } this.guardadas.clear(); }
}
