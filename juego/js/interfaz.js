// Cómo se sienten los menús: botones que se hunden y rebotan, chispas en cada toque, deslizar entre pestañas
// con el dedo y el portón del fuerte que se cierra y se abre entre pantallas.
import { Chispas } from './escenas.js';

const TAU = Math.PI * 2;
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------------ chispas por arriba de todo

let cv = null, ctx = null, fx = null, corriendo = false, antes = 0;
function lienzo() {
  if (cv) return;
  cv = document.createElement('canvas');
  cv.id = 'toques';
  document.body.appendChild(cv);
  ctx = cv.getContext('2d');
  fx = new Chispas();
}
function andar() {
  if (corriendo) return;
  corriendo = true; antes = performance.now();
  const d = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
  const paso = (t) => {
    const dt = Math.min(0.05, (t - antes) / 1000); antes = t;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, W, H);
    fx.paso(ctx, dt);
    if (fx.ps.length) requestAnimationFrame(paso);
    else { corriendo = false; ctx.clearRect(0, 0, W, H); }
  };
  requestAnimationFrame(paso);
}

// Ráfaga de festejo en un punto de la pantalla
export function chispear(x, y, { n = 14, colores = ['#fff6c8', '#ffd23f', '#ffffff'], vel = 260, tam = 5, tipo = 'estrella', anillo = 60, g = 0, vida = 0.55 } = {}) {
  if (quieto()) return;
  lienzo();
  if (anillo) fx.add({ x, y, tam: anillo, vida: 0.32, color: colores[1] || colores[0], tipo: 'anillo' });
  if (n) fx.rafaga(x, y, n, { vel, vida, tam, colores, tipo, arr: 3.2, g });
  andar();
}
export const centroDe = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

// ------------------------------------------------------------------ botones

const TOCABLES = 'button, .carta[data-id], summary';
const COLOR = [
  ['.btn-amarillo, .btn-batalla, .m-premio, .dia.hoy', ['#fff6c8', '#ffd23f', '#ffffff']],
  ['.btn-verde, .of-boton, .of-precio', ['#e0ffd8', '#7fe07a', '#ffffff']],
  ['.btn-rojo, .modal-cerrar', ['#ffe0e0', '#ff7a84', '#ffffff']],
  ['.modo', ['#ffffff', '#ffd0f5', '#cfe0ff']],
];

export function armarToques({ vibrar, enMenu }) {
  let ap = null, desde = 0;
  const soltar = () => {
    if (!ap) return;
    const el = ap; ap = null;
    // un toque cortito igual tiene que verse hundido
    setTimeout(() => el.classList.remove('apretado'), Math.max(0, 85 - (performance.now() - desde)));
  };
  document.addEventListener('pointerdown', (e) => {
    if (!enMenu()) return;
    const b = e.target.closest?.(TOCABLES);
    if (!b || b.disabled) return;
    soltar();
    ap = b; desde = performance.now();
    b.classList.add('apretado');
  }, { passive: true });
  for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, soltar, { passive: true });
  document.addEventListener('scroll', soltar, { capture: true, passive: true });
  document.addEventListener('click', (e) => {
    if (!enMenu()) return;
    const b = e.target.closest?.(TOCABLES);
    if (!b || b.disabled) return;
    vibrar('toque');
    const [cx, cy] = e.clientX || e.clientY ? [e.clientX, e.clientY] : centroDe(b);
    const c = COLOR.find(([s]) => b.matches(s));
    if (c) chispear(cx, cy, { n: 9, colores: c[1], vel: 210, tam: 4, anillo: 46 });
  }, { capture: true });
}

// ------------------------------------------------------------------ pestañas que se deslizan

const CURVA = 'cubic-bezier(.22,.9,.28,1)';

export class Paginador {
  // ids en orden; pintar(id) arma el contenido; alIr(id) avisa que se cambió deslizando
  constructor({ cont, nav, ids, pintar, alIr }) {
    Object.assign(this, { cont, nav, ids, pintar, alIr });
    this.i = -1; this.anims = [];
    this.pags = ids.map((id) => document.getElementById(id));
    this.botones = ids.map((id) => nav.querySelector(`[data-pag="${id}"]`));
    this.arrastrar();
  }

  ancho() { return Math.min(this.cont.clientWidth, this.pags[0].clientWidth || 1e9) || this.cont.clientWidth; }

