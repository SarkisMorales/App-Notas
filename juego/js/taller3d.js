// Taller 3D: con qué se arman los personajes y las armas del modo Primera persona.
// Cada personaje es UNA sola malla hecha con piezas de colores; cada pieza va pegada a un hueso y los huesos se mueven
// en la placa de video. Así cada personaje cuesta dos dibujos (el cuerpo y su contorno negro) aunque tenga 80 piezas.

import { BufferGeometry, BufferAttribute, SphereGeometry, BoxGeometry, CylinderGeometry, TorusGeometry, Matrix4, Euler, Quaternion, Vector3, Color, ShaderMaterial, BackSide, FrontSide, Mesh, Group } from './vendor/tres.min.js';

const TAU = Math.PI * 2;
const M = new Matrix4(), E = new Euler(), Q = new Quaternion(), P = new Vector3(), S = new Vector3(), CA = new Color(), CB = new Color();
const EQ = { EQ: 1, EQL: 2, EQO: 3 }; // colores del equipo: normal, claro, oscuro

// Con cuánto detalle se arman las piezas: 1 de cerca, menos para los que se ven de lejos (ahí no se nota y la placa trabaja mucho menos)
let detalle = 1;
export function conDetalle(k, hacer) { detalle = k; try { return hacer(); } finally { detalle = 1; } }
const lados = (n, min) => (detalle < 1 ? Math.min(n, Math.max(min, Math.round(n * detalle))) : n);

let esferas = {};
const esfera = (n) => esferas[n] || (esferas[n] = new SphereGeometry(1, n, Math.round(n * 0.7)));

// Caja con los bordes redondeados
function cajaRedonda(w, h, d, r) {
  if (detalle < 1) return new BoxGeometry(w, h, d);
  r = Math.min(r, w / 2, h / 2, d / 2);
  const g = new BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal;
  const L = [w / 2, h / 2, d / 2], v = [0, 0, 0], c = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    v[0] = p.getX(i); v[1] = p.getY(i); v[2] = p.getZ(i);
    let q = 0;
    for (let k = 0; k < 3; k++) { const s = Math.sign(v[k]), borde = Math.abs(v[k]) > 0.3; c[k] = s * (L[k] - r); v[k] = borde ? s * r : 0; q += v[k] * v[k]; }
    q = Math.sqrt(q) || 1;
    p.setXYZ(i, c[0] + (v[0] / q) * r, c[1] + (v[1] / q) * r, c[2] + (v[2] / q) * r); n.setXYZ(i, v[0] / q, v[1] / q, v[2] / q);
  }
  return g;
}

// Perfil girado (sombreros, polleras, campanas): lista de [radio, altura] de abajo hacia arriba
function torneado(perfil, n = 14) {
  const p = [], no = [], ix = [], m = perfil.length;
  for (let j = 0; j < m; j++) {
    const [r, y] = perfil[j], a = perfil[Math.max(0, j - 1)], b = perfil[Math.min(m - 1, j + 1)];
    let nr = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
    for (let i = 0; i <= n; i++) { const t = (i / n) * TAU, c = Math.sin(t), s = Math.cos(t); p.push(c * r, y, s * r); no.push(c * nr, ny, s * nr); }
  }
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  return armar(p, no, ix);
}

