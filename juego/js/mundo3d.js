// Modo Primera persona: dibuja la batalla en 3D. Lee el estado del motor (no cambia nada) y los eventos de cada paso.
// El motor usa casillas (x, y); acá x es x, y es z, y la altura es y.

import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, Vector2, Vector3, Group, Mesh, LineSegments, BufferGeometry, BufferAttribute, PlaneGeometry, RingGeometry,
  CylinderGeometry, MeshBasicMaterial, MeshLambertMaterial, ShaderMaterial, CanvasTexture, DirectionalLight, HemisphereLight, PointLight, SRGBColorSpace, NoToneMapping, PCFShadowMap, DoubleSide, DynamicDrawUsage,
} from './vendor/tres.min.js';
import { RIO_A, RIO_B, PUENTES } from './config.js';
import { CARTAS } from './cartas.js';
import { ALTURA_SPRITE, VUELO, EQUIPOS } from './dibujo.js';
import { Fotogramas, KF } from './fotogramas.js';
import { Escenario, Piezas, wx, wz } from './escenario3d.js';
import { Particulas } from './particulas3d.js';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const DIRIGIDOS = new Set(['virote', 'flecha', 'dardo', 'metralla', 'obus', 'lagrima']);
const ARCO = { piedra: 0.7, petardo: 1.6, roca: 3.2, escupida: 0.6, boleadora: 0.5, hoja: 0.3, semilla: 0.3, bomba: 0.3, acido: 0.5 };
const DUR_GOLPE = { catapulta: 0.55, globo: 0.45, granadero: 0.32, yaguarete: 0.3 };
export const alturaDe = (carta) => (ALTURA_SPRITE[carta] || 1.3) * KF;
export const vueloDe = (carta) => (VUELO[carta] || 0) * 1.12;
export const ojoDe = (carta) => vueloDe(carta) + Math.min(1.75, Math.max(0.52, alturaDe(carta) * 0.8));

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

const VS_FICHA = 'varying vec2 vUv; varying float vF; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vF=-mv.z; gl_Position=projectionMatrix*mv; }';
const FS_FICHA = `uniform sampler2D map; uniform vec3 tinte,luz,niebla; uniform vec2 fnf; uniform float kT,brillo,opac; varying vec2 vUv; varying float vF;
  void main(){ vec4 t=texture2D(map,vUv); float w=max(fwidth(t.a),.0001); float a=clamp((t.a-.42)/w+.5,0.,1.); if(a<.02) discard;
    vec3 c=t.rgb*luz; c=mix(c,tinte,kT); c+=brillo; c=mix(c,niebla,clamp((vF-fnf.x)/(fnf.y-fnf.x),0.,1.));
    gl_FragColor=vec4(c,a*opac);
    #include <colorspace_fragment>
  }`;