  // Pasa a la página k. dx: de dónde venía el dedo (0 si fue un toque)
  ir(k, dx = 0) {
    const previa = this.i;
    this.terminar();
    this.i = k;
    this.nav.style.setProperty('--i', k);
    this.nav.classList.remove('arrastra');
    this.botones.forEach((b, j) => b.classList.toggle('activo', j === k));
    this.pags.forEach((p, j) => p.classList.toggle('oculto', j !== k && j !== previa));
    const va = this.pags[k];
    if (previa === k) {
      if (dx) this.mover(va, dx, 0, 260);
      return;
    }
    va.style.transform = '';
    if (!dx) va.scrollTop = 0;
    if (previa < 0) return;
    const viene = this.pags[previa], W = this.cont.clientWidth, s = k > previa ? 1 : -1;
    if (quieto()) { viene.classList.add('oculto'); return; }
    viene.classList.add('se-va-pag');
    const dur = dx ? 260 : 340;
    this.mover(viene, dx, -s * W, dur, () => { viene.classList.add('oculto'); viene.classList.remove('se-va-pag'); });
    this.mover(va, dx + s * W, 0, dur);
  }

  mover(el, de, a, dur, fin) {
    el.style.transform = '';
    const an = el.animate([{ transform: `translateX(${de}px)` }, { transform: `translateX(${a}px)` }], { duration: dur, easing: CURVA });
    let hecho = false;
    const listo = () => { if (hecho) return; hecho = true; el.style.transform = ''; if (fin) fin(); };
    an.onfinish = listo;
    this.anims.push({ an, listo });
  }

  terminar() { for (const { an, listo } of this.anims) { an.cancel(); listo(); } this.anims = []; }

  arrastrar() {
    let t0 = null, eje = '', dx = 0, vecina = -1, hist = [];
    const c = this.cont;
    c.addEventListener('touchstart', (e) => {
      eje = ''; dx = 0; vecina = -1;
      t0 = e.touches.length === 1 && !e.target.closest('.modos, input, .sin-desliz') ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
      hist = [];
    }, { passive: true });
    c.addEventListener('touchmove', (e) => {
      if (!t0 || eje === 'y') return;
      const t = e.touches[0], mx = t.clientX - t0.x, my = t.clientY - t0.y;
      if (!eje) {
        if (Math.abs(my) > 9 && Math.abs(my) >= Math.abs(mx)) { eje = 'y'; return; }
        if (Math.abs(mx) < 12 || Math.abs(mx) < Math.abs(my) * 1.5) return;
        if (document.querySelector('.carta.flotante:not(.oculto)')) { eje = 'y'; return; } // está moviendo una carta al mazo
        eje = 'x'; t0.x = t.clientX; this.terminar(); this.nav.classList.add('arrastra');
        c.classList.add('deslizando');
        return;
      }
      if (e.cancelable) e.preventDefault();
      dx = t.clientX - t0.x;
      hist.push([e.timeStamp, t.clientX]); if (hist.length > 5) hist.shift();
      const v = this.i + (dx < 0 ? 1 : -1), W = c.clientWidth;
      if (v !== vecina) {
        if (vecina >= 0 && vecina < this.pags.length) this.pags[vecina].classList.add('oculto');
        vecina = v;
        if (this.pags[v]) { this.pintar(this.ids[v]); this.pags[v].scrollTop = 0; this.pags[v].classList.remove('oculto'); }
      }
      if (!this.pags[v]) dx *= 0.28; // punta de la fila: tira pero no pasa
      this.pags[this.i].style.transform = `translateX(${dx}px)`;
      if (this.pags[v]) this.pags[v].style.transform = `translateX(${dx + (dx < 0 ? W : -W)}px)`;
      this.nav.style.setProperty('--i', this.i - dx / W);
    }, { passive: false });
    const fin = (e) => {
      if (eje !== 'x') { t0 = null; return; }
      t0 = null; eje = '';
      c.classList.remove('deslizando');
      const W = c.clientWidth, a = hist[0], b = hist[hist.length - 1];
      const vel = a && b && b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0;
      const pasa = e.type !== 'touchcancel' && this.pags[vecina] && (Math.abs(dx) > W * 0.3 || (Math.abs(vel) > 0.35 && Math.sign(vel) === Math.sign(dx)));
      // que el dedo que se levanta no cuente como un toque
      const comer = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', comer, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', comer, { capture: true }), 60);
      if (pasa) { const k = vecina; this.ir(k, dx); this.alIr(this.ids[k]); }
      else {
        const v = this.pags[vecina], de = dx, s = dx < 0 ? 1 : -1;
        this.ir(this.i, dx);
        if (v) { v.classList.remove('oculto'); this.mover(v, de + s * W, s * W, 260, () => v.classList.add('oculto')); }
      }
    };
    c.addEventListener('touchend', fin, { passive: true });
    c.addEventListener('touchcancel', fin, { passive: true });
  }
}