// Tubo que pasa por varios puntos y se afina (colas, víboras, mangueras)
function tubo(pts, r0, r1, n = 8, sub = 3) {
  const cur = [];
  const q = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < sub; s++) {
    const t = s / sub, a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2);
    cur.push([0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
  }
  cur.push(pts[pts.length - 1]);
  const p = [], no = [], ix = [], m = cur.length, f = new Vector3(), u = new Vector3(), w = new Vector3();
  const anillo = (c, dir, r, cap) => {
    f.set(...dir).normalize(); u.set(0, 1, 0); if (Math.abs(f.y) > 0.9) u.set(1, 0, 0);
    w.crossVectors(f, u).normalize(); u.crossVectors(w, f);
    for (let i = 0; i <= n; i++) { const t = (i / n) * TAU, x = Math.cos(t), y = Math.sin(t); const nx = w.x * x + u.x * y, ny = w.y * x + u.y * y, nz = w.z * x + u.z * y; p.push(c[0] + nx * r, c[1] + ny * r, c[2] + nz * r); no.push(cap ? f.x * cap : nx, cap ? f.y * cap : ny, cap ? f.z * cap : nz); }
  };
  for (let j = 0; j < m; j++) {
    const a = cur[Math.max(0, j - 1)], b = cur[Math.min(m - 1, j + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], r = typeof r0 === 'function' ? r0(j / (m - 1)) : r0 + (r1 - r0) * (j / (m - 1));
    if (j === 0) anillo(cur[j], d, 0.0001, -1);
    anillo(cur[j], d, Math.max(0.0001, r));
    if (j === m - 1) anillo(cur[j], d, 0.0001, 1);
  }
  const N = m + 2;
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  return armar(p, no, ix);
}

// Figura plana con grosor (alas, hojas de espada, capas). Los puntos van en x, y y dan la vuelta.
function placa(pts, g) {
  const n = pts.length / 2, p = [], no = [], ix = [];
  let ar = 0, cx = 0, cy = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; ar += pts[i * 2] * pts[j * 2 + 1] - pts[j * 2] * pts[i * 2 + 1]; cx += pts[i * 2]; cy += pts[i * 2 + 1]; }
  if (ar < 0) { const r = []; for (let i = n - 1; i >= 0; i--) r.push(pts[i * 2], pts[i * 2 + 1]); pts = r; }
  cx /= n; cy /= n;
  for (const z of [g / 2, -g / 2]) {
    const b = p.length / 3, s = Math.sign(z);
    p.push(cx, cy, z); no.push(0, 0, s);
    for (let i = 0; i < n; i++) { p.push(pts[i * 2], pts[i * 2 + 1], z); no.push(0, 0, s); }
    for (let i = 0; i < n; i++) { const a = b + 1 + i, c = b + 1 + ((i + 1) % n); if (s > 0) ix.push(b, a, c); else ix.push(b, c, a); }
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, x0 = pts[i * 2], y0 = pts[i * 2 + 1], x1 = pts[j * 2], y1 = pts[j * 2 + 1], l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (y1 - y0) / l, ny = -(x1 - x0) / l, b = p.length / 3;
    p.push(x0, y0, g / 2, x1, y1, g / 2, x1, y1, -g / 2, x0, y0, -g / 2); for (let k = 0; k < 4; k++) no.push(nx, ny, 0);
    ix.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  return armar(p, no, ix);
}

function armar(p, n, ix) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setIndex(ix); return g; }

export class Obra {
  constructor() { this.p = []; this.n = []; this.b = []; this.c = []; this.a = []; this.ix = []; this.huesos = []; this.num = {}; }

  // hueso: nombre, de quién cuelga, y por dónde gira
  h(nombre, padre, x, y, z) { this.num[nombre] = this.huesos.length; this.huesos.push({ nombre, padre: padre ? this.num[padre] : -1, x, y, z }); return this; }

