// Arte del juego dibujado con código: personajes, torres, escombros, cofres y retratos de cartas.
// Cada personaje se dibuja en "unidades locales": 32 unidades = 1 casilla, con el origen en los pies.

const TAU = Math.PI * 2;
export const EQUIPOS = [
  { p: '#2f7cf6', l: '#86bcff', o: '#1a49ad', glow: 'rgba(120,190,255,', nombre: 'azul' },
  { p: '#ec3a3f', l: '#ff8f8a', o: '#a3151f', glow: 'rgba(255,140,130,', nombre: 'rojo' },
];

const OL = '#24182f';
const METAL = '#cfd8e8', METAL_L = '#f4f8ff', METAL_O = '#8f9ab4';
const ORO = '#ffd34a', ORO_O = '#c98a16';
const PIEL = '#ffcd9c', PIEL_O = '#e7a36e';
const CUERO = '#8a5a34', BOTA = '#4a3226';
const PIEDRA = '#b7b3c6', PIEDRA_O = '#8b86a0', PIEDRA_L = '#d8d5e3';

let C = null;
let TINTE = null;

export function setCtx(ctx) { C = ctx; }
export function setTinte(t) { TINTE = t; }

function fill(color, lw = 2.2) {
  C.fillStyle = TINTE || color;
  C.fill();
  if (lw && !TINTE) { C.lineWidth = lw; C.strokeStyle = OL; C.lineJoin = 'round'; C.stroke(); }
}
function luz(color) { if (TINTE) return; C.fillStyle = color; C.fill(); }
function trazo(color, lw) { if (TINTE) return; C.strokeStyle = color; C.lineWidth = lw; C.lineCap = 'round'; C.lineJoin = 'round'; C.stroke(); }
function circ(x, y, r) { C.beginPath(); C.arc(x, y, r, 0, TAU); }
function ell(x, y, rx, ry, rot = 0) { C.beginPath(); C.ellipse(x, y, rx, ry, rot, 0, TAU); }
function rr(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  C.beginPath();
  C.moveTo(x + r, y);
  C.arcTo(x + w, y, x + w, y + h, r);
  C.arcTo(x + w, y + h, x, y + h, r);
  C.arcTo(x, y + h, x, y, r);
  C.arcTo(x, y, x + w, y, r);
  C.closePath();
}
function poli(pts) {
  C.beginPath();
  C.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) C.lineTo(pts[i], pts[i + 1]);
  C.closePath();
}
function ojo(x, y, r, mx = 0.3) {
  circ(x, y, r); fill('#fff', 1.3);
  if (TINTE) return;
  circ(x + r * mx, y + r * 0.08, r * 0.58); luz('#1d1530');
  circ(x + r * (mx + 0.18), y - r * 0.22, r * 0.22); luz('#fff');
}

function piernas(a, pant, bota, sep = 4, alto = 9, ancho = 6) {
  const m = a.mov ? 1 : 0;
  const s = Math.sin(a.anda) * m;
  for (const [lado, f] of [[-1, s], [1, -s]]) {
    const lift = Math.max(0, f) * 2.6;
    const x = lado * sep + f * 2.2 - ancho / 2;
    rr(x, -alto - lift, ancho, alto, 2.5); fill(pant, 1.8);
    rr(x - 0.6, -4 - lift, ancho + 1.8, 4, 1.8); fill(bota, 1.8);
  }
}

function rebote(a, k = 1.5) { return a.mov ? Math.abs(Math.cos(a.anda)) * k : Math.sin(a.t * 2.2 + a.semilla) * 0.5; }

// ------------------------------------------------------------------ personajes

function escudero(a) {
  const eq = a.eq;
  piernas(a, '#4e4668', BOTA, 4, 9, 6);
  C.save();
  C.translate(0, -rebote(a));
  const escudo = () => {
    ell(-8, -17, 7.5, 9.5); fill(eq.p);
    ell(-8, -17, 5, 6.8); trazo(ORO, 1.8);
    circ(-8, -17, 2.2); fill(ORO, 1.3);
    if (!TINTE) { ell(-10.5, -21, 1.6, 2.6, 0.3); luz('rgba(255,255,255,0.45)'); }
  };
  if (a.espalda) escudo();
  rr(-10, -27, 20, 19, 8); fill(METAL);
  rr(-7, -25, 5, 7, 2.5); luz(METAL_L);
  poli([-5, -26, 5, -26, 5.5, -10, 0, -7, -5.5, -10]); fill(eq.p, 1.6);
  rr(-10.5, -13, 21, 4, 2); fill(CUERO, 1.6);
  rr(-2, -13.6, 4, 5, 1); fill(ORO, 1.2);
  // cabeza
  ell(-3, -44, 4, 6.5, -0.5); fill(eq.p, 1.8);
  circ(0, -34, 9.3); fill(METAL);
  if (!a.espalda) {
    rr(0, -36, 9.5, 3.6, 1.8); luz('#271f3a');
    rr(2.6, -37, 2, 9.5, 1); fill(METAL_O, 1);
    circ(-4, -38, 2.6); luz(METAL_L);
  } else {
    rr(-6, -31, 12, 2.5, 1.2); luz(METAL_O);
    circ(-3, -38, 2.8); luz(METAL_L);
  }
  if (!a.espalda) escudo();
  // espada
  const ang = -1.15 - a.alza * 1.25 + a.golpe * 1.95;
  C.save();
  C.translate(7, -20);
  C.rotate(ang);
  rr(5, -2.1, 21, 4.2, 2); fill(METAL_L, 1.8);
  rr(1.5, -5.5, 3.6, 11, 1.6); fill(ORO, 1.6);
  rr(-3, -1.8, 5, 3.6, 1.4); fill(CUERO, 1.4);
  circ(-0.5, 0, 3.4); fill(METAL, 1.6);
  C.restore();
  C.restore();
}

