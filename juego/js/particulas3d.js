// Modo Primera persona: humo, chispas, fuego y demás bichitos sueltos (un solo objeto en la placa de video).

import { Points, BufferGeometry, BufferAttribute, ShaderMaterial, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, DynamicDrawUsage, Color, Vector2 } from './vendor/tres.min.js';

const N = 900;
const cache = new Map();
const rgb = (h) => { let c = cache.get(h); if (!c) { const k = new Color(h); c = [k.r, k.g, k.b]; cache.set(h, c); } return c; };
const al = (a, b) => a + Math.random() * (b - a);

export class Particulas {
  constructor() {
    const g = this.geo = new BufferGeometry();
    this.pos = new Float32Array(N * 3); this.col = new Float32Array(N * 4); this.tam = new Float32Array(N * 2);
    for (const [n, arr, k] of [['position', this.pos, 3], ['col', this.col, 4], ['tam', this.tam, 2]]) {
      const a = new BufferAttribute(arr, k); a.setUsage(DynamicDrawUsage); g.setAttribute(n, a);
    }
    this.mat = new ShaderMaterial({
      uniforms: { esc: { value: 600 }, niebla: { value: new Color('#fff') }, fnf: { value: new Vector2(20, 80) } },
      vertexShader: `attribute vec4 col; attribute vec2 tam; uniform float esc; varying vec4 vC; varying float vAd; varying float vF;
        void main(){ vC=col; vAd=tam.y; vec4 mv=modelViewMatrix*vec4(position,1.); vF=-mv.z; gl_PointSize=min(tam.x*esc/max(.2,-mv.z),esc*.42); gl_Position=projectionMatrix*mv; if(col.a<=0.) gl_Position=vec4(9.,9.,9.,1.); }`,
      fragmentShader: `uniform vec3 niebla; uniform vec2 fnf; varying vec4 vC; varying float vAd; varying float vF;
        void main(){ vec2 q=gl_PointCoord-.5; float d=length(q)*2.; if(d>1.) discard;
          float a=vC.a*(vAd>.5? pow(1.-d,1.4) : smoothstep(1.,.72,d));
          vec3 c=vC.rgb; if(vAd<.5) c*=1.-.22*smoothstep(-.1,.5,q.y);
          a*=smoothstep(.25,vAd>.5?1.1:2.6,vF);
          float f=clamp((vF-fnf.x)/(fnf.y-fnf.x),0.,1.); c=mix(c,niebla,f*(vAd>.5?0.:1.));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
          gl_FragColor=vec4(gl_FragColor.rgb*a, vAd>.5?a*.15:a); }`,
      transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    });
    this.obj = new Points(g, this.mat);
    this.obj.frustumCulled = false; this.obj.renderOrder = 5;
    this.ps = Array.from({ length: N }, () => ({ v: 0 }));
    this.i = 0;
    this.luego = [];
  }

  // o: grav, adit (brilla), crece (cuánto se agranda), roza (frena), piso (rebota)
  p(x, y, z, vx, vy, vz, vida, tam, color, o = {}) {
    const q = this.ps[this.i]; this.i = (this.i + 1) % N;
    q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.v = vida; q.t = vida; q.s = tam; q.c = rgb(color);
    q.g = o.grav || 0; q.ad = o.adit ? 1 : 0; q.cr = o.crece ?? 0; q.ro = o.roza ?? 0; q.al = o.alfa ?? 1; q.pi = o.piso ? 1 : 0;
  }

  despues(seg, fn) { this.luego.push([seg, fn]); }