export class Mundo3D {
  constructor(contenedor, paletaId, { liviano = false } = {}) {
    this.r = renderer();
    contenedor.prepend(this.r.domElement);
    this.cont = contenedor;
    this.liviano = liviano;
    this.escena = new Scene();
    this.cam = new PerspectiveCamera(75, 1, 0.07, 130);
    this.cam.rotation.order = 'YXZ';
    this.esc = new Escenario(paletaId, { px: liviano ? 72 : 104, liviano });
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
    this.foco = new PointLight('#ffb35a', 0, 9, 1.6); this.escena.add(this.foco);
    this.focoT = 0; this.focoK = 0;
    this.part = new Particulas(); this.escena.add(this.part.obj);
    this.foto = new Fotogramas(this.r);
    this.unidades = new Map();
    this.gUn = new Group(); this.escena.add(this.gUn);
    this.luzFicha = new Color(1, 1, 1);
    this.proys = new Map(); this.libresP = [];
    this.geoP = new PlaneGeometry(1.42, 1.42);
    this.hech = new Map();
    this.anillos = [];
    this.geoAn = new RingGeometry(0.86, 1, 48); this.geoAn.rotateX(-Math.PI / 2);
    this.rayos = [];
    this.textos = [];
    this.texSombra = [0, 1].map((t) => this.sombraTex(EQUIPOS[t].p));
    this.geoSombra = new PlaneGeometry(1, 1); this.geoSombra.rotateX(-Math.PI / 2);
    this.matSombra = this.texSombra.map((map) => new MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.noche = 0; this.t = 0; this.sacudon = 0; this.rayoCielo = 0;
    this.lluvia = C.gris ? this.armarLluvia() : null;
    this.marca = this.armarMarca();
    this.v = new Vector3(); this.v2 = new Vector2();
    this.dpr = Math.min(liviano ? 1.5 : 2, window.devicePixelRatio || 1);
    this.medir();
    this.r.domElement.addEventListener('webglcontextrestored', this.alVolver = () => {
      // el teléfono tiró todo lo que había en la placa de video (pasa al volver de otra app): se dibuja de nuevo
      this.foto.soltar();
      for (const f of this.unidades.values()) f.clave = null;
      for (const f of this.proys.values()) this.escena.remove(f.m);
      this.proys.clear(); this.libresP.length = 0;
      this.esc.pintarPiso(); this.esc.texSuelo.needsUpdate = true;
      this.r.shadowMap.needsUpdate = true;
    });
  }

  sombraTex(color) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 50); g.addColorStop(0, 'rgba(15,10,30,0.62)'); g.addColorStop(0.65, 'rgba(15,10,30,0.42)'); g.addColorStop(1, 'rgba(15,10,30,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.strokeStyle = color; x.globalAlpha = 0.85; x.lineWidth = 6; x.beginPath(); x.arc(64, 64, 57, 0, TAU); x.stroke();
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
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

  // Va dibujando los personajes de los dos mazos antes de empezar, de a ratitos
  async calentar(b, vivo = () => true) {
    const lista = [];
    for (const t of [0, 1]) for (const id of [...b.jug[t].mano, ...b.jug[t].cola]) {
      const c = CARTAS[id];
      const ids = c.tipo === 'hechizo' ? (c.stats.invoca ? [c.stats.invoca.carta] : []) : [id, c.stats.genera?.carta, c.stats.muerteCrea?.carta, c.stats.bajan?.carta].filter(Boolean);
      for (const i of ids) for (const esp of CARTAS[i].tipo === 'edificio' ? [false] : t === 0 ? [true] : [false]) {
        if (CARTAS[i].tipo === 'tropa') for (let k = 0; k < 8; k += 1) lista.push([i, t, esp, 'anda', k]);
        for (let k = 0; k < 3; k++) lista.push([i, t, esp, 'quieto', k]);
      }
    }
    let t0 = performance.now();
    for (const [i, t, esp, p, k] of lista) {
      if (!vivo()) return;
      try { this.foto.textura(i, t, esp, p, k, 0); } catch (e) { /* esa pose se dibuja después */ }
      if (performance.now() - t0 > 7) { await new Promise((r) => requestAnimationFrame(r)); t0 = performance.now(); }
    }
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
  destello(x, y, z, color, fuerza = 14, dur = 0.3) { this.foco.position.set(x, y, z); this.foco.color.set(color); this.focoK = fuerza; this.focoT = this.focoD = dur; }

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
    const g = new Group();
    const mat = new ShaderMaterial({
      uniforms: { map: { value: null }, tinte: { value: new Color('#fff') }, kT: { value: 0 }, brillo: { value: 0 }, opac: { value: 1 }, luz: { value: this.luzFicha }, niebla: { value: this.escena.fog.color }, fnf: { value: this.v2f || (this.v2f = new Vector2(this.near, this.far)) } },
      vertexShader: VS_FICHA, fragmentShader: FS_FICHA, side: DoubleSide, alphaToCoverage: true,
    });
    const m = new Mesh(undefined, mat);
    m.rotation.order = 'YXZ';
    const s = new Mesh(this.geoSombra, this.matSombra[u.team]); s.renderOrder = 1;
    g.add(m, s); this.gUn.add(g);
    const f = { g, m, mat, s, flip: 1, esp: false, sem: (u.id * 1.37) % 6, visto: 0 };
    this.unidades.set(u.id, f);
    return f;
  }

  unidad(b, u, alpha, heroe) {
    let f = this.unidades.get(u.id);
    if (!f) f = this.nuevaFicha(u);
    f.visto = this.k;
    let x = wx(lerp(u.px, u.x, alpha)), z = wz(lerp(u.py, u.y, alpha));
    f.g.visible = u !== heroe;
    if (u === heroe) return;
    const cam = this.cam.position, dx = cam.x - x, dz = cam.z - z, D = Math.hypot(dx, dz) || 1;
    // cuerpo a cuerpo: el que se te pega se dibuja un poco más atrás, para verlo entero y no una mancha
    if (heroe && D < 1.9) { const m = (1.32 + D * 0.305) / D; x = cam.x - dx * m; z = cam.z - dz * m; }
    // ¿va o viene?, ¿para qué lado?
    const ade = -(u.dirX * dx + u.dirY * dz) / D, lat = (u.dirX * dz - u.dirY * dx) / D; // para adelante y hacia la derecha de quien mira
    if (u.clase === 'tropa') { if (ade > 0.35) f.esp = true; else if (ade < 0.1) f.esp = false; if (Math.abs(lat) > 0.18) f.flip = lat > 0 ? 1 : -1; } else { f.esp = false; f.flip = 1; }
    const vuelo = vueloDe(u.carta);
    let caida = 0;
    const edad = u.despliegueTotal - u.desplegando;
    if (u.desplegando > 0 && edad < 0.28) caida = Math.pow(1 - edad / 0.28, 2) * 5;
    // pose
    const dg = b.t - u.ultimoGolpe, dur = DUR_GOLPE[u.carta] || 0.24;
    const golpe = dg < dur ? 1 - dg / dur : 0;
    let alza = 0;
    if ((u.estado === 'ataque') && u.desplegando <= 0) { const p = u.tAtk / u.cadencia, w = Math.min(0.85, u.carga / u.cadencia + 0.2); if (p > 1 - w) alza = (p - (1 - w)) / w; }
    const mov = u.estado === 'mover' && u.desplegando <= 0, duro = u.lentoT > 0 && u.lentoF === 0;
    let pose, k;
    if (golpe > 0) { pose = 'golpe'; k = Math.min(3, Math.floor((1 - golpe) * 4)); }
    else if (alza > 0.2) { pose = 'alza'; k = alza > 0.75 ? 2 : alza > 0.45 ? 1 : 0; }
    else if (mov && !duro) { pose = 'anda'; k = Math.floor((((u.anda % TAU) + TAU) % TAU) / TAU * 8) % 8; }
    else { pose = 'quieto'; k = vuelo ? Math.floor(this.t * 17 + f.sem * 3) % 6 : Math.floor(this.t * 3 + f.sem) % 3; }
    let extra = 0;
    const cf = CARTAS[u.carta]?.stats.furia;
    if (cf && u.hp < u.hpMax * cf.umbral) extra |= 1;
    if (u.cargando) extra |= 2;
    const ficha = this.foto.ficha(u.carta, f.esp);
    if (ficha.gira) {
      // el arma del dibujo apunta según desde dónde la mirás
      const a = u.mira - Math.atan2(-dz, -dx) - Math.PI / 2;
      extra |= (1 + (((Math.round(a / (TAU / 12)) % 12) + 12) % 12)) << 2;
    }
    if (f.m.geometry !== ficha.geo) f.m.geometry = ficha.geo;
    const clave = `${f.esp}${pose}${k}${extra}`;
    if (clave !== f.clave && (this.foto.nuevos < 5 || !f.clave)) { f.clave = clave; f.mat.uniforms.map.value = this.foto.textura(u.carta, u.team, f.esp, pose, k, extra); f.gEsp = ficha.geo; } else if (clave !== f.clave && f.gEsp) f.m.geometry = f.gEsp;
    // rebote al caminar, respiración, inclinarse al pegar
    let sx = 1, sy = 1, rot = 0, ox = 0, y = vuelo + caida;
    if (u.clase === 'tropa' && !duro) {
      if (mov) { const p = Math.cos(u.anda * 2); sy = 1 + p * 0.035; sx = 1 - p * 0.03; rot = f.esp ? 0.02 : 0.05; } else { const p = Math.sin(this.t * 2.4 + f.sem); sy = 1 + p * 0.02; sx = 1 - p * 0.014; }
      rot += -0.1 * alza + 0.15 * golpe; ox = (golpe * 3.5 - alza * 1.4) / 32;
      if (vuelo) y += Math.sin(this.t * 2.2 + f.sem) * 0.08;
    }
    if (u.flash > 0) { const q = Math.min(1, u.flash / 0.12); sx *= 1 + 0.08 * q; sy *= 1 - 0.08 * q; }
    if (u.desplegando > 0 && edad >= 0.28 && edad < 0.52) { const q = Math.sin(((edad - 0.28) / 0.24) * Math.PI) * 0.2; sx *= 1 + q; sy *= 1 - q; }
    const nada = u.cruzaRio && u.y > RIO_A + 0.1 && u.y < RIO_B - 0.1 && !PUENTES.some((p) => Math.abs(u.x - p.x) < p.w / 2);
    if (nada) { y -= 0.55; if (Math.random() < 0.2) this.part.p(x, -0.2, z, (Math.random() - 0.5), 1, (Math.random() - 0.5), 0.4, 0.14, '#e8fbff', { grav: 5 }); }
    const rY = Math.atan2(dx, dz);
    f.m.position.set(x + Math.cos(rY) * ox * f.flip, y, z - Math.sin(rY) * ox * f.flip);
    f.m.rotation.set(0, rY, -rot * f.flip);
    f.m.scale.set(sx * f.flip, sy, 1);
    f.x = x; f.y = y; f.z = z;
    const R = Math.max(u.r * 2.7, 0.9) * (1 - Math.min(0.6, caida * 0.15));
    f.s.visible = !nada; f.s.position.set(x, 0.02 + (u.id % 7) * 0.0015, z); f.s.scale.set(R, 1, R);
    // colores según lo que le pasa
    const U = f.mat.uniforms;
    let kT = 0, br = u.flash > 0 ? Math.min(1, u.flash / 0.12) * 0.55 : 0, op = 1;
    // si se te pone adelante de la cara, se hace transparente para que veas
    if (heroe && u.team === heroe.team) { const cd = Math.hypot(D, y + 0.6 - cam.y); if (cd < 2.1) op = Math.max(0.16, (cd - 0.7) / 1.4); }
    if (u.clon) { kT = 0.45; U.tinte.value.set('#a8ecff'); op = Math.min(op, 0.7); }
    if (u.venT > 0) { kT = 0.3; U.tinte.value.set('#6fe03a'); }
    if (u.lentoT > 0) {
      const ef = u.efecto || (u.lentoF > 1 ? 'mate' : 'lento');
      if (ef === 'helada') { kT = 0.62; U.tinte.value.set('#9fe6ff'); } else if (ef === 'mate') { kT = 0.22 + 0.1 * Math.sin(this.t * 10); U.tinte.value.set('#ffb347'); } else if (ef === 'musica') { kT = 0.2; U.tinte.value.set('#ffd34a'); } else if (ef === 'lento') { kT = 0.38; U.tinte.value.set('#7fd4ff'); }
      if (ef === 'aturde' && Math.random() < 0.25) { const a = this.t * 6; this.part.p(x + Math.cos(a) * 0.35, y + ficha.alto + 0.1, z + Math.sin(a) * 0.35, 0, 0.2, 0, 0.35, 0.16, '#fff27a', { adit: true }); }
    }
    if (u.venT > 0 && Math.random() < 0.15) this.part.p(x + (Math.random() - 0.5) * u.r, y + 0.5, z, 0, 1, 0, 0.6, 0.12, '#9bff6a');
    if ((extra & 1) && Math.random() < 0.3) this.part.p(x + (Math.random() - 0.5) * u.r, y + 0.8, z, 0, 1.2, 0, 0.4, 0.22, '#ff5a3a', { adit: true });
    if (u.escudo > 0 && Math.random() < 0.4) { const a = Math.random() * TAU; this.part.p(x + Math.cos(a) * (u.r + 0.2), y + Math.random() * ficha.alto, z + Math.sin(a) * (u.r + 0.2), 0, 0.5, 0, 0.4, 0.13, '#ffd66e', { adit: true }); }
    U.kT.value = kT; U.brillo.value = br;
    if (U.opac.value !== op) { const tr = op < 1; U.opac.value = op; if (f.mat.transparent !== tr) { f.mat.transparent = tr; f.mat.alphaToCoverage = !tr; f.mat.needsUpdate = true; } }
  }

  // ---------------------------------------------------------------- proyectiles y hechizos

  proyectil(b, p, heroe) {
    let f = this.proys.get(p.id);
    const cam = this.cam;
    if (!f) {
      const m = this.libresP.pop() || new Mesh(this.geoP, new MeshBasicMaterial({ transparent: true, depthWrite: false }));
      m.material.map = this.foto.proyectil(p.visual, p.team); m.visible = true; m.renderOrder = 4;
      this.escena.add(m);
      f = { m, px: null };
      if (p.heroe && this.boca) { f.bx = this.boca.x; f.by = this.boca.y; f.bz = this.boca.z; }
      this.proys.set(p.id, f);
    }
    f.visto = this.k;
    const resto = Math.hypot(p.tx - p.x, p.ty - p.y), k = Math.max(0, Math.min(1, 1 - resto / p.total));
    const o = p.obj;
    const zFin = o ? (o.clase === 'torre' ? 1.9 : o.aereo ? vueloDe(o.carta) + 0.45 : alturaDe(o.carta) * 0.5) : p.area ? 0.1 : 0.55;
    const z0 = p.z0 > 1.5 ? p.z0 * 1.45 : p.z0 * 1.3;
    let y = lerp(z0, zFin, k) + (ARCO[p.visual] ? Math.sin(k * Math.PI) * ARCO[p.visual] * Math.min(1.6, p.total / 5) : 0);
    let x = wx(p.x), z = wz(p.y);
    if (f.bx !== undefined) { const q = Math.min(1, k * 1.6 + 0.02); x = lerp(f.bx, x, q); y = lerp(f.by, y, q); z = lerp(f.bz, z, q); }
    const m = f.m;
    const vx = x - (f.px ?? x), vy = y - (f.py ?? y), vz = z - (f.pz ?? z);
    m.position.set(x, y, z); m.quaternion.copy(cam.quaternion);
    const cd = Math.hypot(x - cam.position.x, y - cam.position.y, z - cam.position.z);
    m.material.opacity = Math.min(1, Math.max(0, (cd - 0.5) / 1.2)); m.scale.setScalar(p.heroe ? 0.6 + 0.3 * k : 0.85);
    if (DIRIGIDOS.has(p.visual)) {
      // la punta para donde va, visto en la pantalla
      const rx = Math.cos(cam.rotation.y), rz = -Math.sin(cam.rotation.y);
      const a = Math.atan2(vy + 0.0001, vx * rx + vz * rz);
      m.rotateZ(p.visual === 'lagrima' ? a : a);
    } else if (p.visual !== 'fuego' && p.visual !== 'calavera' && p.visual !== 'bala') m.rotateZ(this.t * 11);
    f.px = x; f.py = y; f.pz = z;
    const P = this.part;
    if (Math.random() < 0.75) {
      if (p.visual === 'fuego') P.fuego(x, y, z, 1, 0.3, 0.5);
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
        P.despues(0.27, () => { P.polvo(x, z, '#efe4cc', 14, 2.4, 0.7); this.anillo(x, z, 1.5, EQUIPOS[e.team].l, 0.5); P.chispas(x, 0.3, z, [EQUIPOS[e.team].l, '#ffffff'], 10, 3); cerca(c.costo >= 6 ? 0.7 : 0.25); });
        break;
      }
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
        if (v === 'fuego') { P.fuego(x, y, z, 12, 0.7, 2.4); this.anillo(x, z, e.area || 1, '#ff9a3a', 0.35); this.destello(x, y, z, '#ff8a3a', 14, 0.2); }
        else if (v === 'hielo' || v === 'lagrima') { P.cascotes(x, y, z, ['#c8f6ff', '#8fe2ff', '#ffffff'], 12, 3, 0.13); if (e.area) this.anillo(x, z, e.area, '#9fe6ff', 0.4); }
        else if (v === 'calavera') { P.chispas(x, y, z, ['#7dff6a', '#d3ffc0'], 14, 3.4); this.anillo(x, z, e.area || 1, '#7dff6a', 0.4); }
        else if (v === 'bomba' || v === 'obus' || v === 'petardo' || v === 'roca') { if (v === 'roca') { P.cascotes(x, 0.4, z, ['#9a95ab', '#6e6a84'], 14, 4); P.polvo(x, z, '#cfc8b8', 10, 2.4, 0.7); this.anillo(x, z, e.area || 1, '#e8e2d2', 0.4); cerca(0.6); } else { P.fuego(x, y, z, 12, 0.7, 2.6); P.humo(x, y, z, 5, 0.8); this.anillo(x, z, e.area || 1, '#ffb04a', 0.35); this.destello(x, y, z, '#ff9a3a', 18, 0.22); cerca(v === 'petardo' ? 0.25 : 0.6); } }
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
      case 'grito': this.anillo(x, z, e.area, '#ff5a4a', 0.6, 0.9); this.anillo(x, z, e.area * 0.7, '#ffffff', 0.45, 1.1); this.texto(e.x, e.y, 2.3, e.carta === 'llorona' ? '¡AAAY, MIS HIJOS!' : '¡MUERTE A LA GORRA!', e.carta === 'llorona' ? '#bfe6ff' : '#ff5a4a', 1.8, 24); cerca(0.6); break;
      case 'furia': this.anillo(x, z, 1.2, '#ff4a3a', 0.45); P.chispas(x, 1, z, ['#ff5a3a', '#ffb04a'], 14, 3.4); this.texto(e.x, e.y, 2, '¡FURIA!', '#ff6a4a'); break;
      case 'carga': P.polvo(x, z, '#e8dcc0', 10, 2, 0.6); break;
      case 'lanzazo': P.chispas(x, 1, z, ['#ffffff', '#ffe08a'], 20, 5.5); this.anillo(x, z, 1.1, '#ffffff', 0.3); cerca(0.5); break;
      case 'aplasta': P.polvo(x, z, '#e8cf8a', 6, 2, 0.5); break;
      case 'esquiva': P.polvo(x, z, '#ffffff', 8, 1.6, 0.4, 0.4); break;
      case 'genera': case 'brota': case 'bajan': P.polvo(x, z, e.tipo === 'brota' ? '#b06aff' : '#d8c09a', 8, 1.5, 0.45); break;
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
      case 'reyActivo': this.anillo(x, z, 3, '#ffe27a', 0.7, 0.4); P.chispas(x, 4.6, z, ['#ffe27a', '#ffffff'], 24, 5, 0.7); break;
    }
  }