function hondero(a) {
  const eq = a.eq;
  piernas(a, '#5d4a3a', BOTA, 3.2, 7.5, 5);
  C.save();
  C.translate(0, -rebote(a, 1.2));
  // brazo de la honda (atrás si mira de espaldas)
  const honda = () => {
    let ang = 1.0 + Math.sin(a.t * 3 + a.semilla) * 0.1;
    if (a.alza > 0) ang = -a.alza * TAU * 1.5 - 1.2;
    if (a.golpe > 0) ang = -0.5 - a.golpe * 0.6;
    C.save();
    C.translate(4.5, -18.5);
    C.rotate(ang);
    rr(0, -1.6, 9, 3.2, 1.6); fill(PIEL, 1.4);
    C.beginPath(); C.moveTo(9, 0); C.lineTo(16, -2.5); C.moveTo(9, 0); C.lineTo(16, 2.5); trazo('#5a3b22', 1.2);
    if (a.golpe < 0.5) { circ(17, 0, 2.6); fill('#9a95a8', 1.2); }
    C.restore();
  };
  if (a.espalda) honda();
  poli([-8.5, -8, -6, -21, 6, -21, 8.5, -8]);
  fill('#6e9440');
  rr(-7.5, -12.5, 15, 3, 1.5); fill(CUERO, 1.3);
  // cabeza con capucha
  circ(-1, -27, 9); fill(eq.p);
  poli([-7, -32, -14, -25, -7, -24]); fill(eq.p, 1.8);
  if (!a.espalda) {
    circ(1.5, -26, 6.6); fill(PIEL, 1.8);
    ojo(3.8, -26.5, 2.1); ojo(-0.6, -26.5, 1.9);
    C.beginPath(); C.arc(2, -23, 1.6, 0.2, Math.PI - 0.2); trazo(OL, 1.1);
    C.beginPath(); C.arc(-1, -27, 9, Math.PI * 1.05, Math.PI * 1.95); trazo(eq.o, 2.2);
  } else {
    circ(-1, -27, 6.2); luz(eq.o);
  }
  circ(-4, -31, 2.4); luz('rgba(255,255,255,0.35)');
  if (!a.espalda) honda();
  C.restore();
}

function rata(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const s = Math.sin(a.anda) * m;
  const bob = m * Math.abs(Math.cos(a.anda)) * 1.4;
  // cola
  C.beginPath(); C.moveTo(-6, -6); C.quadraticCurveTo(-17, -3 + s * 3, -15, -15 + Math.sin(a.t * 5 + a.semilla) * 2);
  trazo(OL, 4.6); trazo('#f0a1b4', 2.4);
  // patas
  ell(-3 + s * 2, -2, 3.2, 2.2); fill('#7c788c', 1.5);
  ell(4 - s * 2, -2, 3.2, 2.2); fill('#7c788c', 1.5);
  C.save();
  C.translate(0, -bob);
  ell(0, -9, 8.2, 7.2); fill('#8e8aa0');
  ell(2.5, -8, 4.4, 4.4); luz('#c9c6d8');
  // cabeza
  const cab = () => {
    circ(-0.5, -23, 3.8); fill('#8e8aa0', 1.8); circ(-0.5, -23, 2.1); luz('#f3a9bd');
    circ(7, -23.5, 3.6); fill('#8e8aa0', 1.8); circ(7, -23.5, 1.9); luz('#f3a9bd');
    ell(4, -17, 7.2, 6.4); fill('#8e8aa0');
    if (!a.espalda) {
      ell(10.4, -15.5, 3.6, 2.9); fill('#a9a5ba', 1.6);
      circ(13.4, -16.2, 1.5); fill('#f07c9c', 1);
      rr(-3, -20, 13.5, 4.2, 2); fill(eq.p, 1.6);
      ell(6.6, -18, 1.9, 1.3); luz('#fff'); ell(1.8, -18, 1.6, 1.2); luz('#fff');
      ell(7, -17.9, 0.8, 0.9); luz('#1d1530'); ell(2.2, -17.9, 0.7, 0.8); luz('#1d1530');
    } else {
      rr(-3, -20, 13.5, 4.2, 2); fill(eq.p, 1.6);
    }
    poli([-3, -18.5, -9, -21 + Math.sin(a.t * 9 + a.semilla) * 1.5, -8.5, -15.5]); fill(eq.p, 1.4);
  };
  cab();
  // daga
  const ang = -0.6 - a.alza * 1.2 + a.golpe * 1.8;
  C.save(); C.translate(7, -9); C.rotate(ang);
  poli([2, -1.6, 12, 0, 2, 1.6]); fill(METAL_L, 1.3);
  rr(-1, -3, 2.6, 6, 1); fill(ORO, 1);
  circ(-1.5, 0, 2.4); fill('#8e8aa0', 1.3);
  C.restore();
  C.restore();
}

