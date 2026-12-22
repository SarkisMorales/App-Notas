// Modo Primera persona: lo que ves de tu propio personaje (manos, armas, alas, hocicos...). Se dibuja en 2D sobre el mundo.
// Unidades: 390 = ancho de un teléfono parado. El origen es el medio del borde de abajo; para arriba es negativo.

import { EQUIPOS } from './dibujo.js';

const TAU = Math.PI * 2, OL = '#24182f';
let C = null;
const PIEL = ['#ffcd9c', '#e7a36e'], ZOM = ['#9cc47a', '#6f9a52'], PALIDA = ['#dfe6ee', '#a9b6c6'], ROCA = ['#9a95ab', '#6e6a84'];
const METAL = ['#f4f8ff', '#aab6cc'], NEGRO = ['#4d536b', '#23263a'], ORO = ['#ffe27a', '#d8961e'], CUERO = ['#a06a40', '#6b432a'], PALO = ['#b98a58', '#7d5530'];

const gr = (c, x0, y0, x1, y1) => { if (typeof c === 'string') return c; const g = C.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); return g; };
function pinta(c, x0, y0, x1, y1, lw = 5) { C.lineWidth = lw; C.lineJoin = 'round'; C.lineCap = 'round'; if (lw) { C.strokeStyle = OL; C.stroke(); } C.fillStyle = gr(c, x0, y0, x1, y1); C.fill(); }
function rr(x, y, w, h, r, c, lw) { C.beginPath(); C.roundRect(x, y, w, h, r); pinta(c, x, y, x + w, y + h, lw); }
function el(x, y, a, b, c, lw, rot = 0) { C.beginPath(); C.ellipse(x, y, a, b, rot, 0, TAU); pinta(c, x - a * 0.6, y - b, x + a * 0.6, y + b, lw); }
function po(pts, c, lw) { C.beginPath(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < pts.length; i += 2) { C.lineTo(pts[i], pts[i + 1]); x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); } C.closePath(); pinta(c, x0, y0, x1, y1, lw); }
function li(pts, col, w) { C.beginPath(); for (let i = 0; i < pts.length; i += 2) C.lineTo(pts[i], pts[i + 1]); C.strokeStyle = col; C.lineWidth = w; C.lineCap = 'round'; C.lineJoin = 'round'; C.stroke(); }
const brillo = (x, y, a, b, rot = 0, k = 0.4) => { C.fillStyle = `rgba(255,255,255,${k})`; C.beginPath(); C.ellipse(x, y, a, b, rot, 0, TAU); C.fill(); };
function en(x, y, rot, k, fn) { C.save(); C.translate(x, y); C.rotate(rot); C.scale(k, Math.abs(k)); fn(); C.restore(); }
function halo(x, y, r, col) { const g = C.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); C.fillStyle = g; C.fillRect(x - r, y - r, r * 2, r * 2); }

// Antebrazo con manga y puño cerrado (el puño queda en 0,0)
function brazo(piel, manga) {
  po([-19, 14, 19, 14, 34, 190, -34, 190], piel);
  po([-27, 52, 27, 52, 44, 210, -44, 210], manga);
  rr(-30, 44, 60, 19, 8, manga);
}
function puno(piel) {
  rr(-25, -22, 50, 44, 15, piel);
  for (let i = 0; i < 4; i++) rr(-25 + i * 12.6, -25, 12.6, 24, 6, piel, 3.4);
  rr(-31, -5, 34, 15, 7, piel, 3.6);
  brillo(-12, -18, 8, 3, 0, 0.35);
}
function garra(piel, una, n = 4) {
  rr(-29, -20, 58, 52, 20, piel);
  for (let i = 0; i < n; i++) { const x = -21 + (i * 42) / (n - 1), y = -24 - Math.sin((i / (n - 1)) * Math.PI) * 9; el(x, y + 6, 8, 13, piel, 4); po([x - 5.5, y - 3, x + 5.5, y - 3, x + (x > 0 ? -3 : 3), y - 27], una, 3.6); }
}
// mano estirada, como para agarrar
function manoAbierta(piel, una) {
  rr(-22, -14, 44, 44, 16, piel);
  for (let i = 0; i < 4; i++) { const x = -17 + i * 11.4, a = (i - 1.5) * 0.13; en(x, -10, a, 1, () => { rr(-6, -38 + Math.abs(i - 1.4) * 4, 12, 40, 6, piel, 3.8); if (una) rr(-4, -39 + Math.abs(i - 1.4) * 4, 8, 9, 3, una, 2); }); }
  en(-21, 6, -0.95, 1, () => rr(-6, -28, 13, 32, 6, piel, 3.8));
}

