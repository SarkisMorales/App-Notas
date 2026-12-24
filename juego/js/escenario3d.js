// Modo Primera persona: lo que no se mueve del mundo (piso, río, puentes, borde, árboles, cielo) y las torres.

import {
  Group, Mesh, InstancedMesh, BufferGeometry, BufferAttribute, PlaneGeometry, BoxGeometry, CylinderGeometry, ConeGeometry, SphereGeometry, IcosahedronGeometry, TorusGeometry,
  MeshLambertMaterial, MeshBasicMaterial, ShaderMaterial, CanvasTexture, Color, Matrix4, Euler, Quaternion, Vector3, Vector2, SRGBColorSpace, RepeatWrapping, DoubleSide, BackSide,
  WebGLRenderTarget, OrthographicCamera, Scene, CustomBlending, ZeroFactor, OneFactor, LinearFilter, LinearMipmapLinearFilter,
} from './vendor/tres.min.js';
import { W, H, RIO_A, RIO_B, MEDIO, PUENTES, CARRILES, TORRES, posicionesTorres } from './config.js';
import { mulberry32 } from './motor.js';
import { PALETAS, pintarSuelo3D } from './arena.js';
import { EQUIPOS } from './dibujo.js';

export const wx = (x) => x - W / 2;
export const wz = (y) => y - MEDIO;
const TAU = Math.PI * 2, FUERA = 64; // FUERA: hasta dónde llegan las sombras del terreno de alrededor
const PIEDRA = '#b7b3c6', PIEDRA_O = '#8b86a0', PIEDRA_L = '#d8d5e3', ORO = '#ffd34a', MADERA = '#8a5a34';

export const CIELOS = {
  pampa: { arriba: '#3f8fe0', abajo: '#cfeeff', niebla: '#c4e6f2', sol: '#fff3c4', luz: 2.5, amb: 1.75, nubes: 1 },
  quebrada: { arriba: '#4a86d0', abajo: '#ffe3bd', niebla: '#f6d3a8', sol: '#ffe0a0', luz: 2.7, amb: 1.6, nubes: 0.6 },
  glaciar: { arriba: '#6ba4dc', abajo: '#eef7ff', niebla: '#dcebf7', sol: '#ffffff', luz: 2.2, amb: 1.9, nubes: 1 },
  villa: { arriba: '#414a59', abajo: '#8b96a3', niebla: '#7d8793', sol: '#b8c2d0', luz: 1.3, amb: 2.35, nubes: 1, gris: true },
};

// Junta muchas piezas de colores en una sola malla (así la placa de video las dibuja de una)
const M4 = new Matrix4(), EU = new Euler(), QU = new Quaternion(), V1 = new Vector3(), V2 = new Vector3(), CO = new Color(), CO2 = new Color();
export class Piezas {
  constructor(conUv = false) { this.p = []; this.n = []; this.c = []; this.u = conUv ? [] : null; }
  // o: r (giro xyz), s (tamaño), base (color de abajo, para dar sombra), var (variación al azar)
  pon(geo, color, x, y, z, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const r = o.r || [0, 0, 0], s = o.s ?? 1;
    M4.compose(V1.set(x, y, z), QU.setFromEuler(EU.set(r[0], r[1], r[2])), typeof s === 'number' ? V2.set(s, s, s) : V2.set(s[0], s[1], s[2]));
    g.applyMatrix4(M4);
    g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal;
    CO.set(color); CO2.set(o.base || color);
    if (!o.base) CO2.multiplyScalar(o.sombra ?? 0.82);
    if (o.var) { const k = 1 + (Math.random() - 0.5) * o.var; CO.multiplyScalar(k); CO2.multiplyScalar(k); }
    let y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < P.count; i++) { const v = P.getY(i); if (v < y0) y0 = v; if (v > y1) y1 = v; }
    const al = y1 - y0 || 1;
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      const k = (P.getY(i) - y0) / al;
      this.c.push(CO2.r + (CO.r - CO2.r) * k, CO2.g + (CO.g - CO2.g) * k, CO2.b + (CO.b - CO2.b) * k);
      if (this.u) { const uv = g.attributes.uv, e = o.uv || [1, 1]; this.u.push(uv.getX(i) * e[0], uv.getY(i) * e[1]); }
    }
    g.dispose();
    return this;
  }
  malla(mat, sombra = true, recibe = true) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 3));
    if (this.u) g.setAttribute('uv', new BufferAttribute(new Float32Array(this.u), 2));
    const m = new Mesh(g, mat);
    m.castShadow = sombra; m.receiveShadow = recibe;
    return m;
  }
  // Lo mismo pero cortado en zonas: lo que queda a tu espalda no se dibuja
  zonas(mat, ax = 14, az = 14) {
    const partes = new Map(), { p, n, c, u } = this, g = new Group();
    for (let i = 0; i < p.length; i += 9) {
      const k = `${Math.round((p[i] + p[i + 3] + p[i + 6]) / 3 / ax)},${Math.round((p[i + 2] + p[i + 5] + p[i + 8]) / 3 / az)}`;
      let q = partes.get(k); if (!q) partes.set(k, q = new Piezas(!!u));
      for (let j = i; j < i + 9; j++) { q.p.push(p[j]); q.n.push(n[j]); q.c.push(c[j]); }
      if (u) for (let j = (i / 3) * 2, m = j + 6; j < m; j++) q.u.push(u[j]);
    }
    for (const q of partes.values()) g.add(q.malla(mat));
    return g;
  }
}

const caja = new BoxGeometry(1, 1, 1);
const cil = (a, b, h, n = 10) => new CylinderGeometry(a, b, h, n);
const bola = new IcosahedronGeometry(1, 1);
const bolaS = new IcosahedronGeometry(1, 0);
const cono = new ConeGeometry(1, 1, 8);