function gaucho(a) {
  const eq = a.eq;
  piernas(a, '#efe7d2', '#3b2a20', 4.2, 10, 6.5);
  C.save();
  C.translate(0, -rebote(a));
  const facon = () => {
    const ang = -0.9 - a.alza * 1.3 + a.golpe * 1.9;
    C.save(); C.translate(8, -19); C.rotate(ang);
    poli([3, -2, 16, -0.6, 17.5, 0.8, 3, 2]); fill(METAL_L, 1.5);
    rr(-2, -2.2, 5.5, 4.4, 1.6); fill('#d9b46a', 1.3);
    circ(-1, 0, 3.1); fill(PIEL, 1.5);
    C.restore();
  };
  if (a.espalda) facon();
  // poncho
  C.beginPath();
  C.moveTo(-7.5, -28); C.lineTo(7.5, -28); C.lineTo(12.5, -11); C.quadraticCurveTo(0, -6.5, -12.5, -11); C.closePath();
  fill(eq.p);
  C.beginPath(); C.moveTo(-11.2, -14.5); for (let i = 0; i <= 8; i++) C.lineTo(-11.2 + i * 2.8, i % 2 ? -12.4 : -14.8);
  trazo('#fff', 1.5);
  C.beginPath(); C.moveTo(-9.5, -20); C.lineTo(9.5, -20); trazo(eq.o, 2.2);
  // cabeza
  circ(0, -32, 7.2); fill(PIEL);
  if (!a.espalda) {
    ojo(3.2, -33, 1.8, 0.35); ojo(-1.2, -33, 1.7, 0.35);
    C.beginPath(); C.moveTo(-2.4, -29.2); C.quadraticCurveTo(1.6, -31.5, 5.8, -29); C.quadraticCurveTo(1.6, -28.2, -2.4, -29.2); fill('#3b2416', 1);
    poli([-3, -26.5, 3, -26.5, 0, -22.5]); fill('#f1e3b5', 1.2);
  } else {
    C.beginPath(); C.arc(0, -32, 7.2, 0.2, Math.PI - 0.2); luz('#3b2416');
  }
  // sombrero
  ell(0, -37, 12.5, 3.3); fill('#3c2a22');
  rr(-6.5, -45.5, 13, 9.5, 3.5); fill('#3c2a22');
  rr(-6.5, -39.8, 13, 2.6, 1); fill(eq.p, 1.2);
  rr(-4.5, -44.5, 3, 4, 1.5); luz('rgba(255,255,255,0.18)');
  if (!a.espalda) facon();
  C.restore();
}

function carpincho(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const s = Math.sin(a.anda * 1.2) * m;
  const bob = m * Math.abs(Math.cos(a.anda * 1.2)) * 1.6;
  const cuerpo = '#a06c3f', cuerpoO = '#7d5130';
  if (!a.nada) {
    for (const [x, f] of [[-12, s], [-4, -s], [8, -s], [14, s]]) {
      rr(x - 3 + f * 2, -8 - Math.max(0, f) * 2.2, 6, 8, 2.5); fill(cuerpoO, 1.8);
    }
  }
  C.save();
  C.translate(0, -bob);
  const ataque = a.golpe * 4;
  ell(-1, -15, 18, 11.5); fill(cuerpo);
  ell(-4, -19, 10, 4.5); luz('#bb8553');
  // cabeza
  C.save(); C.translate(ataque, ataque * 0.3);
  rr(8, -28, 17, 15, 6.5); fill(cuerpo);
  rr(18, -23.5, 9.5, 11, 4.5); fill(cuerpoO, 1.8);
  ell(25.5, -20, 1.2, 1.6); luz('#2a1a12');
  circ(10, -27.5, 2.8); fill(cuerpoO, 1.6);
  if (!a.espalda) { circ(15.5, -22.5, 2); luz('#1d1530'); circ(16.2, -23.2, 0.7); luz('#fff'); }
  C.restore();
  // montura
  rr(-11, -28, 16, 6, 2.5); fill(eq.p, 1.8);
  rr(-11, -23.5, 16, 2.4, 1); fill(eq.o, 1.2);
  // jinete
  rr(-7, -42, 11, 15, 4.5); fill(eq.p);
  circ(-1.5, -46.5, 6.2); fill(PIEL);
  if (!a.espalda) { ojo(1.5, -47, 1.7, 0.35); ojo(-2.4, -47, 1.6, 0.35); }
  C.beginPath(); C.arc(-1.5, -47.5, 6.6, Math.PI, TAU); C.closePath(); fill(eq.o, 1.8);
  rr(-8.5, -48.5, 14, 2.4, 1.2); fill(ORO, 1.2);
  // maza
  const ang = -1.4 - a.alza * 1.1 + a.golpe * 2.0;
  C.save(); C.translate(3, -38); C.rotate(ang);
  rr(0, -1.6, 14, 3.2, 1.5); fill('#8a5a34', 1.4);
  circ(16, 0, 4.6); fill('#6d6a7e', 1.6);
  for (let i = 0; i < 4; i++) { const an = (i / 4) * TAU + 0.4; poli([16 + Math.cos(an) * 4, Math.sin(an) * 4, 16 + Math.cos(an) * 7.5, Math.sin(an) * 7.5, 16 + Math.cos(an + 0.5) * 4, Math.sin(an + 0.5) * 4]); fill(METAL, 1); }
  circ(-0.5, 0, 2.8); fill(PIEL, 1.3);
  C.restore();
  C.restore();
}