  // o: r giro [x,y,z] · em cuánta luz propia · me metal · base color de abajo · par: la misma pieza del otro lado (los huesos ...I pasan a ...D) · plano: facetas
  mete(g, hueso, color, x, y, z, o = {}) {
    const r = o.r || [0, 0, 0], s = o.s || 1;
    if (o.plano) { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); g = q; }
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(r[0], r[1], r[2])), typeof s === 'number' ? S.set(s, s, s) : S.set(s[0], s[1], s[2]));
    const q = g.clone().applyMatrix4(M);
    this.copia(q, hueso, color, o, 1);
    if (o.par) this.copia(q, hueso.endsWith('I') ? hueso.slice(0, -1) + 'D' : hueso, o.par === true ? color : o.par, o, -1);
    return this;
  }
  copia(g, hueso, color, o, lado) {
    const p = g.attributes.position, n = g.attributes.normal, b0 = this.p.length / 3, H = this.num[hueso];
    if (H === undefined) throw new Error('hueso ' + hueso);
    const eq = EQ[color] || 0;
    const lista = Array.isArray(color) ? color : [color, o.base];
    CA.set(eq ? '#ffffff' : lista[0]); CB.set(eq ? '#ffffff' : lista[1] || lista[0]); if (!lista[1]) CB.multiplyScalar(eq ? 0.72 : 0.74);
    let y0 = 1e9, y1 = -1e9; for (let i = 0; i < p.count; i++) { const v = p.getY(i); if (v < y0) y0 = v; if (v > y1) y1 = v; }
    // normales del contorno: el promedio de los vértices que están en el mismo lugar, para que la línea no se abra en las esquinas
    const junta = new Map(), cl = (i) => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`, claves = [];
    for (let i = 0; i < p.count; i++) { const k = cl(i); claves.push(k); let q = junta.get(k); if (!q) junta.set(k, q = [0, 0, 0]); q[0] += n.getX(i); q[1] += n.getY(i); q[2] += n.getZ(i); }
    for (let i = 0; i < p.count; i++) {
      this.p.push(p.getX(i) * lado, p.getY(i), p.getZ(i)); this.n.push(n.getX(i) * lado, n.getY(i), n.getZ(i));
      const q = junta.get(claves[i]), l = Math.hypot(...q) || 1; this.b.push((q[0] / l) * lado, q[1] / l, q[2] / l);
      const k = (p.getY(i) - y0) / (y1 - y0 || 1);
      this.c.push(CB.r + (CA.r - CB.r) * k, CB.g + (CA.g - CB.g) * k, CB.b + (CA.b - CB.b) * k);
      this.a.push(H, o.em || 0, o.me || 0, eq);
    }
    const ix = g.index ? g.index.array : null, m = ix ? ix.length : p.count;
    for (let i = 0; i < m; i += 3) { const a = ix ? ix[i] : i, b = ix ? ix[i + 1] : i + 1, c = ix ? ix[i + 2] : i + 2; if (lado > 0) this.ix.push(b0 + a, b0 + b, b0 + c); else this.ix.push(b0 + a, b0 + c, b0 + b); }
  }

  // elipsoide · caja redondeada · cilindro/cono · aro · torneado · tubo · placa
  e(h, c, x, y, z, rx, ry = rx, rz = rx, o = {}) { return this.mete(esfera(lados(o.n || (Math.max(rx, ry, rz) < 0.07 ? 8 : 14), Math.max(rx, ry, rz) < 0.07 ? 4 : 6)), h, c, x, y, z, { ...o, s: [rx, ry, rz] }); }
  k(h, c, x, y, z, w, al, d, o = {}) { return this.mete(cajaRedonda(w, al, d, o.b ?? Math.min(w, al, d) * 0.3), h, c, x, y, z, o); }
  l(h, c, x, y, z, arriba, abajo, al, o = {}) { return this.mete(new CylinderGeometry(Math.max(0.001, arriba), Math.max(0.001, abajo), al, lados(o.n || 12, 5)), h, c, x, y, z, o); }
  t(h, c, x, y, z, R, r, o = {}) { return this.mete(new TorusGeometry(R, r, lados(7, 4), lados(o.n || 18, 7), o.arco || TAU), h, c, x, y, z, o); }
  g(h, c, x, y, z, perfil, o = {}) { return this.mete(torneado(perfil, lados(o.n || 14, 7)), h, c, x, y, z, o); }
  u(h, c, pts, r0, r1, o = {}) { return this.mete(tubo(pts, r0, r1, lados(o.n || 8, 4), lados(o.sub || 3, 1)), h, c, 0, 0, 0, o); }
  f(h, c, x, y, z, pts, grosor, o = {}) { return this.mete(placa(pts, grosor), h, c, x, y, z, o); }

  geo() {
    const g = new BufferGeometry(), at = (n, v, k) => g.setAttribute(n, new BufferAttribute(new Float32Array(v), k));
    at('position', this.p, 3); at('normal', this.n, 3); at('borde', this.b, 3); at('tono', this.c, 3); at('aux', this.a, 4);
    g.setIndex(this.p.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(this.ix), 1) : new BufferAttribute(new Uint16Array(this.ix), 1));
    return g;
  }
}

// ---------------------------------------------------------------- luz y contorno

const VS = `attribute vec3 borde; attribute vec3 tono; attribute vec4 aux; uniform mat4 hs[NH]; uniform vec3 eq[3]; uniform float linea; uniform float cerca;
varying vec3 vN, vC, vP; varying vec2 vA; varying float vF;
void main(){
  mat4 h=hs[int(aux.x+.5)]; vec4 p=modelMatrix*(h*vec4(position,1.)); mat3 mh=mat3(modelMatrix)*mat3(h);
  vec3 c=tono; if(aux.w>.5) c*=aux.w<1.5?eq[0]:aux.w<2.5?eq[1]:eq[2];
  #ifdef BORDE
    float d=length(cameraPosition-p.xyz); p.xyz+=normalize(mh*borde)*clamp(d*linea,cerca,.045); vC=c;
  #else
    vC=c; vN=normalize(mh*normal);
  #endif
  vA=aux.yz; vP=p.xyz; vec4 mv=viewMatrix*p; vF=-mv.z; gl_Position=projectionMatrix*mv; }`;
const FS = `uniform vec3 tinte,luz,niebla,cielo,piso,sol,dirSol; uniform vec2 fnf; uniform float kT,brillo,opac; varying vec3 vN,vC,vP; varying vec2 vA; varying float vF;
void main(){
  if(opac<.99){ vec2 q=floor(mod(gl_FragCoord.xy,4.)); float b=mod(q.x*7.+q.y*11.+q.x*q.y*3.,16.)/16.; if(b>opac) discard; }
  #ifdef BORDE
    vec3 c=mix(vec3(.018,.009,.028),vC*.16,.45)*luz; c=mix(c,tinte*.3,kT*.6);
  #else
    vec3 N=normalize(vN),V=normalize(cameraPosition-vP); float l=dot(N,dirSol);
    float d=smoothstep(-.12,.22,l)*.72+smoothstep(.38,.72,l)*.28;
    vec3 c=vC*(mix(piso,cielo,N.y*.5+.5)+sol*d)*luz;
    vec3 Hh=normalize(V+dirSol); float e=pow(max(dot(N,Hh),0.),vA.y>.5?42.:18.); c+=(vA.y*.75+.05)*smoothstep(.25,.75,e)*sol*luz;
    float r=pow(1.-max(dot(N,V),0.),3.2); c+=cielo*r*(.22+vA.y*.35)*luz*(.45+vC);
    c=mix(c,vC*1.25,vA.x); c=mix(c,tinte,kT); c+=brillo;
  #endif
  c=mix(c,niebla,clamp((vF-fnf.x)/(fnf.y-fnf.x),0.,1.));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`;

const I = new Matrix4().elements;
export function eqColores(e) { return [new Color(e.p), new Color(e.l), new Color(e.o)]; }

// comun: uniforms compartidos por todos (luz del lugar, niebla): se cambian una vez por cuadro
// (la cantidad de huesos se redondea para que todos compartan los mismos dos o tres programas de la placa)
export function pielDe(comun, eq, huesos, { linea = 0.0034, cerca = 0.009 } = {}) {
  const nh = huesos <= 1 ? 1 : huesos <= 16 ? 16 : 32;
  const hs = new Float32Array(16 * nh); for (let i = 0; i < nh; i++) hs.set(I, i * 16);
  const u = { hs: { value: hs }, eq: { value: eq }, tinte: { value: new Color('#fff') }, kT: { value: 0 }, brillo: { value: 0 }, opac: { value: 1 }, linea: { value: linea }, cerca: { value: cerca }, ...comun };
  const mk = (borde) => new ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, side: borde ? BackSide : FrontSide, defines: borde ? { NH: nh, BORDE: 1 } : { NH: nh } });
  return { u, hs, cuerpo: mk(false), borde: mk(true) };
}

// Un personaje listo para poner en el mundo
export class Muneco {
  constructor(modelo, comun, eq, op) {
    this.mod = modelo;
    this.piel = pielDe(comun, eq, modelo.huesos.length, op);
    this.g = new Group();
    this.a = new Mesh(modelo.geo, this.piel.cuerpo); this.b = new Mesh(modelo.geo, this.piel.borde);
    this.a.frustumCulled = this.b.frustumCulled = false; // los huesos lo mueven: el recorte se hace a mano
    this.g.add(this.a, this.b);
    this.pose = new Pose(modelo);
  }
  // el contorno negro solo de cerca: de lejos no se nota y cuesta el doble
  contorno(si) { if (this.b.visible !== si) this.b.visible = si; }
  // de lejos se usa la versión con menos piezas (mismos huesos y colores)
  lejos(si) { const g = si ? this.mod.lejos : this.mod.geo; if (this.a.geometry !== g) this.a.geometry = this.b.geometry = g; }
  // lleva la pose a la placa de video
  aplicar() { this.pose.calcular(this.piel.hs); this.piel.cuerpo.uniformsNeedUpdate = this.piel.borde.uniformsNeedUpdate = true; }
  soltar() { this.piel.cuerpo.dispose(); this.piel.borde.dispose(); }
}

// Giros de cada hueso en este momento
export class Pose {
  constructor(modelo) { this.m = modelo; const n = modelo.huesos.length; this.r = new Float32Array(n * 3); this.d = new Float32Array(n * 3); this.s = new Float32Array(n * 3); this.mats = Array.from({ length: n }, () => new Matrix4()); this.cero(); }
  cero() { this.r.fill(0); this.d.fill(0); this.s.fill(1); return this; }
  // girar: si el personaje no tiene ese hueso no pasa nada
  g(n, x = 0, y = 0, z = 0) { const i = this.m.num[n]; if (i === undefined) return this; this.r[i * 3] += x; this.r[i * 3 + 1] += y; this.r[i * 3 + 2] += z; return this; }
  mv(n, x = 0, y = 0, z = 0) { const i = this.m.num[n]; if (i === undefined) return this; this.d[i * 3] += x; this.d[i * 3 + 1] += y; this.d[i * 3 + 2] += z; return this; }
  esc(n, x, y = x, z = x) { const i = this.m.num[n]; if (i === undefined) return this; this.s[i * 3] *= x; this.s[i * 3 + 1] *= y; this.s[i * 3 + 2] *= z; return this; }
  calcular(hs) {
    const { huesos } = this.m, { r, d, s, mats } = this;
    for (let i = 0; i < huesos.length; i++) {
      const h = huesos[i], a = mats[i];
      a.compose(P.set(h.x + d[i * 3], h.y + d[i * 3 + 1], h.z + d[i * 3 + 2]), Q.setFromEuler(E.set(r[i * 3], r[i * 3 + 1], r[i * 3 + 2])), S.set(s[i * 3], s[i * 3 + 1], s[i * 3 + 2]));
      a.multiply(M.makeTranslation(-h.x, -h.y, -h.z));
      if (h.padre >= 0) a.premultiply(mats[h.padre]);
      hs.set(a.elements, i * 16);
    }
  }
  // dónde quedó un punto del modelo pegado a un hueso (para saber de dónde sale un tiro)
  punto(n, x, y, z, v) { const i = this.m.num[n] ?? 0; return v.set(x, y, z).applyMatrix4(this.mats[i]); }
}