const hoja = (largo, ancho, c = METAL) => { po([-ancho, 0, ancho, 0, ancho * 0.92, -largo + ancho * 1.6, 0, -largo, -ancho * 0.92, -largo + ancho * 1.6], c); C.fillStyle = 'rgba(80,90,120,0.35)'; C.fillRect(0, -largo + ancho * 1.7, ancho * 0.75, largo - ancho * 1.8); brillo(-ancho * 0.45, -largo * 0.5, ancho * 0.18, largo * 0.36, 0, 0.7); };

// Golpe de arma blanca: k va de 0 a 1 mientras dura el golpe
const swing = (g) => (g > 0 ? Math.sin(Math.min(1, (1 - g) * 1.25) * Math.PI) : 0);

const F = {
  filo(a, o) {
    const s = swing(a.golpe), lado = a.combo % 2 ? -1 : 1;
    en(94 - s * 125, -62 - s * 70, 0.1 + (-0.35 - 1.15 * s) * (lado > 0 ? 1 : 0.8), 1, () => {
      brazo(o.piel || PIEL, o.manga);
      if (o.tipo === 'espada') { hoja(178, 13); rr(-34, -30, 68, 14, 6, ORO); el(0, 26, 9, 9, ORO); } else if (o.tipo === 'facon') { en(0, -18, 0.05, 1, () => { po([-9, 0, 10, 0, 13, -70, 3, -128, -9, -92], METAL); brillo(-2, -60, 2.4, 40, 0, 0.7); }); rr(-20, -30, 40, 10, 5, ORO); } else if (o.tipo === 'daga') { hoja(92, 9); rr(-18, -28, 36, 9, 4, NEGRO); } else if (o.tipo === 'pala') { rr(-6, -150, 12, 170, 5, PALO); po([-30, -146, 30, -146, 28, -206, 0, -232, -28, -206], ['#c4ccd8', '#7f8a9c']); brillo(-12, -184, 4, 24, 0.1, 0.5); } else if (o.tipo === 'cachiporra') { rr(-10, -128, 20, 146, 10, NEGRO); brillo(-4, -80, 2.6, 36, 0, 0.4); } else if (o.tipo === 'lanza') { rr(-6, -190, 12, 240, 5, PALO); po([-15, -186, 0, -262, 15, -186, 0, -172], METAL); po([-14, -170, 14, -170, 22, -140, 6, -150, -4, -134, -20, -146], a.eq.p, 4); } else if (o.tipo === 'guadana') { rr(-6, -190, 12, 240, 5, PALO); C.beginPath(); C.moveTo(6, -190); C.quadraticCurveTo(-70, -236, -132, -168); C.quadraticCurveTo(-66, -196, 6, -166); C.closePath(); pinta(METAL, -130, -200, 0, -170); }
      puno(o.piel || PIEL);
    });
    if (s > 0.25) { C.strokeStyle = `rgba(255,255,255,${s * 0.5})`; C.lineWidth = 16 * s; C.lineCap = 'round'; C.beginPath(); C.arc(20, -40, 190, -Math.PI * 0.86, -Math.PI * (0.86 - 0.62 * (1 - a.golpe))); C.stroke(); }
    if (o.escudo) en(-118 + a.vai * 5, -34 - s * 6, -0.12, 1, () => { el(0, 0, 72, 88, a.eq.p); C.beginPath(); C.ellipse(0, 0, 54, 68, 0, 0, TAU); C.strokeStyle = ORO[0]; C.lineWidth = 9; C.stroke(); el(0, 0, 18, 18, ORO); brillo(-30, -40, 12, 24, 0.4, 0.3); });
  },
  honda(a, o) {
    const g = a.golpe, car = 1 - g;
    en(84 - g * 26, -78 - g * 60, 0.25 - g * 0.9, 1, () => {
      brazo(o.piel || PIEL, o.manga);
      const an = g > 0.4 ? -1.9 : a.t * 9, x = Math.cos(an) * 26, y = -66 + Math.sin(an) * 12;
      li([0, -12, x - 7, y], '#5a3b22', 5); li([4, -12, x + 7, y], '#5a3b22', 5);
      if (car > 0.45) el(x, y - 4, 15, 14, ['#c9c5d6', '#7d7890']); else el(x, y, 13, 6, CUERO);
      puno(o.piel || PIEL);
    });
  },
  // manos que pegan de a una: puños, garras, manos de zombi
  manos(a, o) {
    const s = swing(a.golpe), der = a.combo % 2 === 0;
    for (const l of [-1, 1]) {
      const q = (l > 0) === der ? s : 0, k = (o.k || 1) * l;
      en(l * (108 - q * 70), -46 - q * 92 - (o.alto || 0) + a.vai * 5 * l, l * (-0.16 - q * 0.35), k, () => {
        brazo(o.piel, o.manga || o.piel);
        if (o.tipo === 'garra') garra(o.piel, o.una || '#f6f2e6', o.dedos);
        else if (o.tipo === 'abierta') manoAbierta(o.piel, o.una);
        else if (o.tipo === 'roca') { po([-42, 22, -46, -20, -20, -46, 22, -44, 46, -16, 40, 24, 8, 38], o.piel); po([-20, -46, 22, -44, 8, -18, -16, -20], ['#d2cede', '#9a95ab'], 3); li([-30, 2, -12, 10, -8, 26], 'rgba(40,30,60,0.5)', 3); } else puno(o.piel);
        if (o.vello) for (let i = 0; i < 6; i++) li([-28 + i * 11, 46 + (i % 2) * 8, -32 + i * 12, 64 + (i % 2) * 8], o.vello, 5);
      });
      if (q > 0.35 && o.tipo === 'garra') { C.strokeStyle = `rgba(255,255,255,${q * 0.6})`; C.lineWidth = 5; for (let i = 0; i < 3; i++) { C.beginPath(); C.moveTo(l * 90 - l * i * 24, -250 + i * 6); C.quadraticCurveTo(l * 20 - l * i * 20, -190, -l * 40 - l * i * 20, -120); C.stroke(); } }
    }
  },
  orbe(a, o) {
    const g = a.golpe, r = 26 + Math.sin(a.t * 5) * 2 - g * 14 + (1 - a.listo) * -10;
    if (o.baston) en(98, -40 - g * 34, 0.14 - g * 0.5, 1, () => {
      brazo(o.piel || PIEL, o.manga); rr(-7, -140, 14, 190, 6, PALO);
      halo(0, -164, 74, o.halo);
      if (o.baston === 'calavera') { el(0, -166, 27, 25, ['#f4f6e6', '#b9bfa4']); rr(-13, -150, 26, 15, 5, ['#e6e9d4', '#b9bfa4'], 4); C.fillStyle = '#1b1524'; for (const l of [-1, 1]) { C.beginPath(); C.arc(l * 10, -168, 7, 0, TAU); C.fill(); C.fillStyle = o.col[0]; C.beginPath(); C.arc(l * 10, -168, 3 + g * 3, 0, TAU); C.fill(); C.fillStyle = '#1b1524'; } } else if (o.baston === 'yuyo') { for (let i = 0; i < 7; i++) en(0, -142, (i - 3) * 0.42, 1, () => el(0, -24, 7, 21, ['#a6e06a', '#4f9a3a'], 3.4)); } else { po([0, -206, 21, -164, 0, -132, -21, -164], o.col); brillo(-6, -172, 4, 16, 0.3, 0.8); }
      puno(o.piel || PIEL);
    });
    en(o.baston ? -96 : 0, -66 - g * 60, o.baston ? -0.15 : 0, 1, () => {
      if (o.baston) { en(0, 26, 0, -1, () => { brazo(o.piel || PIEL, o.manga); manoAbierta(o.piel || PIEL); }); }
      if (o.baston !== 'yuyo') { halo(0, -48, 80, o.halo); el(0, -48, Math.max(6, r), Math.max(6, r), o.col, 4); brillo(-8, -56, 6, 9, 0.5, 0.7); }
    });
    if (!o.baston) for (const l of [-1, 1]) en(l * 100, -34 - g * 46, l * -0.35, l, () => { brazo(o.piel, o.manga || o.piel); manoAbierta(o.piel); });
  },
  fuego(a, o) {
    const g = a.golpe;
    en(66 + g * 5, -58 + g * 16, -0.1 - g * 0.16, 1, () => {
      en(0, 34, 0.12, 1, () => brazo(o.piel || PIEL, o.manga));
      if (o.tipo === 'fusil') {
        rr(-13, -150, 13, 130, 5, NEGRO); rr(-20, -84, 27, 96, 8, PALO); rr(-24, -34, 34, 74, 8, NEGRO); rr(-10, -162, 7, 16, 2, NEGRO, 3); rr(-34, -14, 16, 46, 5, NEGRO); brillo(-12, -60, 2.4, 26, 0, 0.35);
        en(-14, -62, 0.5, 1, () => rr(-24, -14, 44, 30, 13, o.piel || PIEL));
      } else {
        // el fierro visto desde atrás: corredera que se achica, miras y martillo
        po([-23, -14, 21, -14, 13, -92, -15, -92], ['#7a819e', '#3a3f56']); po([-15, -92, 13, -92, 10, -104, -12, -104], ['#9aa2bf', '#5a6080'], 4);
        rr(-5, -110, 8, 9, 2, '#ff5a4a', 3); rr(-21, -30, 13, 12, 2, NEGRO, 3.5); rr(6, -30, 13, 12, 2, NEGRO, 3.5); rr(-7, -22, 12, 18, 4, ['#9aa2bf', '#5a6080'], 3.5);
        C.fillStyle = 'rgba(255,255,255,0.28)'; C.beginPath(); C.moveTo(-17, -34); C.lineTo(-11, -34); C.lineTo(-8, -88); C.lineTo(-12, -88); C.fill();
      }
      en(0, 16, 0, 1, () => puno(o.piel || PIEL));
      if (g > 0.55) { const y = o.tipo === 'fusil' ? -176 : -124; halo(-3, y, 96, 'rgba(255,200,90,0.9)'); po([-8, y + 14, -34, y - 10, -13, y - 14, -5, y - 58, 6, y - 16, 28, y - 12, 4, y + 14], ['#ffffff', '#ffc23a'], 0); }
    });
  },
  canon(a, o) {
    const g = a.golpe * 26;
    if (o.tanque) { po([-230, 30, -150, -44, 150, -44, 230, 30], ['#8a9a5a', '#4e5a34']); rr(-96, -66, 192, 40, 18, ['#7f9150', '#4a5630']); for (const x of [-130, 130]) el(x, -12, 8, 8, ['#a8b878', '#5d6d3a'], 3); }
    en(0, g, 0, 1, () => {
      const c = o.tanque ? ['#7f9150', '#3e4a26'] : ['#6a708c', '#2c3042'];
      po([-34, 20, 34, 20, 21, -128, -21, -128], c); rr(-29, -152, 58, 30, 9, c); C.fillStyle = '#14121c'; C.beginPath(); C.ellipse(0, -151, 20, 7, 0, 0, TAU); C.fill();
      brillo(-14, -60, 4, 54, 0.07, 0.28);
      if (!o.tanque) { rr(-37, -40, 74, 15, 6, a.eq.p); }
      if (a.golpe > 0.5) { halo(0, -168, 130, 'rgba(255,190,80,0.95)'); po([-22, -156, -58, -196, -22, -196, -8, -262, 10, -200, 52, -204, 22, -156], ['#ffffff', '#ffb02a'], 0); }
    });
    if (!o.tanque) { rr(-120, -18, 240, 60, 14, ['#a87b50', '#6b4a2c']); }
  },
  rafaga(a, o) {
    const g = a.golpe, tr = a.fuego ? Math.sin(a.t * 70) * 2.4 : 0;
    // tablero del helicóptero y dos ametralladoras
    for (const l of [-1, 1]) en(l * 92, 4 + tr * l, l * -0.12, 1, () => { rr(-19, -108, 38, 130, 9, NEGRO); for (let i = 0; i < 3; i++) rr(-15 + i * 11, -140, 8, 40, 3, NEGRO, 3); if (g > 0.2) { halo(0, -146, 74, 'rgba(255,215,110,0.9)'); po([-12, -138, -24, -164, -6, -162, 0, -196, 7, -162, 25, -166, 12, -138], ['#fff', '#ffc23a'], 0); } });
    po([-240, 60, -190, -26, 190, -26, 240, 60], ['#6d7d4a', '#3e4a26']); for (const x of [-60, 0, 60]) { el(x, 0, 17, 17, ['#1c2230', '#0e1018'], 4); li([x, 0, x + Math.cos(a.t * 2 + x) * 11, -Math.abs(Math.sin(a.t * 2 + x)) * 11], '#7dff8a', 3); }
  },
  tirar(a, o) {
    const g = a.golpe, vuelve = 1 - a.listo;
    en(96 - g * 52, -54 - g * 90 + vuelve * 34, 0.2 - g * 0.9, 1, () => {
      brazo(o.piel || PIEL, o.manga);
      if (g < 0.3 && a.listo > 0.35) {
        if (o.tipo === 'petardo') { rr(-12, -74, 24, 62, 6, ['#ff6a5a', '#b8221f']); rr(-12, -52, 24, 10, 2, ORO, 3); C.beginPath(); C.moveTo(0, -74); C.quadraticCurveTo(12, -88, 4, -98); C.strokeStyle = '#d8c9a0'; C.lineWidth = 4; C.stroke(); halo(4, -98, 24 + Math.random() * 8, 'rgba(255,220,110,0.95)'); } else if (o.tipo === 'bomba') { el(0, -48, 34, 34, ['#4d536b', '#1a1c2a']); brillo(-12, -60, 8, 6, -0.5, 0.5); rr(-8, -90, 16, 13, 3, ORO, 3.5); halo(6, -98, 26 + Math.random() * 8, 'rgba(255,200,90,0.95)'); } else if (o.tipo === 'boleadora') { const n = a.t * 10; for (let i = 0; i < 3; i++) { const an = n + (i * TAU) / 3, x = Math.cos(an) * 46, y = -84 + Math.sin(an) * 22; li([0, -14, x, y], '#5a3b22', 5); el(x, y, 13, 13, ROCA, 4); } } else { po([-22, -22, -26, -46, -6, -62, 20, -54, 25, -30, 8, -16], ['#c9c5d6', '#7d7890']); brillo(-6, -46, 8, 5, -0.4, 0.5); }
      }
      puno(o.piel || PIEL);
    });
  },
  cerbatana(a, o) {
    const g = a.golpe;
    en(26, -30 + g * 14, 0.04, 1, () => { po([-11, 60, 11, 60, 8, -176, -8, -176], ['#e9d38a', '#a8843a']); for (const y of [-130, -70, -10]) rr(-13, y, 26, 11, 4, a.eq.p, 3.6); if (g > 0.5) halo(0, -186, 44, 'rgba(255,255,255,0.8)'); });
    en(68, -30, -0.5, 1, () => { brazo(o.piel || PIEL, o.manga); puno(o.piel || PIEL); });
    en(-26, 10, 0.5, -1, () => { brazo(o.piel || PIEL, o.manga); puno(o.piel || PIEL); });
  },
  guitarra(a, o) {
    const s = swing(a.golpe);
    en(80 - s * 110, -50 - s * 70, 0.35 - s * 1.5, 1, () => {
      brazo(PIEL, o.manga); rr(-9, -120, 18, 130, 5, ['#6b432a', '#3e2718']);
      el(0, -150, 44, 40, ['#e8a24a', '#a8622a']); el(0, -206, 34, 32, ['#e8a24a', '#a8622a']); C.fillStyle = '#e09a44'; C.fillRect(-26, -196, 52, 34); el(0, -172, 14, 14, '#2a1a14', 4); for (let i = -2; i <= 2; i++) li([i * 3, -120, i * 3, -226], 'rgba(255,255,255,0.8)', 1.4);
      puno(PIEL);
    });
  },
  // bichos: pico, hocico o mandíbula adelante y alas a los costados
  pico(a, o) {
    const s = swing(a.golpe), fl = Math.sin(a.t * (o.rap || 9));
    if (o.ala) for (const l of [-1, 1]) en(l * 168, -96 + fl * 34, l * (0.32 + fl * 0.24), l, () => { for (let i = 0; i < 5; i++) en(4 - i * 6, 16 * i, 0.5 - i * 0.24, 1, () => el(14, -40, 17, 74 - i * 8, i % 2 ? o.ala : [o.ala[1], o.ala[1]], 4)); });
    en(0, 34 - s * 84, 0, 1 + s * 0.22, () => {
      const ab = s * 15 + (o.escupe ? a.golpe * 18 : 0);
      if (o.escupe === 'fuego' && a.golpe > 0.3) halo(0, -96, 90, 'rgba(255,150,50,0.95)');
      po([-30, 0, 30, 0, 12, -44 + ab, 0, -56 + ab, -12, -44 + ab], o.pico.map ? [o.pico[1], o.pico[1]] : o.pico);
      po([-40, -6, 40, -6, 22, -64 - ab, 0, -118 - ab, -22, -64 - ab], o.pico); brillo(-10, -58 - ab, 5, 22, 0.25, 0.5);
      for (const l of [-1, 1]) { C.fillStyle = OL; C.beginPath(); C.ellipse(l * 12, -30 - ab, 4, 6, l * 0.3, 0, TAU); C.fill(); }
      el(0, 28, 70, 38, o.cara);
    });
  },
  boca(a, o) {
    const s = swing(a.golpe), ab = 14 + s * 34, cierra = a.golpe > 0 && a.golpe < 0.45 ? 0.2 : 1;
    en(0, 24 - s * 60, 0, o.k || 1, () => {
      const A = ab * cierra;
      po([-86, 40, 86, 40, 62, -34 + A, 0, -58 + A, -62, -34 + A], o.piel);
      for (let i = -3; i <= 3; i++) po([i * 17 - 7, -36 + A + Math.abs(i) * 3, i * 17 + 7, -36 + A + Math.abs(i) * 3, i * 17, -62 + A + Math.abs(i) * 3], ['#ffffff', '#d8d2c0'], 3.4);
      po([-92, 34, -70, -54 - A, 0, -92 - A, 70, -54 - A, 92, 34, 60, -26 - A, 0, -44 - A, -60, -26 - A], o.piel);
      for (let i = -3; i <= 3; i++) po([i * 17 - 7, -46 - A + Math.abs(i) * 6, i * 17 + 7, -46 - A + Math.abs(i) * 6, i * 17, -20 - A + Math.abs(i) * 6], ['#ffffff', '#d8d2c0'], 3.4);
      for (const l of [-1, 1]) { C.fillStyle = OL; C.beginPath(); C.ellipse(l * 16, -72 - A, 6, 4, l * 0.5, 0, TAU); C.fill(); }
      if (o.lengua && a.golpe > 0.2) po([-9, -30, 9, -30, 5, -190 * a.golpe - 40, -5, -190 * a.golpe - 40], ['#ff9ab0', '#d84a6a'], 4);
    });
  },
  barril(a) {
    en(0, -24, Math.sin(a.t * 3) * 0.02, 1, () => { C.beginPath(); C.moveTo(-62, 70); C.quadraticCurveTo(-82, 0, -58, -66); C.lineTo(58, -66); C.quadraticCurveTo(82, 0, 62, 70); C.closePath(); pinta(CUERO, -60, -60, 60, 60); for (const y of [-42, 26]) rr(-72, y, 144, 15, 6, NEGRO, 4); C.fillStyle = '#fff'; C.font = '34px Lilita, sans-serif'; C.textAlign = 'center'; C.fillText('¡PUM!', 0, 12); C.beginPath(); C.moveTo(0, -66); C.quadraticCurveTo(26, -92, 10, -114); C.strokeStyle = '#d8c9a0'; C.lineWidth = 6; C.stroke(); halo(10, -116, 34 + Math.random() * 12, 'rgba(255,210,90,1)'); });
  },
  maquina(a) {
    const s = swing(a.golpe);
    en(0, 36 - s * 60, 0, 1 + s * 0.12, () => { el(0, -10, 104, 92, ['#5a6078', '#22253a']); el(0, -10, 78, 68, ['#ec4a4a', '#9a1c24']); el(0, -28, 24, 24, ['#fff6c0', '#ffc23a']); rr(-30, -152, 60, 62, 8, NEGRO); rr(-40, -166, 80, 20, 8, ORO); for (let i = -3; i <= 3; i++) li([i * 10, 20, i * 30, 88], ORO[1], 8); });
  },
};