// ------------------------------------------------------------------ el portón del fuerte

function pintarHoja(c, w, h, izq) {
  const x = c.getContext('2d');
  const n = Math.max(3, Math.round(w / 62)), a = w / n;
  for (let i = 0; i < n; i++) {
    const g = x.createLinearGradient(i * a, 0, (i + 1) * a, 0), k = (i * 37 + (izq ? 0 : 19)) % 14;
    g.addColorStop(0, `rgb(${98 + k},${58 + k * 0.6},${32 + k * 0.4})`); g.addColorStop(0.12, `rgb(${140 + k},${86 + k * 0.7},${48 + k * 0.4})`); g.addColorStop(1, `rgb(${112 + k},${66 + k * 0.6},${36 + k * 0.4})`);
    x.fillStyle = g; x.fillRect(i * a, 0, a, h);
    x.fillStyle = 'rgba(20,8,10,.75)'; x.fillRect((i + 1) * a - 3, 0, 3, h);
    // vetas
    x.strokeStyle = 'rgba(50,24,14,.35)'; x.lineWidth = 1.6;
    for (let v = 0; v < 4; v++) {
      const vx = i * a + a * (0.2 + v * 0.19);
      x.beginPath(); x.moveTo(vx, 0);
      for (let y = 0; y <= h; y += 60) x.quadraticCurveTo(vx + Math.sin(y * 0.03 + i * 2 + v) * 7, y + 30, vx + Math.sin(y * 0.02 + v * 3) * 4, y + 60);
      x.stroke();
    }
  }
  // herrajes
  for (const y of [h * 0.13, h * 0.5, h * 0.87]) {
    const alto = 50, g = x.createLinearGradient(0, y - alto / 2, 0, y + alto / 2);
    g.addColorStop(0, '#8f9ab8'); g.addColorStop(0.18, '#5d6788'); g.addColorStop(1, '#2c3350');
    x.fillStyle = '#120c22'; x.fillRect(0, y - alto / 2 - 4, w, alto + 8);
    x.fillStyle = g; x.fillRect(0, y - alto / 2, w, alto);
    x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(0, y - alto / 2, w, 4);
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * a;
      x.fillStyle = '#120c22'; x.beginPath(); x.arc(cx, y, 10, 0, TAU); x.fill();
      const r = x.createRadialGradient(cx - 3, y - 4, 1, cx, y, 9);
      r.addColorStop(0, '#fff3c0'); r.addColorStop(0.5, '#e3a93a'); r.addColorStop(1, '#8a5310');
      x.fillStyle = r; x.beginPath(); x.arc(cx, y, 8, 0, TAU); x.fill();
    }
  }
  // sombra del borde y canto del medio
  const s = x.createLinearGradient(izq ? w : 0, 0, izq ? w - 40 : 40, 0);
  s.addColorStop(0, 'rgba(10,4,16,.6)'); s.addColorStop(1, 'rgba(10,4,16,0)');
  x.fillStyle = s; x.fillRect(0, 0, w, h);
  x.fillStyle = '#120c22'; x.fillRect(izq ? w - 5 : 0, 0, 5, h);
}