function lienzo(w, h, pintar) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  pintar(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

function texLadrillo() {
  const t = lienzo(256, 256, (c) => {
    c.fillStyle = '#8f8a9c'; c.fillRect(0, 0, 256, 256);
    const r = mulberry32(5);
    for (let f = 0; f < 8; f++) for (let i = -1; i < 5; i++) {
      const x = i * 64 + (f % 2 ? 32 : 0) + 2, y = f * 32 + 2, v = 0.86 + ((f * 7 + ((i + 4) % 4) * 3) % 5) * 0.035;
      const g = Math.round(255 * v);
      c.fillStyle = `rgb(${g},${g},${g})`; c.beginPath(); c.roundRect(x, y, 60, 28, 5); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 4, y + 2, 50, 4);
      c.fillStyle = 'rgba(60,50,90,0.2)'; c.fillRect(x + 3, y + 23, 54, 4);
    }
    for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(60,50,80,0.18)'; c.fillRect(r() * 250, r() * 250, 2 + r() * 5, 2); }
  });
  t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4;
  return t;
}
function texDetalle() {
  // manchitas grises: se multiplican sobre el piso para que de cerca no se vea borroso
  const t = lienzo(256, 256, (c) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, 256, 256);
    const r = mulberry32(9);
    for (let i = 0; i < 1500; i++) {
      const x = r() * 256, y = r() * 256, l = 3 + r() * 9, a = r() * TAU, v = r() < 0.5 ? 40 : 215;
      c.strokeStyle = `rgba(${v},${v},${v},${0.12 + r() * 0.2})`; c.lineWidth = 0.8 + r() * 1.6;
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { if (x + ox < -12 || x + ox > 268 || y + oy < -12 || y + oy > 268) continue; c.beginPath(); c.moveTo(x + ox, y + oy); c.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); c.stroke(); }
    }
  });
  t.colorSpace = ''; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4;
  return t;
}
function texPorton() {
  return lienzo(128, 160, (c) => {
    c.clearRect(0, 0, 128, 160);
    const arco = (m) => { c.beginPath(); c.moveTo(m, 160); c.lineTo(m, 64); c.arc(64, 64, 64 - m, Math.PI, 0); c.lineTo(128 - m, 160); c.closePath(); };
    c.fillStyle = '#24182f'; arco(0); c.fill(); c.fillStyle = '#d8d5e3'; arco(4); c.fill();
    c.fillStyle = '#24182f'; arco(17); c.fill(); c.fillStyle = '#6b4529'; arco(20); c.fill();
    c.save(); arco(20); c.clip();
    c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 3; for (let x = 34; x < 110; x += 15) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 160); c.stroke(); }
    c.fillStyle = '#33252a'; for (const y of [66, 112]) { c.fillRect(18, y, 92, 10); c.fillStyle = '#c9a24a'; for (let x = 28; x < 108; x += 15) { c.beginPath(); c.arc(x, y + 5, 3, 0, TAU); c.fill(); } c.fillStyle = '#33252a'; }
    c.restore();
  });
}
function texEstandarte(eq) {
  return lienzo(64, 112, (c) => {
    c.fillStyle = '#24182f'; c.beginPath(); c.moveTo(0, 0); c.lineTo(64, 0); c.lineTo(64, 112); c.lineTo(32, 92); c.lineTo(0, 112); c.fill();
    c.fillStyle = eq.p; c.beginPath(); c.moveTo(4, 4); c.lineTo(60, 4); c.lineTo(60, 105); c.lineTo(32, 87); c.lineTo(4, 105); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(8, 6, 7, 88); c.fillStyle = ORO; c.fillRect(0, 0, 64, 9);
    c.fillStyle = '#fff'; c.strokeStyle = '#24182f'; c.lineWidth = 3; c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 8 : 18; c.lineTo(32 + Math.cos(a) * r, 48 + Math.sin(a) * r); }
    c.closePath(); c.stroke(); c.fill();
  });
}
// Sombras más baratas: una lectura (la placa ya la suaviza sola) en vez de cinco. Es lo que más costaba pintar.
const SOMBRA = `#include <shadowmap_pars_fragment>
#ifdef USE_SHADOWMAP
float sombraUna(sampler2DShadow m, float inten, float bias, vec4 c){ c.xyz/=c.w; c.z+=bias;
  if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.) return 1.;
  return mix(1.,texture(m,c.xyz),inten); }
#define getShadow(m,tam,inten,bias,radio,c) sombraUna(m,inten,bias,c)
#endif`;
const conSombra = (m) => {
  const antes = m.onBeforeCompile, clave = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => { if (antes) antes.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', SOMBRA); };
  const k = Object.hasOwn(m, 'customProgramCacheKey') ? clave.call(m) : '';
  m.customProgramCacheKey = () => `sombra1${k}`;
  return m;
};
// Blanco sobre negro: lo claro es lo que se ve (alphaMap). Con blanco transparente, Safari llenaba las nubes de puntitos de colores.
function texNube() {
  const t = lienzo(256, 128, (c) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, 256, 128);
    const r = mulberry32(21);
    for (let i = 0; i < 26; i++) {
      const x = 50 + r() * 156, y = 74 - r() * 26 * Math.sin(((x - 50) / 156) * Math.PI), R = 18 + r() * 24;
      const g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(0.6, 'rgba(255,255,255,0.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, 256, 128);
    }
  });
  t.colorSpace = '';
  return t;
}
function texMata(pal) {
  return lienzo(128, 128, (c) => {
    c.lineCap = 'round';
    const hoja = (x, dx, h, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, 128); c.quadraticCurveTo(x + dx * 0.2, 128 - h * 0.6, x + dx, 128 - h); c.stroke(); };
    for (const [x, dx, h] of [[46, -30, 70], [56, -12, 104], [64, 6, 116], [74, 20, 92], [84, 34, 66]]) { hoja(x, dx, h, 15, '#24182f'); }
    for (const [x, dx, h, i] of [[46, -30, 70, 0], [56, -12, 104, 1], [64, 6, 116, 0], [74, 20, 92, 1], [84, 34, 66, 0]]) hoja(x, dx, h, 9, i ? pal.pastoL : pal.mata);
  });
}
function texFlor() {
  return lienzo(64, 64, (c) => {
    c.strokeStyle = '#3f7f34'; c.lineWidth = 5; c.beginPath(); c.moveTo(32, 64); c.lineTo(32, 26); c.stroke();
    c.fillStyle = '#24182f'; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; c.beginPath(); c.arc(32 + Math.cos(a) * 10, 21 + Math.sin(a) * 10, 10.5, 0, TAU); c.fill(); }
    c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; c.beginPath(); c.arc(32 + Math.cos(a) * 10, 21 + Math.sin(a) * 10, 8, 0, TAU); c.fill(); }
    c.fillStyle = '#ffcf3a'; c.beginPath(); c.arc(32, 21, 6, 0, TAU); c.fill();
  });
}

export class Escenario {
  constructor(paletaId, { px = 100, liviano = false } = {}) {
    this.pal = PALETAS[paletaId]; this.id = paletaId; this.cielo = CIELOS[paletaId] || CIELOS.pampa;
    this.g = new Group();
    this.rnd = mulberry32(77);
    this.liviano = liviano;
    this.mat = conSombra(new MeshLambertMaterial({ vertexColors: true }));
    this.ladrillo = texLadrillo();
    this.matLad = conSombra(new MeshLambertMaterial({ vertexColors: true, map: this.ladrillo }));
    this.uT = { value: 0 };
    this.uNoche = { value: 0 };
    this.niebla = new Color(this.cielo.niebla);
    this.suelo(px); this.agua(); this.puentes(); this.borde(); this.afuera(); this.cieloArmar(); this.matas();
    this.texPorton = texPorton();
    this.texEst = EQUIPOS.map(texEstandarte);
    this.torres = new Map();
  }