const PIEDRAS_MOLE = [-20, -30, -14, -50, 2, -56, 16, -48, 22, -30, 18, -12, 0, -8, -18, -12];

function mole(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const s = Math.sin(a.anda * 0.8) * m;
  // piernas
  for (const [x, f] of [[-9, s], [9, -s]]) {
    rr(x - 7 + f * 2.5, -14 - Math.max(0, f) * 3, 14, 14, 4); fill(PIEDRA_O);
  }
  C.save();
  C.translate(0, -(m ? Math.abs(Math.cos(a.anda * 0.8)) * 2.2 : Math.sin(a.t * 1.5 + a.semilla) * 0.6));
  C.rotate(s * 0.03);
  // brazos de atrás
  const golpe = a.golpe, alza = a.alza;
  const brazo = (lado) => {
    const sw = lado * s * 3;
    const y = -30 - alza * 14 + golpe * 12 + sw;
    rr(lado * 22 - 8, y - 4, 16, 22, 7); fill(PIEDRA);
    rr(lado * 24 - 9, y + 14, 18, 14, 6); fill(PIEDRA_O);
    if (!TINTE) { circ(lado * 24 - 2, y + 18, 2.2); luz(PIEDRA_L); }
  };
  brazo(-1);
  poli(PIEDRAS_MOLE);
  fill(PIEDRA);
  poli([-14, -46, 0, -52, 12, -45, 4, -38, -10, -38]); luz(PIEDRA_L);
  C.beginPath(); C.moveTo(-8, -22); C.lineTo(-2, -28); C.lineTo(-5, -34); C.moveTo(8, -18); C.lineTo(12, -26);
  trazo(PIEDRA_O, 1.8);
  // musgo
  ell(-10, -47, 7, 3.5, -0.3); fill('#6cbf4a', 1.6);
  ell(10, -50, 6, 3, 0.4); fill('#6cbf4a', 1.6);
  // gema del pecho y ojos del color del equipo
  poli([0, -32, 5, -26, 0, -20, -5, -26]); fill(eq.l, 1.6);
  if (!TINTE) { poli([0, -30, 2.5, -26, 0, -24]); luz('rgba(255,255,255,0.7)'); }
  if (!a.espalda) {
    rr(-9, -45, 7, 4, 2); fill(eq.l, 1.4);
    rr(2, -45, 7, 4, 2); fill(eq.l, 1.4);
    if (!TINTE) { rr(-8, -44.5, 3, 1.6, 0.8); luz('#fff'); rr(3, -44.5, 3, 1.6, 0.8); luz('#fff'); }
  }
  brazo(1);
  C.restore();
}

function hechicera(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const s = Math.sin(a.anda) * m;
  C.save();
  C.translate(0, -rebote(a, 1.1));
  const baculo = () => {
    const ang = -0.12 + a.alza * 0.25 - a.golpe * 0.45;
    C.save(); C.translate(11, -4); C.rotate(ang);
    rr(-1.6, -44, 3.2, 44, 1.6); fill('#7b5a3e', 1.6);
    const brillo = 0.5 + a.alza * 0.5 + Math.sin(a.t * 4) * 0.1;
    if (!TINTE) { circ(0, -48, 7 + brillo * 5); luz(`rgba(140,230,255,${0.25 + brillo * 0.25})`); }
    poli([0, -57, 5, -48, 0, -40, -5, -48]); fill('#8fe6ff', 1.6);
    if (!TINTE) { poli([0, -55, 2.2, -48, 0, -44]); luz('#fff'); }
    C.restore();
  };
  if (a.espalda) baculo();
  // túnica
  C.beginPath();
  C.moveTo(-6, -29); C.lineTo(6, -29); C.lineTo(12 + s, -2); C.quadraticCurveTo(0, 1.5, -12 + s, -2); C.closePath();
  fill(eq.p);
  C.beginPath(); C.moveTo(-11.5 + s, -3.5); C.quadraticCurveTo(0, 0, 11.5 + s, -3.5); trazo('#bff1ff', 3);
  if (!a.espalda) { poli([-2.5, -28, 2.5, -28, 4, -3, -4, -3]); fill('#eaf6ff', 1.4); }
  // pelo
  C.beginPath(); C.moveTo(-8, -38); C.quadraticCurveTo(-11, -24, -6, -21); C.lineTo(6, -21); C.quadraticCurveTo(11, -24, 8, -38); C.closePath();
  fill('#e8f2ff');
  circ(0, -34, 7.4); fill(PIEL);
  if (!a.espalda) {
    ojo(3, -34.5, 1.9, 0.35); ojo(-1.4, -34.5, 1.8, 0.35);
    C.beginPath(); C.arc(1, -31, 1.5, 0.2, Math.PI - 0.2); trazo(OL, 1.1);
    C.beginPath(); C.arc(0, -36, 7.6, Math.PI * 1.08, Math.PI * 1.92); trazo('#e8f2ff', 3.2);
  } else {
    circ(0, -34, 7.4); fill('#e8f2ff');
  }
  // tiara de hielo
  poli([-5, -40, -3, -45, -1, -41, 1, -47, 3, -41, 5, -45, 7, -40]); fill('#9be9ff', 1.4);
  if (!a.espalda) baculo();
  C.restore();
}

