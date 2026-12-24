// Modo Primera persona: dibuja la batalla en 3D. Lee el estado del motor (no cambia nada) y los eventos de cada paso.
// El motor usa casillas (x, y); acá x es x, y es z, y la altura es y.

import { definicion, anotarTope, graficos } from './app.js';
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, Vector2, Vector3, Group, Mesh, LineSegments, BufferGeometry, BufferAttribute, PlaneGeometry, RingGeometry,
  CylinderGeometry, SphereGeometry, TorusGeometry, ConeGeometry, BoxGeometry, MeshBasicMaterial, MeshLambertMaterial, CanvasTexture, DirectionalLight, HemisphereLight, PointLight, SRGBColorSpace, NoToneMapping, PCFShadowMap, DoubleSide, DynamicDrawUsage, AdditiveBlending,
} from './vendor/tres.min.js';
import { RIO_A, RIO_B, PUENTES } from './config.js';
import { CARTAS } from './cartas.js';
import { ALTURA_SPRITE, VUELO, EQUIPOS, fondoRetrato, terminarRetrato } from './dibujo.js';
import { fraseDe } from './voces.js';
import { CAMAS, COSAS } from './accion1p.js';
import { potenciadorN } from './caos.js';
import { modelo, modeloTiro, hayModelo } from './modelos3d.js';
import { Muneco, pielDe, eqColores } from './taller3d.js';
import { animar, TORRETAS } from './anima3d.js';
import { Manos } from './manos3d.js';
import { Escenario, Piezas, wx, wz } from './escenario3d.js';
import { Particulas } from './particulas3d.js';

const TAU = Math.PI * 2;
const KF = 1.08; // tamaño de los personajes: casillas por cada 32 unidades de los dibujos
const giro = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const lerp = (a, b, k) => a + (b - a) * k;
const DAN_VUELTAS = new Set(['piedra', 'roca', 'petardo', 'bomba', 'boleadora', 'hoja', 'semilla', 'chancleta', 'brasa', 'chatarra']);
const ARCO = { piedra: 0.7, petardo: 1.6, roca: 3.2, escupida: 0.6, boleadora: 0.5, hoja: 0.3, semilla: 0.3, bomba: 0.3, acido: 0.5, chancleta: 0.8, brasa: 0.8, chatarra: 1.0 };
const DUR_GOLPE = { catapulta: 0.55, globo: 0.45, granadero: 0.32, yaguarete: 0.3 };
// cómo se acomodan en la foto de la carta los que salen de a varios
const DE_A_VARIOS = { honderos: 2, enterrados: 2, motochorros: 2, abejas: 4, murcielagos: 3, cuervosZ: 3, ratas: 3, gauchos: 3, pomberitos: 3, vizcachas: 3, caminantes: 3, perrosZ: 3 };
const DE_CERCA = { bondi: 0.95, chatarrero: 1.05, condor: 1.75, tucan: 1.55, buho: 1.75, murcielagos: 1.35, cuervosZ: 1.4, helicoptero: 1.4, yacare: 1.35, yarara: 1.2, vampiro: 1.2, perrosZ: 1.15, sapo: 0.86, hormiga: 0.9, patrullero: 0.92 };
const LUGARES = [[0, 0, 0.45], [-0.95, 0, -0.6], [0.95, 0, -0.5], [-0.1, 0.75, -0.95]];
export const alturaDe = (carta, tam = 1) => (ALTURA_SPRITE[carta] || 1.3) * KF * tam;
export const vueloDe = (carta) => (VUELO[carta] || 0) * 1.12;
// a qué altura vuela esta (con el Red Bull del Caos vuela cualquiera)
export const vueloU = (u) => vueloDe(u.carta) || (u.aereo && u.clase === 'tropa' ? 1.4 : 0);
export const ojoDe = (carta, tam = 1) => vueloDe(carta) + Math.min(1.75 * Math.max(1, tam), Math.max(0.52, alturaDe(carta, tam) * 0.8));

const FOTOS = {}; // carta -> su foto en 3D (quedan guardadas para la próxima)
export const foto3d = (id) => FOTOS[id];

let compartido = null; // el renderer se crea una sola vez: Safari no deja abrir muchos contextos
function renderer() {
  if (compartido) return compartido;
  const r = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  r.toneMapping = NoToneMapping;
  r.outputColorSpace = SRGBColorSpace;
  r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.shadowMap.autoUpdate = false;
  r.domElement.className = 'fps-gl';
  compartido = r;
  return r;
}

export class Mundo3D {
  constructor(contenedor, paletaId, { liviano = false } = {}) {
    this.cont = contenedor;
    this.poner();
    this.liviano = liviano;
    const ultra = this.ultra = graficos() === 'alta';
    this.escena = new Scene();
    this.cam = new PerspectiveCamera(75, 1, 0.07, 130);
    this.cam.rotation.order = 'YXZ';
    this.esc = new Escenario(paletaId, { px: liviano ? 72 : ultra ? 128 : 104, liviano });
    const C = this.esc.cielo;
    this.C = C;
    this.near = C.gris ? 12 : 24; this.far = C.gris ? 62 : 85;
    this.nieblaDia = new Color(C.niebla); this.nieblaNoche = new Color('#0b1024');
    this.escena.fog = new Fog(C.niebla, this.near, this.far);
    this.esc.niebla = this.escena.fog.color; this.esc.matAgua.uniforms.niebla.value = this.escena.fog.color;
    this.esc.matAgua.uniforms.fnf.value.set(this.near, this.far);
    this.escena.add(this.esc.g);
    this.hemi = new HemisphereLight(C.gris ? '#c3cede' : '#eaf4ff', this.esc.pal.pasto[1], C.amb);
    this.sol = new DirectionalLight(C.sol, C.luz);
    this.sol.position.set(-13, 24, -10);
    this.sol.castShadow = true;
    const s = this.sol.shadow; s.mapSize.set(2048, 2048); s.bias = -0.0008; s.normalBias = 0.03;
    Object.assign(s.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 70 });
    this.escena.add(this.hemi, this.sol, this.sol.target);
    this.foco = new PointLight('#ffb35a', 0, 9, 1.6); this.foco.visible = false; this.escena.add(this.foco); // prendida solo mientras hay un fogonazo
    this.focoT = 0; this.focoK = 0;
    this.resplandor = this.armarResplandor();
    this.part = new Particulas(); this.escena.add(this.part.obj);
    this.unidades = new Map(); this.caidos = [];
    this.gUn = new Group(); this.escena.add(this.gUn);
    // la luz de los personajes (de frente a quien mira hacia el rival, para que las caras no queden en sombra)
    this.luzFicha = new Color(1, 1, 1);
    this.comun = { luz: { value: this.luzFicha }, niebla: { value: this.escena.fog.color }, fnf: { value: new Vector2(this.near, this.far) }, cielo: { value: new Color('#cfdcf6').multiplyScalar(0.66) }, piso: { value: new Color(this.esc.pal.pasto[1]).lerp(new Color('#b8a890'), 0.55).multiplyScalar(0.55) }, sol: { value: new Color('#fff0d6').multiplyScalar(0.74) }, dirSol: { value: new Vector3(-0.42, 0.72, 0.56).normalize() } };
    this.eq = EQUIPOS.map(eqColores);
    this.manos = new Manos(this.luzFicha, this.eq[0]);
    this.proys = new Map(); this.libresP = [];
    this.pielTiro = this.eq.map((e) => pielDe(this.comun, e, 1));
    this.hech = new Map();
    this.anillos = [];
    this.geoAn = new RingGeometry(0.86, 1, 48); this.geoAn.rotateX(-Math.PI / 2);
    this.rayos = [];
    this.textos = [];
    this.texSombra = [0, 1].map((t) => this.sombraTex(EQUIPOS[t].p));
    this.geoSombra = new PlaneGeometry(1, 1); this.geoSombra.rotateX(-Math.PI / 2);
    this.matSombra = this.texSombra.map((map) => new MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.armarCamas(); this.cosas = new Map();
    this.noche = 0; this.t = 0; this.sacudon = 0; this.rayoCielo = 0;
    this.lluvia = C.gris ? this.armarLluvia() : null;
    this.marca = this.armarMarca();
    this.v = new Vector3(); this.v2 = new Vector2();
    this.dpr = Math.min(liviano ? 1.5 : 3, definicion(true));
    this.medir();
  }

  // El lienzo 3D en la pantalla. Safari a veces corta la placa de video (poca memoria, volver de otra app): se avisa acá.
  poner() {
    const r = this.r = renderer();
    this.cont.prepend(r.domElement);
    r.domElement.addEventListener('webglcontextlost', this.alPerder = () => {
      if (this.perdido) return;
      this.perdido = performance.now();
      // si el teléfono no se la bancó, esta vez y las que vienen se dibuja con menos definición
      if (this.dpr > 2) anotarTope(2, true);
      this.dpr = Math.max(1, Math.min(2, this.dpr - 0.35));
    });
    r.domElement.addEventListener('webglcontextrestored', this.alVolver = () => this.volver());
  }

  // Volvió la placa de video: el piso y las sombras se dibujan de nuevo
  volver() {
    this.perdido = 0;
    this.r.shadowMap.needsUpdate = true; this.piso = 'todo';
    this.medir();
  }

  sacar() {
    const d = this.r.domElement;
    d.removeEventListener('webglcontextlost', this.alPerder); d.removeEventListener('webglcontextrestored', this.alVolver);
  }

  // ¿Se puede dibujar? Si el teléfono no devuelve la placa en un ratito, se pide una nueva.
  hayPlaca() {
    if (!this.perdido && !this.r.getContext().isContextLost()) return true;
    const ahora = performance.now();
    if (!this.perdido) this.alPerder();
    if (ahora - this.perdido < 2000 || document.hidden) return false;
    this.sacar(); this.r.domElement.remove();
    compartido = null;
    try { this.poner(); this.volver(); return true; } catch (e) { this.perdido = ahora; compartido = this.r; return false; }
  }