  // ---------------------------------------------------------------- cuadro

  dibujar(b, alpha, dt, heroe, { ocultarTorre = null } = {}) {
    this.t += dt; this.k = (this.k || 0) + 1;
    this.foto.cuadro();
    // de noche mientras haya un Fisura
    const quiere = b.ents.some((u) => u.viva && u.carta === 'fisura') ? 1 : 0;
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
    if (this.focoT > 0) { this.focoT -= dt; this.foco.intensity = this.focoK * Math.max(0, this.focoT / this.focoD); } else this.foco.intensity = 0;
    // torres
    for (const e of b.ents) {
      if (e.clase !== 'torre') continue;
      let o = this.esc.torres.get(e.id);
      if (!o) { o = this.esc.torre(e); this.r.shadowMap.needsUpdate = true; }
      if (!e.viva) { if (!o.cayo) { o.cayo = true; o.viva.visible = false; o.esc.visible = true; this.r.shadowMap.needsUpdate = true; } o.humo -= dt; if (o.humo <= 0) { o.humo = 0.35; this.part.humo(wx(e.x), 0.8, wz(e.y), 1, 1.3, '#5a5260', 0.4); } continue; }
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
    for (const u of b.ents) if (u.viva && u.clase !== 'torre') this.unidad(b, u, alpha, heroe);
    for (const [id, f] of this.unidades) if (f.visto !== this.k) { this.gUn.remove(f.g); f.mat.dispose(); this.unidades.delete(id); }
    for (const p of b.proys) this.proyectil(b, p, heroe);
    for (const [id, f] of this.proys) if (f.visto !== this.k) { this.escena.remove(f.m); this.libresP.push(f.m); this.proys.delete(id); }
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
    this.r.render(this.escena, this.cam);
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

  bajarCalidad() {
    if (this.dpr <= 1.01) return false;
    this.dpr = Math.max(1, this.dpr - 0.35); this.medir();
    return true;
  }

  soltar() {
    this.r.domElement.removeEventListener('webglcontextrestored', this.alVolver);
    this.esc.soltar(); this.foto.soltar();
    for (const f of this.unidades.values()) f.mat.dispose();
    this.part.geo.dispose(); this.part.mat.dispose();
    this.sol.shadow.dispose?.();
    this.escena.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    for (const t of this.texSombra) t.dispose();
    this.r.domElement.remove();
    this.r.renderLists.dispose();
  }
}