function buho(a) {
  const eq = a.eq;
  const flap = Math.sin(a.t * 13 + a.semilla);
  const ala = (lado) => {
    C.save();
    C.translate(lado * 8, -16);
    C.rotate(lado * (0.35 + flap * 0.5));
    ell(lado * 11, 0, 13, 6.5, lado * 0.2); fill('#e2562b');
    ell(lado * 17, 1, 6, 3.8, lado * 0.2); fill('#ffb43a', 1.6);
    C.restore();
  };
  ala(-1); ala(1);
  // llamas en la cabeza
  const ll = Math.sin(a.t * 10) * 1.5;
  poli([-7, -26, -9, -35 + ll, -2, -28]); fill('#ffb43a', 1.6);
  poli([7, -26, 9, -35 - ll, 2, -28]); fill('#ffb43a', 1.6);
  ell(0, -15, 11.5, 13); fill('#f07b2f');
  ell(0, -11, 7.5, 8.5); luz('#ffd790');
  if (!TINTE) {
    for (const [x, y] of [[-3, -12], [3, -12], [0, -8], [-3, -5], [3, -5]]) {
      C.beginPath(); C.moveTo(x - 1.4, y); C.lineTo(x, y + 1.3); C.lineTo(x + 1.4, y); trazo('#e59a4a', 1.1);
    }
  }
  if (!a.espalda) {
    circ(-4.4, -19.5, 4.4); fill('#fff3a8', 1.6);
    circ(4.4, -19.5, 4.4); fill('#fff3a8', 1.6);
    if (!TINTE) {
      circ(-3.6, -19.2, 2.2); luz('#1d1530'); circ(5.2, -19.2, 2.2); luz('#1d1530');
      circ(-3, -20, 0.8); luz('#fff'); circ(5.8, -20, 0.8); luz('#fff');
    }
    poli([-2, -16, 2, -16, 0, -12]); fill('#ffc23d', 1.3);
  }
  rr(-8.5, -8, 17, 3.6, 1.8); fill(eq.p, 1.5);
  poli([5, -6, 10, -1, 6.5, -1.5]); fill(eq.p, 1.3);
  // garras
  C.beginPath(); C.moveTo(-3, -2.5); C.lineTo(-3, 1); C.moveTo(3, -2.5); C.lineTo(3, 1); trazo('#ffb43a', 2.4);
}

function abeja(a) {
  const eq = a.eq;
  const flap = Math.sin(a.t * 42 + a.semilla * 7);
  C.save();
  C.translate(0, Math.sin(a.t * 6 + a.semilla) * 1.2);
  ell(-2, -14 - flap, 3.6, 6.2, -0.4 - flap * 0.3); fill('rgba(255,255,255,0.85)', 1.2);
  ell(2, -14 - flap, 3.4, 5.8, 0.4 + flap * 0.3); fill('rgba(240,250,255,0.85)', 1.2);
  poli([-7.5, -7.5, -10.5, -6.5, -7, -5]); fill('#2b2235', 1);
  ell(0, -8, 6.6, 5.2); fill('#ffcf2e');
  if (!TINTE) {
    C.save(); ell(0, -8, 6.6, 5.2); C.clip();
    C.fillStyle = '#2b2235'; C.fillRect(-3.6, -14, 2.4, 12); C.fillRect(0.6, -14, 2.4, 12);
    C.restore();
    ell(0, -8, 6.6, 5.2); trazo(OL, 1.8);
  }
  circ(5.8, -9.2, 3.8); fill('#2b2235', 1.6);
  if (!a.espalda && !TINTE) { circ(7, -10, 1.3); luz('#fff'); }
  C.beginPath(); C.moveTo(5, -12.5); C.lineTo(6, -16.5); C.moveTo(7.5, -12); C.lineTo(9.5, -15.5); trazo(OL, 1.2);
  circ(6, -16.8, 1.5); fill(eq.l, 1); circ(9.7, -15.8, 1.5); fill(eq.l, 1);
  C.restore();
}

function torreta(a) {
  const eq = a.eq;
  ell(0, -2, 27, 15); fill('#7a5a3c');
  ell(0, -6, 25, 13.5); fill('#a07c58');
  ell(0, -6, 18, 9); luz('#b38d66');
  for (let i = 0; i < 8; i++) {
    const an = (i / 8) * TAU;
    circ(Math.cos(an) * 21, -6 + Math.sin(an) * 11.5, 2); fill('#5f4630', 1);
  }
  // bandera
  rr(-23.5, -38, 2.6, 32, 1.2); fill('#6d4a2c', 1.4);
  poli([-21, -38, -9, -34, -21, -29]); fill(eq.p, 1.5);
  // cañón
  const ang = a.ang ?? 0;
  const ret = a.golpe * 5;
  C.save(); C.translate(0, -14); C.rotate(ang);
  rr(-6 - ret, -6.5, 27, 13, 5.5); fill('#4a5068');
  rr(17 - ret, -7.6, 7, 15.2, 3); fill('#373c52');
  rr(-2 - ret, -4.5, 16, 3, 1.5); luz('rgba(255,255,255,0.25)');
  C.restore();
  circ(0, -14, 9.5); fill('#5a6180');
  circ(-3, -17, 3.4); luz('rgba(255,255,255,0.35)');
  circ(0, -14, 3.2); fill(eq.p, 1.4);
}

export const SPRITES = { escudero, honderos: hondero, ratas: rata, gauchos: gaucho, carpincho, mole, hechicera, buho, abejas: abeja, torreta };