// Cabeza de la montura (caballo, carpincho, moto...) delante del jinete
const MONTURA = {
  caballo(a, col, crin) { en(-46 + a.vai * 4, 22 + Math.abs(a.vai) * 8, -0.06, 1, () => { po([-58, 60, -44, -50, -26, -104, 26, -104, 44, -50, 58, 60], col); po([-30, -98, -24, -140, -6, -104], col); po([30, -98, 24, -140, 6, -104], col); for (let i = 0; i < 6; i++) el(0, -106 + i * 26, 14, 22, crin, 4); li([-44, -30, -86, 60], '#5a3b22', 8); li([44, -30, 86, 60], '#5a3b22', 8); }); },
  carpincho(a) { en(-40, 26 + Math.abs(a.vai) * 8, 0, 1, () => { rr(-66, -78, 132, 150, 44, ['#b07a48', '#7a4f2c']); for (const l of [-1, 1]) el(l * 48, -78, 15, 17, ['#a06a3c', '#6b432a']); li([-20, -60, -24, -34], '#8a5c34', 5); li([16, -56, 14, -30], '#8a5c34', 5); li([-50, -20, -92, 60], '#5a3b22', 8); li([50, -20, 92, 60], '#5a3b22', 8); }); },
  moto(a) { en(0, 26, a.gira * 0.1, 1, () => { li([-128, -46, -66, -62, 66, -62, 128, -46], OL, 19); li([-128, -46, -66, -62, 66, -62, 128, -46], '#9aa4b4', 10); for (const l of [-1, 1]) { rr(l > 0 ? 106 : -152, -59, 46, 24, 9, NEGRO); li([l * 92, -64, l * 112, -104], OL, 9); el(l * 118, -114, 19, 13, ['#dfeaf4', '#8fa4b8'], 5, l * 0.2); } el(0, -64, 38, 34, ['#5a6078', '#22253a']); el(0, -66, 23, 21, ['#fff6c0', '#ffd23f']); rr(-46, -30, 92, 80, 18, a.eq.p); }); },
};