  // Las dos camas elásticas del medio
  armarCamas() {
    this.camas = CAMAS.map((q) => {
      const g = new Group(), pz = new Piezas(), n = 10;
      pz.pon(new TorusGeometry(0.98, 0.075, 7, 26), '#3a4460', 0, 0.36, 0, { r: [Math.PI / 2, 0, 0], base: '#232a40' });
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU; pz.pon(new BoxGeometry(0.5, 0.05, 0.2), i % 2 ? '#ffd23a' : '#ff5a6a', Math.sin(a) * 0.93, 0.42, Math.cos(a) * 0.93, { r: [0, a, 0] }); }
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; pz.pon(new CylinderGeometry(0.045, 0.045, 0.4, 6), '#5a668a', Math.sin(a) * 0.96, 0.18, Math.cos(a) * 0.96); }
      g.add(pz.malla(this.esc.mat, true, true));
      const lona = new Piezas(); lona.pon(new CylinderGeometry(0.86, 0.86, 0.035, 24), '#2c3f78', 0, 0, 0, { base: '#1c2850' }); lona.pon(new TorusGeometry(0.42, 0.035, 5, 22), '#9fc4ff', 0, 0.025, 0, { r: [Math.PI / 2, 0, 0], base: '#9fc4ff' });
      const m = lona.malla(this.esc.mat, false, true); m.position.y = 0.37; g.add(m);
      g.position.set(wx(q.x), 0, wz(q.y)); this.escena.add(g);
      return { ...q, m, t: 0 };
    });
  }

  // Lo que se puede agarrar: gira y flota, con un halo del color de lo que da
  cosa(c) {
    let f = this.cosas.get(c.id);
    const x = wx(c.x), z = wz(c.y);
    if (!f) {
      const g = new Group(), pz = new Piezas(), col = COSAS[c.sub].col, P = (geo, color, a, b, d, o) => pz.pon(geo, color, a, b, d, o);
      if (c.sub === 'empanada') { P(new CylinderGeometry(0.42, 0.42, 0.2, 22, 1, false, 0, Math.PI), '#f2b45a', 0, -0.18, 0, { r: [Math.PI / 2, 0, Math.PI / 2], base: '#c97a28' }); for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; P(new SphereGeometry(0.075, 7, 6), '#ffcf7a', Math.cos(a) * 0.42, Math.sin(a) * 0.42 - 0.18, 0, { base: '#d98a34' }); } }
      else if (c.sub === 'mate') { P(new SphereGeometry(0.32, 14, 10), '#a8683a', 0, -0.06, 0, { s: [1, 1.06, 1], base: '#5c3318' }); P(new TorusGeometry(0.22, 0.05, 6, 18), '#e8e8f2', 0, 0.22, 0, { r: [Math.PI / 2, 0, 0], base: '#a0a0b8' }); P(new CylinderGeometry(0.2, 0.2, 0.06, 16), '#7fd04a', 0, 0.23, 0, { base: '#4a8a2a' }); P(new CylinderGeometry(0.028, 0.028, 0.62, 7), '#ffffff', 0.12, 0.42, 0, { r: [0, 0, -0.4], base: '#b8b8cc' }); }
      else if (c.sub === 'poncho') { P(new CylinderGeometry(0.42, 0.42, 0.1, 6), '#ffd66e', 0, 0, 0, { r: [Math.PI / 2, 0, 0], s: [1, 1, 1.12], base: '#c98a1e' }); P(new CylinderGeometry(0.33, 0.33, 0.14, 6), '#4a90f0', 0, 0, 0, { r: [Math.PI / 2, 0, 0], s: [1, 1, 1.12], base: '#2454a8' }); P(new SphereGeometry(0.1, 9, 7), '#fff3c0', 0, 0, 0.07, { base: '#e8b84a' }); }
      else if (c.sub === 'facon') { P(new BoxGeometry(0.15, 0.66, 0.035), '#f4f8ff', 0, 0.2, 0, { base: '#aab4cc' }); P(new ConeGeometry(0.106, 0.2, 4), '#ffffff', 0, 0.63, 0, { r: [0, Math.PI / 4, 0], s: [1, 1, 0.24], base: '#d8e0f0' }); P(new BoxGeometry(0.34, 0.07, 0.1), '#ffd23a', 0, -0.15, 0, { base: '#c98a1e' }); P(new CylinderGeometry(0.06, 0.07, 0.28, 8), '#8a4a28', 0, -0.32, 0, { base: '#4a2412' }); }
      else if (c.sub === 'elixir') { P(new SphereGeometry(0.31, 14, 11), '#f29aff', 0, -0.1, 0, { base: '#a02ad0' }); P(new ConeGeometry(0.235, 0.42, 14), '#f7b8ff', 0, 0.28, 0, { base: '#e27af4' }); P(new SphereGeometry(0.08, 7, 6), '#ffffff', -0.12, 0.04, 0.24, { base: '#ffffff' }); }
      else { P(new CylinderGeometry(0.2, 0.2, 0.5, 14), '#2a3048', 0, -0.1, 0, { base: '#161a2c' }); P(new CylinderGeometry(0.205, 0.205, 0.2, 14), '#ffb52e', 0, 0.22, 0, { base: '#d87a14' }); P(new CylinderGeometry(0.075, 0.075, 0.09, 10), '#f0f0f8', 0, 0.36, 0, { base: '#a8a8c0' }); P(new BoxGeometry(0.1, 0.24, 0.02), '#7ad8ff', 0, -0.1, 0.2, { r: [0, 0, 0.35], base: '#7ad8ff' }); }
      const m = pz.malla(this.esc.mat, true, false); g.add(m);
      const luz = new MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5, depthWrite: false, side: DoubleSide });
      const an = new Mesh(this.geoAn, luz); an.position.y = 0.05; an.renderOrder = 2; g.add(an);
      const rayo = new Mesh(this.geoHaz || (this.geoHaz = new CylinderGeometry(0.34, 0.5, 5, 14, 1, true)), new MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, depthWrite: false, side: DoubleSide })); rayo.position.y = 2.5; rayo.renderOrder = 4; g.add(rayo);
      g.position.set(x, 0, z); this.escena.add(g);
      f = { g, m, an, rayo, t: 0, col }; this.cosas.set(c.id, f);
    }
    f.visto = this.k; f.t += 0.016;
    const k = Math.min(1, f.t * 3);
    f.m.position.y = 0.85 + Math.sin(this.t * 2.6 + c.x) * 0.1; f.m.rotation.y = this.t * 1.9; f.m.scale.setScalar(k * 1.25);
    const q = 0.85 + Math.sin(this.t * 4) * 0.08; f.an.scale.set(q * k, 1, q * k); f.rayo.material.opacity = 0.13 + Math.sin(this.t * 3) * 0.04;
    if (Math.random() < 0.12) this.part.p(x + (Math.random() - 0.5) * 0.8, 0.1, z + (Math.random() - 0.5) * 0.8, 0, 1.2, 0, 0.9, 0.12, f.col, { adit: true });
  }

  sombraTex(color) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 50); g.addColorStop(0, 'rgba(15,10,30,0.62)'); g.addColorStop(0.65, 'rgba(15,10,30,0.42)'); g.addColorStop(1, 'rgba(15,10,30,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.strokeStyle = color; x.globalAlpha = 0.85; x.lineWidth = 6; x.beginPath(); x.arc(64, 64, 57, 0, TAU); x.stroke();
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
  }

  // Lo que un fogonazo ilumina del piso: una mancha de luz que se suma
  armarResplandor() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [k, v] of [[0, 1], [0.15, 0.72], [0.35, 0.34], [0.6, 0.11], [1, 0]]) { const q = Math.round(255 * v); g.addColorStop(k, `rgb(${q},${q},${q})`); }
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const m = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: this.texHalo = new CanvasTexture(c), transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    m.visible = false; m.renderOrder = 0.5; this.escena.add(m);
    return m;
  }

  armarLluvia() {
    const n = this.liviano ? 220 : 420, g = new BufferGeometry();
    const p = new Float32Array(n * 6);
    this.gotas = Array.from({ length: n }, () => ({ x: (Math.random() - 0.5) * 24, y: Math.random() * 11, z: (Math.random() - 0.5) * 24, v: 15 + Math.random() * 6 }));
    const a = new BufferAttribute(p, 3); a.setUsage(DynamicDrawUsage); g.setAttribute('position', a);
    const m = new LineSegments(g, new MeshBasicMaterial({ color: '#c4d4e6', transparent: true, opacity: 0.38, depthWrite: false, fog: false }));
    m.frustumCulled = false; m.renderOrder = 6;
    this.escena.add(m);
    return m;
  }

  // Marca en el piso: dónde va a caer la carta
  armarMarca() {
    const g = new Group();
    const mat = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, side: DoubleSide });
    const a = new Mesh(this.geoAn, mat); a.renderOrder = 4; g.add(a);
    const rayo = new Mesh(new CylinderGeometry(0.05, 0.05, 5, 6), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, depthWrite: false })); rayo.position.y = 2.5; g.add(rayo);
    g.visible = false; g.userData = { mat, a, rayo };
    this.escena.add(g);
    return g;
  }
  ponerMarca(p, radio, color) {
    this.marca.visible = !!p;
    if (!p) return;
    this.marca.position.set(wx(p.x), 0.05, wz(p.y));
    const k = radio * (1 + Math.sin(this.t * 8) * 0.04);
    this.marca.userData.a.scale.set(k, 1, k);
    this.marca.userData.mat.color.set(color); this.marca.userData.rayo.material.color.set(color);
  }

  medir() {
    const w = this.cont.clientWidth || 1, h = this.cont.clientHeight || 1;
    this.w = w; this.h = h;
    this.r.setPixelRatio(this.dpr);
    this.r.setSize(w, h);
    this.cam.aspect = w / h;
    // con el teléfono parado las cartas tapan abajo: el centro de la mirada va un poco más arriba
    this.centro = h > w ? 0.435 : 0.5;
    this.cam.setViewOffset(w, h, 0, h * (0.5 - this.centro), w, h);
    this.fov();
  }
  // en vertical se abre un poco el ángulo para que no quede un túnel
  fov(extra = 0) {
    const a = this.cam.aspect;
    const horiz = a < 1 ? 61 : 88;
    const v = 2 * Math.atan(Math.tan((horiz * Math.PI) / 360) / a) * 180 / Math.PI;
    const f = Math.min(a < 1 ? 84 : 66, Math.max(50, v)) + extra;
    if (Math.abs(this.cam.fov - f) > 0.05 || this._a !== a) { this.cam.fov = f; this._a = a; this.cam.updateProjectionMatrix(); }
  }

  // Arma los personajes de los dos mazos antes de empezar (y se los pasa a la placa de video), de a ratitos
  async calentar(b, vivo = () => true) {
    const ids = new Set();
    for (const t of [0, 1]) for (const id of [...b.jug[t].mano, ...b.jug[t].cola]) {
      const c = CARTAS[id];
      for (const i of c.tipo === 'hechizo' ? (c.stats.invoca ? [c.stats.invoca.carta] : []) : [id, c.stats.genera?.carta, c.stats.muerteCrea?.carta, c.stats.bajan?.carta]) if (i) ids.add(i);
    }
    const esc = new Scene(), cam = new PerspectiveCamera(40, 1, 0.1, 50);
    cam.position.z = 9;
    this.r.setScissorTest(true); this.r.setScissor(0, 0, 2, 2);
    for (const id of ids) {
      if (!vivo() || this.perdido) break;
      try {
        const mu = new Muneco(modelo(id), this.comun, this.eq[0]); mu.aplicar();
        esc.add(mu.g); this.r.render(esc, cam);
        mu.lejos(true); this.r.render(esc, cam); mu.lejos(false);
        esc.remove(mu.g); (this.guarda = this.guarda || []).push(mu); // se quedan a mano para que no haya que preparar todo otra vez
      } catch (e) { console.error(id, e); }
      await new Promise((r) => setTimeout(r));
    }
    this.precargar();
    this.r.setScissorTest(false);
    if (vivo()) await this.fotos([...b.jug[0].mano, ...b.jug[0].cola], vivo);
  }

  // Todo lo que aparece recién durante la partida (tiros, fogonazos, cosas para agarrar) se prepara antes: si no, la primera vez da un tirón
  precargar() {
    if (this.perdido) return;
    const g = new Group(), mu = (this.guarda || [])[0], ver = [this.marca.visible, this.foco.visible]; this.resplandor.visible = true;
    g.scale.setScalar(0.001);
    if (mu) { for (const p of this.pielTiro) g.add(new Mesh(mu.a.geometry, p.cuerpo), new Mesh(mu.a.geometry, p.borde)); g.add(mu.g); }
    const suelto = [new MeshBasicMaterial({ transparent: true, side: DoubleSide }), new MeshBasicMaterial({ transparent: true }), new MeshBasicMaterial({ map: this.texSombra[0], transparent: true, side: DoubleSide, fog: false }), new MeshBasicMaterial({ map: this.texSombra[0], transparent: true })];
    for (const m of suelto) g.add(new Mesh(this.geoSombra, m));
    g.traverse((o) => { o.frustumCulled = false; });
    this.escena.add(g); this.marca.visible = true;
    for (const luz of [true, false]) { this.foco.visible = luz; this.r.render(this.escena, this.cam); }
    this.escena.remove(g); [this.marca.visible, this.foco.visible] = ver;
    for (const m of suelto) m.dispose();
  }

  // Las cartas de tu mano, con los personajes en 3D
  async fotos(ids, vivo) {
    const W = 240, H = 300, r = this.r, esc = new Scene(), cam = new PerspectiveCamera(24, W / H, 0.1, 100), fondo = document.createElement('canvas'), hoja = document.createElement('canvas');
    fondo.width = hoja.width = W; fondo.height = hoja.height = H;
    const fx = fondo.getContext('2d'), hx = hoja.getContext('2d'), tela = new CanvasTexture(fondo); tela.colorSpace = SRGBColorSpace; esc.background = tela;
    const c = this.comun, antes = { luz: c.luz.value.clone(), fnf: c.fnf.value.clone() };
    for (const id of ids) {
      if (!vivo() || this.perdido) break;
      if (FOTOS[id] || !hayModelo(id)) continue;
      const usados = [];
      try {
        const mod = modelo(id), n = DE_A_VARIOS[id] || 1; mod.geo.computeBoundingBox();
        const bb = mod.geo.boundingBox, an = Math.max(bb.max.x - bb.min.x, (bb.max.z - bb.min.z) * 0.62), al = bb.max.y - bb.min.y, paso = Math.min(an, al * 0.8) * (n > 3 ? 0.62 : 0.55);
        fondoRetrato(fx, W, H, CARTAS[id].negra ? 'negra' : CARTAS[id].rareza, false, 0); tela.needsUpdate = true;
        for (let i = 0; i < n; i++) {
          const mu = new Muneco(mod, this.comun, this.eq[0]), [x, y, z] = n > 1 ? LUGARES[i] : [0, 0, 0]; usados.push(mu);
          animar(mu, { t: 0.4 + i, sem: i * 2.1, anda: 0.7 + i, mov: 0.25, golpe: 0, alza: 0.35, ap: 0, combo: 0, torreta: 0, corre: 0, quieto: 0 }); mu.aplicar();
          mu.g.position.set(x * paso, y * paso, z * paso); mu.g.rotation.y = n > 1 ? -0.3 + x * -0.12 : -0.45; esc.add(mu.g);
        }
        const AN = an * 0.92 + (n > 1 ? paso * 1.5 : 0), AL = al + (n > 3 ? paso * 0.7 : 0), d = Math.max(AL / 0.7, (AN / 0.86) * (H / W)) / 2 / Math.tan((12 * Math.PI) / 180) / (DE_CERCA[id] || 1) + (n > 1 ? paso * 0.6 : 0);
        cam.position.set(0, bb.min.y + AL * 0.5 + d * 0.16, d); cam.lookAt(0, bb.min.y + AL * 0.5, 0); cam.updateMatrixWorld();
        c.luz.value.setRGB(1, 1, 1); c.fnf.value.set(900, 1000);
        r.setPixelRatio(1); r.setSize(W, H, false); r.render(esc, cam);
        hx.drawImage(r.domElement, 0, 0, W, H); terminarRetrato(hx, W, H);
        if (r.getContext().isContextLost()) break; // saldría en negro
        FOTOS[id] = hoja.toDataURL('image/jpeg', 0.92);
      } catch (e) { console.error(id, e); }
      for (const mu of usados) { esc.remove(mu.g); mu.soltar(); }
      c.luz.value.copy(antes.luz); c.fnf.value.copy(antes.fnf);
      await new Promise((r) => setTimeout(r));
    }
    tela.dispose(); this.medir();
  }

  camara(x, y, alto, ang, pitch, giro = 0) {
    const s = this.sacudon * this.sacudon * 0.12;
    this.cam.position.set(wx(x) + (Math.random() - 0.5) * s, alto + (Math.random() - 0.5) * s, wz(y) + (Math.random() - 0.5) * s);
    this.cam.rotation.set(pitch + (Math.random() - 0.5) * s * 0.25, -(ang + Math.PI / 2), giro + (Math.random() - 0.5) * s * 0.3);
    this.cam.updateMatrixWorld();
    this.ang = ang;
  }

  // Punto del mundo a la pantalla (en px de la página). Devuelve null si quedó atrás.
  proyectar(x, y, z) {
    const v = this.v.set(wx(x), z, wz(y)).applyMatrix4(this.cam.matrixWorldInverse);
    const d = -v.z;
    if (d < 0.1) return null;
    v.applyMatrix4(this.cam.projectionMatrix);
    return { x: (v.x * 0.5 + 0.5) * this.w, y: (0.5 - v.y * 0.5) * this.h, d };
  }

  sacudir(f) { this.sacudon = Math.min(1.6, this.sacudon + f); }
  destello(x, y, z, color, fuerza = 14, dur = 0.3) { this.foco.position.set(x, y, z); this.foco.color.set(color); this.focoK = fuerza; this.focoT = this.focoD = dur; this.foco.visible = true; this.focoVa = 1.5; }

  anillo(x, z, radio, color, dur = 0.5, alto = 0.06) {
    let a = this.anillos.find((q) => q.t <= 0);
    if (!a) {
      if (this.anillos.length > 26) return;
      const m = new Mesh(this.geoAn, new MeshBasicMaterial({ transparent: true, depthWrite: false, side: DoubleSide })); m.renderOrder = 3;
      a = { m, t: 0 }; this.anillos.push(a); this.escena.add(m);
    }
    a.t = a.d = dur; a.R = radio; a.m.material.color.set(color); a.m.position.set(x, alto, z); a.m.visible = true;
  }

  rayo(x, z, alto = 11) {
    if (!this.texRayo) {
      const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d');
      g.lineJoin = 'round'; const pts = []; for (let i = 0; i <= 10; i++) pts.push([32 + (i === 10 ? 0 : (Math.random() - 0.5) * 34), i * 25.6]);
      for (const [w, col] of [[20, 'rgba(255,240,120,0.35)'], [9, '#fff2a0'], [4, '#ffffff']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); }
      this.texRayo = new CanvasTexture(c); this.texRayo.colorSpace = SRGBColorSpace;
      this.geoRayo = new PlaneGeometry(1, 1); this.geoRayo.translate(0, 0.5, 0);
    }
    const m = new Mesh(this.geoRayo, new MeshBasicMaterial({ map: this.texRayo, transparent: true, depthWrite: false, side: DoubleSide, fog: false }));
    m.position.set(x, 0, z); m.scale.set((Math.random() < 0.5 ? -1 : 1) * 2.4, alto, 1); m.renderOrder = 6;
    this.escena.add(m); this.rayos.push({ m, t: 0.32 });
    this.destello(x, 1.5, z, '#ffffc8', 40, 0.25);
  }

  texto(x, y, z, txt, color = '#fff', dur = 1.1, tam = 20) { this.textos.push({ x, y, z, txt, color, t: dur, d: dur, tam }); }

  // ---------------------------------------------------------------- personajes

  nuevaFicha(u) {
    const g = new Group(), mu = new Muneco(modelo(u.carta), this.comun, this.eq[u.team]);
    mu.g.rotation.order = 'YXZ';
    const s = new Mesh(this.geoSombra, this.matSombra[u.team]); s.renderOrder = 1;
    g.add(mu.g, s); this.gUn.add(g);
    const f = { g, mu, s, sem: (u.id * 1.37) % 6, visto: 0, rot: null, mov: 0, ap: 0, combo: 0, uG: u.ultimoGolpe, u, st: {} };
    this.unidades.set(u.id, f);
    return f;
  }

  // Mirando para otro lado o muy lejos en la niebla: no hace falta moverlo ni dibujarlo
  seVe(x, y, z, r) {
    const v = this.v.set(x, y, z).applyMatrix4(this.cam.matrixWorldInverse), d = -v.z;
    if (d < -r || d > this.far + 4) return false;
    const h = Math.tan((this.cam.fov * Math.PI) / 360) * Math.max(d, 0) + r * 1.4;
    return Math.abs(v.x) < h * this.cam.aspect + r && Math.abs(v.y) < h + r;
  }

  unidad(b, u, alpha, heroe, dt) {
    let f = this.unidades.get(u.id);
    if (f && f.u.carta !== u.carta) { this.gUn.remove(f.g); f.mu.soltar(); f = null; }
    if (!f) f = this.nuevaFicha(u);
    f.visto = this.k; f.u = u;
    let x = wx(lerp(u.px, u.x, alpha)), z = wz(lerp(u.py, u.y, alpha));
    f.g.visible = u !== heroe && !(u.oculto && u.team === 1); // el que se tapó con humo no se ve: solo un temblor en el aire
    if (u === heroe) return;
    if (!f.g.visible) { if (Math.random() < 0.3) this.part.p(x + (Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 1.3, z + (Math.random() - 0.5) * 0.6, 0, 0.5, 0, 0.5, 0.3, '#c8c0e0', { alfa: 0.25, crece: 0.6 }); return; }
    const cam = this.cam.position, dx = cam.x - x, dz = cam.z - z, D = Math.hypot(dx, dz) || 1, mod = f.mu.mod, tam = u.tam || 1, alto = alturaDe(u.carta) * tam;
    // cuerpo a cuerpo: el que se te pega se dibuja un poco más atrás, para verlo entero y no una mancha
    const cuerpo = mod.persona ? 0 : u.r * 0.9;
    if (heroe && D < 1.9 + cuerpo) { const m = (1.32 + cuerpo + (D * (0.58)) / (1.9 + cuerpo)) / D; x = cam.x - dx * m; z = cam.z - dz * m; }
    const vuelo = vueloU(u), tropa = u.clase === 'tropa', duro = u.lentoT > 0 && u.lentoF === 0;
    let caida = 0;
    const edad = u.despliegueTotal - u.desplegando;
    const sale = u.desplegando > 0 && u.carta === 'pombero' ? 1 - u.desplegando / u.despliegueTotal : 1; let crecio = tam;
    if (sale < 1) { const k = Math.max(0, (sale - 0.25) / 0.75); z += (u.team === 0 ? 1 : -1) * 1.1 * (1 - k); crecio = tam * (0.5 + 0.5 * k); } else if (u.desplegando > 0 && edad < 0.28) caida = Math.pow(1 - edad / 0.28, 2) * 5;
    // hacia dónde mira (gira de a poco, no de golpe)
    const peleando = u.estado === 'ataque' && u.desplegando <= 0;
    const quiere = !tropa ? (u.team === 0 ? Math.PI : 0) : u.heroe || (peleando && !TORRETAS.has(u.carta)) ? Math.PI / 2 - u.mira : Math.atan2(u.dirX, u.dirY);
    if (f.rot === null) f.rot = quiere;
    const gira = u.ctrl ? u.ctrl.torb : u.girando;
    if (gira) f.rot += dt * 20; else f.rot += giro(quiere - f.rot) * Math.min(1, dt * (u.heroe ? 22 : 11));
    // qué está haciendo
    if (u.ultimoGolpe !== f.uG) { f.uG = u.ultimoGolpe; f.combo++; }
    const dg = b.t - u.ultimoGolpe, dur = (DUR_GOLPE[u.carta] || 0.24) * 1.5, st = f.st;
    st.golpe = dg < dur ? 1 - dg / dur : 0;
    st.alza = 0;
    if (peleando || (u.heroe && u.tAtk > 0 && u.cargando === undefined)) { const p = u.tAtk / u.cadencia, w = Math.min(0.85, u.carga / u.cadencia + 0.2); if (p > 1 - w) st.alza = Math.min(1, (p - (1 - w)) / w); }
    const mov = tropa && u.estado === 'mover' && u.desplegando <= 0 && !duro ? 1 : 0;
    f.mov += (mov - f.mov) * Math.min(1, dt * 12); f.ap += ((peleando || dg < 1 ? 1 : 0) - f.ap) * Math.min(1, dt * 11);
    f.grito = Math.max(0, (f.grito || 0) - dt / 1.5); st.grito = Math.min(1, f.grito * 2.5);
    st.mov = sale < 1 && sale > 0.25 ? 0.7 : f.mov; st.ap = f.ap; st.t = this.t; st.sem = f.sem; st.anda = sale < 1 ? this.t * 9 : u.anda; st.combo = f.combo; st.quieto = duro; st.corre = u.cargando || u.vel > 1.7;
    st.torreta = TORRETAS.has(u.carta) ? giro(Math.PI / 2 - u.mira - f.rot) : 0;
    // rebote al pegarle, al caer del cielo, y si va por el agua se hunde
    let sx = 1, sy = 1, y = vuelo + caida + (u.alto || 0);
    if (vuelo && !duro) y += Math.sin(this.t * 2.2 + f.sem) * 0.08;
    if (u.flash > 0) { const q = Math.min(1, u.flash / 0.12); sx *= 1 + 0.08 * q; sy *= 1 - 0.08 * q; }
    if (u.desplegando > 0 && sale >= 1 && edad >= 0.28 && edad < 0.52) { const q = Math.sin(((edad - 0.28) / 0.24) * Math.PI) * 0.2; sx *= 1 + q; sy *= 1 - q; }
    const nada = u.cruzaRio && !(u.alto > 0.2) && !vuelo && u.y > RIO_A + 0.1 && u.y < RIO_B - 0.1 && !PUENTES.some((p) => Math.abs(u.x - p.x) < p.w / 2);
    if (nada) { y -= 0.55; if (Math.random() < 0.2) this.part.p(x, -0.2, z, (Math.random() - 0.5), 1, (Math.random() - 0.5), 0.4, 0.14, '#e8fbff', { grav: 5 }); }
    const G = f.mu.g, K = mod.k * KF * crecio;
    G.position.set(x, y, z); G.rotation.y = f.rot; G.scale.set(K * sx, K * sy, K * sx);
    f.x = x; f.y = y; f.z = z;
    G.visible = this.seVe(x, y + alto * 0.5, z, Math.max(alto, u.r * 2) * 0.8);
    if (G.visible) { animar(f.mu, st); f.mu.aplicar(); f.mu.contorno(D < (this.alivio ? 7 : this.liviano ? 11 : this.ultra ? 40 : 20)); f.mu.lejos(D > (this.alivio ? 5 : this.liviano ? 8 : this.ultra ? 18 : 13)); }
    const R = Math.max(u.r * 2.7, 0.9) * (1 - Math.min(0.6, caida * 0.15));
    f.s.visible = !nada; f.s.position.set(x, 0.02 + (u.id % 7) * 0.0015, z); f.s.scale.set(R, 1, R);
    // colores según lo que le pasa
    const U = f.mu.piel.u;
    let kT = 0, br = u.flash > 0 ? Math.min(1, u.flash / 0.12) * 0.55 : 0, op = 1;
    // si uno tuyo se te pone adelante de la cara, se hace transparente para que veas
    if (heroe && u.team === heroe.team) { const cd = Math.hypot(D, y + 0.6 - cam.y); if (cd < 2.1) op = Math.max(0.2, (cd - 0.7) / 1.4); }
    if (u.oculto) op = Math.min(op, 0.4);
    if (u.clon) { kT = 0.45; U.tinte.value.set('#a8ecff'); op = Math.min(op, 0.75); }
    if (u.venT > 0) { kT = 0.3; U.tinte.value.set('#6fe03a'); }
    const furia = CARTAS[u.carta]?.stats.furia, enFuria = furia && u.hp < u.hpMax * furia.umbral;
    if (u.heroe || u.ctrl) {
      if ((u.furiaHasta || 0) > b.t) { kT = 0.2 + Math.sin(this.t * 12) * 0.08; U.tinte.value.set('#ff5a2a'); if (Math.random() < 0.3) this.part.p(x + (Math.random() - 0.5) * u.r, y + 0.6, z, 0, 1.4, 0, 0.4, 0.24, '#ff7a3a', { adit: true }); }
      if ((u.filoHasta || 0) > b.t && Math.random() < 0.4) this.part.p(x + (Math.random() - 0.5) * 0.7, y + alto * 0.5, z + (Math.random() - 0.5) * 0.7, 0, 0.8, 0, 0.35, 0.16, '#ff4a4a', { adit: true });
      if ((u.reflejoHasta || 0) > b.t) { const a = this.t * 5; for (const q of [0, 2.1, 4.2]) this.part.p(x + Math.cos(a + q) * (u.r + 0.5), y + alto * 0.45, z + Math.sin(a + q) * (u.r + 0.5), 0, 0, 0, 0.25, 0.3, '#ffe27a', { adit: true }); }
      if (gira) for (let i = 0; i < 2; i++) { const a = this.t * 20 + i * 3.1; this.part.p(x + Math.cos(a) * 1.7, y + 0.5 + Math.random() * 0.7, z + Math.sin(a) * 1.7, -Math.sin(a) * 4, 0.3, Math.cos(a) * 4, 0.25, 0.32, '#ffffff', { alfa: 0.5, crece: 0.5 }); }
    }
    if (enFuria) { kT = 0.16 + Math.sin(this.t * 9) * 0.08; U.tinte.value.set('#ff3a2a'); }
    if (u.lentoT > 0) {
      const ef = u.efecto || (u.lentoF > 1 ? 'mate' : 'lento');
      if (ef === 'helada') { kT = 0.62; U.tinte.value.set('#9fe6ff'); } else if (ef === 'mate') { kT = 0.22 + 0.1 * Math.sin(this.t * 10); U.tinte.value.set('#ffb347'); } else if (ef === 'musica') { kT = 0.2; U.tinte.value.set('#ffd34a'); } else if (ef === 'lento') { kT = 0.38; U.tinte.value.set('#7fd4ff'); }
      if (ef === 'aturde' && Math.random() < 0.25) { const a = this.t * 6; this.part.p(x + Math.cos(a) * 0.35, y + alto + 0.1, z + Math.sin(a) * 0.35, 0, 0.2, 0, 0.35, 0.16, '#fff27a', { adit: true }); }
    }
    if (u.venT > 0 && Math.random() < 0.15) this.part.p(x + (Math.random() - 0.5) * u.r, y + 0.5, z, 0, 1, 0, 0.6, 0.12, '#9bff6a');
    if (enFuria && Math.random() < 0.3) this.part.p(x + (Math.random() - 0.5) * u.r, y + 0.8, z, 0, 1.2, 0, 0.4, 0.22, '#ff5a3a', { adit: true });
    if (u.escudo > 0 && Math.random() < 0.4) { const a = Math.random() * TAU; this.part.p(x + Math.cos(a) * (u.r + 0.2), y + Math.random() * alto, z + Math.sin(a) * (u.r + 0.2), 0, 0.5, 0, 0.4, 0.13, '#ffd66e', { adit: true }); }
    if (f.mov > 0.7 && !vuelo && D < 12 && Math.random() < dt * 5) this.part.p(x, 0.08, z, (Math.random() - 0.5) * 0.6, 0.5, (Math.random() - 0.5) * 0.6, 0.45, 0.2, '#d8c8a8', { crece: 0.6, alfa: 0.4 });
    U.kT.value = kT; U.brillo.value = br; U.opac.value = op;
  }

  // Los que mueren no desaparecen: se caen y se desvanecen
  cae(f) {
    f.s.visible = false;
    if (!f.g.visible || !f.mu.g.visible || f.u.viva || this.caidos.length > 12) { this.gUn.remove(f.g); f.mu.soltar(); return; }
    f.tC = 0; f.lado = Math.random() < 0.5 ? -1 : 1; f.y0 = f.y;
    this.caidos.push(f);
  }
  pasoCaidos(dt) {
    for (let i = this.caidos.length - 1; i >= 0; i--) {
      const f = this.caidos[i], G = f.mu.g, k = (f.tC += dt) / 0.75, tropa = f.u.clase === 'tropa';
      if (k >= 1) { this.gUn.remove(f.g); f.mu.soltar(); this.caidos.splice(i, 1); continue; }
      const c = Math.min(1, k * 1.9), e = c * c;
      if (tropa) { G.position.y = Math.max(0, f.y0 * (1 - e)) + Math.sin(Math.min(1, k * 2.2) * Math.PI) * 0.22 + 0.1 * e; if (f.mu.mod.persona) G.rotation.x = -1.45 * e; else G.rotation.z = 1.4 * e * f.lado; } else G.scale.y = f.mu.mod.k * KF * (1 - e * 0.85);
      f.mu.piel.u.opac.value = k < 0.55 ? 1 : Math.max(0.02, 1 - (k - 0.55) / 0.45); f.mu.piel.u.brillo.value = Math.max(0, 0.45 - k * 1.6);
    }
  }

  proyectil(b, p, heroe) {
    let f = this.proys.get(p.id);
    const cam = this.cam;
    if (!f) {
      const g = this.libresP.pop() || new Group();
      if (!g.children.length) { g.add(new Mesh(), new Mesh()); g.children[0].frustumCulled = g.children[1].frustumCulled = false; }
      const [a, c] = g.children, piel = this.pielTiro[p.team]; a.geometry = c.geometry = modeloTiro(p.visual); a.material = piel.cuerpo; c.material = piel.borde;
      g.rotation.order = 'YXZ'; g.scale.setScalar(1); this.escena.add(g);
      f = { m: g, px: null };
      if (p.heroe && p.team === 0 && this.boca) { f.bx = this.boca.x; f.by = this.boca.y; f.bz = this.boca.z; }
      this.proys.set(p.id, f);
    }
    f.visto = this.k;
    const resto = Math.hypot(p.tx - p.x, p.ty - p.y), k = Math.max(0, Math.min(1, 1 - resto / p.total));
    const o = p.obj;
    const zFin = o ? (o.clase === 'torre' ? 1.9 : o.aereo ? vueloU(o) + 0.45 : alturaDe(o.carta, o.tam) * 0.5) : p.area ? 0.1 : 0.55;
    const z0 = p.z0 > 1.5 ? p.z0 * 1.45 : p.z0 * 1.3;
    let y = lerp(z0, zFin, k) + (ARCO[p.visual] ? Math.sin(k * Math.PI) * ARCO[p.visual] * Math.min(1.6, p.total / 5) : 0);
    let x = wx(p.x), z = wz(p.y);
    if (f.bx !== undefined) { const q = Math.min(1, k * 1.6 + 0.02); x = lerp(f.bx, x, q); y = lerp(f.by, y, q); z = lerp(f.bz, z, q); }
    const m = f.m, vx = x - (f.px ?? x), vy = y - (f.py ?? y), vz = z - (f.pz ?? z);
    m.position.set(x, y, z);
    const cd = Math.hypot(x - cam.position.x, y - cam.position.y, z - cam.position.z);
    // recién salido de tu mano se ve chiquito, para que no te tape
    m.scale.setScalar(Math.min(1.15, Math.max(0.25, (cd - 0.3) / 1.6)) * (p.gran ? 2.3 : 1));
    if (f.px !== null && Math.abs(vx) + Math.abs(vy) + Math.abs(vz) > 1e-4) { m.rotation.y = Math.atan2(vx, vz); f.incl = -Math.atan2(vy, Math.hypot(vx, vz)); }
    m.rotation.x = DAN_VUELTAS.has(p.visual) ? this.t * (p.visual === 'roca' ? 6 : 13) : f.incl || 0;
    if (p.visual === 'boleadora') { m.rotation.x = 0.25; m.rotation.y = this.t * 16; }
    f.px = x; f.py = y; f.pz = z;
    const P = this.part;
    if (p.gran) P.fuego(x, y, z, 1, 0.5, 0.6);
    if (Math.random() < 0.75) {
      if (p.visual === 'fuego') P.fuego(x, y, z, 1, 0.3, 0.5);
      else if (p.visual === 'brasa') P.p(x, y, z, 0, 0.6, 0, 0.35, 0.13, '#ff8a3a', { adit: true });
      else if (p.visual === 'hielo' || p.visual === 'lagrima') P.p(x, y, z, 0, -0.3, 0, 0.35, 0.13, '#bdf3ff', { adit: true });
      else if (p.visual === 'calavera') P.p(x, y, z, 0, 0.4, 0, 0.35, 0.18, '#7dff6a', { adit: true });
      else if (p.visual === 'petardo') P.p(x, y, z, 0, 0.5, 0, 0.3, 0.12, '#ffd84a', { adit: true });
      else if (p.visual === 'bala' || p.visual === 'obus' || p.visual === 'bomba') P.p(x, y, z, 0, 0.2, 0, 0.4, 0.2, '#d8d8e0', { crece: 0.8, alfa: 0.4 });
      else if (p.visual === 'acido') P.p(x, y, z, 0, -0.5, 0, 0.35, 0.1, '#b4f04a');
    }
  }

  hechizo(h) {
    let f = this.hech.get(h.id);
    const P = this.part, x = wx(h.x), z = wz(h.y);
    if (!f) {
      f = {};
      const area = h.s.area || 1.5;
      if (h.tipo !== 'fardo') { f.an = new Mesh(this.geoAn, new MeshBasicMaterial({ color: h.team === 0 ? '#5ea8ff' : '#ff4a4a', transparent: true, opacity: 0.8, depthWrite: false, side: DoubleSide })); f.an.position.set(x, 0.05, z); f.an.scale.set(area, 1, area); f.an.renderOrder = 2; this.escena.add(f.an); }
      if (h.tipo === 'meteorito') { const pz = new Piezas(); pz.pon(new CylinderGeometry(0.5, 0.75, 1, 6), '#6b4a3a', 0, 0, 0, { r: [0.4, 0.3, 0.8], base: '#ff7a2a' }); pz.pon(new CylinderGeometry(0.4, 0.6, 1.1, 5), '#4a3230', 0.2, 0.1, 0.1, { r: [1.4, 0.3, 0.2], base: '#ff9a3a' }); f.m = pz.malla(this.esc.mat, false, false); this.escena.add(f.m); }
      if (h.tipo === 'fardo') {
        const pz = new Piezas(), an = h.s.ancho * 0.9;
        pz.pon(new CylinderGeometry(0.85, 0.85, an, 16), '#e6c25a', 0, 0, 0, { r: [0, 0, Math.PI / 2], base: '#b98f35' });
        for (const o of [-0.35, 0, 0.35]) pz.pon(new CylinderGeometry(0.88, 0.88, 0.1, 16), '#a87b2c', o * an, 0, 0, { r: [0, 0, Math.PI / 2] });
        for (let i = 0; i < 40; i++) { const a = Math.random() * TAU; pz.pon(new CylinderGeometry(0.02, 0.02, 0.4, 3), '#f6dc8a', (Math.random() - 0.5) * an, Math.cos(a) * 0.86, Math.sin(a) * 0.86, { r: [a, Math.random(), Math.random() * 3] }); }
        f.m = pz.malla(this.esc.mat, false, true); this.escena.add(f.m);
      }
      this.hech.set(h.id, f);
    }
    f.visto = this.k;
    if (f.an) f.an.material.opacity = 0.55 + 0.35 * Math.sin(this.t * 12);
    const A = h.s.area || 1, al = () => { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * A; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; };
    if (h.tipo === 'meteorito') {
      const k = Math.min(1, h.t / h.dur), q = 1 - k;
      const mx = lerp(x, wx(h.x0), q * 0.8), mz = lerp(z, wz(h.y0), q * 0.8), my = 0.4 + q * 17;
      f.m.position.set(mx, my, mz); f.m.rotation.set(this.t * 5, this.t * 3, 0); f.m.scale.setScalar(1.25);
      P.fuego(mx, my, mz, 3, 1.1, 1.2); if (Math.random() < 0.6) P.humo(mx, my + 0.4, mz, 1, 0.9);
      if (this.focoT <= 0) this.destello(mx, my, mz, '#ff8a3a', 16, 0.08);
    } else if (h.tipo === 'fardo') {
      f.m.position.set(x, 0.85, z); f.m.rotation.x = (h.y - h.y0) / 0.85;
      if (Math.random() < 0.8) P.polvo(x + (Math.random() - 0.5) * h.s.ancho, z, '#e8cf8a', 2, 1.2, 0.45);
    } else if (h.tipo === 'jejenes') { for (let i = 0; i < 4; i++) { const [a, c] = al(); P.p(a, 0.3 + Math.random() * 1.6, c, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 4, 0.35, 0.09, '#20202a'); } if (Math.random() < 0.25) { const [a, c] = al(); P.p(a, 0.8, c, 0, 0.2, 0, 1, 1, '#4a5238', { alfa: 0.18, crece: 0.6 }); }
    } else if (h.tipo === 'zonda') { for (let i = 0; i < 5; i++) { const a = this.t * 7 + (i / 5) * TAU, y = Math.random() * 3.6, r = 0.3 + y * 0.55; P.p(x + Math.cos(a) * r, y, z + Math.sin(a) * r, -Math.sin(a) * 6, 0.8, Math.cos(a) * 6, 0.4, 0.45, '#e2bf8a', { alfa: 0.5, crece: 0.6 }); }
    } else if (h.tipo === 'granizo') { for (let i = 0; i < 2; i++) { const [a, c] = al(); P.p(a, 7, c, 0, -14, 0, 0.55, 0.2, '#dff6ff', { piso: true }); }
    } else if (h.tipo === 'chispas') { for (let i = 0; i < 2; i++) { const [a, c] = al(); P.p(a, 6, c, 0, -13, 0, 0.45, 0.18, Math.random() < 0.5 ? '#ffe27a' : '#ff8a3a', { adit: true }); }
    } else if (h.tipo === 'salamanca') { const [a, c] = al(); P.p(a, 0.1, c, 0, 1.6, 0, 0.8, 0.3, Math.random() < 0.5 ? '#b04dff' : '#5a2a8a', { adit: true }); }
  }

  explosion(x, z, area, tipo) {
    const P = this.part, tox = tipo === 'toxico';
    if (tipo === 'rocas') { P.cascotes(x, 0.6, z, ['#9a95ab', '#c9c5d6', '#6e6a84'], 22, 5, 0.3); P.polvo(x, z, '#cfc8b8', 14, area * 1.6, 0.9); }
    else if (tox) { for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, f = 1 + Math.random() * 3.2; P.p(x, 0.8, z, Math.cos(a) * f, 1 + Math.random() * 3, Math.sin(a) * f, 0.8, 0.28, Math.random() < 0.5 ? '#9be23c' : '#d3ff7a', { grav: 7, piso: true }); } P.humo(x, 0.4, z, 9, 1.2, '#86b83a', 0.4); }
    else { P.fuego(x, 0.6, z, 26, 1.1, area * 2); P.humo(x, 0.7, z, 12, 1.4, '#4a434e', 0.65); P.cascotes(x, 0.3, z, ['#6d4a2c', '#4a3a30', '#8a6a48'], 14, 6, 0.18); P.chispas(x, 0.8, z, ['#ffe27a', '#ff9a2e'], 16, 7, 0.6, 0.12); }
    this.anillo(x, z, area, tox ? '#b4f04a' : tipo === 'rocas' ? '#e8e2d2' : '#ffb04a', 0.45);
    this.destello(x, 1.2, z, tox ? '#a8ff5a' : '#ff9a3a', 34, 0.35);
    const d = Math.hypot(this.cam.position.x - x, this.cam.position.z - z);
    this.sacudir(Math.max(0, 1.1 - d * 0.075));
  }

  evento(e, b, heroe) {
    const P = this.part, x = wx(e.x ?? 0), z = wz(e.y ?? 0);
    const cerca = (k) => { const d = Math.hypot(this.cam.position.x - x, this.cam.position.z - z); if (d < 14) this.sacudir(k * (1 - d / 14)); };
    const lluv = (cols, n, area, alto = 0.1, vy = 1.6) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * area; P.p(x + Math.cos(a) * r, alto, z + Math.sin(a) * r, 0, vy * (0.5 + Math.random()), 0, 0.6 + Math.random() * 0.5, 0.18, cols[(Math.random() * cols.length) | 0], { adit: true }); } };
    switch (e.tipo) {
      case 'jugar': {
        const c = CARTAS[e.carta]; if (c.tipo === 'hechizo') break;
        if (!e.muda) { const fr = fraseDe(e); if (fr) this.texto(e.x, e.y, alturaDe(e.carta) + 0.9, fr, e.team === 0 ? '#cfe6ff' : '#ffd6d1', 2, 16); }
        if (e.carta === 'pombero') { P.humo(x, 0.5, z, 10, 1.4, '#1a1026', 0.7); P.cascotes(x, 0.2, z, ['#57506a', '#3a3444'], 14, 4, 0.2); cerca(0.6); break; }
        P.despues(0.27, () => { P.polvo(x, z, '#efe4cc', 14, 2.4, 0.7); this.anillo(x, z, 1.5, EQUIPOS[e.team].l, 0.5); P.chispas(x, 0.3, z, [EQUIPOS[e.team].l, '#ffffff'], 10, 3); cerca(c.costo >= 6 ? 0.7 : 0.25); });
        break;
      }
      case 'aullido': {
        const f = this.unidades.get(e.id), k = (e.k || 0) / 100; if (f) f.grito = 1;
        for (let i = 0; i < 3; i++) P.despues(i * 0.15, () => this.anillo(x, z, 1.8 + k * 2.6 + i * 0.5, i % 2 ? '#7a0a1a' : '#12081c', 0.7, 0.5 + i * 0.35));
        P.humo(x, 0.8, z, 8, 0.9 + k, '#1a1026', 0.6); this.texto(e.x, e.y, 2 + k * 2.4, e.n % 2 ? '¡UAAAAHHHH!' : fraseDe(e, 'pombero').toUpperCase(), '#ff4a5a', 1.8, 15 + k * 6); cerca(0.5 + k * 0.6); break;
      }
      case 'crece': P.humo(x, 0.6, z, 10, 1.2, '#1a1026', 0.6); this.anillo(x, z, 1.5, '#8a4aff', 0.5); this.texto(e.x, e.y, 2.4 + e.k / 45, e.k >= 100 ? '¡GIGANTE!' : '¡CRECE!', '#c78bff', 1.1, 20); break;
      case 'ataja': P.chispas(x, 1.2, z, ['#ffffff', '#8dff8a'], 14, 4); this.texto(e.x, e.y, 2.1, '¡ATAJÓ!', '#8dff8a', 0.9, 18); break;
      case 'junta': for (let i = 0; i < 6; i++) { const k = i / 5; P.despues(k * 0.25, () => P.chispas(wx(e.x + (e.tx - e.x) * k), 0.6 + Math.sin(k * 3.1), wz(e.y + (e.ty - e.y) * k), ['#e9a6ff', '#c9d2e6'], 3, 1.4, 0.35, 0.1)); } break;
      case 'baja1': P.polvo(x, z, '#d8c8a8', 7, 1.4, 0.4); break;
      case 'golpe': {
        if (heroe && Math.abs(e.x - heroe.x) + Math.abs(e.y - heroe.y) < 0.02) break; // el golpe que te dan se muestra en la pantalla
        const y = e.aereo ? 1.5 : 0.8, hx = wx(e.ox), hz = wz(e.oy), D = Math.hypot(hx - x, hz - z) || 1;
        const px = x + ((hx - x) / D) * 0.3, pz = z + ((hz - z) / D) * 0.3;
        P.chispas(px, y, pz, ['#ffffff', '#ffe9a0'], 6, 3, 0.3, 0.1); P.p(px, y, pz, 0, 0, 0, 0.12, 0.7, '#fff6c8', { adit: true });
        if (e.area) { this.anillo(x, z, e.area, '#ffe9c0', 0.35); P.polvo(x, z, '#d8c8a8', 8, 2, 0.5); cerca(0.3); }
        break;
      }
      case 'aire': break;
      case 'disparo': {
        if (heroe && Math.abs(e.x - heroe.x) + Math.abs(e.y - heroe.y) < 0.02) break;
        if (e.visual === 'bala' || e.visual === 'obus' || e.visual === 'metralla') { const y = e.clase === 'torre' ? 4 : 0.9; P.p(x, y, z, 0, 0, 0, 0.09, 0.9, '#ffe08a', { adit: true }); P.humo(x, y, z, 2, 0.35, '#e0e0e8', 0.4); }
        break;
      }
      case 'impacto': {
        const y = e.aereo ? 1.5 : 0.7, v = e.visual;
        if (e.gran) { this.explosion(x, z, e.area || 2, v === 'acido' || v === 'escupida' ? 'toxico' : 'fuego'); break; }
        if (v === 'fuego') { P.fuego(x, y, z, 12, 0.7, 2.4); this.anillo(x, z, e.area || 1, '#ff9a3a', 0.35); this.destello(x, y, z, '#ff8a3a', 14, 0.2); }
        else if (v === 'hielo' || v === 'lagrima') { P.cascotes(x, y, z, ['#c8f6ff', '#8fe2ff', '#ffffff'], 12, 3, 0.13); if (e.area) this.anillo(x, z, e.area, '#9fe6ff', 0.4); }
        else if (v === 'calavera') { P.chispas(x, y, z, ['#7dff6a', '#d3ffc0'], 14, 3.4); this.anillo(x, z, e.area || 1, '#7dff6a', 0.4); }
        else if (v === 'bomba' || v === 'obus' || v === 'petardo' || v === 'roca') { if (v === 'roca') { P.cascotes(x, 0.4, z, ['#9a95ab', '#6e6a84'], 14, 4); P.polvo(x, z, '#cfc8b8', 10, 2.4, 0.7); this.anillo(x, z, e.area || 1, '#e8e2d2', 0.4); cerca(0.6); } else { P.fuego(x, y, z, 12, 0.7, 2.6); P.humo(x, y, z, 5, 0.8); this.anillo(x, z, e.area || 1, '#ffb04a', 0.35); this.destello(x, y, z, '#ff9a3a', 18, 0.22); cerca(v === 'petardo' ? 0.25 : 0.6); } }
        else if (v === 'brasa') { P.fuego(x, y, z, 9, 0.55, 2); this.anillo(x, z, e.area || 1, '#ff9a4a', 0.35); }
        else if (v === 'chancleta') { P.chispas(x, y, z, ['#ffffff', '#ff9ac0'], 12, 3.6); this.texto(e.x, e.y, 1.6, '¡PLAF!', '#ffb0d0', 0.6, 16); }
        else if (v === 'acido') { for (let i = 0; i < 8; i++) P.p(x, y, z, (Math.random() - 0.5) * 3, Math.random() * 2.5, (Math.random() - 0.5) * 3, 0.5, 0.13, '#b4f04a', { grav: 8, piso: true }); }
        else if (v === 'hoja' || v === 'semilla' || v === 'escupida') P.chispas(x, y, z, ['#b8ff8a', '#ffffff'], 6, 2.4);
        else P.chispas(x, y, z, ['#ffffff', '#ffe08a', '#d8d2e4'], 7, 3, 0.35, 0.1);
        break;
      }
      case 'explosion': this.explosion(x, z, e.area, e.sub); break;
      case 'rayo': this.rayo(x, z); for (let i = 0; i < 3; i++) P.despues(i * 0.05, () => { const a = Math.random() * TAU, r = Math.random() * e.area; this.rayo(x + Math.cos(a) * r, z + Math.sin(a) * r); }); this.anillo(x, z, e.area, '#fff27a', 0.4); P.chispas(x, 0.3, z, ['#fff27a', '#ffffff'], 18, 5); cerca(0.8); this.rayoCielo = 0.6; break;
      case 'chispazo': P.fuego(x, 0.3, z, 10, 0.5, e.area * 1.4); this.anillo(x, z, e.area, '#ffb04a', 0.3); break;
      case 'pulso':
        if (e.sub === 'sismo') { P.cascotes(x, 0.1, z, ['#8a6a48', '#6d4a2c'], 14, 4.5, 0.2); P.polvo(x, z, '#c8b08a', 14, e.area * 1.6, 0.9); this.anillo(x, z, e.area, '#d8b88a', 0.5); cerca(1); }
        else if (e.sub === 'granizo') { P.cascotes(x, 0.2, z, ['#dff6ff', '#ffffff'], 14, 4, 0.16); this.anillo(x, z, e.area, '#bfeaff', 0.35); cerca(0.35); }
        break;
      case 'helada': this.anillo(x, z, e.area, '#c8f4ff', 0.7); P.cascotes(x, 0.4, z, ['#c8f6ff', '#ffffff', '#8fe2ff'], 34, 5, 0.2); lluv(['#dff8ff', '#9fe6ff'], 26, e.area); this.destello(x, 1, z, '#9fe6ff', 26, 0.5); break;
      case 'mate': this.anillo(x, z, e.area, '#8fdc4a', 0.6); lluv(['#8fdc4a', '#d8ff9a'], 30, e.area); break;
      case 'yuyos': case 'cura': this.anillo(x, z, e.area, '#7dff8a', 0.5); lluv(['#7dff8a', '#d8ffd8'], e.tipo === 'cura' ? 7 : 26, e.area); break;
      case 'poncho': this.anillo(x, z, e.area, '#ffd66e', 0.6); lluv(['#ffd66e', '#fff3c0'], 26, e.area); break;
      case 'espejismo': this.anillo(x, z, e.area, '#a8ecff', 0.6); lluv(['#a8ecff', '#ffffff'], 26, e.area); break;
      case 'musica': if (Math.random() < 0.7) lluv(['#ffd34a', '#ff9fc0'], 3, e.area, 0.6); break;
      case 'llamarada': this.anillo(x, z, e.area, '#ff8a3a', 0.35); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; P.p(x, 0.4, z, Math.cos(a) * e.area * 2.6, 0.5, Math.sin(a) * e.area * 2.6, 0.35, 0.6, i % 2 ? '#ff9a2e' : '#ffe27a', { adit: true }); } break;
      case 'cadena': for (let i = 0; i < e.pts.length - 1; i++) { const [a, b2] = [e.pts[i], e.pts[i + 1]], ya = i === 0 ? 1.5 : 0.8, yb = e.aereo && i === 0 ? 1.5 : 0.8; for (let k = 0; k <= 14; k++) { const q = k / 14, j = k && k < 14 ? 0.22 : 0; P.p(wx(lerp(a[0], b2[0], q)) + (Math.random() - 0.5) * j, lerp(ya, yb, q) + (Math.random() - 0.5) * j, wz(lerp(a[1], b2[1], q)) + (Math.random() - 0.5) * j, 0, 0, 0, 0.2, 0.26, k % 2 ? '#9dffd8' : '#ffffff', { adit: true }); } } break;
      case 'aparece': this.anillo(x, z, e.area, e.visual === 'viento' ? '#e6f4ff' : '#d8b88a', 0.45); if (e.visual === 'viento') { P.polvo(x, z, '#eef4ff', 18, 4.5, 0.9); cerca(0.7); this.texto(e.x, e.y, 2.6, '¡Pampero!', '#d8f0ff'); } else { P.cascotes(x, 0.1, z, ['#8a5a34', '#a87448'], 10, 3.6, 0.17); P.polvo(x, z, '#c8a070', 8, 2, 0.6); } break;
      case 'trampa': this.anillo(x, z, e.area, '#ffffff', 0.35); P.chispas(x, 0.4, z, ['#ffffff', '#ffe08a'], 18, 5); cerca(0.5); break;
      case 'grito': this.anillo(x, z, e.area, '#ff5a4a', 0.6, 0.9); this.anillo(x, z, e.area * 0.7, '#ffffff', 0.45, 1.1); this.texto(e.x, e.y, 2.3, e.carta === 'llorona' ? '¡AAAY, MIS HIJOS!' : e.carta === 'pombero' ? '¡BUUUUH!' : '¡MUERTE A LA GORRA!', e.carta === 'llorona' ? '#bfe6ff' : '#ff5a4a', 1.8, 24); cerca(0.6); break;
      case 'furia': this.anillo(x, z, 1.2, '#ff4a3a', 0.45); P.chispas(x, 1, z, ['#ff5a3a', '#ffb04a'], 14, 3.4); this.texto(e.x, e.y, 2, '¡FURIA!', '#ff6a4a'); break;
      case 'carga': P.polvo(x, z, '#e8dcc0', 10, 2, 0.6); break;
      case 'lanzazo': P.chispas(x, 1, z, ['#ffffff', '#ffe08a'], 20, 5.5); this.anillo(x, z, 1.1, '#ffffff', 0.3); cerca(0.5); break;
      case 'aplasta': P.polvo(x, z, '#e8cf8a', 6, 2, 0.5); break;
      case 'esquiva': P.polvo(x, z, '#ffffff', 8, 1.6, 0.4, 0.4); break;
      case 'genera': case 'brota': case 'bajan': case 'bajan1p': P.polvo(x, z, e.tipo === 'brota' ? '#b06aff' : '#d8c09a', 8, 1.5, 0.45); break;
      case 'elixirGen': this.texto(e.x, e.y, 1.9, `+${e.cant} elixir`, '#f07aff', 1, 16); lluv(['#f07aff', '#ffffff'], 8, 0.6, 1); break;
      case 'escudoRoto': P.cascotes(x, 0.9, z, ['#ffd66e', '#fff3c0'], 12, 3, 0.14); break;
      case 'muerte': {
        const y = e.aereo ? 1.3 : 0.6;
        P.humo(x, y, z, 7, 0.4 + (e.r || 0.4) * 0.5, '#f2ecff', 0.6); P.chispas(x, y, z, [EQUIPOS[e.team].l, '#ffffff'], 10, 3.4);
        P.p(x, y + 0.3, z, 0, 1.3, 0, 1, 0.34, '#ffffff', { alfa: 0.8 });
        break;
      }
      case 'torreCae': {
        for (let i = 0; i < 6; i++) P.despues(i * 0.13, () => { const a = Math.random() * TAU, q = Math.random() * 1.4; P.fuego(x + Math.cos(a) * q, 0.6 + Math.random() * 3, z + Math.sin(a) * q, 14, 1.3, 3.4); P.humo(x + Math.cos(a) * q, 0.6 + Math.random() * 2, z + Math.sin(a) * q, 7, 1.9, '#5a5260', 0.7); P.cascotes(x, 1.6, z, ['#b7b3c6', '#8b86a0', '#d8d5e3'], 16, 7, 0.34); });
        this.anillo(x, z, 5, '#ffd08a', 0.8); this.destello(x, 2.5, z, '#ffb05a', 80, 0.8); this.sacudir(1.3);
        break;
      }
      // ---- primera persona
      case 'especial': {
        const mia = heroe && e.id === heroe.id, col = EQUIPOS[e.team].l;
        if (!mia) { this.anillo(x, z, 1.8, col, 0.45, 0.3); P.chispas(x, 1, z, [col, '#ffffff', '#ffe27a'], 16, 4); }
        if (e.sub === 'humo') P.humo(x, 0.8, z, mia ? 10 : 20, 1.5, '#8a82a8', 0.75);
        else if (e.sub === 'furia') { this.anillo(x, z, 2, '#ff5a3a', 0.5, 0.2); P.chispas(x, 0.4, z, ['#ff5a3a', '#ffb04a'], 18, 5); }
        else if (e.sub === 'escudo') { this.anillo(x, z, 1.6, '#ffd66e', 0.6, 0.6); lluv(['#ffd66e', '#fff3c0'], 18, 1.2); }
        else if (e.sub === 'salto' || e.sub === 'embate') { P.polvo(x, z, '#e8dcc0', 14, 3, 0.7); }
        break;
      }
      case 'trompo': this.anillo(x, z, e.area, '#ffffff', 0.25, 0.7); break;
      case 'planchazo': this.anillo(x, z, e.area, '#ffe9c0', 0.5); this.anillo(x, z, e.area * 1.35, '#c8a070', 0.7); P.cascotes(x, 0.15, z, ['#8a6a48', '#6d4a2c', '#a08a68'], 20, 5.5, 0.2); P.polvo(x, z, '#d8c09a', 18, e.area * 1.8, 0.9); cerca(1.1); break;
      case 'cama': { const c = this.camas.find((q) => Math.hypot(q.x - e.x, q.y - e.y) < 1); if (c) c.t = 0.6; P.chispas(x, 0.5, z, ['#9fc4ff', '#ffffff', '#ffd23a'], 14, 4); break; }
      case 'gancho': case 'iman': {
        if (e.tipo === 'iman') { for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, R = e.area * (0.6 + Math.random() * 0.4); P.p(x + Math.cos(a) * R, 0.4 + Math.random(), z + Math.sin(a) * R, -Math.cos(a) * R * 2.4, 0, -Math.sin(a) * R * 2.4, 0.4, 0.2, Math.random() < 0.5 ? '#ff5a5a' : '#c9d2e6', { adit: true }); } this.anillo(x, z, e.area, '#ff6a6a', 0.45, 0.4); cerca(0.5); break; }
        const tx = wx(e.tx), tz = wz(e.ty), n = 22;
        for (let v = 0; v < 3; v++) P.despues(v * 0.09, () => { for (let i = 0; i <= n; i++) { const k = i / n; P.p(lerp(x, tx, k), 0.95 - 0.25 * k + Math.sin(k * Math.PI) * 0.12, lerp(z, tz, k), 0, 0, 0, 0.12, 0.13, i % 2 ? '#e8c890' : '#a87848'); } });
        if (!e.falla) { P.chispas(tx, 0.8, tz, ['#ffffff', '#ffe08a'], 12, 4); cerca(0.3); }
        break;
      }
      case 'cosaSale': this.anillo(x, z, 1.5, COSAS[e.sub].col, 0.6); lluv([COSAS[e.sub].col, '#ffffff'], 14, 0.6); break;
      case 'cosaVa': { const col = COSAS[e.sub].col; this.anillo(x, z, 1.3, col, 0.4); P.chispas(x, 0.8, z, [col, '#ffffff'], 18, 4.4); if (!heroe || e.uid !== heroe.id) this.texto(e.x, e.y, 1.9, `${COSAS[e.sub].i}`, '#ffffff', 1, 24); break; }
      case 'campeon': this.anillo(x, z, 2.2, '#ffe14a', 0.7, 0.3); lluv(['#ffe14a', '#ff8a4a'], 22, 1); break;
      case 'racha': { const f = e.uid && this.unidades.get(e.uid); if (f && (!heroe || e.uid !== heroe.id) && f.x !== undefined) { this.anillo(f.x, f.z, 1.7, '#ffb04a', 0.6, 0.4); P.fuego(f.x, 0.5, f.z, 10, 0.6, 1.6); } break; }
      // ---- modo Caos
      case 'caosFuego': P.fuego(x, 0.12, z, 5, 0.5, 0.9); break;
      case 'caosFx': {
        const p = potenciadorN(e.mod); if (!p) break;
        const n = p.n, cant = String(e.cant).replace('.', ',');
        const txt = { 'Mano larga': '+1 elixir', 'Seguro de vida': `+${cant} elixir`, 'La AFIP': `${e.cant} elixir`, 'Segunda vida': '¡Se levantó!', Fantasma: '¡BU!', 'Mucha labia': '¡Se dio vuelta!', 'Te mezclo todo': '¡Mezclado!', 'Mordida zombi': '¡Zombi!', 'Huevo Kinder': '¡Sorpresa!', 'Corte de luz': '¡Sin luz!', Timba: e.cant ? `x${e.cant}` : 'Nada' }[n] || '';
        this.texto(e.x, e.y, 2.3, `${p.i}${txt ? ' ' + txt : ''}`, e.team === 0 ? '#bfe3ff' : '#ffc2ba', 1.1, 17);
        if (n === 'Pestañeo') for (const [a, c] of [[x, z], [wx(e.tx), wz(e.ty)]]) { this.anillo(a, c, 1.2, '#c8a0ff', 0.4, 0.4); P.chispas(a, 0.8, c, ['#e2c4ff', '#ffffff', '#b06bff'], 14, 4); }
        else if (['Segunda vida', 'Fotocopiadora', 'Mucha labia', 'Huevo Kinder', 'Fantasma'].includes(n)) { this.anillo(x, z, 1.7, '#fff0aa', 0.5); lluv(['#fff6b0', '#ffffff', '#ffb0e0'], 18, 0.9); }
        else if (n === 'Corte de luz') { P.chispas(x, 3.4, z, ['#fff27a', '#ffffff'], 22, 5); P.humo(x, 3, z, 6, 1.2); }
        else if (n === 'Freezer') { this.anillo(x, z, 1.1, '#9fe6ff', 0.4); P.cascotes(x, 0.6, z, ['#c8f6ff', '#ffffff'], 10, 3, 0.14); }
        break;
      }
      case 'reyActivo': this.anillo(x, z, 3, '#ffe27a', 0.7, 0.4); P.chispas(x, 4.6, z, ['#ffe27a', '#ffffff'], 24, 5, 0.7); break;
    }
  }

  // ---------------------------------------------------------------- cuadro

  // manos: { id, a, base, esc } lo que se ve de tu personaje
  dibujar(b, alpha, dt, heroe, { ocultarTorre = null, manos = null } = {}) {
    this.t += dt; this.k = (this.k || 0) + 1;
    // de noche mientras haya un Fisura
    const quiere = b.ents.some((u) => u.viva && (u.carta === 'fisura' || u.carta === 'pombero')) ? 1 : 0;
    this.noche += Math.sign(quiere - this.noche) * Math.min(Math.abs(quiere - this.noche), dt * 0.9);
    const N = this.noche, C = this.C;
    if (C.gris && Math.random() < dt * 0.06) { this.rayoCielo = 1; if (this.alTrueno) this.alTrueno(); }
    this.rayoCielo = Math.max(0, this.rayoCielo - dt * 2.8);
    const ry = this.rayoCielo;
    this.escena.fog.color.copy(this.nieblaDia).lerp(this.nieblaNoche, N * 0.93);
    this.hemi.intensity = C.amb * (1 - N * 0.62) + ry * 1.6; this.sol.intensity = C.luz * (1 - N * 0.86);
    this.sol.color.set(C.sol).lerp(this._luna || (this._luna = new Color('#8fb0ff')), N);
    const base = C.gris ? 0.8 : 1; this.luzFicha.setRGB(lerp(base, 0.42, N) + ry * 0.4, lerp(base, 0.48, N) + ry * 0.4, lerp(base * (C.gris ? 1.06 : 1), 0.75, N) + ry * 0.45);
    this.esc.matCielo.uniforms.rayo.value = ry * 0.55;
    this.esc.matCerros.color.setScalar(1 - N * 0.85);
    this.sacudon = Math.max(0, this.sacudon - dt * 2.6);
    if (this.focoT > 0) { this.focoT -= dt; this.foco.intensity = this.focoK * Math.max(0, this.focoT / this.focoD); } else { this.foco.intensity = 0; if (this.foco.visible && (this.focoVa -= dt) <= 0) this.foco.visible = false; }
    const H = this.resplandor; H.visible = this.foco.intensity > 0.3;
    if (H.visible) { const y = Math.max(0.4, this.foco.position.y), R = 9 + y * 2; H.position.set(this.foco.position.x, 0.03, this.foco.position.z); H.scale.set(R, 1, R); H.material.color.copy(this.foco.color).multiplyScalar(Math.min(0.6, (this.foco.intensity * 0.017) / Math.pow(Math.max(1, y), 1.2))); }
    // torres
    for (const e of b.ents) {
      if (e.clase !== 'torre') continue;
      let o = this.esc.torres.get(e.id);
      if (!o) { o = this.esc.torre(e); this.r.shadowMap.needsUpdate = true; this.piso = 'todo'; }
      if (!e.viva) { if (!o.cayo) { o.cayo = true; o.viva.visible = false; o.esc.visible = true; this.r.shadowMap.needsUpdate = true; if (this.piso !== 'todo') (this.piso = this.piso || []).push({ x: wx(e.x), z: wz(e.y) }); } o.humo -= dt; if (o.humo <= 0) { o.humo = 0.35; this.part.humo(wx(e.x), 0.8, wz(e.y), 1, 1.3, '#5a5260', 0.4); } continue; }
      o.arma.visible = e !== ocultarTorre;
      const mira = e.activa || e.tipoTorre !== 'rey' ? e.mira : e.team === 0 ? -Math.PI / 2 : Math.PI / 2;
      let da = -mira - o.arma.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); o.arma.rotation.y += da * Math.min(1, dt * 12);
      const dg = b.t - e.ultimoGolpe; o.arma.position.x = 0; const ret = dg < 0.25 ? (1 - dg / 0.25) * 0.25 : 0;
      o.arma.position.set(-Math.cos(e.mira) * ret, o.altoArma, -Math.sin(e.mira) * ret);
      if (e.flash > 0) o.tGolpe = 0.18;
      o.tGolpe = Math.max(0, o.tGolpe - dt);
      o.viva.position.x = o.tGolpe > 0 ? (Math.random() - 0.5) * 0.06 : 0;
      const v = e.hp / e.hpMax;
      if (v < 0.5) { o.humo -= dt; if (o.humo <= 0) { o.humo = 0.14 + v * 0.5; this.part.humo(wx(e.x) + (Math.random() - 0.5) * 1.4, o.alto - 0.8, wz(e.y) + (Math.random() - 0.5) * 1.4, 1, 0.9, '#4a434e', 0.55); if (v < 0.25) this.part.fuego(wx(e.x) + (Math.random() - 0.5) * 1.6, o.alto - 1.2, wz(e.y) + (Math.random() - 0.5) * 1.6, 2, 0.6, 0.8); } }
      if (o.rey && Math.random() < 0.35) { const s = e.team === 0 ? -1 : 1, l = Math.random() < 0.5 ? -1 : 1; this.part.p(wx(e.x) + l * 0.78, 1.65, wz(e.y) + s * 1.6, 0, 0.9, 0, 0.35, 0.24, '#ffb04a', { adit: true, crece: -0.6 }); }
    }
    for (const u of b.ents) if (u.viva && u.clase !== 'torre') this.unidad(b, u, alpha, heroe, dt);
    for (const [id, f] of this.unidades) if (f.visto !== this.k) { this.unidades.delete(id); this.cae(f); }
    this.pasoCaidos(dt);
    for (const p of b.proys) this.proyectil(b, p, heroe);
    for (const [id, f] of this.proys) if (f.visto !== this.k) { this.escena.remove(f.m); this.libresP.push(f.m); this.proys.delete(id); }
    for (const c of b.cosas || []) this.cosa(c);
    for (const [id, f] of this.cosas) if (f.visto !== this.k) { this.escena.remove(f.g); f.m.geometry.dispose(); f.an.material.dispose(); f.rayo.material.dispose(); this.cosas.delete(id); }
    for (const c of this.camas) { c.t = Math.max(0, c.t - dt); c.m.position.y = 0.37 + (c.t > 0 ? Math.sin(c.t * 26) * 0.2 * c.t : 0); }
    for (const h of b.hechizos) this.hechizo(h);
    for (const [id, f] of this.hech) if (f.visto !== this.k) { if (f.an) { this.escena.remove(f.an); f.an.material.dispose(); } if (f.m) { this.escena.remove(f.m); f.m.geometry.dispose(); } this.hech.delete(id); }
    for (const a of this.anillos) {
      if (a.t <= 0) { a.m.visible = false; continue; }
      a.t -= dt; const k = 1 - Math.max(0, a.t / a.d), s = a.R * (0.25 + 0.75 * (1 - (1 - k) * (1 - k)));
      a.m.scale.set(s, 1, s); a.m.material.opacity = (1 - k) * 0.9;
    }
    for (let i = this.rayos.length - 1; i >= 0; i--) { const q = this.rayos[i]; q.t -= dt; q.m.rotation.y = this.cam.rotation.y; q.m.material.opacity = Math.max(0, q.t / 0.32) * (0.6 + Math.random() * 0.4); if (q.t <= 0) { this.escena.remove(q.m); q.m.material.dispose(); this.rayos.splice(i, 1); } }
    for (let i = this.textos.length - 1; i >= 0; i--) { this.textos[i].t -= dt; this.textos[i].z += dt * 0.5; if (this.textos[i].t <= 0) this.textos.splice(i, 1); }
    this.clima(dt);
    this.esc.paso(this.t, dt, this.cam, N);
    const esc = (this.h * this.dpr) / (2 * Math.tan((this.cam.fov * Math.PI) / 360));
    this.part.paso(dt, esc, this.escena.fog.color, this.near, this.far);
    if (!this.hayPlaca()) return;
    this.esc.luces(this.hemi, this.sol);
    this.r.render(this.escena, this.cam);
    // recién ahí están las sombras nuevas: se pasan al piso
    if (this.piso) {
      if (this.piso === 'todo') { if (this.esc.hornear(this.r, this.sol)) { this.piso = null; this.r.render(this.escena, this.cam); } } else { for (const q of this.piso) this.esc.hornear(this.r, this.sol, q); this.piso = null; }
    }
    if (manos) this.manos.dibujar(this.r, manos.id, manos.a, this.w, this.h, manos.base, manos.esc);
  }

  clima(dt) {
    const c = this.cam.position;
    if (this.lluvia) {
      const p = this.lluvia.geometry.attributes.position, a = p.array;
      this.gotas.forEach((g, i) => {
        g.y -= g.v * dt; if (g.y < 0) { g.y = 10 + Math.random(); if (Math.random() < 0.12) this.part.p(c.x + g.x, 0.05, c.z + g.z, (Math.random() - 0.5), 1.2, (Math.random() - 0.5), 0.22, 0.07, '#cfe0f0', { grav: 8 }); }
        const x = c.x + g.x, z = c.z + g.z;
        a[i * 6] = x; a[i * 6 + 1] = g.y; a[i * 6 + 2] = z; a[i * 6 + 3] = x - 0.05; a[i * 6 + 4] = g.y + 0.5; a[i * 6 + 5] = z - 0.02;
      });
      p.needsUpdate = true;
      return;
    }
    const amb = this.esc.pal.ambiente, al = (r) => (Math.random() - 0.5) * r;
    if (amb === 'nieve') { if (Math.random() < 0.7) this.part.p(c.x + al(18), 5.5, c.z + al(18), al(0.6), -1.3, al(0.6), 4.2, 0.09, '#ffffff'); }
    else if (amb === 'polvo') { if (Math.random() < 0.16) this.part.p(c.x + al(18), Math.random() * 2, c.z + al(18), 1.2, 0.1, 0.3, 2.6, 0.1, '#f0c890', { alfa: 0.7 }); }
    else if (Math.random() < 0.1) this.part.p(c.x + al(16), 0.4 + Math.random() * 1.8, c.z + al(16), al(0.6), 0.15, al(0.6), 3, 0.07, '#fff6b0', { alfa: 0.9 });
  }

  // La definición mínima. En Ultra manda el que lo eligió: nunca se ve peor que en Auto
  get dprMin() { return this.ultra ? Math.min(2, this.dpr) : 1; }
  ponerDpr(d) {
    d = Math.max(this.dprMin, d);
    if (Math.abs(d - this.dpr) < 0.02) return false;
    this.dpr = d; this.medir();
    return true;
  }

  soltar() {
    this.sacar();
    this.esc.soltar();
    for (const f of [...this.unidades.values(), ...this.caidos]) f.mu.soltar();
    for (const mu of this.guarda || []) mu.soltar();
    this.manos.soltar();
    for (const p of this.pielTiro) { p.cuerpo.dispose(); p.borde.dispose(); }
    this.part.geo.dispose(); this.part.mat.dispose();
    this.sol.shadow.dispose?.();
    this.escena.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    for (const t of this.texSombra) t.dispose(); this.texHalo.dispose();
    this.r.domElement.remove();
    this.r.renderLists.dispose();
  }
}