// Altura visual (en casillas) para ubicar barras de vida
export const ALTURA_SPRITE = { escudero: 1.45, honderos: 1.15, ratas: 0.85, gauchos: 1.5, carpincho: 1.65, mole: 2.0, hechicera: 1.75, buho: 1.25, abejas: 0.6, torreta: 1.3 };
export const VUELO = { buho: 1.05, abejas: 0.75 };

export function dibujarSprite(ctx, carta, a) {
  C = ctx;
  SPRITES[carta](a);
}

// ------------------------------------------------------------------ torres

function ladrillos(x0, y0, w, h, paso = 12) {
  if (TINTE) return;
  C.save();
  rr(x0, y0, w, h, 6); C.clip();
  C.strokeStyle = 'rgba(60,50,80,0.28)';
  C.lineWidth = 1.4;
  C.beginPath();
  let fila = 0;
  for (let y = y0 + paso; y < y0 + h; y += paso, fila++) {
    C.moveTo(x0, y); C.lineTo(x0 + w, y);
    for (let x = x0 + (fila % 2 ? 9 : 0); x < x0 + w; x += 18) { C.moveTo(x, y); C.lineTo(x, y + paso); }
  }
  C.stroke();
  C.restore();
}

function estandarte(x, y, w, h, eq) {
  C.beginPath(); C.moveTo(x, y); C.lineTo(x + w, y); C.lineTo(x + w, y + h); C.lineTo(x + w / 2, y + h - 7); C.lineTo(x, y + h); C.closePath();
  fill(eq.p, 2);
  rr(x - 2, y - 2, w + 4, 5, 2); fill(ORO_O, 1.6);
  if (TINTE) return;
  C.beginPath(); C.moveTo(x + 3, y + 4); C.lineTo(x + 3, y + h - 4); trazo('rgba(255,255,255,0.25)', 2);
  // estrella
  const cx = x + w / 2, cy = y + h * 0.42, R = w * 0.28;
  C.beginPath();
  for (let i = 0; i < 10; i++) { const an = -Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 ? R * 0.45 : R; C.lineTo(cx + Math.cos(an) * r, cy + Math.sin(an) * r); }
  C.closePath(); fill('#fff', 1.4);
}

export function torreLateral(ctx, a, parte = 'todo') {
  C = ctx;
  const eq = a.eq;
  if (parte === 'todo' || parte === 'fondo') {
    rr(-47, 14, 94, 30, 10); fill(PIEDRA_O);
    rr(-41, -60, 82, 86, 8); fill(PIEDRA);
    ladrillos(-41, -60, 82, 86);
    rr(-41, -60, 12, 86, 6); luz('rgba(255,255,255,0.12)');
    estandarte(-13, -50, 26, 40, eq);
    rr(-46, -92, 92, 36, 10); fill(PIEDRA_L);
    rr(-38, -88, 76, 22, 8); luz('#c9c5d6');
    // almenas de atrás
    for (const x of [-40, -20, 0, 20, 40]) { rr(x - 6, -100, 12, 10, 3); fill(PIEDRA); }
  }
  if (parte === 'todo' || parte === 'arma') ballesta(a);
  if (parte === 'todo' || parte === 'frente') {
    rr(-46, -66, 92, 9, 4); fill(PIEDRA);
    for (const x of [-38, -19, 0, 19, 38]) { rr(x - 6.5, -75, 13, 12, 3); fill(PIEDRA); }
  }
}

function ballesta(a) {
  const eq = a.eq;
  C.save();
  C.translate(0, -80);
  circ(0, 0, 12); fill('#7a5a3c');
  C.rotate((a.ang ?? -Math.PI / 2) + Math.PI / 2);
  const tensa = a.golpe > 0 ? 1 - a.golpe : 1;
  rr(-3.5, -20, 7, 30, 3); fill('#8a6a48');
  C.beginPath(); C.moveTo(-17, -6); C.quadraticCurveTo(0, -20, 17, -6); trazo(OL, 6); trazo('#b38b5c', 3.6);
  C.beginPath(); C.moveTo(-17, -6); C.lineTo(0, -6 + tensa * 8); C.lineTo(17, -6); trazo('#eee', 1.2);
  if (tensa > 0.6) { rr(-1.5, -26, 3, 24, 1.5); fill('#d9c49a', 1.2); poli([-3.5, -26, 0, -32, 3.5, -26]); fill(METAL, 1.2); }
  circ(0, 4, 4.5); fill(eq.p, 1.5);
  C.restore();
}