  chispas(x, y, z, colores, n = 8, fuerza = 3, vida = 0.45, tam = 0.09) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, e = al(0.1, 1.2), f = fuerza * al(0.4, 1);
      this.p(x, y, z, Math.cos(a) * Math.cos(e) * f, Math.sin(e) * f, Math.sin(a) * Math.cos(e) * f, vida * al(0.6, 1.2), tam * al(0.7, 1.4), colores[(Math.random() * colores.length) | 0], { grav: 7, adit: true });
    }
  }
  polvo(x, z, color = '#efe4cc', n = 10, fuerza = 1.6, tam = 0.5, alfa = 0.55) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + Math.random() * 0.5, f = fuerza * al(0.5, 1);
      this.p(x + Math.cos(a) * 0.2, 0.15, z + Math.sin(a) * 0.2, Math.cos(a) * f, al(0.2, 0.8), Math.sin(a) * f, al(0.4, 0.8), tam * al(0.7, 1.2), color, { roza: 3, crece: 1.2, alfa });
    }
  }
  humo(x, y, z, n = 6, tam = 0.7, color = '#6b6472', alfa = 0.6) {
    for (let i = 0; i < n; i++) this.p(x + al(-0.3, 0.3) * tam, y + al(0, 0.3), z + al(-0.3, 0.3) * tam, al(-0.4, 0.4), al(0.6, 1.5), al(-0.4, 0.4), al(0.7, 1.5), tam * al(0.7, 1.2), color, { roza: 0.8, crece: 1.4, alfa });
  }
  fuego(x, y, z, n = 8, tam = 0.45, fuerza = 1.8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, f = fuerza * al(0.2, 1);
      this.p(x, y, z, Math.cos(a) * f, al(0.4, 1.4) * fuerza * 0.7, Math.sin(a) * f, al(0.25, 0.55), tam * al(0.6, 1.3), Math.random() < 0.45 ? '#ffe27a' : Math.random() < 0.6 ? '#ff9a2e' : '#ff4a1a', { roza: 2.5, adit: true, crece: -0.4 });
    }
  }
  cascotes(x, y, z, colores, n = 12, fuerza = 4, tam = 0.2) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, f = fuerza * al(0.3, 1);
      this.p(x, y, z, Math.cos(a) * f, al(0.5, 1.3) * fuerza, Math.sin(a) * f, al(0.6, 1.1), tam * al(0.6, 1.5), colores[(Math.random() * colores.length) | 0], { grav: 11, piso: true });
    }
  }

  paso(dt, esc, niebla, near, far) {
    for (let i = this.luego.length - 1; i >= 0; i--) { const l = this.luego[i]; l[0] -= dt; if (l[0] <= 0) { this.luego.splice(i, 1); l[1](); } }
    const { pos, col, tam } = this;
    for (let i = 0; i < N; i++) {
      const q = this.ps[i];
      if (q.v <= 0) { col[i * 4 + 3] = 0; continue; }
      q.v -= dt;
      q.vy -= q.g * dt;
      if (q.ro) { const k = Math.max(0, 1 - q.ro * dt); q.vx *= k; q.vy *= k; q.vz *= k; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.pi && q.y < 0.05 && q.vy < 0) { q.y = 0.05; q.vy *= -0.35; q.vx *= 0.6; q.vz *= 0.6; }
      const k = Math.max(0, q.v / q.t);
      pos[i * 3] = q.x; pos[i * 3 + 1] = q.y; pos[i * 3 + 2] = q.z;
      col[i * 4] = q.c[0]; col[i * 4 + 1] = q.c[1]; col[i * 4 + 2] = q.c[2];
      col[i * 4 + 3] = q.al * Math.min(1, k * 2.2);
      tam[i * 2] = q.s * (1 + q.cr * (1 - k)); tam[i * 2 + 1] = q.ad;
    }
    for (const n of ['position', 'col', 'tam']) this.geo.attributes[n].needsUpdate = true;
    this.mat.uniforms.esc.value = esc;
    this.mat.uniforms.niebla.value.copy(niebla);
    this.mat.uniforms.fnf.value.set(near, far);
  }

  limpiar() { for (const q of this.ps) q.v = 0; this.luego.length = 0; }
}