const M = '#4f5c86';
const ARMAS = {
  escudero: (a) => ['filo', { tipo: 'espada', manga: METAL, piel: METAL, escudo: true }],
  honderos: (a) => ['honda', { manga: ['#86a857', '#5b7a34'] }],
  ratas: () => ['filo', { tipo: 'daga', piel: ['#a9a3b4', '#76708a'], manga: ['#8f889c', '#5f5a70'] }],
  gauchos: () => ['filo', { tipo: 'facon', manga: ['#f4f0e4', '#c4bca4'] }],
  carpincho: () => ['filo', { tipo: 'lanza', manga: ['#c85a3a', '#8a3420'] }, (a) => MONTURA.carpincho(a)],
  mole: () => ['manos', { tipo: 'roca', piel: ROCA, k: 1.3 }],
  hechicera: () => ['orbe', { baston: 'cristal', col: ['#e6fbff', '#6fd0ff'], halo: 'rgba(130,220,255,0.75)', manga: ['#7f9bf0', '#4a5ec0'] }],
  buho: () => ['pico', { pico: ORO, cara: ['#b07a48', '#7a4f2c'], ala: ['#b07a48', '#7a4f2c'], escupe: 'fuego' }],
  abejas: () => ['pico', { pico: NEGRO, cara: ['#ffd84a', '#e0a020'], ala: ['rgba(230,245,255,0.75)', 'rgba(190,220,250,0.7)'], rap: 34 }],
  pomberitos: () => ['filo', { tipo: 'daga', piel: ['#c89a62', '#8a6238'], manga: ['#5f8a3a', '#3f6326'] }],
  tatu: () => ['tirar', { tipo: 'petardo', piel: ['#d8b48a', '#a07a50'], manga: ['#9a8570', '#6b5a48'] }],
  condor: () => ['pico', { pico: ['#fff0c8', '#d8b060'], cara: ['#f08a7a', '#b84a40'], ala: ['#3a3a48', '#1e1e28'] }],
  yaguarete: () => ['manos', { tipo: 'garra', piel: ['#f4b04a', '#c87a20'], vello: '#3a2414' }],
  granadero: (a) => ['filo', { tipo: 'lanza', manga: ['#3f5fc0', '#22387a'], piel: ['#ffffff', '#c8d0e0'] }, () => MONTURA.caballo(a, ['#a86a3c', '#6b3f20'], ['#3a2418', '#1e120c'])],
  hormiga: () => ['boca', { piel: ['#8a4030', '#4e1f18'], k: 0.75 }],
  globo: () => ['tirar', { tipo: 'bomba', manga: ['#8a5a34', '#5a3a20'] }],
  nandu: () => ['pico', { pico: ['#e8c890', '#a8804a'], cara: ['#9a8a7a', '#6b5e52'] }],
  tucan: () => ['pico', { pico: ['#ffb03a', '#e05a1a'], cara: ['#ffffff', '#d8d8e0'], ala: ['#2c2c38', '#15151c'], escupe: 'x', rap: 12 }],
  murcielagos: () => ['boca', { piel: ['#7a5a9a', '#4a3266'], k: 0.75 }],
  cerbatanera: () => ['cerbatana', { manga: ['#e8b04a', '#b87a20'], piel: ['#d89a6a', '#a86a40'] }],
  llama: () => ['pico', { pico: ['#fff4e0', '#d8c4a0'], cara: ['#fffaf0', '#d8ccb4'], escupe: 'x' }],
  vizcachas: () => ['manos', { tipo: 'garra', piel: ['#b8a890', '#80705a'], k: 0.85 }],
  boleador: () => ['tirar', { tipo: 'boleadora', manga: ['#c8503a', '#8a2c20'] }],
  yarara: () => ['boca', { piel: ['#a8b04a', '#6b7028'], lengua: true, k: 0.85 }],
  mula: () => ['barril', {}],
  sapo: () => ['boca', { piel: ['#8fdc4a', '#4f9a2c'], lengua: true, k: 0.8 }],
  payador: () => ['guitarra', { manga: ['#f4f0e4', '#c4bca4'] }],
  yacare: () => ['boca', { piel: ['#7fa04a', '#4a6428'], k: 1.15 }],
  luzMala: () => ['orbe', { col: ['#f0fff8', '#5affc0'], halo: 'rgba(110,255,200,0.8)', piel: ['rgba(190,255,230,0.9)', 'rgba(90,220,170,0.8)'] }],
  trochita: () => ['maquina', {}],
  fogonero: () => ['filo', { tipo: 'pala', manga: ['#5a6a8a', '#38435c'] }],
  curandera: () => ['orbe', { baston: 'yuyo', col: ['#e8ffd8', '#8fdc4a'], halo: 'rgba(160,240,110,0.6)', manga: ['#c86aa8', '#8a3a70'] }],
  gliptodonte: () => ['manos', { tipo: 'garra', piel: ['#c8a878', '#8a6c44'], k: 1.25, dedos: 3 }],
  lobizon: () => ['manos', { tipo: 'garra', piel: ['#6b6478', '#3a3546'], vello: '#22202c', k: 1.1 }],
  pampero: (a) => ['filo', { tipo: 'facon', manga: ['#dfeaf4', '#9ab0c4'] }, () => MONTURA.caballo(a, ['#f2f4f8', '#b4bccb'], ['#8fc0e8', '#5a8ab8'])],
  fisura: () => ['fuego', { tipo: 'pistola', manga: ['#5a5e70', '#2f3240'] }],
  tanque: () => ['canon', { tanque: true }],
  helicoptero: () => ['rafaga', {}],
  patrullero: () => ['filo', { tipo: 'cachiporra', manga: ['#3a5aa8', '#22386c'] }],
  milico: () => ['fuego', { tipo: 'fusil', manga: ['#7f9150', '#4e5a30'] }],
  motochorros: (a) => ['tirar', { tipo: 'piedra', manga: ['#4a4e60', '#2a2c3a'] }, () => MONTURA.moto(a)],
  caminantes: () => ['manos', { tipo: 'abierta', piel: ZOM, manga: ['#8a7a9a', '#584c68'] }],
  corredor: () => ['manos', { tipo: 'abierta', piel: ZOM, manga: ['#e8e4da', '#a8a498'] }],
  perrosZ: () => ['boca', { piel: ['#8a9a6a', '#55633e'] }],
  cuervosZ: () => ['pico', { pico: ['#5a5a48', '#2c2c22'], cara: ['#3a4038', '#1e221c'], ala: ['#3a4038', '#1c201a'], rap: 24 }],
  escupidor: () => ['orbe', { col: ['#f0ffb0', '#8ed22a'], halo: 'rgba(170,240,70,0.75)', piel: ZOM, manga: ['#7a8a5a', '#4c5838'] }],
  hinchado: () => ['manos', { tipo: 'abierta', piel: ['#b4d47a', '#7a9a48'], k: 1.15 }],
  blindado: () => ['filo', { tipo: 'pala', piel: ZOM, manga: ['#ffb03a', '#d07a1a'] }],
  gigante: () => ['manos', { tipo: 'puno', piel: ZOM, k: 1.4 }],
  nigromante: () => ['orbe', { baston: 'calavera', col: ['#e8ffd8', '#5ae048'], halo: 'rgba(120,255,100,0.7)', piel: PALIDA, manga: ['#5a3a7a', '#321e48'] }],
  enterrados: () => ['manos', { tipo: 'abierta', piel: ['#a8b88a', '#6e7e54'], manga: ['#8a6a48', '#54402c'] }],
  jinete: (a) => ['filo', { tipo: 'guadana', manga: ['#4a3a5a', '#281e34'], piel: PALIDA }, () => MONTURA.caballo(a, ['#4a4458', '#22202c'], ['#7dff6a', '#2f9a2c'])],
  vampiro: () => ['manos', { tipo: 'garra', piel: PALIDA, una: '#c8303a', manga: ['#3a2a48', '#1c1426'] }],
  llorona: () => ['orbe', { col: ['#ffffff', '#8fd8ff'], halo: 'rgba(170,225,255,0.75)', piel: PALIDA, manga: ['#f4f8ff', '#c0d0e4'] }],
  abominacion: () => ['manos', { tipo: 'puno', piel: ['#a8b87a', '#7a5a62'], k: 1.45 }],
  torre: () => ['canon', {}],
};
export const tieneArma = (id) => !!ARMAS[id];

// w, h: pantalla · base: dónde termina lo que se ve (arriba de las cartas)
export function dibujarArma(ctx, carta, a, w, base, esc) {
  C = ctx;
  a.eq = a.eq || EQUIPOS[0];
  const def = ARMAS[carta];
  if (!def) return;
  const [f, o, antes] = def(a);
  if (o.manga === undefined && o.piel === undefined) o.manga = [M, '#2f3860'];
  else if (o.manga === undefined) o.manga = o.piel;
  C.save();
  C.beginPath(); C.rect(0, 0, w, base + 40 * esc); C.clip();
  // balanceo al caminar, se baja al cambiar de personaje y se corre al girar rápido
  const bx = Math.cos(a.anda) * 7 * a.mov, by = Math.abs(Math.sin(a.anda)) * 9 * a.mov;
  const sube = a.apaisado ? 58 : 26;
  C.translate(w / 2 + (bx - a.giraX * 26 + (a.apaisado ? 34 : -16)) * esc, base + (by + a.baja * 230 + a.giraY * 18 - sube) * esc);
  C.scale(esc, esc);
  C.rotate(a.incl || 0);
  if (antes) antes(a);
  F[f](a, o);
  C.restore();
}