  // El piso se pinta una vez al cargar: el dibujo queda en los colores de una textura y la sombra que le cae, en su transparencia.
  // En cada cuadro solo se lee eso: ni luces ni sombras que calcular en lo que más pantalla ocupa.
  suelo(px) {
    this.pxSuelo = px;
    const RT = (w, h) => { const t = new WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, colorSpace: SRGBColorSpace }); t.texture.anisotropy = this.liviano ? 1 : 4; return t; };
    this.rtSuelo = RT(W * px, H * px); this.rtFuera = RT(1024, 1024); this.rtFuera.texture.anisotropy = 1;
    this.luzSombra = { value: new Color() }; this.luzSol = { value: new Color() };
    const det = { value: texDetalle() }; this.texDet = det.value;
    const piso = (map, esc, fuerza, uv = '') => {
      const m = new MeshBasicMaterial({ map });
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { detalle: det, luzSombra: this.luzSombra, luzSol: this.luzSol });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vDet;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvec2 pw=(modelMatrix*vec4(position,1.)).xz; vDet=pw*${esc}; ${uv}`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vDet; uniform sampler2D detalle; uniform vec3 luzSombra,luzSol;')
          .replace('#include <map_fragment>', `vec4 tx=texture2D(map,vMapUv); diffuseColor.rgb=tx.rgb*(luzSombra+luzSol*tx.a)*(1.+(texture2D(detalle,vDet).r-.5)*${fuerza});`);
      };
      m.customProgramCacheKey = () => `piso${esc}${fuerza}`;
      return m;
    };
    const mat = piso(this.rtSuelo.texture, '0.55', '0.75');
    for (const lado of [0, 1]) {
      const a = lado ? RIO_B : 0, b = lado ? H : RIO_A;
      const geo = new PlaneGeometry(W, b - a); geo.rotateX(-Math.PI / 2);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (a + (1 - uv.getY(i)) * (b - a)) / H);
      const m = new Mesh(geo, mat); m.position.set(0, 0, wz((a + b) / 2));
      this.g.add(m);
    }
    const fuera = piso(this.rtFuera.texture, '0.3', '0.9', `vMapUv=vec2(pw.x,-pw.y)/${FUERA}.+.5;`);
    for (const lado of [-1, 1]) {
      const geo = new PlaneGeometry(220, 109); geo.rotateX(-Math.PI / 2);
      const m = new Mesh(geo, fuera); m.position.set(0, -0.06, lado * (1 + 54.5));
      this.g.add(m);
    }
  }

  // Pasa el dibujo y las sombras a la placa. Con zona { x, z } (cayó una torre) solo rehace la sombra de ahí alrededor.
  hornear(r, sol, zona = null) {
    const mapa = sol.shadow.map && sol.shadow.map.depthTexture;
    if (!mapa) return false;
    const H0 = this.horno || (this.horno = this.armarHorno()), { esc, cam, hoja, U } = H0;
    U.som.value = mapa; U.M.value = sol.shadow.matrix;
    const antes = [r.getRenderTarget(), r.autoClear, r.shadowMap.enabled];
    r.autoClear = false; r.shadowMap.enabled = false;
    const pasar = (rt, mat, w, h, y, x0 = 0, z0 = 0, R = 0) => {
      hoja.material = mat; U.lado.value.set(w, h); U.y.value = y;
      rt.scissorTest = R > 0; if (R) rt.scissor.set(Math.floor(((x0 - R) / w + 0.5) * rt.width), Math.floor((0.5 - (z0 + R) / h) * rt.height), Math.ceil((2 * R / w) * rt.width), Math.ceil((2 * R / h) * rt.height));
      r.setRenderTarget(rt); r.render(esc, cam); rt.scissorTest = false;
    };
    if (!zona) {
      const cv = document.createElement('canvas'), px = this.pxSuelo; cv.width = W * px; cv.height = H * px;
      pintarSuelo3D(cv.getContext('2d'), px, this.pal);
      const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = LinearFilter;
      tex.onUpdate = () => { cv.width = cv.height = 1; }; // ya está en la placa: se libera la memoria del lienzo
      U.dib.value = tex;
      const a = H0.mat({ DIBUJO: 1, N: 2 }), b = H0.mat({ N: 2 });
      pasar(this.rtSuelo, a, W, H, 0); pasar(this.rtFuera, b, FUERA, FUERA, -0.06);
      U.dib.value = null; tex.dispose(); a.dispose(); b.dispose();
      zona = { x: 0, z: 0, R: 0.1 }; // y de paso queda listo el que se usa en plena partida
    }
    const R = zona.R || 5; // la sombra cae para el lado de +x, +z
    pasar(this.rtSuelo, H0.sombra, W, H, 0, zona.x + 1.3, zona.z + 1, R); pasar(this.rtFuera, H0.sombra, FUERA, FUERA, -0.06, zona.x + 1.3, zona.z + 1, R);
    r.setRenderTarget(antes[0]); r.autoClear = antes[1]; r.shadowMap.enabled = antes[2];
    return true;
  }
  armarHorno() {
    const U = { som: { value: null }, M: { value: null }, col: { value: new Color(this.pal.fondoL) }, dib: { value: null }, lado: { value: new Vector2() }, y: { value: 0 } };
    const mat = (defines, o = {}) => new ShaderMaterial({
      uniforms: U, depthTest: false, depthWrite: false, defines, ...o,
      vertexShader: 'uniform mat4 M; uniform vec2 lado; uniform float y; varying vec2 vU; varying vec3 vS; void main(){ vU=uv; vec4 q=M*vec4((uv.x-.5)*lado.x,y,(.5-uv.y)*lado.y,1.); vS=q.xyz/q.w; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `precision highp sampler2DShadow; uniform sampler2DShadow som; uniform sampler2D dib; uniform vec3 col; varying vec2 vU; varying vec3 vS;
        void main(){ float a=0.; for(int i=-N;i<=N;i++) for(int j=-N;j<=N;j++){ vec3 c=vS+vec3(vec2(float(i),float(j))*(.0008/float(N)),-.0012); a+=c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.?1.:texture(som,c); }
          #ifdef DIBUJO
            vec3 c=texture2D(dib,vU).rgb;
          #else
            vec3 c=col;
          #endif
          gl_FragColor=vec4(c,a/float((2*N+1)*(2*N+1))); }`,
    });
    const hoja = new Mesh(new PlaneGeometry(2, 2)), esc = new Scene(); hoja.frustumCulled = false; esc.add(hoja);
    // solo cambia la transparencia (la sombra), sin tocar los colores
    const sombra = mat({ N: 1 }, { transparent: true, blending: CustomBlending, blendSrc: ZeroFactor, blendDst: OneFactor, blendSrcAlpha: OneFactor, blendDstAlpha: ZeroFactor });
    return { U, mat, hoja, esc, sombra, cam: new OrthographicCamera(-1, 1, 1, -1, 0, 1) };
  }
  // La luz que le llega al piso: en la sombra solo la del cielo; al sol se le suma la del sol
  luces(hemi, sol) {
    this.luzSombra.value.copy(hemi.color).multiplyScalar(hemi.intensity / Math.PI);
    this.luzSol.value.copy(sol.color).multiplyScalar((sol.intensity * V1.copy(sol.position).normalize().y) / Math.PI);
  }

  agua() {
    const c = (h) => ({ value: new Color(h) });
    this.matAgua = new ShaderMaterial({
      uniforms: { t: this.uT, a: c(this.pal.agua[0]), b: c(this.pal.agua[1]), niebla: { value: this.niebla }, fnf: { value: new Vector2(24, 85) }, noche: this.uNoche },
      vertexShader: 'varying vec3 vW; varying float vF; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mv=viewMatrix*w; vF=-mv.z; gl_Position=projectionMatrix*mv; }',
      fragmentShader: `uniform float t,noche; uniform vec3 a,b,niebla; uniform vec2 fnf; varying vec3 vW; varying float vF;
        void main(){ vec2 p=vW.xz; float s=p.x+t*.9;
          float n=sin(s*2.1+sin(p.y*4.+t*.7)*1.2)*sin(p.y*5.-t*.6+sin(p.x*.9)*2.);
          float m=sin(s*.7+p.y*1.5)*.5+.5;
          vec3 c=mix(a,b,.25+.45*m+.2*n);
          c=mix(c,vec3(.93,.99,1.),smoothstep(.8,.93,n)*.65);
          float d=1.-abs(p.y); float o=.09+.035*sin(p.x*5.+t*2.)+.02*sin(p.x*11.-t*3.);
          c=mix(c,mix(vec3(.95,1.,1.),b,.25),smoothstep(o,o-.05,d)*.7);
          c*=1.-.62*noche;
          c=mix(c,niebla,clamp((vF-fnf.x)/(fnf.y-fnf.x),0.,1.));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    });
    const g = new PlaneGeometry(220, 2, 1, 1); g.rotateX(-Math.PI / 2);
    const m = new Mesh(g, this.matAgua); m.position.set(0, -0.26, 0);
    this.g.add(m);
    // barrancas
    const pz = new Piezas();
    for (const lado of [-1, 1]) {
      pz.pon(caja, this.pal.orillaL, 0, -0.2, lado * 1.06, { s: [220, 0.4, 0.14], base: this.pal.orilla });
      for (let i = 0; i < 46; i++) {
        const x = -11 + this.rnd() * 22;
        if (PUENTES.some((b) => Math.abs(wx(b.x) - x) < b.w / 2 + 0.2)) continue;
        const s = 0.1 + this.rnd() * 0.17;
        pz.pon(bolaS, this.rnd() < 0.5 ? this.pal.piedra : this.pal.piedraO, x, -0.12 + this.rnd() * 0.08, lado * (0.93 + this.rnd() * 0.12), { s: [s * 1.3, s * 0.8, s], r: [this.rnd(), this.rnd() * 6, 0] });
      }
    }
    this.g.add(pz.malla(this.mat, false));
  }

  puentes() {
    const pz = new Piezas(), P = this.pal;
    for (const b of PUENTES) {
      const x = wx(b.x);
      for (const l of [-1, 1]) pz.pon(caja, P.maderaO, x + l * (b.w / 2 - 0.25), -0.14, 0, { s: [0.2, 0.18, 2.7] });
      for (let z = -1.28, i = 0; z <= 1.3; z += 0.256, i++) pz.pon(caja, i % 3 === 1 ? P.maderaL : P.madera, x + (this.rnd() - 0.5) * 0.06, -0.035 + this.rnd() * 0.012, z, { s: [b.w + 0.1, 0.09, 0.235], var: 0.16 });
      for (const l of [-1, 1]) {
        const px = x + l * (b.w / 2 + 0.05);
        for (const z of [-1.35, -0.45, 0.45, 1.35]) {
          pz.pon(caja, P.madera, px, 0.22, z, { s: [0.15, 0.66, 0.15], base: P.maderaO });
          pz.pon(bolaS, P.maderaL, px, 0.6, z, { s: 0.11 });
        }
        pz.pon(caja, P.maderaL, px, 0.42, 0, { s: [0.09, 0.09, 2.7] });
        pz.pon(caja, P.madera, px, 0.17, 0, { s: [0.07, 0.07, 2.7] });
      }
    }
    this.g.add(pz.malla(this.mat));
  }

  borde() {
    const pz = new Piezas(), P = this.pal, r = this.rnd;
    const bloque = (x, z, largo, vert) => {
      const h = 0.46 + r() * 0.1;
      pz.pon(caja, r() < 0.35 ? P.bordeL : P.borde, x, h / 2 - 0.02, z, { s: vert ? [0.5, h, largo - 0.05] : [largo - 0.05, h, 0.5], var: 0.18, sombra: 0.7 });
      pz.pon(caja, P.piedra, x, h + 0.04, z, { s: vert ? [0.6, 0.12, largo - 0.03] : [largo - 0.03, 0.12, 0.6], var: 0.12 });
    };
    for (const l of [-1, 1]) {
      for (const [z0, z1] of [[-16, -1.1], [1.1, 16]]) for (let z = z0; z < z1 - 0.2; z += 1.24) bloque(l * (W / 2 + 0.3), z + 0.62, 1.24, true);
      for (let x = -W / 2 - 0.6; x < W / 2 + 0.4; x += 1.28) bloque(x + 0.64, l * (H / 2 + 0.3), 1.28, false);
    }
    // pilares con farol en las esquinas y en las puntas del río
    this.faroles = [];
    for (const lx of [-1, 1]) for (const z of [-16.3, -1.5, 1.5, 16.3]) {
      const x = lx * (W / 2 + 0.3);
      pz.pon(caja, P.piedra, x, 0.55, z, { s: [0.72, 1.1, 0.72], base: P.piedraO });
      pz.pon(caja, P.piedraL, x, 1.14, z, { s: [0.9, 0.14, 0.9] });
      pz.pon(caja, '#4a3a30', x, 1.42, z, { s: [0.1, 0.45, 0.1] });
      pz.pon(caja, '#ffcf6a', x, 1.72, z, { s: [0.26, 0.3, 0.26], sombra: 1 });
      pz.pon(cono, '#4a3a30', x, 1.96, z, { s: [0.26, 0.2, 0.26] });
      this.faroles.push([x, 1.72, z]);
    }
    this.g.add(pz.malla(this.mat));
  }

  arbol(pz, x, z, s) {
    const r = this.rnd, P = this.pal, tr = [0, r() * 6, 0];
    if (P.deco === 'pinos') {
      pz.pon(cil(0.13, 0.18, 0.8, 6), '#6d4a30', x, 0.4 * s, z, { s });
      for (let i = 0; i < 3; i++) {
        const w = 1.05 - i * 0.26, y = 0.95 + i * 0.68;
        pz.pon(cono, '#3f7a6a', x, y * s, z, { s: [w * s, 1.05 * s, w * s], r: tr, base: '#2c5a55' });
        pz.pon(cono, '#ffffff', x, (y + 0.27) * s, z, { s: [w * 0.56 * s, 0.56 * s, w * 0.56 * s], r: tr, base: '#d6e6f4' });
      }
    } else if (P.deco === 'cactus') {
      if (r() < 0.45) { // piedra colorada
        const k = 0.5 + r() * 1.1;
        pz.pon(bolaS, '#c4744a', x, k * 0.4 * s, z, { s: [k * 1.2 * s, k * s, k * s], r: tr, base: '#8a4a2c' });
        return;
      }
      const v = r() < 0.5 ? '#5f9a4a' : '#4f8a52';
      pz.pon(cil(0.24, 0.28, 2.1, 8), v, x, 1.05 * s, z, { s, base: '#3d6b3a' });
      pz.pon(bola, v, x, 2.1 * s, z, { s: 0.24 * s, sombra: 1 });
      for (const [l, h] of [[-1, 0.9], [1, 1.25]]) {
        pz.pon(cil(0.13, 0.13, 0.5, 7), v, x + l * 0.42 * s, h * s, z, { s, r: [0, 0, Math.PI / 2] });
        pz.pon(cil(0.13, 0.13, 0.7, 7), v, x + l * 0.64 * s, (h + 0.32) * s, z, { s });
        pz.pon(bola, v, x + l * 0.64 * s, (h + 0.67) * s, z, { s: 0.13 * s, sombra: 1 });
      }
      if (r() < 0.5) pz.pon(bolaS, '#ff6b8b', x, 2.36 * s, z, { s: 0.12 * s });
    } else {
      const v = ['#58a63c', '#4a9638', '#6cb548', '#3f8a3a'][(r() * 4) | 0];
      pz.pon(cil(0.13, 0.22, 1.3, 7), '#8a5f3a', x, 0.65 * s, z, { s, base: '#5c3d24' });
      for (const [ox, oy, oz, k] of [[0, 1.75, 0, 0.9], [0.55, 1.45, 0.2, 0.62], [-0.5, 1.5, -0.25, 0.66], [0.05, 2.35, -0.1, 0.6]]) {
        pz.pon(bola, v, x + ox * s, oy * s, z + oz * s, { s: [k * s, k * 0.88 * s, k * s], r: tr, base: '#2c6b2c', var: 0.12 });
      }
    }
  }

  // Casilla de la villa: ladrillo hueco o chapa, techo de chapa, tanque de agua
  casilla(pz, lad, x, z, giro) {
    const r = this.rnd, w = 2 + r() * 1.2, h = 1.7 + r() * 1.5, d = 1.8 + r() * 0.8;
    const cs = Math.cos(giro), sn = Math.sin(giro);
    const en = (lx, ly, lz) => [x + lx * cs + lz * sn, ly, z - lx * sn + lz * cs];
    const R = [0, giro, 0];
    const pon = (B, g, col, lx, ly, lz, s, o = {}) => { const [a, b, c] = en(lx, ly, lz); B.pon(g, col, a, b, c, { s, r: R, ...o }); };
    if (r() < 0.6) pon(lad, caja, r() < 0.7 ? '#d9764a' : '#b9b4a8', 0, h / 2, 0, [w, h, d], { uv: [w * 1.1, h * 1.1], sombra: 0.65 });
    else {
      const col = ['#7f93a8', '#5f8a8a', '#a86a4a', '#6d9a6a', '#c9a04a'][(r() * 5) | 0];
      pon(pz, caja, col, 0, h / 2, 0, [w, h, d], { sombra: 0.6 });
      for (let i = -w / 2 + 0.15; i < w / 2; i += 0.26) pon(pz, caja, col, i, h / 2, d / 2 + 0.015, [0.08, h, 0.04], { sombra: 0.55, var: 0.1 });
    }
    pon(pz, caja, '#5a3a26', -w * 0.24, 0.62, d / 2 + 0.03, [0.62, 1.24, 0.06]);
    pon(pz, caja, r() < 0.45 ? '#ffd86a' : '#2b3040', w * 0.22, h * 0.58, d / 2 + 0.03, [0.62, 0.5, 0.06], { sombra: 1 });
    const inc = 0.1 + r() * 0.06;
    for (let i = 0, n = 7; i < n; i++) {
      const [a, b, c] = en((i / (n - 1) - 0.5) * (w + 0.35), h + 0.12, 0);
      pz.pon(caja, i % 2 ? '#9aa4ae' : '#828d98', a, b, c, { s: [(w + 0.4) / n + 0.02, 0.07 + (i % 2) * 0.03, d + 0.7], r: [inc, giro, 0], var: 0.15 });
    }
    if (r() < 0.55) { pon(pz, cil(0.36, 0.36, 0.7, 10), '#24242a', w * 0.22, h + 0.55, -0.2, 1); }
    if (r() < 0.5) pon(pz, new TorusGeometry(0.2, 0.09, 6, 10), '#26262c', -w * 0.25, h + 0.26, 0.3, 1, { r: [Math.PI / 2, 0, 0] });
  }

  afuera() {
    const r = this.rnd, P = this.pal, pz = new Piezas(), lad = new Piezas(true);
    const villa = P.deco === 'villa';
    if (villa) {
      // hileras de casillas pegadas al borde, mirando para adentro
      for (const l of [-1, 1]) {
        for (let z = -20; z < 21; z += 3.1 + r() * 0.5) { if (Math.abs(z) < 2.4) continue; this.casilla(pz, lad, l * (12.4 + r() * 0.8), z, l * -Math.PI / 2); }
        for (let z = -24; z < 25; z += 3.4) { if (Math.abs(z) < 2.6) continue; this.casilla(pz, lad, l * (16.6 + r() * 1.5), z + r(), l * -Math.PI / 2 + (r() - 0.5) * 0.3); }
        for (let x = -12; x < 13; x += 3.2 + r() * 0.5) this.casilla(pz, lad, x, l * (20 + r() * 0.8), l > 0 ? Math.PI : 0);
        for (let x = -15; x < 16; x += 3.5) this.casilla(pz, lad, x + r(), l * (24.5 + r()), (l > 0 ? Math.PI : 0) + (r() - 0.5) * 0.3);
      }
      // postes con cables enganchados
      for (const l of [-1, 1]) {
        const x = l * 10.4, zs = [-15, -8, 3.2, 10, 17];
        for (const z of zs) { pz.pon(cil(0.07, 0.1, 4.6, 6), '#6b5540', x, 2.3, z); pz.pon(caja, '#6b5540', x, 4.3, z, { s: [0.9, 0.09, 0.09] }); }
        for (let i = 0; i < zs.length - 1; i++) for (const o of [-0.35, 0.35]) for (let k = 0; k < 6; k++) {
          const a = k / 6, b = (k + 1) / 6, f = (t) => 4.3 - Math.sin(t * Math.PI) * 0.6;
          const za = zs[i] + (zs[i + 1] - zs[i]) * a, zb = zs[i] + (zs[i + 1] - zs[i]) * b;
          pz.pon(caja, '#1b1b22', x + o, (f(a) + f(b)) / 2, (za + zb) / 2, { s: [0.025, 0.025, Math.hypot(zb - za, f(b) - f(a)) + 0.02], r: [-Math.atan2(f(b) - f(a), zb - za), 0, 0] });
        }
      }
      // botellas y gomas de verdad tiradas en el barro
      for (let i = 0; i < 70; i++) {
        const x = 0.6 + r() * (W - 1.2), y = 0.6 + r() * (H - 1.2);
        if (y > RIO_A - 0.5 && y < RIO_B + 0.5) continue;
        if ([0, 1].some((e) => posicionesTorres(e).some((p) => Math.hypot(p.x - x, p.y - y) < TORRES[p.tipo].medio + 0.7))) continue;
        const a = r() * TAU, col = ['#2f8a3a', '#7a4218', '#2a6fa0', '#cfe0ea'][(r() * 4) | 0];
        if (r() < 0.86) {
          pz.pon(cil(0.055, 0.06, 0.2, 7), col, wx(x), 0.055, wz(y), { r: [0, a, Math.PI / 2] });
          pz.pon(cil(0.02, 0.045, 0.13, 6), col, wx(x) + Math.cos(a) * 0.15, 0.055, wz(y) - Math.sin(a) * 0.15, { r: [0, a, -Math.PI / 2] });
        } else pz.pon(new TorusGeometry(0.2, 0.085, 6, 12), '#26262c', wx(x), 0.08, wz(y), { r: [Math.PI / 2, 0, 0] });
      }
    } else {
      const n = this.liviano ? 60 : 105;
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, k = 1 + Math.pow(r(), 1.7) * 1.7;
        const x = Math.cos(a) * 13.5 * k, z = Math.sin(a) * 21 * k;
        if (Math.abs(x) < W / 2 + 2 && Math.abs(z) < H / 2 + 2) continue;
        if (Math.abs(z) < 2.1) continue;
        this.arbol(pz, x, z, 0.95 + r() * 0.8);
      }
      for (let i = 0; i < 60; i++) {
        const x = (r() - 0.5) * 46, z = (r() - 0.5) * 60;
        if ((Math.abs(x) < W / 2 + 1 && Math.abs(z) < H / 2 + 1) || Math.abs(z) < 1.6) continue;
        const s = 0.15 + r() * 0.35;
        pz.pon(bolaS, r() < 0.5 ? P.piedra : P.piedraO, x, s * 0.4, z, { s: [s * 1.3, s, s], r: [r(), r() * 6, 0] });
      }
    }
    // cerros del fondo
    const niebla = this.niebla, cerros = new Piezas();
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + r() * 0.2, R = 66 + r() * 16;
      if (Math.abs(Math.sin(a)) < 0.06) continue;
      if (P.deco === 'cactus') {
        // cerros de colores, como los de la Quebrada
        const s = 9 + r() * 12, alto = 11 + r() * 15, gi = r() * 6, capas = ['#b5573a', '#e0a05a', '#9a4a52', '#e8c48a', '#c46f42', '#d98f6a', '#8f5a4a'], n = 6, o = (r() * 7) | 0;
        for (let k = 0; k < n; k++) {
          const a0 = k / n, a1 = (k + 1) / n, R0 = 1 - a0 * 0.72, R1 = 1 - a1 * 0.72, c = '#' + new Color(capas[(k + o) % 7]).lerp(niebla, 0.42).getHexString();
          cerros.pon(new CylinderGeometry(R1, R0, 1, 9), c, Math.cos(a) * R, alto * (a0 + a1) / 2 - 1.5, Math.sin(a) * R, { s: [s, alto / n + 0.05, s * 0.9], r: [0, gi, 0], sombra: 0.9 });
        }
        continue;
      }
      const base = new Color(P.fondo2).lerp(niebla, 0.45 + r() * 0.2), s = 10 + r() * 14, alto = (P.deco === 'arboles' ? 6 : 13) + r() * (P.deco === 'arboles' ? 7 : 15);
      cerros.pon(P.deco === 'arboles' || villa ? bola : new ConeGeometry(1, 1, 6), '#' + base.getHexString(), Math.cos(a) * R, P.deco === 'arboles' || villa ? -1 : alto / 2 - 1.5, Math.sin(a) * R, { s: [s, villa ? alto * 0.4 : alto, s], r: [0, r() * 6, 0], base: '#' + base.clone().lerp(niebla, 0.6).getHexString() });
      if (P.deco === 'pinos') cerros.pon(new ConeGeometry(1, 1, 6), '#ffffff', Math.cos(a) * R, alto * 0.8 - 1.4, Math.sin(a) * R, { s: [s * 0.42, alto * 0.42, s * 0.42], base: '#e3eefa' });
    }
    const mc = cerros.malla(new MeshLambertMaterial({ vertexColors: true, fog: false }), false, false);
    this.g.add(mc);
    this.matCerros = mc.material;
    this.g.add(pz.zonas(this.mat));
    if (lad.p.length) this.g.add(lad.zonas(this.matLad));
  }

  cieloArmar() {
    const C = this.cielo;
    const mat = this.matCielo = new ShaderMaterial({
      uniforms: { a: { value: new Color(C.arriba) }, b: { value: new Color(C.abajo) }, sol: { value: new Color(C.sol) }, noche: this.uNoche, rayo: { value: 0 }, gris: { value: C.gris ? 1 : 0 } },
      vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `uniform vec3 a,b,sol; uniform float noche,rayo,gris; varying vec3 vD;
        float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        void main(){ vec3 d=normalize(vD); float k=pow(clamp(d.y*1.5+.02,0.,1.),.62); vec3 c=mix(b,a,k);
          float s=max(0.,dot(d,normalize(vec3(-.5,.62,-.35))));
          c+=sol*(pow(s,700.)*2.5+pow(s,18.)*.22)*(1.-gris)*(1.-noche);
          if(noche>.01){ vec3 n=mix(vec3(.03,.035,.11),vec3(.005,.008,.04),k); vec2 q=d.xz/max(.12,d.y+.35)*60., g=floor(q); float az=h(g), e=step(.975,az)*smoothstep(.2+.12*az,.05,length(fract(q)-.5))*step(.08,d.y)*(1.-gris);
          c=mix(c,n+e*.8,noche*.92); } c+=rayo*.6;
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,
      side: BackSide, depthWrite: false,
    });
    const m = new Mesh(new SphereGeometry(50, 24, 14), mat);
    m.frustumCulled = false; m.renderOrder = 9; // al final: solo se pinta el cielo que se ve
    this.g.add(m);
    // nubes
    const tn = this.texNube = texNube(), r = this.rnd;
    this.nubes = [];
    const mn = this.matNube = new MeshBasicMaterial({ alphaMap: tn, transparent: true, depthWrite: false, fog: false, color: C.gris ? '#59626e' : '#ffffff', opacity: C.gris ? 0.85 : 0.9 });
    const gn = new PlaneGeometry(1, 0.5);
    for (let i = 0; i < Math.round((this.liviano ? 7 : 10) * C.nubes); i++) {
      const n = new Mesh(gn, mn), s = 22 + r() * 26;
      n.userData = { a: r() * TAU, R: 70 + r() * 20, y: 20 + r() * 26, v: 0.003 + r() * 0.005 };
      n.scale.set(s, s, 1); n.renderOrder = -4;
      this.nubes.push(n); this.g.add(n);
    }
  }

  // pastito y flores: cientos de matitas en una sola malla, que se mueven con el viento
  matas() {
    const P = this.pal, r = this.rnd;
    const cruz = (w, h) => {
      const g = new BufferGeometry(), p = [], u = [], n = [], ix = [];
      for (let k = 0; k < 2; k++) {
        const c = Math.cos(k * Math.PI / 2 + 0.5) * w / 2, s = Math.sin(k * Math.PI / 2 + 0.5) * w / 2, b = k * 4;
        p.push(-c, 0, -s, c, 0, s, c, h, s, -c, h, -s); u.push(0, 0, 1, 0, 1, 1, 0, 1);
        for (let i = 0; i < 4; i++) n.push(0, 1, 0);
        ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(u), 2)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3));
      g.setIndex(ix);
      return g;
    };
    const viento = (m) => {
      m.onBeforeCompile = (s) => {
        s.uniforms.uT = this.uT;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat vt=sin(uT*1.9+instanceMatrix[3].x*1.3+instanceMatrix[3].z)*.09*position.y*3.; transformed.x+=vt; transformed.z+=vt*.5;\n#endif');
      };
      m.customProgramCacheKey = () => 'viento';
      return m;
    };
    const libre = (x, y) => {
      if (y > RIO_A - 0.5 && y < RIO_B + 0.5) return false;
      if (CARRILES.some((c) => Math.abs(x - c) < 1.35) && ((y > 7 && y < RIO_A) || (y > RIO_B && y < H - 7))) return false;
      if ((Math.abs(y - 4.2) < 0.9 || Math.abs(y - (H - 4.2)) < 0.9) && x > 3 && x < 15) return false;
      return ![0, 1].some((e) => posicionesTorres(e).some((p) => Math.abs(p.x - x) < TORRES[p.tipo].medio + 0.5 && Math.abs(p.y - y) < TORRES[p.tipo].medio + 0.5));
    };
    const poblar = (geo, tex, cant, esc, colores, afuera) => {
      const mat = viento(new MeshLambertMaterial({ map: tex, alphaTest: 0.35, alphaToCoverage: true, side: DoubleSide }));
      const im = new InstancedMesh(geo, mat, cant);
      const q = new Quaternion(), e = new Euler(), v = new Vector3(), s = new Vector3(), m = new Matrix4(), c = new Color();
      let i = 0;
      for (let t = 0; t < cant * 6 && i < cant; t++) {
        const fuera = r() < afuera;
        const x = fuera ? (r() < 0.5 ? -1 - r() * 6 : W + 1 + r() * 6) : r() * W, y = r() * H;
        if (!fuera && !libre(x, y)) continue;
        if (fuera && Math.abs(y - MEDIO) < 1.4) continue;
        const k = esc * (0.65 + r() * 0.7);
        m.compose(v.set(wx(x), -0.01, wz(y)), q.setFromEuler(e.set(0, r() * 6, 0)), s.set(k, k, k));
        im.setMatrixAt(i, m);
        im.setColorAt(i, c.set(colores[(r() * colores.length) | 0]));
        i++;
      }
      im.count = i; im.receiveShadow = false; im.frustumCulled = false;
      this.g.add(im);
      return tex;
    };
    this.texs = [];
    const den = this.liviano ? 0.5 : 1;
    this.texs.push(poblar(cruz(0.42, 0.42), texMata(P), Math.round((P.basura ? 110 : 520) * den), 0.8, ['#ffffff', '#e9f5d8', '#d8e8c0'], 0.35));
    if (P.flores.length) this.texs.push(poblar(cruz(0.24, 0.24), texFlor(), Math.round(170 * den), 1, P.flores, 0.3));
  }

  // ---------------------------------------------------------------- torres

  torre(e) {
    const eq = EQUIPOS[e.team], rey = e.tipoTorre === 'rey';
    const g = new Group();
    g.position.set(wx(e.x), 0, wz(e.y));
    if (e.team === 1) g.rotation.y = Math.PI; // el frente (z negativo) mira al río
    const viva = new Group(), pz = new Piezas(), lad = new Piezas(true);
    const banderas = [];
    const mastil = (x, y, z, h) => {
      pz.pon(cil(0.035, 0.045, h, 6), '#6d4a2c', x, y + h / 2, z); pz.pon(bola, ORO, x, y + h + 0.04, z, { s: 0.08, sombra: 1 });
      const geo = new PlaneGeometry(0.85, 0.46, 6, 1); geo.translate(0.425, 0, 0);
      const b = new Mesh(geo, new MeshLambertMaterial({ color: eq.p, side: DoubleSide }));
      b.position.set(x, y + h - 0.28, z); b.userData.fase = banderas.length * 1.7 + e.id;
      banderas.push(b); viva.add(b);
    };
    const est = (x, y, z, w, h, giro) => {
      const m = new Mesh(new PlaneGeometry(w, h), new MeshLambertMaterial({ map: this.texEst[e.team], alphaTest: 0.5, side: DoubleSide }));
      m.position.set(x, y, z); m.rotation.y = giro; viva.add(m);
    };
    const arma = new Group();
    let altoArma, alto;
    if (rey) {
      const L = 2.9, h = 3.3;
      pz.pon(caja, PIEDRA_O, 0, 0.18, 0, { s: [3.6, 0.36, 3.6], base: '#6e6a84' });
      pz.pon(caja, PIEDRA, 0, 0.44, 0, { s: [3.25, 0.2, 3.25] });
      lad.pon(caja, '#c6c2d6', 0, 0.5 + h / 2, 0, { s: [L, h, L], uv: [3, 3.4], base: '#8f8aa6' });
      const yp = 0.5 + h;
      pz.pon(caja, PIEDRA_L, 0, yp + 0.12, 0, { s: [3.5, 0.26, 3.5], base: PIEDRA_O });
      for (const [sx, sz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) for (let i = -2; i <= 2; i++) {
        const o = i * 0.56;
        pz.pon(caja, PIEDRA, sx ? sx * 1.62 : o, yp + 0.47, sz ? sz * 1.62 : o, { s: sx ? [0.24, 0.46, 0.34] : [0.34, 0.46, 0.24], var: 0.1 });
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const x = sx * 1.52, z = sz * 1.52;
        lad.pon(cil(0.4, 0.46, h + 1.3, 10), '#d2cede', x, 0.4 + (h + 1.3) / 2, z, { uv: [1.6, 4.4], base: '#918ca8' });
        pz.pon(cil(0.5, 0.46, 0.2, 10), PIEDRA_L, x, h + 1.75, z);
        pz.pon(cil(0.02, 0.58, 0.95, 10), eq.p, x, h + 2.32, z, { base: eq.o });
        if (sz > 0) mastil(x, h + 2.7, z, 0.8);
      }
      est(-0.98, 2.35, -L / 2 - 0.03, 0.72, 1.3, Math.PI); est(0.98, 2.35, -L / 2 - 0.03, 0.72, 1.3, Math.PI);
      est(0, 2.3, L / 2 + 0.03, 0.95, 1.7, 0); est(-L / 2 - 0.03, 2.3, 0, 0.95, 1.7, -Math.PI / 2); est(L / 2 + 0.03, 2.3, 0, 0.95, 1.7, Math.PI / 2);
      const p = new Mesh(new PlaneGeometry(1.25, 1.56), new MeshLambertMaterial({ map: this.texPorton, alphaTest: 0.5 }));
      p.position.set(0, 1.26, -L / 2 - 0.03); p.rotation.y = Math.PI; viva.add(p);
      // corona sobre el portón
      for (const [x, k] of [[-0.24, 0.3], [0, 0.4], [0.24, 0.3]]) pz.pon(cono, ORO, x, 2.55 + k / 2, -L / 2 - 0.09, { s: [0.12, k, 0.08], sombra: 0.9 });
      pz.pon(caja, '#e0a82a', 0, 2.5, -L / 2 - 0.09, { s: [0.72, 0.14, 0.12] });
      altoArma = yp + 0.62; alto = 5.2;
      const c = new Piezas();
      c.pon(cil(0.5, 0.58, 0.34, 12), '#7a5a3c', 0, -0.2, 0);
      c.pon(cil(0.27, 0.34, 1.45, 12), '#3e4358', 0.42, 0.2, 0, { r: [0, 0, -Math.PI / 2], sombra: 0.8 });
      c.pon(cil(0.35, 0.35, 0.2, 12), '#2c3042', 1.1, 0.2, 0, { r: [0, 0, -Math.PI / 2] });
      c.pon(bola, '#4d536b', -0.32, 0.2, 0, { s: 0.36 });
      c.pon(cil(0.36, 0.36, 0.09, 12), eq.p, 0.05, 0.2, 0, { r: [0, 0, -Math.PI / 2] });
      arma.add(c.malla(this.mat, false));
    } else {
      pz.pon(cil(1.42, 1.5, 0.34, 14), PIEDRA_O, 0, 0.17, 0, { base: '#6e6a84' });
      lad.pon(cil(1.05, 1.24, 2.5, 14), '#c6c2d6', 0, 0.34 + 1.25, 0, { uv: [5, 2.6], base: '#8f8aa6' });
      pz.pon(cil(1.38, 1.08, 0.34, 14), PIEDRA_L, 0, 3.0, 0, { base: PIEDRA_O });
      for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; pz.pon(caja, PIEDRA, Math.cos(a) * 1.22, 3.36, Math.sin(a) * 1.22, { s: [0.26, 0.42, 0.44], r: [0, -a, 0], var: 0.1 }); }
      for (const a of [0.7, 2.44, -0.7, -2.44]) pz.pon(caja, '#2a2140', Math.sin(a) * 1.14, 2.0, Math.cos(a) * 1.14, { s: [0.13, 0.55, 0.12], r: [0, a, 0] });
      est(0, 1.75, -1.22, 0.86, 1.5, Math.PI); est(0, 1.75, 1.22, 0.86, 1.5, 0);
      mastil(0.95, 3.2, 0.6, 1.5);
      altoArma = 3.5; alto = 3.9;
      const c = new Piezas();
      c.pon(cil(0.12, 0.22, 0.4, 8), '#7a5a3c', 0, -0.18, 0);
      c.pon(caja, '#8a6a48', 0.1, 0.08, 0, { s: [1.25, 0.14, 0.17] });
      for (const l of [-1, 1]) c.pon(caja, '#b38b5c', 0.36, 0.1, l * 0.38, { s: [0.11, 0.1, 0.82], r: [0, l * 0.38, 0] });
      c.pon(caja, '#d9c49a', 0.42, 0.19, 0, { s: [0.9, 0.05, 0.05] }); c.pon(cono, '#e6edf7', 0.92, 0.19, 0, { s: [0.07, 0.2, 0.07], r: [0, 0, -Math.PI / 2] });
      c.pon(bola, eq.p, -0.3, 0.16, 0, { s: 0.14 });
      arma.add(c.malla(this.mat, false));
    }
    arma.position.y = altoArma;
    viva.add(pz.malla(this.mat), lad.malla(this.matLad));
    g.add(viva);
    // el arma gira en coordenadas del mundo: se compensa el giro de la torre
    const ga = new Group(); ga.rotation.y = e.team === 1 ? -Math.PI : 0; ga.add(arma); viva.add(ga);
    const esc = this.escombros(e, rey);
    esc.visible = false; g.add(esc);
    this.g.add(g);
    const o = { g, viva, arma, esc, banderas, alto, altoArma, rey, cayo: false, tGolpe: 0, humo: 0 };
    this.torres.set(e.id, o);
    return o;
  }

  escombros(e, rey) {
    const pz = new Piezas(), r = mulberry32(e.id * 7 + 1), R = rey ? 1.7 : 1.2;
    pz.pon(cil(R, R * 1.1, 0.24, 12), PIEDRA_O, 0, 0.12, 0);
    for (let i = 0; i < (rey ? 34 : 22); i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * R, s = 0.22 + r() * 0.5;
      pz.pon(caja, [PIEDRA, PIEDRA_L, PIEDRA_O][(r() * 3) | 0], Math.cos(a) * d, 0.2 + (R - d) * 0.42 * r() + s * 0.2, Math.sin(a) * d, { s: [s * 1.2, s * 0.8, s], r: [r() * 2, r() * 6, r() * 2] });
    }
    for (let i = 0; i < 5; i++) pz.pon(caja, MADERA, (r() - 0.5) * R * 1.6, 0.5, (r() - 0.5) * R * 1.6, { s: [0.12, 1.1 + r() * 0.7, 0.12], r: [r() * 2 - 1, r() * 6, r() * 2 - 1] });
    pz.pon(caja, EQUIPOS[e.team].p, 0.3, 0.75, -0.2, { s: [0.9, 0.05, 0.6], r: [0.5, 0.8, 0.3] });
    return pz.malla(this.mat);
  }

  paso(t, dt, cam, noche) {
    this.uT.value = t; this.uNoche.value = noche;
    for (const n of this.nubes) {
      const d = n.userData; d.a += d.v * dt;
      n.position.set(cam.position.x + Math.cos(d.a) * d.R, d.y, cam.position.z + Math.sin(d.a) * d.R);
      n.rotation.y = Math.atan2(cam.position.x - n.position.x, cam.position.z - n.position.z);
    }
    this.matNube.opacity = (this.cielo.gris ? 0.85 : 0.9) * (1 - noche * 0.75);
    for (const o of this.torres.values()) {
      if (o.cayo) continue;
      for (const b of o.banderas) {
        const p = b.geometry.attributes.position, f = b.userData.fase;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(t * 6 + f - x * 5) * 0.16 * x); }
        p.needsUpdate = true;
        b.rotation.y = 0.5 + Math.sin(t * 0.5 + f) * 0.4;
      }
    }
  }

  soltar() {
    const vistos = new Set();
    this.g.traverse((o) => {
      if (o.geometry && !vistos.has(o.geometry)) { vistos.add(o.geometry); o.geometry.dispose(); }
      if (o.material && !vistos.has(o.material)) { vistos.add(o.material); if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      if (o.isInstancedMesh) o.dispose();
    });
    if (this.horno) { this.horno.sombra.dispose(); this.horno.hoja.geometry.dispose(); } this.rtSuelo.dispose(); this.rtFuera.dispose(); this.texDet.dispose(); this.ladrillo.dispose(); this.texPorton.dispose(); for (const t of this.texEst) t.dispose();
  }
}