export function torreRey(ctx, a, parte = 'todo') {
  C = ctx;
  const eq = a.eq;
  if (parte === 'todo' || parte === 'fondo') {
    rr(-63, 18, 126, 38, 12); fill(PIEDRA_O);
    rr(-55, -78, 110, 104, 10); fill(PIEDRA);
    ladrillos(-55, -78, 110, 104);
    rr(-55, -78, 14, 104, 7); luz('rgba(255,255,255,0.12)');
    // portón
    C.beginPath(); C.moveTo(-15, 26); C.lineTo(-15, 4); C.arc(0, 4, 15, Math.PI, TAU); C.lineTo(15, 26); C.closePath();
    fill('#5b3b25');
    if (!TINTE) { for (const x of [-8, 0, 8]) { C.beginPath(); C.moveTo(x, -9); C.lineTo(x, 26); trazo('rgba(0,0,0,0.3)', 1.6); } }
    estandarte(-44, -66, 22, 38, eq);
    estandarte(22, -66, 22, 38, eq);
    // corona dorada sobre el portón
    poli([-11, -30, -11, -42, -5.5, -36, 0, -45, 5.5, -36, 11, -42, 11, -30]); fill(ORO, 1.8);
    rr(-12, -31, 24, 5, 2); fill(ORO_O, 1.4);
    // plataforma
    rr(-63, -114, 126, 44, 12); fill(PIEDRA_L);
    rr(-54, -110, 108, 30, 10); luz('#c9c5d6');
    for (const x of [-54, -32, -10, 10, 32, 54]) { rr(x - 7, -122, 14, 11, 3); fill(PIEDRA); }
  }
  if (parte === 'todo' || parte === 'arma') canon(a);
  if (parte === 'todo' || parte === 'frente') {
    rr(-63, -80, 126, 10, 4); fill(PIEDRA);
    for (const x of [-34, -12, 12, 34]) { rr(x - 7, -90, 14, 13, 3); fill(PIEDRA); }
    // torrecitas en las esquinas
    for (const lado of [-1, 1]) {
      const x = lado * 55;
      rr(x - 12, -98, 24, 32, 6); fill(PIEDRA);
      poli([x - 15, -96, x, -124, x + 15, -96]); fill(eq.p);
      if (!TINTE) { poli([x - 9, -97, x, -118, x - 2, -97]); luz('rgba(255,255,255,0.22)'); }
      rr(x - 1, -136, 2.4, 14, 1); fill('#6d4a2c', 1.2);
      poli([x + 1.2, -136, x + 13, -132, x + 1.2, -127]); fill(eq.l, 1.4);
    }
  }
}

function canon(a) {
  const eq = a.eq;
  C.save();
  C.translate(0, -96);
  rr(-17, -6, 34, 18, 6); fill('#7a5a3c');
  if (!a.activa) {
    // dormido: tapado con una lona
    ell(0, -6, 18, 12); fill(eq.o);
    ell(-5, -10, 7, 4); luz('rgba(255,255,255,0.2)');
    C.restore();
    return;
  }
  C.rotate((a.ang ?? -Math.PI / 2));
  const ret = a.golpe * 6;
  rr(-8 - ret, -9, 36, 18, 8); fill('#3e4358');
  rr(22 - ret, -10.5, 9, 21, 3.5); fill('#2c3042');
  rr(-4 - ret, -6, 22, 4, 2); luz('rgba(255,255,255,0.22)');
  C.restore();
  circ(0, -96, 9); fill('#4d536b', 1.8);
  circ(0, -96, 3.4); fill(eq.p, 1.2);
}

export function escombros(ctx, medio, semilla = 1) {
  C = ctx;
  const s = medio * 32;
  rr(-s * 0.92, -s * 0.2, s * 1.84, s * 0.95, 10); fill(PIEDRA_O);
  let r = semilla * 9301 + 49297;
  const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
  for (let i = 0; i < 9; i++) {
    const x = (rnd() - 0.5) * s * 1.4, y = (rnd() - 0.6) * s * 0.7, k = 6 + rnd() * 10;
    poli([x - k, y, x - k * 0.3, y - k * 0.9, x + k * 0.8, y - k * 0.5, x + k, y + k * 0.4, x, y + k * 0.6]);
    fill(rnd() < 0.5 ? PIEDRA : PIEDRA_L, 1.8);
  }
}

// ------------------------------------------------------------------ cofres

const COFRES = {
  madera: { cuerpo: '#a86a36', oscuro: '#7a4520', banda: '#6f7088', bandaL: '#a2a3bb', gema: '#78c6ff' },
  plata: { cuerpo: '#c4cee0', oscuro: '#8b97b3', banda: '#5a6d9a', bandaL: '#8ea4d6', gema: '#5ee0ff' },
  oro: { cuerpo: '#ffcf47', oscuro: '#d48d17', banda: '#9b3b1e', bandaL: '#d86a3a', gema: '#ff4d6a' },
};

export function dibujarCofre(ctx, tipo, { abierto = 0, t = 0 } = {}) {
  C = ctx;
  const k = COFRES[tipo] || COFRES.madera;
  ell(0, 26, 40, 9); luz('rgba(0,0,0,0.25)');
  rr(-36, -6, 72, 34, 8); fill(k.cuerpo, 3);
  rr(-36, 14, 72, 14, 6); fill(k.oscuro, 0);
  rr(-36, -6, 72, 34, 8); trazo(OL, 3);
  for (const x of [-24, 18]) { rr(x, -6, 7, 34, 2); fill(k.banda, 2.4); }
  if (abierto > 0) {
    if (!TINTE) {
      const g = C.createRadialGradient(0, -8, 4, 0, -8, 70);
      g.addColorStop(0, `rgba(255,250,210,${0.95 * abierto})`);
      g.addColorStop(1, 'rgba(255,240,160,0)');
      C.fillStyle = g; C.fillRect(-80, -90, 160, 110);
    }
    rr(-34, -12, 68, 10, 4); fill('#3a2418', 2.4);
    C.save(); C.translate(0, -8); C.scale(1, 1 - abierto * 1.6);
    rr(-38, -24, 76, 26, 12); fill(k.cuerpo, 3);
    C.restore();
  } else {
    C.beginPath(); C.moveTo(-38, -4); C.lineTo(-38, -16); C.quadraticCurveTo(-38, -34, -20, -34); C.lineTo(20, -34); C.quadraticCurveTo(38, -34, 38, -16); C.lineTo(38, -4); C.closePath();
    fill(k.cuerpo, 3);
    rr(-30, -30, 26, 8, 4); luz('rgba(255,255,255,0.3)');
    for (const x of [-24, 18]) { rr(x, -33, 7, 29, 2); fill(k.banda, 2.4); }
    rr(-40, -8, 80, 7, 3); fill(k.bandaL, 2.4);
    rr(-8, -12, 16, 18, 4); fill(k.bandaL, 2.4);
    poli([0, -8, 4.5, -3, 0, 2, -4.5, -3]); fill(k.gema, 1.6);
  }
}