function pintarEmblema(c, s) {
  const x = c.getContext('2d'), m = s / 2;
  x.fillStyle = '#120c22'; x.beginPath(); x.arc(m, m, m * 0.98, 0, TAU); x.fill();
  let g = x.createLinearGradient(0, 0, 0, s); g.addColorStop(0, '#ffeaa0'); g.addColorStop(0.5, '#f0a820'); g.addColorStop(1, '#8a4f0c');
  x.fillStyle = g; x.beginPath(); x.arc(m, m, m * 0.9, 0, TAU); x.fill();
  g = x.createRadialGradient(m, m * 0.7, 4, m, m, m * 0.74); g.addColorStop(0, '#4a63d8'); g.addColorStop(1, '#1a2060');
  x.fillStyle = '#120c22'; x.beginPath(); x.arc(m, m, m * 0.77, 0, TAU); x.fill();
  x.fillStyle = g; x.beginPath(); x.arc(m, m, m * 0.7, 0, TAU); x.fill();
  // torre dorada
  const k = s / 100;
  x.save(); x.translate(m, m + 3 * k); x.scale(k, k);
  x.fillStyle = '#ffd34d'; x.strokeStyle = '#120c22'; x.lineWidth = 4; x.lineJoin = 'round';
  x.beginPath();
  [[-21, -24], [-11, -24], [-11, -16], [-5, -16], [-5, -24], [5, -24], [5, -16], [11, -16], [11, -24], [21, -24], [21, -6], [15, -2], [18, 24], [-18, 24], [-15, -2], [-21, -6]].forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
  x.closePath(); x.stroke(); x.fill();
  x.fillStyle = '#fff0b0'; x.fillRect(-17, -4, 9, 24);
  x.fillStyle = '#120c22'; x.beginPath(); x.arc(0, 11, 6, Math.PI, 0); x.lineTo(6, 24); x.lineTo(-6, 24); x.closePath(); x.fill();
  x.restore();
}

let porton = null, cerrando = false;
// Cierra el portón, corre fn con la pantalla tapada y lo vuelve a abrir
export async function cortina(fn, { sonido = null, alCerrar = null } = {}) {
  if (cerrando) { fn(); return; }
  if (quieto()) { fn(); return; }
  cerrando = true;
  const W = innerWidth, H = innerHeight, w = Math.ceil(W / 2), clave = `${W}x${H}`;
  if (!porton || porton.clave !== clave) {
    porton?.el.remove();
    const el = document.createElement('div');
    el.id = 'porton';
    const hojas = [true, false].map((izq) => { const c = document.createElement('canvas'); c.width = w; c.height = H; c.className = izq ? 'izq' : 'der'; pintarHoja(c, w, H, izq); el.appendChild(c); return c; });
    const em = document.createElement('canvas'); em.width = em.height = 300; em.className = 'emblema'; pintarEmblema(em, 300); el.appendChild(em);
    document.body.appendChild(el);
    porton = { el, hojas, em, clave };
  }
  const { el, hojas, em } = porton;
  el.style.display = 'block';
  const op = { duration: 270, easing: 'cubic-bezier(.55,.05,.85,.5)', fill: 'forwards' };
  try {
    sonido?.play('porton-va');
    em.style.opacity = 0;
    const a = hojas.map((h, i) => h.animate([{ transform: `translateX(${i ? 101 : -101}%)` }, { transform: 'none' }], op));
    await Promise.race([a[1].finished, new Promise((r) => setTimeout(r, 420))]);
    sonido?.play('porton');
    alCerrar?.();
    chispear(W / 2, H / 2, { n: 26, vel: 520, tam: 5, anillo: 190, colores: ['#ffe9a8', '#ffb43a', '#ffffff'] });
    el.animate([{ transform: 'none' }, { transform: 'translateX(7px)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(2px)' }, { transform: 'none' }], { duration: 230 });
    em.style.opacity = 1;
    em.animate([{ transform: 'translate(-50%,-50%) scale(1.9)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(.94)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: 230, easing: 'ease-out' });
    fn();
    await new Promise((r) => setTimeout(r, 330));
    sonido?.play('porton-va');
    em.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.5) rotate(90deg)', opacity: 0 }], { duration: 220, fill: 'forwards', easing: 'ease-in' }).finished.then((x) => { em.style.opacity = 0; x.cancel(); }).catch(() => {});
    const b = hojas.map((h, i) => h.animate([{ transform: 'none' }, { transform: `translateX(${i ? 102 : -102}%)` }], { duration: 430, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' }));
    await Promise.race([b[1].finished, new Promise((r) => setTimeout(r, 650))]);
    for (const x of [...a, ...b]) x.cancel();
  } finally {
    el.style.display = 'none';
    cerrando = false;
  }
}

// Un número que cambia contando (el oro de arriba, por ejemplo)
export function contarA(el, hasta, ms = 550) {
  const de = +el.dataset.v || 0;
  el.dataset.v = hasta;
  if (!el.dataset.puesto || de === hasta || quieto()) { el.dataset.puesto = 1; el.textContent = hasta; return; }
  const t0 = performance.now(), turno = (el._turno = (el._turno || 0) + 1);
  const paso = (t) => {
    if (el._turno !== turno) return;
    const p = Math.min(1, Math.max(0, (t - t0) / ms));
    el.textContent = Math.round(de + (hasta - de) * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}