// ------------------------------------------------------------------ retratos de cartas

const FONDOS = {
  comun: ['#7fa6d8', '#3b5a92'],
  especial: ['#ffbf63', '#c25e14'],
  epica: ['#d793ff', '#6a2aa8'],
};

const GRUPOS = {
  honderos: [[-12, -4, 0.9], [11, 2, 1]],
  ratas: [[-14, -6, 0.9], [14, -6, 0.9], [0, 2, 1]],
  gauchos: [[-15, -6, 0.85], [15, -6, 0.85], [0, 2, 1]],
  abejas: [[-17, -40, 0.9], [15, -46, 0.9], [-4, -24, 1.1], [18, -16, 0.95], [-20, -10, 0.95]],
};
const ESCALA_RETRATO = { escudero: 2.75, honderos: 2.5, ratas: 3.0, gauchos: 2.3, carpincho: 2.2, mole: 1.95, hechicera: 2.4, buho: 2.9, abejas: 2.6, torreta: 2.5 };
const PIE_RETRATO = { buho: -18, abejas: 0, torreta: -4, mole: 0, carpincho: 0 };

export function retrato(id, rareza, w = 160, h = 200, equipo = 0) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  C = ctx;
  const [c1, c2] = FONDOS[rareza] || FONDOS.comun;
  const g = ctx.createRadialGradient(w / 2, h * 0.4, 8, w / 2, h * 0.5, h * 0.75);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // rayos
  ctx.save(); ctx.translate(w / 2, h * 0.45); ctx.globalAlpha = 0.13; ctx.fillStyle = '#fff';
  for (let i = 0; i < 10; i++) { ctx.rotate(TAU / 10); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-10, -h); ctx.lineTo(10, -h); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(w / 2, h * 0.86, w * 0.36, h * 0.07, 0, 0, TAU); ctx.fill();
  const esc = (w / 160) * 2.9;
  if (id === 'meteorito' || id === 'chispas') {
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.scale(esc, esc);
    if (id === 'meteorito') iconoMeteorito(); else iconoChispas();
    ctx.restore();
    return cv;
  }
  const a = { eq: EQUIPOS[equipo], anda: 0, mov: false, alza: 0, golpe: 0, espalda: false, t: 0.4, semilla: 1, ang: -0.5 };
  const lista = GRUPOS[id] || [[0, 0, 1]];
  const k = (ESCALA_RETRATO[id] || 2.5) * (w / 160);
  const dxBase = id === 'carpincho' ? -5 : 0;
  for (const [dx, dy, s] of lista) {
    ctx.save();
    ctx.translate(w / 2 + (dx + dxBase) * k, h * 0.86 + ((PIE_RETRATO[id] || 0) + dy) * k);
    ctx.scale(k * s, k * s);
    a.semilla = dx + dy;
    SPRITES[id](a);
    ctx.restore();
  }
  return cv;
}

function iconoMeteorito() {
  for (let i = 0; i < 5; i++) {
    C.beginPath(); C.moveTo(-26 + i * 3, -30 + i * 2); C.lineTo(2, 2); C.lineWidth = 10 - i * 1.6;
    C.strokeStyle = ['#ffef9a', '#ffc43d', '#ff8a2a', '#ff5a2a', '#c8321e'][i]; C.lineCap = 'round'; C.globalAlpha = 0.85; C.stroke();
  }
  C.globalAlpha = 1;
  circ(8, 8, 15); fill('#6b4a3a', 2.6);
  circ(3, 3, 6); luz('#8d6a55');
  circ(13, 12, 4); luz('#4f3328');
  circ(10, 2, 3); luz('#ff9f3a');
}

function iconoChispas() {
  ell(0, -22, 30, 11); fill('#5b5a7a', 2.4);
  ell(-10, -26, 13, 9); fill('#6d6c8e', 2.4);
  ell(10, -27, 14, 10); fill('#6d6c8e', 2.4);
  for (const [x, y, s] of [[-18, 0, 1], [-4, 8, 1.2], [10, -2, 1], [20, 12, 0.9], [-12, 20, 0.9], [4, 24, 1.1]]) {
    C.save(); C.translate(x, y); C.scale(s, s);
    poli([0, -8, 2.4, -2.4, 8, 0, 2.4, 2.4, 0, 8, -2.4, 2.4, -8, 0, -2.4, -2.4]);
    fill('#fff27a', 1.6);
    circ(0, 0, 2); luz('#fff');
    C.restore();
  }
}

export function lienzoCofre(tipo, w = 120, h = 100, opciones = {}) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.translate(w / 2, h * 0.58);
  const k = w / 100;
  ctx.scale(k, k);
  dibujarCofre(ctx, tipo, opciones);
  return cv;
}
