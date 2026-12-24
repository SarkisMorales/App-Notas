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
export const tinteActual = () => TINTE;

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
// vaivén del brazo al caminar (o muy suave quieto)
function vaiven(a, k = 0.25) { return a.mov ? Math.sin(a.anda) * k : Math.sin(a.t * 2 + a.semilla) * 0.05; }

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
  const ang = -1.15 - a.alza * 1.25 + a.golpe * 1.95 + vaiven(a, 0.22) * (1 - a.alza);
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
    let ang = 1.0 + Math.sin(a.t * 3 + a.semilla) * 0.1 + vaiven(a, 0.3);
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
    const ang = -0.9 - a.alza * 1.3 + a.golpe * 1.9 + vaiven(a, 0.3) * (1 - a.alza);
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
    const ang = -0.12 + a.alza * 0.25 - a.golpe * 0.45 + vaiven(a, 0.08);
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

// ------------------------------------------------------------------ personajes nuevos (v1.3)

function pomberito(a) {
  const eq = a.eq;
  piernas(a, '#6b4a2e', '#3b2a20', 2.6, 5.5, 4);
  C.save();
  C.translate(0, -rebote(a, 1.7));
  const pincho = () => {
    const ang = -0.5 - a.alza * 1.1 + a.golpe * 1.7;
    C.save(); C.translate(5, -11); C.rotate(ang);
    rr(-2, -1.1, 15, 2.2, 1); fill('#8a5a34', 1.2);
    poli([13, -2.4, 19.5, 0, 13, 2.4]); fill('#efe6cc', 1.2);
    circ(0, 0, 2.2); fill('#c78a5a', 1.2);
    C.restore();
  };
  if (a.espalda) pincho();
  ell(0, -10, 7, 6.5); fill('#9a6a3e');
  if (!TINTE) {
    C.beginPath();
    for (let i = 0; i < 5; i++) { const x = -5 + i * 2.5; C.moveTo(x, -5.2); C.lineTo(x + 0.9, -2.9); }
    trazo('#6b4a2e', 1.1);
  }
  rr(-6.5, -12.5, 13, 3, 1.4); fill(eq.p, 1.3);
  circ(0.5, -19, 6); fill('#c78a5a');
  if (!a.espalda) {
    C.beginPath(); C.moveTo(-3.5, -17.2); C.quadraticCurveTo(1.2, -9.5, 6.2, -17.2); C.closePath(); fill('#7a5232', 1.3);
    ojo(3.2, -20.2, 1.6, 0.35); ojo(-0.6, -20.2, 1.5, 0.35);
    circ(5.8, -18, 1.7); fill('#b0703f', 1.1);
  }
  // sombrero de paja
  ell(0.5, -23.5, 11.5, 3.1); fill('#e8c46a');
  C.beginPath(); C.moveTo(-5, -24); C.quadraticCurveTo(0.5, -33.5, 6, -24); C.closePath(); fill('#e8c46a');
  rr(-5, -25.8, 11, 2.2, 1); fill(eq.p, 1);
  if (!TINTE) { C.beginPath(); C.moveTo(-8.5, -23); C.lineTo(9.5, -23); trazo('rgba(160,110,40,0.6)', 0.9); }
  if (!a.espalda) pincho();
  C.restore();
}

function tatu(a) {
  const eq = a.eq;
  piernas(a, '#b89a7a', '#8a6a4e', 4, 7, 5.5);
  C.save();
  C.translate(0, -rebote(a, 1.3));
  C.beginPath(); C.moveTo(-8, -9); C.quadraticCurveTo(-16, -6, -17, -1.5); trazo(OL, 4.4); trazo('#c9ab8a', 2.4);
  const brazo = () => {
    let ang = 0.9 + Math.sin(a.t * 3 + a.semilla) * 0.08;
    if (a.alza > 0) ang = 0.9 - a.alza * 3.3;
    else if (a.golpe > 0) ang = 0.9 - a.golpe * 1.1;
    C.save(); C.translate(4, -17); C.rotate(ang);
    rr(0, -1.8, 9, 3.6, 1.8); fill('#c9ab8a', 1.4);
    if (a.golpe < 0.3) {
      C.save(); C.translate(10, 0); C.rotate(-ang * 0.4);
      rr(-1.7, -6, 3.4, 9, 1.2); fill('#e2443a', 1.2);
      rr(-1.7, -3, 3.4, 2, 0.5); luz('#ffd34a');
      C.beginPath(); C.moveTo(0, -6); C.quadraticCurveTo(2, -8.5, 1, -10); trazo('#5a3b22', 1);
      if (!TINTE) { circ(1, -10.6, 1.5 + Math.sin(a.t * 30 + a.semilla) * 0.5); luz('#ffe36b'); }
      C.restore();
    }
    circ(9.5, 0, 2.3); fill('#c9ab8a', 1.2);
    C.restore();
  };
  if (a.espalda) brazo();
  // caparazón con bandas
  ell(-1, -16, 10, 10.5); fill('#a88a6a');
  if (!TINTE) {
    C.save(); ell(-1, -16, 10, 10.5); C.clip();
    for (let i = 0; i < 5; i++) { C.fillStyle = i % 2 ? '#8f7356' : '#bc9e7e'; C.fillRect(-12 + i * 4.7, -28, 2.4, 24); }
    C.restore();
    ell(-1, -16, 10, 10.5); trazo(OL, 2.2);
  }
  rr(-11, -15, 20, 3.4, 1.6); fill(eq.p, 1.4);
  if (!a.espalda) { ell(4, -12.5, 4.2, 6); fill('#f0d8b8', 1.6); }
  // cabeza
  C.save(); C.translate(5, -26);
  ell(-3.5, -4, 2, 3.6, -0.3); fill('#c9ab8a', 1.4);
  ell(0, 0, 5.6, 5); fill('#c9ab8a');
  ell(6, 1.6, 5, 2.6, 0.25); fill('#d6bb9a', 1.6);
  circ(10.6, 2.8, 1.4); fill(OL, 0);
  if (!a.espalda) ojo(1.5, -1, 1.6, 0.35);
  rr(-5, -5.8, 8, 2.4, 1); fill(eq.l, 1);
  C.restore();
  if (!a.espalda) brazo();
  C.restore();
}

function condor(a) {
  const eq = a.eq;
  const planeo = 0.5 + 0.5 * Math.sin(a.t * 1.3 + a.semilla);
  const flap = Math.sin(a.t * 7.5 + a.semilla) * (0.25 + 0.75 * (1 - planeo)) + a.golpe * 0.5;
  const ala = (lado) => {
    C.save();
    C.translate(lado * 5, -17);
    C.rotate(lado * (0.12 + flap * 0.42));
    C.beginPath(); C.moveTo(0, -3); C.quadraticCurveTo(lado * 14, -10, lado * 27, -4);
    for (let i = 0; i < 4; i++) { C.lineTo(lado * (27 - i * 3.3), 1.2 + i * 1.3); C.lineTo(lado * (24 - i * 3.3), -0.6 + i * 1.3); }
    C.quadraticCurveTo(lado * 10, 5.5, 0, 4); C.closePath(); fill('#2e2a3a');
    C.beginPath(); C.moveTo(lado * 5, 1.4); C.quadraticCurveTo(lado * 13, -2.5, lado * 20, -0.4); trazo('#e8e6f0', 2.2);
    C.restore();
  };
  ala(-1); ala(1);
  // cola
  poli([-7, -11, -14, -6, -13, -3, -6, -8]); fill('#2e2a3a', 1.8);
  ell(0, -14, 8.2, 9.2); fill('#3a3548');
  rr(-6.5, -10.5, 13, 2.6, 1.2); fill(eq.p, 1.3);
  C.beginPath(); C.moveTo(-2.5, -5); C.lineTo(-2.5, -1); C.moveTo(2.5, -5); C.lineTo(2.5, -1); trazo('#e9c46a', 2.2);
  // cabeza: se va para atrás al cargar y pica al golpear
  C.save(); C.translate(-a.alza * 2 + a.golpe * 4, a.golpe * 2);
  ell(1, -21.5, 7.2, 3.6); fill('#f4f2fa');
  circ(4, -25.5, 4.4); fill('#e3857a');
  poli([7.4, -27.2, 12.6, -25.8, 11.6, -22.2, 8, -23.6]); fill('#ebe2c8', 1.6);
  if (!a.espalda) ojo(5, -26.6, 1.4, 0.4);
  C.restore();
}

function yaguarete(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const ph = a.anda * 1.3;
  const s = Math.sin(ph) * m;
  const bob = m * Math.abs(Math.cos(ph)) * 1.8;
  const pel = '#f0a83a', pelO = '#c97f22', mancha = '#3a2418';
  C.beginPath(); C.moveTo(-14, -15);
  C.quadraticCurveTo(-24, -13 + Math.sin(a.t * 4 + a.semilla) * 3, -25, -23 + Math.sin(a.t * 3 + a.semilla) * 2);
  trazo(OL, 5); trazo(pel, 3);
  for (const [x, f] of [[-11, s], [-5, -s], [6, -s], [12, s]]) { rr(x - 2.5 + f * 2.6, -9 - Math.max(0, f) * 2.6, 5, 9, 2.4); fill(pelO, 1.6); }
  C.save();
  C.translate(a.golpe * 5 - a.alza * 1.5, -bob + a.alza * 1.8 - a.golpe * 2);
  ell(0, -15, 15, 7.5); fill(pel);
  ell(2, -11.5, 10, 3.4); luz('#ffe2b0');
  if (!TINTE) {
    for (const [x, y, r] of [[-9, -17, 1.9], [-4, -19, 1.6], [1, -16, 1.8], [6, -18.5, 1.5], [-6, -13, 1.4], [8.5, -14.5, 1.3], [-12, -14, 1.2]]) {
      circ(x, y, r); trazo(mancha, 1.3); circ(x + 0.3, y + 0.2, r * 0.45); luz(mancha);
    }
  }
  rr(9, -22, 3.4, 9, 1.4); fill(eq.p, 1.3);
  C.save(); C.translate(13, -20); C.rotate(-a.alza * 0.15 + a.golpe * 0.2);
  circ(-1, -9, 2.4); fill(pel, 1.5); circ(5, -10, 2.4); fill(pel, 1.5);
  circ(3, -3, 7); fill(pel);
  ell(8.5, -0.8, 3.9, 3); fill('#ffe2b0', 1.5);
  circ(11.6, -2.2, 1.3); fill('#4a2a2a', 1);
  if (a.golpe > 0 || a.alza > 0.4) { poli([6, 1.4, 11.5, 1.8, 8.5, 4.2]); fill('#fff', 1); }
  if (!a.espalda) ojo(5.2, -4.6, 1.6, 0.35);
  if (!TINTE) { circ(0, -2, 1); luz(mancha); circ(-1.5, -5, 0.9); luz(mancha); }
  C.restore();
  if (a.alza > 0 || a.golpe > 0) {
    C.save(); C.translate(10, -13); C.rotate(-1.3 * a.alza + 1.1 * a.golpe);
    rr(0, -2.2, 9, 4.4, 2.2); fill(pel, 1.5);
    circ(9.5, 0, 2.7); fill(pel, 1.4);
    if (!TINTE) { C.beginPath(); C.moveTo(11, -2); C.lineTo(13.5, -2.6); C.moveTo(11.6, 0); C.lineTo(14.2, 0); C.moveTo(11, 2); C.lineTo(13.5, 2.6); trazo('#fff', 1); }
    C.restore();
  }
  C.restore();
}

function granadero(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const galope = a.cargando ? 1.7 : 1;
  const ph = a.anda * 1.1 * (a.cargando ? 1.25 : 1);
  const s = Math.sin(ph) * m;
  const bob = m * Math.abs(Math.cos(ph)) * (a.cargando ? 3 : 1.8);
  const cab = '#7a4a2c', cabO = '#5a3420';
  for (const [x, f] of [[-12, s], [-6, -s], [8, -s], [13, s]]) {
    const lift = Math.max(0, f) * 3 * galope;
    rr(x - 2.2 + f * 3 * galope, -12 - lift, 4.4, 12, 2); fill(cabO, 1.6);
    rr(x - 2.6 + f * 3 * galope, -3 - lift, 5.2, 3, 1.2); fill('#2a1d16', 1.2);
  }
  C.save();
  C.translate(0, -bob);
  C.rotate(a.cargando ? 0.05 : 0);
  C.beginPath(); C.moveTo(-15, -22); C.quadraticCurveTo(-23 - galope * 2, -19 + s * 2, -21 - galope * 3, -10 + (galope - 1) * 6);
  trazo(OL, 5.5); trazo('#2a1d16', 3.5);
  ell(-1, -20, 16, 8.5); fill(cab);
  ell(-3, -23.5, 9, 3.4); luz('#9a6440');
  rr(-9, -28.5, 13, 9, 3); fill(eq.p, 1.8);
  rr(-9, -21.8, 13, 2.2, 1); fill(ORO, 1.1);
  C.beginPath(); C.moveTo(8, -25); C.lineTo(15, -36); C.lineTo(21.5, -33); C.lineTo(14.5, -18); C.closePath(); fill(cab);
  C.beginPath(); C.moveTo(9.5, -27); C.quadraticCurveTo(12.5, -37, 17, -38.5); trazo('#2a1d16', 3.2);
  poli([16.5, -37, 17.5, -42.5, 20.5, -37.5]); fill(cab, 1.4);
  rr(16.5, -38.5, 11.5, 7.2, 3.4); fill(cab);
  if (!TINTE) { circ(26.6, -33.6, 0.9); luz('#2a1d16'); circ(20.5, -35.8, 1.2); luz('#1d1530'); circ(20.8, -36.2, 0.45); luz('#fff'); }
  // jinete
  rr(-6, -44.5, 10, 16.5, 4); fill(eq.p);
  if (!TINTE) { C.beginPath(); C.moveTo(-5, -43.5); C.lineTo(3, -31.5); trazo('#fff', 1.9); }
  rr(-6.5, -33.5, 11, 2.4, 1); fill(ORO, 1);
  circ(-1, -49, 5.6); fill(PIEL);
  if (!a.espalda) {
    ojo(1.7, -49.6, 1.5, 0.35);
    C.beginPath(); C.moveTo(-0.6, -46.4); C.quadraticCurveTo(2, -47.9, 4.6, -46.1); trazo('#3b2416', 1.5);
  }
  rr(-6, -61.5, 10, 10.5, 2.5); fill('#22223a');
  rr(-6, -53.2, 10, 2.4, 1); fill(ORO, 1);
  rr(-1.5, -51.6, 7.5, 2, 1); fill('#22223a', 1.2);
  circ(-1, -63, 2.3); fill(eq.l, 1.2);
  // lanza: arriba al pasear, adelante al galope
  const ang = a.cargando ? -0.1 : -1.25 - a.alza * 0.35 + a.golpe * 1.05;
  C.save(); C.translate(2, -40); C.rotate(ang);
  rr(-8, -1.2, 40, 2.4, 1.2); fill('#8a5a34', 1.3);
  poli([32, -2.6, 39.5, 0, 32, 2.6]); fill(METAL_L, 1.2);
  poli([25, -1.2, 25, -8, 31, -4.6]); fill(eq.l, 1.1);
  if (!TINTE) { poli([25, -3.5, 25, -5.8, 28.6, -4.6]); luz('#fff'); }
  circ(-1, 0, 2.4); fill(PIEL, 1.2);
  C.restore();
  C.restore();
}

function hormiguero(a) {
  const eq = a.eq;
  const late = 0.5 + 0.5 * Math.sin(a.t * 3 + a.semilla);
  C.save(); C.scale(1 + late * 0.025, 1 - late * 0.025);
  ell(0, -2, 28, 12); fill('#7a5232');
  C.beginPath(); C.moveTo(-26, -2); C.quadraticCurveTo(-18, -31, 0, -35); C.quadraticCurveTo(18, -31, 26, -2); C.closePath(); fill('#a87448');
  if (!TINTE) {
    C.beginPath(); C.moveTo(-15, -12); C.quadraticCurveTo(-10, -26, 0, -30); trazo('rgba(255,230,180,0.35)', 3.2);
    for (const [x, y] of [[-8, -6], [6, -18], [15, -6], [-17, -10], [2, -9], [-4, -24], [10, -27]]) { circ(x, y, 1.3); luz('#c89a68'); }
  }
  ell(0, -21, 5.2, 3.4); fill('#3a2416', 1.6);
  ell(-12, -8, 3.6, 2.3); fill('#3a2416', 1.4);
  ell(13, -10, 3.6, 2.3); fill('#3a2416', 1.4);
  C.restore();
  rr(15, -42, 2.2, 28, 1); fill('#6d4a2c', 1.2);
  poli([17.2, -42, 28, -38, 17.2, -34]); fill(eq.p, 1.3);
  if (!TINTE) {
    for (let i = 0; i < 4; i++) {
      const k = (a.t * 0.22 + i / 4 + a.semilla * 0.1) % 1;
      const x = -21 + k * 42, y = -3 - Math.sin(k * Math.PI) * 28;
      circ(x, y, 1.4); luz('#2a1a12'); circ(x + 1.6, y - 0.2, 1); luz('#2a1a12');
    }
  }
}

function hormiga(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const s = Math.sin(a.anda * 1.7) * m;
  C.beginPath();
  for (const [x, f] of [[-5, s], [0, -s], [5, s]]) { C.moveTo(x, -6); C.lineTo(x - 2.4 + f * 2.6, -0.4); C.moveTo(x, -6); C.lineTo(x + 2.4 - f * 2.6, -0.4); }
  trazo(OL, 1.7);
  C.save(); C.translate(a.golpe * 2, -m * Math.abs(Math.cos(a.anda * 1.7)) * 1.1);
  ell(-7.5, -8.5, 5.2, 4.4); fill('#b5402a');
  rr(-9.5, -11, 3, 5, 1.2); fill(eq.p, 1);
  ell(-1, -9, 3.2, 2.7); fill('#b5402a', 1.6);
  circ(5, -11, 4.2); fill('#c24a30');
  C.beginPath(); C.moveTo(6, -14); C.quadraticCurveTo(8.5, -19, 11.5, -18); C.moveTo(4, -14.6); C.quadraticCurveTo(5.2, -20, 8.4, -20.4); trazo(OL, 1.1);
  const mo = a.golpe * 0.5 - a.alza * 0.3;
  C.save(); C.translate(8.5, -9.6); C.rotate(-0.4 - mo); poli([0, -0.8, 4.2, 0, 0, 1]); fill('#5a1d12', 1); C.restore();
  C.save(); C.translate(8.5, -9.6); C.rotate(0.4 + mo); poli([0, -0.8, 4.2, 0, 0, 1]); fill('#5a1d12', 1); C.restore();
  if (!a.espalda && !TINTE) { circ(6.6, -12, 1.2); luz('#fff'); circ(7, -12, 0.65); luz('#1d1530'); }
  C.restore();
}

function catapulta(a) {
  const eq = a.eq;
  const lado = Math.cos(a.ang ?? 0) >= 0 ? 1 : -1;
  C.save(); C.scale(lado, 1);
  // brazo: atrás en reposo, se tensa al cargar y golpea el tope al disparar
  const pivX = -2, pivY = -17;
  let ang = Math.PI + 0.25 - a.alza * 0.35;
  if (a.golpe > 0) ang = Math.PI + 0.25 + 1.75 * a.golpe;
  const brazo = () => {
    C.save(); C.translate(pivX, pivY); C.rotate(ang);
    rr(-3, -2, 27, 4, 2); fill('#8a5a34', 1.6);
    ell(25, -1, 5.5, 3.6); fill('#6d4a2c', 1.6);
    if (a.golpe < 0.2) { circ(25, -4, 4.2); fill('#8b86a0', 1.5); if (!TINTE) { circ(23.6, -5.4, 1.3); luz('#d8d5e3'); } }
    C.restore();
  };
  // soga tensada
  if (!TINTE) { C.beginPath(); C.moveTo(-18, -12); C.lineTo(pivX + Math.cos(ang) * 14, pivY + Math.sin(ang) * 14); trazo('#c8a46a', 1.3); }
  rr(-22, -15, 40, 6, 2.2); fill('#9a6a3e');
  brazo();
  poli([-7, -14, -3.5, -31, 1, -31, 5, -14]); fill('#8a5a34');
  rr(-6, -33.5, 11, 4.2, 1.6); fill('#6d4a2c');
  if (!TINTE) { circ(pivX, pivY, 2); luz('#3a2416'); }
  for (const x of [-15, 12]) {
    circ(x, -6, 6.2); fill('#6d4a2c');
    if (!TINTE) { C.beginPath(); for (let i = 0; i < 3; i++) { const an = i * Math.PI / 3; C.moveTo(x + Math.cos(an) * 5, -6 + Math.sin(an) * 5); C.lineTo(x - Math.cos(an) * 5, -6 - Math.sin(an) * 5); } trazo('#4a3020', 1.2); }
    circ(x, -6, 2); fill('#3a2416', 1.2);
  }
  rr(-25, -30, 2.2, 22, 1); fill('#6d4a2c', 1.2);
  poli([-22.8, -30, -13, -26.5, -22.8, -23]); fill(eq.p, 1.3);
  C.restore();
}

function globo(a) {
  const eq = a.eq;
  const bal = Math.sin(a.t * 1.6 + a.semilla) * 0.06;
  C.save();
  C.scale(0.88, 0.88);
  C.rotate(bal);
  C.beginPath(); C.moveTo(-8, -14); C.lineTo(-12.5, -28); C.moveTo(8, -14); C.lineTo(12.5, -28); C.moveTo(-3, -14); C.lineTo(-4.5, -27); C.moveTo(3, -14); C.lineTo(4.5, -27);
  trazo('#5a3b22', 1.2);
  // piloto con antiparras
  circ(0, -16.5, 4.4); fill(PIEL, 1.6);
  if (!a.espalda && !TINTE) { rr(-3.6, -18.4, 7.2, 2.6, 1.3); luz('#4a5068'); circ(-1.6, -17.1, 1); luz('#bfe6ff'); circ(1.8, -17.1, 1); luz('#bfe6ff'); }
  rr(-9, -14, 18, 11, 2.5); fill('#b07a40');
  if (!TINTE) { C.beginPath(); for (let i = 1; i < 4; i++) { C.moveTo(-9 + i * 4.5, -13); C.lineTo(-9 + i * 4.5, -4); } C.moveTo(-8, -8.5); C.lineTo(8, -8.5); trazo('rgba(90,58,30,0.6)', 1); }
  rr(-10, -15.5, 20, 3, 1.4); fill('#8a5a34', 1.4);
  if (a.golpe < 0.25) {
    const y = 1 + a.alza * 2;
    C.beginPath(); C.moveTo(0, -3); C.lineTo(0, y - 3.5); trazo('#5a3b22', 1);
    circ(0, y, 4.4); fill('#2d3140', 1.6);
    if (!TINTE) { circ(-1.4, y - 1.4, 1.2); luz('rgba(255,255,255,0.4)'); circ(2.6, y - 4.4, 1.3 + Math.sin(a.t * 28) * 0.4); luz('#ffd34a'); }
  }
  const tela = () => { C.beginPath(); C.moveTo(-12, -28); C.bezierCurveTo(-31, -41, -27, -74, 0, -74); C.bezierCurveTo(27, -74, 31, -41, 12, -28); C.closePath(); };
  tela(); fill(eq.p);
  if (!TINTE) {
    C.save(); tela(); C.clip();
    C.fillStyle = 'rgba(255,255,255,0.92)';
    for (const x of [-11, 11]) { C.beginPath(); C.ellipse(x, -50, 5, 26, x < 0 ? 0.12 : -0.12, 0, TAU); C.fill(); }
    C.fillStyle = eq.o; C.globalAlpha = 0.35; C.beginPath(); C.ellipse(20, -48, 12, 26, 0, 0, TAU); C.fill(); C.globalAlpha = 1;
    C.restore();
    tela(); trazo(OL, 2.2);
    ell(-13, -57, 3.6, 8, 0.35); luz('rgba(255,255,255,0.45)');
  }
  rr(-13, -31.5, 26, 4.2, 2); fill(ORO, 1.4);
  C.restore();
}

// ------------------------------------------------------------------ personajes nuevos (v1.7)

function nandu(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const s = Math.sin(a.anda * 1.2) * m;
  const bob = m * Math.abs(Math.cos(a.anda * 1.2)) * 2;
  for (const [x, f] of [[-2, s], [3, -s]]) {
    const lift = Math.max(0, f) * 3;
    C.beginPath(); C.moveTo(x, -15 - bob); C.lineTo(x + f * 4, -7 - lift); C.lineTo(x + f * 3 + 1, -lift);
    trazo(OL, 4.2); trazo('#e6b86a', 2.2);
    C.beginPath(); C.moveTo(x + f * 3 - 1.5, -lift); C.lineTo(x + f * 3 + 5, -lift); trazo(OL, 3.4); trazo('#e6b86a', 1.6);
  }
  C.save(); C.translate(0, -bob);
  poli([-9, -22, -17, -27, -15, -19, -18, -14, -9, -15]); fill('#8d8a9c', 1.8);
  ell(0, -20, 11, 8); fill('#a9a6b6');
  ell(2, -17.5, 6, 4); luz('#d6d2df');
  ell(-2, -21.5, 7, 4.5, 0.2); fill('#8d8a9c', 1.6);
  const pk = a.golpe * 5 - a.alza * 2;
  C.beginPath(); C.moveTo(6, -24); C.quadraticCurveTo(9 + pk * 0.3, -32, 9 + pk, -40 + a.golpe * 6);
  trazo(OL, 6.6); trazo('#b8b5c4', 4.2);
  rr(4, -29, 7, 3.2, 1.4); fill(eq.p, 1.2);
  C.save(); C.translate(9 + pk, -41 + a.golpe * 6);
  ell(0, 0, 4.4, 3.5); fill('#b8b5c4', 1.6);
  poli([3, -1.2, 8.8, 0.4, 3, 1.7]); fill('#e6b86a', 1.2);
  if (!a.espalda) ojo(1.2, -0.8, 1.3, 0.4);
  C.restore();
  C.restore();
}

function tucan(a) {
  const eq = a.eq;
  const flap = Math.sin(a.t * 11 + a.semilla);
  const ala = (lado) => {
    C.save(); C.translate(lado * 3, -15); C.rotate(lado * (0.25 + flap * 0.55));
    ell(lado * 9, 0, 10, 4.5, lado * 0.15); fill('#2a2433');
    ell(lado * 13, 1, 4.5, 2.4, lado * 0.15); luz('#4a4258');
    C.restore();
  };
  ala(-1);
  poli([-6, -12, -13, -9, -12, -6, -6, -9]); fill('#2a2433', 1.6);
  ell(0, -14, 7.5, 8); fill('#2a2433');
  ell(2.5, -16, 4.5, 5); fill('#fff4c2', 1.4);
  rr(-5, -9, 10, 2.4, 1.1); fill(eq.p, 1.1);
  C.beginPath(); C.moveTo(-2, -6.5); C.lineTo(-2, -3); C.moveTo(2, -6.5); C.lineTo(2, -3); trazo('#6aa0d8', 1.8);
  const ab = a.golpe * 0.35 + a.alza * 0.1;
  C.save(); C.translate(3, -21);
  circ(0, 0, 4.8); fill('#2a2433');
  C.save(); C.rotate(ab * 0.6); poli([3, 0.8, 14, 1.4, 3, 3.4]); fill('#ffcf3a', 1.4); C.restore();
  C.save(); C.rotate(-ab); poli([3, -3, 16, -1.5, 15, 1, 3, 0.8]); fill('#ff9a2a', 1.6);
  if (!TINTE) { poli([12, -1.8, 16, -1.5, 15.4, 0.4]); luz('#e2443a'); }
  C.restore();
  if (!a.espalda) { circ(1.4, -1, 2); fill('#7fe0ff', 1); if (!TINTE) { circ(1.8, -1, 0.9); luz('#1d1530'); } }
  C.restore();
  ala(1);
}

function murcielago(a) {
  const eq = a.eq;
  const flap = Math.sin(a.t * 30 + a.semilla * 5);
  C.save(); C.translate(0, Math.sin(a.t * 7 + a.semilla) * 1.5);
  const ala = (lado) => {
    C.save(); C.translate(lado * 3, -12); C.rotate(lado * flap * 0.5);
    C.beginPath(); C.moveTo(0, -2); C.quadraticCurveTo(lado * 8, -9, lado * 14, -4);
    C.quadraticCurveTo(lado * 11, -1, lado * 10, 1.5); C.quadraticCurveTo(lado * 7, -0.5, lado * 5, 2.5); C.quadraticCurveTo(lado * 3, 0, 0, 2); C.closePath();
    fill('#4a3a5e', 1.5);
    C.restore();
  };
  ala(-1); ala(1);
  poli([-3.5, -14.5, -4.8, -21, -0.8, -16]); fill('#5d4a72', 1.3);
  poli([3.5, -14.5, 4.8, -21, 0.8, -16]); fill('#5d4a72', 1.3);
  ell(0, -11, 5, 5.5); fill('#5d4a72', 1.6);
  rr(-4.5, -8.6, 9, 2, 1); fill(eq.p, 1);
  if (!a.espalda && !TINTE) {
    circ(-1.8, -12.5, 1.2); luz('#ffe36b'); circ(1.8, -12.5, 1.2); luz('#ffe36b');
    poli([-1.4, -9.8, -0.8, -7.8, -0.2, -9.8]); luz('#fff'); poli([0.2, -9.8, 0.8, -7.8, 1.4, -9.8]); luz('#fff');
  }
  C.restore();
}

function cerbatanera(a) {
  const eq = a.eq;
  piernas(a, '#7a5a3c', '#5a3b22', 3.2, 7.5, 5);
  C.save(); C.translate(0, -rebote(a, 1.2));
  rr(-9, -32, 9, 19, 4); fill('#2b1d18');
  poli([-8, -8, -6.5, -21, 6.5, -21, 8, -8]); fill('#5a8a3a');
  rr(-7, -12.5, 14, 2.6, 1.2); fill(eq.p, 1.2);
  if (!TINTE) { C.beginPath(); C.moveTo(-5, -19); C.lineTo(0, -15); C.lineTo(5, -19); trazo('#e9d38a', 1.2); }
  circ(0.5, -27, 7); fill(PIEL);
  if (!a.espalda) {
    ojo(3.2, -27.5, 1.6, 0.4);
    C.beginPath(); C.moveTo(2.4, -23.6); C.lineTo(4.8, -23.6); trazo(OL, 1.1);
  } else { rr(-6, -31, 13, 9, 4); luz('#2b1d18'); }
  rr(-6.5, -33, 14, 3, 1.4); fill(eq.p, 1.3);
  poli([-6, -32, -11, -39, -4, -33]); fill('#e8c46a', 1.2);
  const apunta = Math.max(a.alza, a.golpe > 0 ? 1 : 0);
  C.save(); C.translate(4, -24 + (1 - apunta) * 6); C.rotate((1 - apunta) * 0.9 - 0.05);
  rr(-2, -1.3, 26, 2.6, 1.2); fill('#b58a4a', 1.4);
  rr(18, -1.8, 3, 3.6, 1); fill(eq.p, 1);
  if (a.golpe > 0.5 && !TINTE) { circ(27, 0, 3 * a.golpe); luz('rgba(255,255,255,0.75)'); }
  C.restore();
  circ(6, -21 + (1 - apunta) * 4, 2.3); fill(PIEL, 1.2);
  C.restore();
}

function llama(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const s = Math.sin(a.anda) * m;
  const bob = m * Math.abs(Math.cos(a.anda)) * 1.3;
  const lana = '#f2e6cf', lanaO = '#d8c6a4';
  for (const [x, f] of [[-9, s], [-4, -s], [5, -s], [10, s]]) { rr(x - 2 + f * 2.2, -11 - Math.max(0, f) * 2.4, 4, 11, 2); fill(lanaO, 1.5); }
  C.save(); C.translate(0, -bob);
  poli([-12, -19, -17, -23, -15, -15]); fill(lana, 1.4);
  ell(0, -17, 13, 7.5); fill(lana);
  if (!TINTE) for (const [x, y] of [[-8, -19], [-3, -21], [3, -20], [8, -18], [-5, -14], [2, -14]]) { circ(x, y, 2.6); luz('#fff9ec'); }
  rr(-7, -25, 12, 10, 2.5); fill(eq.p, 1.6);
  if (!TINTE) {
    C.beginPath(); C.moveTo(-7, -20); C.lineTo(5, -20); trazo('#ffd34a', 1.4);
    C.beginPath(); for (let i = 0; i < 4; i++) { C.moveTo(-5.5 + i * 3.3, -15); C.lineTo(-5.5 + i * 3.3, -12.5); } trazo(eq.o, 1.2);
  }
  const esc = -a.alza * 1.5 + a.golpe * 2.5;
  C.save(); C.translate(esc, 0);
  rr(7, -36, 7, 20, 3.5); fill(lana);
  C.save(); C.translate(11, -37);
  poli([-2, -4, -3.5, -10.5, 0.5, -5]); fill(lanaO, 1.3); poli([2, -4, 2.5, -10.5, 4.5, -4.5]); fill(lanaO, 1.3);
  ell(2, 0, 6, 4.5); fill(lana);
  ell(6.5, 1.5, 3, 2.6); fill('#e8d8ba', 1.4);
  if (!a.espalda) { ojo(3, -1.2, 1.5, 0.4); C.beginPath(); C.moveTo(6.5, 3); C.lineTo(9, 3); trazo(OL, 1); }
  if (a.alza > 0.3 && !TINTE) { ell(9.5, 3, 2 * a.alza, 1.6 * a.alza); luz('#e8fff0'); }
  C.restore(); C.restore();
  C.restore();
}

function vizcacha(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const s = Math.sin(a.anda * 1.3) * m;
  const bob = m * Math.abs(Math.cos(a.anda * 1.3)) * 1.8;
  C.beginPath(); C.moveTo(-7, -6); C.quadraticCurveTo(-14, -6, -14, -12 + s); trazo(OL, 4.4); trazo('#6d6a7e', 2.4);
  ell(-3 + s * 2, -2, 3.4, 2.4); fill('#6d6a7e', 1.5); ell(4 - s * 2, -2, 3.4, 2.4); fill('#6d6a7e', 1.5);
  C.save(); C.translate(a.golpe * 2, -bob);
  ell(0, -9, 8.5, 7.5); fill('#9a97a8');
  ell(2, -7, 4.6, 4.4); luz('#d8d5e3');
  rr(-7, -6.5, 14, 2.4, 1.1); fill(eq.p, 1.2);
  ell(-0.5, -22.5, 2.6, 4.2, -0.2); fill('#9a97a8', 1.5); ell(5.5, -22.5, 2.6, 4.2, 0.2); fill('#9a97a8', 1.5);
  ell(3.5, -16.5, 7, 6); fill('#9a97a8');
  if (!TINTE) {
    C.save(); ell(3.5, -16.5, 7, 6); C.clip();
    C.fillStyle = '#fff'; C.fillRect(-4, -18, 16, 2); C.fillStyle = '#2b2235'; C.fillRect(-4, -16, 16, 2.4);
    C.restore(); ell(3.5, -16.5, 7, 6); trazo(OL, 2.2);
  }
  if (!a.espalda) {
    circ(9.6, -15, 1.4); fill('#3a2a3a', 1);
    if (!TINTE) { circ(6, -18.8, 1.3); luz('#1d1530'); circ(6.4, -19.2, 0.45); luz('#fff'); }
    C.beginPath(); C.moveTo(9, -14); C.lineTo(14, -15.5); C.moveTo(9, -13.5); C.lineTo(14, -12.5); trazo(OL, 0.8);
  }
  C.save(); C.translate(6, -8); C.rotate(-0.4 - a.alza + a.golpe * 1.4); rr(0, -1.8, 6, 3.6, 1.6); fill('#6d6a7e', 1.3); C.restore();
  C.restore();
}

function cepo(a) {
  const eq = a.eq;
  ell(0, -2, 17, 8); fill('#7a5a3c', 1.6);
  if (!TINTE) { ell(0, -3, 13, 5.5); luz('#9a7650'); }
  const abre = 0.85 + Math.sin(a.t * 2 + a.semilla) * 0.06;
  for (const lado of [-1, 1]) {
    C.save(); C.translate(0, -4); C.scale(1, lado * 0.8);
    C.beginPath(); C.moveTo(-12, 0); C.quadraticCurveTo(0, -12 * abre, 12, 0); trazo(OL, 4.4); trazo(METAL, 2.4);
    for (let i = -3; i <= 3; i++) {
      const t = (i * 3.2 + 12) / 24, y = -24 * abre * t * (1 - t);
      poli([i * 3.2 - 1.3, y + 0.5, i * 3.2, y + 4, i * 3.2 + 1.3, y + 0.5]); fill(METAL_L, 1);
    }
    C.restore();
  }
  circ(0, -4, 3.4); fill(eq.p, 1.5);
  if (!TINTE) { circ(-1, -5, 1); luz('rgba(255,255,255,0.6)'); }
  C.beginPath(); C.moveTo(12, -4); C.quadraticCurveTo(18, -2, 20, -6); trazo(OL, 2.8); trazo(METAL_O, 1.3);
}

function boleador(a) {
  const eq = a.eq;
  piernas(a, '#efe7d2', '#3b2a20', 3.8, 9, 6);
  C.save(); C.translate(0, -rebote(a));
  poli([-10, -10, -7, -25, 7, -25, 10, -10]); fill('#b5482f');
  if (!TINTE) { C.beginPath(); C.moveTo(-9, -14); C.lineTo(9, -14); trazo('#f2d27a', 1.6); C.beginPath(); C.moveTo(-8.6, -16.6); C.lineTo(8.6, -16.6); trazo(eq.p, 1.6); }
  circ(0, -30, 7); fill(PIEL);
  if (!a.espalda) { ojo(3, -30.5, 1.6, 0.4); C.beginPath(); C.moveTo(0, -26.3); C.quadraticCurveTo(3, -25.2, 5.5, -26.6); trazo('#3b2416', 1.6); }
  rr(-7.5, -38.5, 15, 4, 1.8); fill('#2b1d18', 1.4);
  rr(-7, -36, 14, 3, 1.4); fill(eq.p, 1.3);
  poli([-7, -35, -12, -31 + Math.sin(a.t * 6 + a.semilla) * 1.5, -6.5, -33]); fill(eq.p, 1.2);
  const giro = a.t * (6 + a.alza * 14) + a.semilla;
  const ang = -1.3 + a.golpe * 1.6;
  C.save(); C.translate(5, -24); C.rotate(ang);
  rr(0, -1.5, 9, 3, 1.4); fill(PIEL, 1.3);
  C.restore();
  if (a.golpe < 0.3) {
    const cx = 5 + Math.cos(ang) * 9, cy = -24 + Math.sin(ang) * 9;
    for (let i = 0; i < 3; i++) {
      const an = giro + (i * TAU) / 3;
      const bx = cx + Math.cos(an) * 9, by = cy - 3 + Math.sin(an) * 3;
      C.beginPath(); C.moveTo(cx, cy); C.lineTo(bx, by); trazo('#5a3b22', 1);
      circ(bx, by, 2.4); fill('#8b86a0', 1.1);
    }
  }
  C.restore();
}

function mangrullo(a) {
  const eq = a.eq;
  for (const x of [-14, 14]) { poli([x - 2.5, 0, x * 0.55 - 2, -42, x * 0.55 + 2, -42, x + 2.5, 0]); fill('#8a5a34', 1.8); }
  C.beginPath(); C.moveTo(-12, -8); C.lineTo(7, -32); C.moveTo(12, -8); C.lineTo(-7, -32); C.moveTo(-12.5, -12); C.lineTo(12.5, -12); trazo(OL, 3.6); trazo('#a87448', 1.8);
  if (!TINTE) {
    C.beginPath(); for (let y = -4; y > -40; y -= 5) { C.moveTo(-3, y); C.lineTo(3, y); } C.moveTo(-3, 0); C.lineTo(-3, -42); C.moveTo(3, 0); C.lineTo(3, -42);
    trazo('#5a3a22', 1.4);
  }
  rr(-16, -46, 32, 5, 1.5); fill('#9a6a3e');
  const ang = a.ang ?? 0;
  const lado = Math.cos(ang) >= 0 ? 1 : -1;
  C.save(); C.translate(0, -46); C.scale(lado, 1);
  rr(-4.5, -14, 9, 11, 3); fill(eq.p);
  circ(0, -18, 4.8); fill(PIEL, 1.6);
  rr(-5, -22.5, 10, 3, 1.4); fill('#3c2a22', 1.3);
  if (!a.espalda) ojo(2, -18.5, 1.2, 0.4);
  const tira = a.alza * 3;
  C.beginPath(); C.arc(5, -11, 7, -1.3, 1.3); trazo(OL, 3.2); trazo('#8a5a34', 1.8);
  C.beginPath(); C.moveTo(5 + Math.cos(-1.3) * 7, -11 + Math.sin(-1.3) * 7); C.lineTo(5 - tira, -11); C.lineTo(5 + Math.cos(1.3) * 7, -11 + Math.sin(1.3) * 7); trazo('#f4f2fa', 0.8);
  if (a.golpe < 0.2) { C.beginPath(); C.moveTo(4 - tira, -11); C.lineTo(14, -11); trazo('#d6b37a', 1.4); }
  C.restore();
  rr(-17, -51, 34, 5, 1.5); fill('#b77f46', 1.6);
  rr(-18, -66, 2.4, 16, 1); fill('#6d4a2c', 1.2);
  poli([-15.6, -66, -5, -62, -15.6, -58]); fill(eq.p, 1.3);
}

function yarara(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const ond = a.t * (m ? 9 : 2.5) + a.semilla;
  const pts = [];
  for (let i = 0; i <= 10; i++) pts.push([-16 + i * 2.6, -3 - Math.sin(ond - i * 0.8) * 2.4 * (1 - i / 13)]);
  const cuerpo = (lw, col) => {
    C.beginPath(); C.moveTo(pts[0][0], pts[0][1]); for (const [x, y] of pts) C.lineTo(x, y);
    C.strokeStyle = TINTE || col; C.lineWidth = lw; C.lineCap = 'round'; C.lineJoin = 'round'; C.stroke();
  };
  cuerpo(8.8, OL); cuerpo(6.2, '#8a7a4a');
  if (!TINTE) for (let i = 1; i < 10; i += 2) { const [x, y] = pts[i]; ell(x, y, 1.9, 1.5); luz('#3a2a1a'); }
  const [hx, hy] = pts[10];
  const alto = 8 + a.alza * 5 - a.golpe * 6;
  const ade = a.golpe * 7 - a.alza * 2;
  C.beginPath(); C.moveTo(hx, hy); C.quadraticCurveTo(hx + 3, hy - alto, hx + 4 + ade, hy - alto - 2);
  trazo(OL, 7.8); trazo('#8a7a4a', 5.2);
  rr(hx - 1, hy - 5.5, 5.4, 2.6, 1); fill(eq.p, 1.1);
  C.save(); C.translate(hx + 5 + ade, hy - alto - 3);
  ell(0, 0, 5.4, 3.9, 0.15); fill('#9a8a55');
  if (!TINTE) { poli([-3, -2.5, 0, -3.6, 3, -2.5, 0, -1]); luz('#3a2a1a'); }
  if (!a.espalda) ojo(1.5, -1.3, 1.2, 0.4);
  if (a.alza > 0.2 || a.golpe > 0) { poli([4, 1, 7, 2.6, 4, 3]); fill('#fff', 0.8); }
  C.beginPath(); C.moveTo(5, 1.2); C.lineTo(8 + Math.sin(a.t * 20), 1.6); C.lineTo(9.5, 0.6); C.moveTo(8 + Math.sin(a.t * 20), 1.6); C.lineTo(9.5, 2.8); trazo('#e2443a', 0.9);
  C.restore();
}

function mula(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const s = Math.sin(a.anda * 1.1) * m;
  const bob = m * Math.abs(Math.cos(a.anda * 1.1)) * 1.6;
  const pel = '#8a6a55', pelO = '#6a4e3e';
  for (const [x, f] of [[-9, s], [-4, -s], [5, -s], [10, s]]) {
    const l = Math.max(0, f) * 2.5;
    rr(x - 2 + f * 2.4, -10 - l, 4, 10, 2); fill(pelO, 1.5);
    rr(x - 2.4 + f * 2.4, -2.5 - l, 4.8, 2.5, 1); fill('#2a1d16', 1);
  }
  C.save(); C.translate(0, -bob);
  C.beginPath(); C.moveTo(-12, -16); C.quadraticCurveTo(-17, -13, -16, -7 + s); trazo(OL, 3.6); trazo(pelO, 1.8);
  ell(0, -15, 13, 7); fill(pel);
  for (const x of [-6, 3]) {
    rr(x - 4, -28, 8, 11, 3); fill('#9a6a3e', 1.7);
    if (!TINTE) { C.beginPath(); C.moveTo(x - 4, -25); C.lineTo(x + 4, -25); C.moveTo(x - 4, -20.5); C.lineTo(x + 4, -20.5); trazo('#4a5068', 1.4); }
  }
  rr(-10, -19, 17, 3, 1.2); fill(eq.p, 1.3);
  C.beginPath(); C.moveTo(3, -28); C.quadraticCurveTo(5, -33, 2, -35); trazo('#3a2a1a', 1.3);
  if (!TINTE) { circ(2, -35.5, 1.7 + Math.sin(a.t * 30) * 0.6); luz('#ffd34a'); circ(2, -35.5, 0.8); luz('#fff'); }
  C.save(); C.translate(12, -20);
  poli([-1, -6, -2.5, -15.5, 2, -7]); fill(pel, 1.4); poli([2, -6, 4, -15.5, 5, -6]); fill(pel, 1.4);
  rr(-2, -7, 8, 11, 3.5); fill(pel);
  rr(3, -1, 6, 6, 2.5); fill('#b8a090', 1.5);
  if (!a.espalda) ojo(3, -3, 1.4, 0.4);
  C.restore();
  C.restore();
}

function sapo(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const salto = m * Math.max(0, Math.sin(a.anda * 0.9)) * 5;
  C.save(); C.translate(a.golpe * 2, -salto);
  ell(-6, -3, 5, 3.2); fill('#3f8a2f', 1.5); ell(6, -3, 5, 3.2); fill('#3f8a2f', 1.5);
  ell(0, -8, 9, 7); fill('#5cb043');
  ell(1, -6, 6, 3.8); luz('#d8f0a0');
  rr(-7, -6.5, 14, 2.2, 1); fill(eq.p, 1.1);
  circ(-4, -15, 3.4); fill('#5cb043', 1.5); circ(4, -15, 3.4); fill('#5cb043', 1.5);
  if (!a.espalda) { ojo(-4, -15.4, 2.2, 0.25); ojo(4, -15.4, 2.2, 0.25); C.beginPath(); C.arc(0, -10.5, 4.5, 0.25, Math.PI - 0.25); trazo(OL, 1.2); }
  if (a.golpe > 0.2) { C.beginPath(); C.moveTo(3, -9); C.lineTo(3 + a.golpe * 12, -8); trazo('#ff6b8a', 2.2); }
  C.restore();
}

function payador(a) {
  const eq = a.eq;
  piernas(a, '#3a3448', '#2a1d16', 4, 9.5, 6);
  C.save(); C.translate(0, -rebote(a));
  rr(-8, -26, 16, 17, 6); fill('#efe7d2');
  poli([-8, -26, 0, -18, 8, -26, 8, -21, 0, -14, -8, -21]); fill(eq.p, 1.6);
  rr(-8.5, -12, 17, 3, 1.4); fill(CUERO, 1.3);
  circ(0, -31, 7.2); fill(PIEL);
  if (!a.espalda) { ojo(3, -31.8, 1.6, 0.4); C.beginPath(); C.arc(2.5, -28.4, 2, 0.2, Math.PI - 0.2); trazo(OL, 1.2); rr(-2, -27.6, 8, 1.6, 0.8); luz('#3b2416'); }
  ell(0, -36, 12, 3); fill('#22223a'); rr(-6, -44, 12, 8.5, 3.5); fill('#22223a'); rr(-6, -39, 12, 2.2, 1); fill(eq.p, 1);
  const ang = -0.5 - a.alza * 1.2 + a.golpe * 1.6 + Math.sin(a.t * 8 + a.semilla) * 0.05;
  C.save(); C.translate(2, -18); C.rotate(ang);
  rr(6, -1.6, 16, 3.2, 1.2); fill('#6d4a2c', 1.4);
  rr(20, -2.4, 5, 4.8, 1.5); fill('#4a3020', 1.2);
  C.beginPath(); C.ellipse(-1, 0, 7.5, 6, 0, 0, TAU); C.ellipse(5, 0, 4.8, 4.4, 0, 0, TAU); fill('#c98a3a');
  if (!TINTE) { circ(1.8, 0, 2.2); luz('#3a2416'); C.beginPath(); C.moveTo(-5, 0); C.lineTo(24, 0); trazo('rgba(255,255,255,0.6)', 0.6); }
  C.restore();
  rr(-1, -20.5, 6, 4, 2); fill(PIEL, 1.2);
  C.restore();
  if (!TINTE) {
    for (let i = 0; i < 2; i++) {
      const k = (a.t * 0.6 + i * 0.5 + a.semilla * 0.13) % 1;
      const x = 8 + k * 6 + Math.sin(k * 8) * 2, y = -40 - k * 16;
      C.globalAlpha = 1 - k;
      circ(x, y, 1.8); luz('#ffd34a');
      C.beginPath(); C.moveTo(x + 1.6, y); C.lineTo(x + 1.6, y - 6); C.lineTo(x + 4, y - 5); trazo('#ffd34a', 1.1);
      C.globalAlpha = 1;
    }
  }
}

function yacare(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const s = Math.sin(a.anda * 1.2) * m;
  const ond = Math.sin(a.t * 3 + a.semilla) * (m ? 3 : 1);
  const piel = '#5f7a3a', pielO = '#455c28';
  C.beginPath(); C.moveTo(-10, -7); C.quadraticCurveTo(-20, -6 + ond, -27, -4 - ond * 0.5); trazo(OL, 7.4); trazo(piel, 4.8);
  for (const [x, f] of [[-8, s], [7, -s]]) { ell(x + f * 2, -2, 3.6, 2.4); fill(pielO, 1.4); }
  C.save(); C.translate(a.golpe * 3, 0);
  ell(-1, -8, 13, 6); fill(piel);
  if (!TINTE) for (let i = 0; i < 6; i++) { poli([-10 + i * 4, -13.2, -8 + i * 4, -16, -6 + i * 4, -13.2]); luz(pielO); }
  ell(0, -5.5, 10, 2.4); luz('#c9c98a');
  rr(-4, -14.5, 8, 3, 1.2); fill(eq.p, 1.2);
  const abre = a.alza * 0.45 + Math.max(0, 0.15 - a.golpe * 0.15);
  C.save(); C.translate(10, -9);
  C.save(); C.rotate(abre * 0.6); rr(0, -0.5, 15, 4, 2); fill(pielO, 1.6); C.restore();
  C.save(); C.rotate(-abre); rr(0, -5, 16, 5, 2.4); fill(piel);
  if (!TINTE) for (let i = 0; i < 5; i++) { poli([3 + i * 2.6, 0, 4.2 + i * 2.6, 1.8, 5.4 + i * 2.6, 0]); luz('#fff'); }
  C.restore();
  if (!a.espalda) { circ(3, -5.5, 2.5); fill(piel, 1.3); if (!TINTE) { circ(3.4, -5.8, 1.2); luz('#ffd34a'); rr(3.1, -6.9, 0.6, 2.2, 0.3); luz('#1d1530'); } }
  C.restore();
  C.restore();
}

function luzMala(a) {
  const eq = a.eq;
  const late = 0.5 + 0.5 * Math.sin(a.t * 5 + a.semilla);
  if (!TINTE) {
    const g = C.createRadialGradient(0, -14, 1, 0, -14, 20);
    g.addColorStop(0, 'rgba(210,255,235,0.85)'); g.addColorStop(0.5, `rgba(120,255,200,${0.25 + late * 0.15})`); g.addColorStop(1, 'rgba(80,255,180,0)');
    C.fillStyle = g; C.beginPath(); C.arc(0, -14, 20, 0, TAU); C.fill();
  }
  C.beginPath(); C.moveTo(-6, -10); C.quadraticCurveTo(-10, -2 + Math.sin(a.t * 6) * 2, -4 + Math.sin(a.t * 4) * 3, 4); C.quadraticCurveTo(0, -4, 6, -10); C.closePath(); fill('#9dffd8', 1.4);
  circ(0, -15, 8.5); fill('#c8ffe9');
  circ(-2.5, -17.5, 3.2); luz('#ffffff');
  rr(-7, -9.5, 14, 2.4, 1.2); fill(eq.p, 1.1);
  if (!a.espalda && !TINTE) { ell(-2.8, -15, 1.4, 2.2); luz('#1d6a5a'); ell(2.8, -15, 1.4, 2.2); luz('#1d6a5a'); ell(0, -11.8, 1.6, 1 + a.alza); luz('#1d6a5a'); }
  if (a.golpe > 0.2 && !TINTE) { C.beginPath(); C.moveTo(6, -15); C.lineTo(11, -18); C.lineTo(10, -13); C.lineTo(16, -15); trazo('#e8fff6', 1.6); }
}

function fogon(a) {
  const eq = a.eq;
  ell(0, -2, 22, 9); fill('#6d6a7e');
  for (let i = 0; i < 9; i++) { const an = (i / 9) * TAU; ell(Math.cos(an) * 18, -3 + Math.sin(an) * 7, 4.2, 3); fill(i % 2 ? '#9a95ab' : '#b7b3c6', 1.4); }
  ell(0, -4, 13, 5); fill('#3a2a22', 1.4);
  C.save(); C.translate(0, -6); C.rotate(-0.35); rr(-12, -2.2, 24, 4.4, 2); fill('#7a4a2c', 1.4); C.restore();
  C.save(); C.translate(0, -6); C.rotate(0.35); rr(-12, -2.2, 24, 4.4, 2); fill('#8a5a34', 1.4); C.restore();
  const k = 1 + a.golpe * 0.6;
  if (!TINTE) {
    for (let i = 0; i < 5; i++) {
      const x = -8 + i * 4, h = (13 + Math.sin(a.t * 9 + i * 1.7) * 4 + (i === 2 ? 6 : 0)) * k;
      C.beginPath(); C.moveTo(x - 4, -6); C.quadraticCurveTo(x - 3, -6 - h * 0.6, x + Math.sin(a.t * 7 + i) * 2, -6 - h); C.quadraticCurveTo(x + 3, -6 - h * 0.6, x + 4, -6); C.closePath();
      C.fillStyle = i % 2 ? '#ff8a2a' : '#ffb43a'; C.fill();
    }
    for (let i = 0; i < 3; i++) {
      const x = -4 + i * 4, h = (8 + Math.sin(a.t * 11 + i) * 2) * k;
      C.beginPath(); C.moveTo(x - 2.4, -6); C.quadraticCurveTo(x, -6 - h, x + 2.4, -6); C.closePath(); C.fillStyle = '#fff3a8'; C.fill();
    }
  } else { poli([-10, -6, 0, -26, 10, -6]); fill('#fff'); }
  C.beginPath(); C.moveTo(-14, -2); C.lineTo(0, -36); C.lineTo(14, -2); trazo(OL, 3.2); trazo('#4a3a2a', 1.6);
  C.beginPath(); C.moveTo(0, -36); C.lineTo(0, -30); trazo(OL, 1.4);
  ell(0, -26, 5.5, 4.5); fill('#4a5068', 1.5); rr(-3, -32, 6, 2.2, 1); fill('#373c52', 1.2);
  rr(-18, -32, 2.2, 28, 1); fill('#6d4a2c', 1.2);
  poli([-15.8, -32, -6, -28.5, -15.8, -25]); fill(eq.p, 1.2);
}

function trochita(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const giro = a.anda * 1.6;
  const bob = m * Math.abs(Math.sin(a.anda * 3)) * 0.8;
  C.save(); C.translate(0, -bob);
  rr(-6, -27, 26, 14, 6); fill('#2d3140');
  if (!TINTE) { rr(-4, -25.5, 22, 3.5, 1.7); luz('rgba(255,255,255,0.2)'); }
  rr(-6, -18, 26, 3, 1.2); fill(eq.p, 1.2);
  circ(20, -20, 6.5); fill('#4a5068');
  if (!TINTE) { circ(20, -20, 3); luz('#ffd34a'); circ(20, -20, 1.5); luz('#fff'); }
  poli([18, -10, 28, -5, 28, -3, 18, -5]); fill('#9a2a2a', 1.4);
  poli([8, -27, 6, -38, 14, -38, 12, -27]); fill('#2d3140', 1.8);
  rr(5, -40, 10, 3.5, 1.4); fill('#4a5068', 1.4);
  rr(-22, -36, 17, 23, 2.5); fill('#9a2a2a');
  rr(-19, -33, 11, 8, 1.5); fill('#cfe8ff', 1.4);
  if (!TINTE) { circ(-13.5, -29, 2.6); luz(PIEL); rr(-16.2, -32.6, 5.4, 2, 1); luz('#22223a'); }
  rr(-24, -38.5, 21, 4, 1.5); fill('#2d3140', 1.6);
  rr(-22, -18, 17, 3, 1.2); fill(eq.p, 1.2);
  for (const [x, r] of [[-15, 6.5], [1, 5], [13, 5]]) {
    circ(x, -r, r); fill('#3a3448', 1.8);
    if (!TINTE) { C.beginPath(); for (let i = 0; i < 3; i++) { const an = giro + (i * Math.PI) / 3; C.moveTo(x + Math.cos(an) * r, -r + Math.sin(an) * r); C.lineTo(x - Math.cos(an) * r, -r - Math.sin(an) * r); } trazo('#8f9ab4', 1.2); }
    circ(x, -r, 1.6); fill('#cfd8e8', 1);
  }
  C.beginPath(); C.moveTo(-15 + Math.cos(giro) * 3.5, -6.5 + Math.sin(giro) * 3.5); C.lineTo(13 + Math.cos(giro) * 2.5, -5 + Math.sin(giro) * 2.5); trazo(OL, 3); trazo('#cfd8e8', 1.6);
  C.restore();
  if (!TINTE) for (let i = 0; i < 3; i++) { const k = (a.t * 0.9 + i / 3 + a.semilla * 0.1) % 1; circ(10 - k * 12, -43 - k * 18, 3 + k * 5); luz(`rgba(240,240,250,${0.7 * (1 - k)})`); }
}

function fogonero(a) {
  const eq = a.eq;
  piernas(a, '#3a4a6a', BOTA, 3.8, 8.5, 6);
  C.save(); C.translate(0, -rebote(a));
  rr(-8, -24, 16, 15, 5); fill('#4a5a7a');
  rr(-5, -24, 10, 13, 2); fill('#6a7a9a', 1.2);
  rr(-8.5, -12, 17, 3, 1.4); fill(eq.p, 1.3);
  circ(0, -29, 6.8); fill(PIEL);
  if (!TINTE) { circ(-2, -27, 1.6); luz('rgba(40,30,30,0.3)'); }
  if (!a.espalda) { ojo(2.8, -29.8, 1.5, 0.4); C.beginPath(); C.moveTo(0.5, -25.8); C.lineTo(5, -25.8); trazo('#3b2416', 1.8); }
  rr(-7, -36.5, 14, 5.5, 2.5); fill('#2d3140'); rr(1, -32.5, 9, 2.2, 1); fill('#2d3140', 1.2);
  const ang = -1 - a.alza * 1.2 + a.golpe * 1.9 + vaiven(a, 0.25) * (1 - a.alza);
  C.save(); C.translate(6, -18); C.rotate(ang);
  rr(0, -1.3, 18, 2.6, 1.2); fill('#8a5a34', 1.3);
  poli([17, -4, 25, -4.5, 26, 4.5, 17, 4]); fill('#8f9ab4', 1.4);
  circ(0, 0, 2.6); fill(PIEL, 1.2);
  C.restore();
  C.restore();
}

function curandera(a) {
  const eq = a.eq;
  C.save(); C.translate(0, -rebote(a, 1.1));
  const s = a.mov ? Math.sin(a.anda) * 1.5 : 0;
  poli([-10 - s, 0, -7, -18, 7, -18, 10 + s, 0]); fill('#6a3a7a');
  if (!TINTE) { C.beginPath(); C.moveTo(-9.5, -3); C.lineTo(9.5, -3); trazo('#ffd34a', 1.4); }
  poli([-9, -16, -7, -27, 7, -27, 9, -16, 0, -12]); fill(eq.p);
  if (!TINTE) { C.beginPath(); for (let i = 0; i < 5; i++) { C.moveTo(-8 + i * 4, -15); C.lineTo(-8.5 + i * 4, -12); } trazo(eq.o, 1.2); }
  rr(-8.5, -27, 3, 10, 1.5); fill('#cfcbd8', 1.2);
  circ(0, -32, 7); fill('#e8b88c');
  poli([-8, -31, -7, -39, 0, -41.5, 7, -39, 8, -33, 3, -37.5, -4, -37.5]); fill('#efe7d2', 1.6);
  if (!a.espalda) { ojo(3, -32.5, 1.5, 0.4); C.beginPath(); C.arc(2.4, -29.2, 1.8, 0.2, Math.PI - 0.2); trazo(OL, 1.1); }
  const ang = -0.7 - a.alza * 0.9 + a.golpe * 1.4 + vaiven(a, 0.2);
  C.save(); C.translate(6, -20); C.rotate(ang);
  rr(0, -1.4, 9, 2.8, 1.3); fill('#e8b88c', 1.2);
  rr(8, -1, 6, 2, 1); fill('#6d4a2c', 1);
  for (const [dx, dy] of [[14, -3], [15, 0], [14, 3], [17, -1.5], [17, 1.5]]) { ell(dx, dy, 3, 1.6, dy * 0.2); fill('#6cbf4a', 1); }
  C.restore();
  C.restore();
  if (!TINTE) {
    const k = (a.t * 0.8 + a.semilla * 0.2) % 1;
    C.globalAlpha = 1 - k;
    rr(-13.8, -31 - k * 10, 5, 1.6, 0.6); luz('#8dff8a'); rr(-12.1, -32.7 - k * 10, 1.6, 5, 0.6); luz('#8dff8a');
    C.globalAlpha = 1;
  }
}

function gliptodonte(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const s = Math.sin(a.anda * 0.8) * m;
  const bob = m * Math.abs(Math.cos(a.anda * 0.8)) * 1.2;
  const ca = -0.3 - a.alza * 1.1 + a.golpe * 1.5 + Math.sin(a.t * 1.5 + a.semilla) * 0.08;
  C.save(); C.translate(-22, -15 - bob); C.rotate(Math.PI - ca);
  rr(0, -3.5, 16, 7, 3.5); fill('#7a6a4e');
  circ(19, 0, 6.5); fill('#6a5a40');
  if (!TINTE) for (let i = 0; i < 6; i++) { const an = (i / 6) * TAU; poli([19 + Math.cos(an) * 5.5, Math.sin(an) * 5.5, 19 + Math.cos(an + 0.25) * 9.5, Math.sin(an + 0.25) * 9.5, 19 + Math.cos(an + 0.5) * 5.5, Math.sin(an + 0.5) * 5.5]); fill('#e8e0c8', 1); }
  C.restore();
  for (const [x, f] of [[-14, s], [-6, -s], [8, -s], [16, s]]) { rr(x - 3.5 + f * 2, -10 - Math.max(0, f) * 2, 7, 10, 3); fill('#5a4a36', 1.6); }
  C.save(); C.translate(0, -bob);
  const domo = () => { C.beginPath(); C.moveTo(-25, -8); C.bezierCurveTo(-25, -44, 25, -44, 25, -8); C.closePath(); };
  domo(); fill('#9a8460');
  if (!TINTE) {
    C.save(); domo(); C.clip();
    C.strokeStyle = '#6a5a40'; C.lineWidth = 1.2; C.fillStyle = 'rgba(255,240,200,0.14)';
    for (let f = 0; f < 4; f++) for (let i = 0; i < 9; i++) {
      const x = -24 + i * 6 + (f % 2) * 3, y = -12 - f * 6;
      C.beginPath(); for (let k = 0; k < 6; k++) { const an = (k / 6) * TAU; C.lineTo(x + Math.cos(an) * 2.8, y + Math.sin(an) * 2.6); } C.closePath(); C.fill(); C.stroke();
    }
    C.restore();
    domo(); trazo(OL, 2.2);
    ell(-8, -32, 9, 3.5, -0.2); luz('rgba(255,250,220,0.3)');
  }
  rr(-25, -11, 50, 4, 2); fill(eq.p, 1.6);
  C.save(); C.translate(25 + a.golpe * 2, -14);
  ell(3, 0, 7, 5.5); fill('#8a7452');
  rr(-1, -6.5, 8, 3.4, 1.4); fill('#9a8460', 1.4);
  if (!a.espalda) { ojo(5, -1, 1.4, 0.4); if (!TINTE) { circ(9, 1.5, 0.8); luz('#2a1d16'); } }
  C.restore();
  C.restore();
}

function lobizon(a) {
  const eq = a.eq;
  const furia = a.furia ? 1 : 0;
  piernas(a, '#5a5668', '#3a3648', 4.5, 9, 6.5);
  C.save(); C.translate(0, -rebote(a, 1.8 + furia));
  if (furia) C.rotate(0.08);
  poli([-11, -10, -13, -28, -4, -33, 8, -32, 12, -22, 9, -10]); fill('#6d6a7e');
  if (!TINTE) { poli([-6, -12, -5, -26, 4, -26, 5, -12]); luz('#a9a6b6'); }
  rr(-9.5, -13, 19, 3.2, 1.5); fill(eq.p, 1.4);
  const garra = (lado, ang) => {
    C.save(); C.translate(lado * 6, -27); C.rotate(ang);
    rr(-2.5, 0, 5, 13, 2.5); fill('#6d6a7e', 1.6);
    C.beginPath(); C.moveTo(-2, 13); C.lineTo(-2.6, 16.5); C.moveTo(0, 13); C.lineTo(0, 17); C.moveTo(2, 13); C.lineTo(2.6, 16.5); trazo(OL, 2.2); trazo('#fff', 1.1);
    C.restore();
  };
  garra(-1, 0.3 - a.alza * 0.5);
  C.save(); C.translate(2 + a.golpe * 3, -38);
  poli([-6, -3, -7.5, -12.5, -2, -6]); fill('#5a5668', 1.5); poli([2, -5, 4, -13.5, 6.5, -4]); fill('#5a5668', 1.5);
  ell(0, 0, 8, 7); fill('#6d6a7e');
  rr(3, -1, 10, 6, 2.6); fill('#8a87a0', 1.6);
  circ(13, 0.5, 1.6); fill('#1d1530', 0.8);
  if (!a.espalda) {
    if (!TINTE) { ell(2, -2.5, 2.1, 1.4, -0.2); luz(furia ? '#ff3a2a' : '#ffd34a'); circ(2.4, -2.5, 0.7); luz('#1d1530'); }
    if (a.golpe > 0 || a.alza > 0.3 || furia) { poli([4, 4.5, 6, 7, 8, 4.5]); fill('#fff', 0.8); poli([8, 4.5, 10, 7, 12, 4.5]); fill('#fff', 0.8); }
  }
  C.restore();
  garra(1, -0.4 - a.alza * 1.4 + a.golpe * 1.8);
  C.restore();
}

function yerbatal(a) {
  const eq = a.eq;
  ell(0, -2, 28, 12); fill('#8a5a34');
  if (!TINTE) { C.beginPath(); for (const y of [-8, -2, 4]) { C.moveTo(-24, y); C.lineTo(24, y); } trazo('#6d4426', 1.4); }
  const late = 0.5 + 0.5 * Math.sin(a.t * 2 + a.semilla);
  for (const [x, y, r] of [[-16, -6, 6], [-4, -8, 6.5], [9, -7, 6], [20, -4, 5], [-20, 2, 5], [-6, 2, 5.5], [8, 3, 5.5]]) {
    const k = r * (1 + late * 0.05);
    circ(x, y - k * 0.6, k); fill('#3f8a2f', 1.6);
    if (!TINTE) { circ(x - k * 0.3, y - k * 0.9, k * 0.45); luz('#6cbf4a'); }
  }
  C.save(); C.translate(0, -14);
  ell(0, 0, 9, 10); fill('#c98a3a');
  rr(-7, -10, 14, 3.4, 1.4); fill(METAL, 1.4);
  if (!TINTE) { ell(0, -10, 5.5, 1.6); luz('#6cbf4a'); ell(-3, -1, 2, 5, 0.3); luz('rgba(255,255,255,0.3)'); }
  C.save(); C.rotate(0.3); rr(-1, -24, 2.6, 16, 1.2); fill('#d8dde8', 1.3); C.restore();
  rr(-9, 2, 18, 3, 1.4); fill(eq.p, 1.3);
  C.restore();
  if (!TINTE) {
    const k = (a.t / 8.5 + a.semilla * 0.1) % 1;
    C.save(); C.translate(14, -32 - k * 4); C.scale(0.5 + k * 0.6, 0.5 + k * 0.6);
    C.beginPath(); C.moveTo(0, -7); C.quadraticCurveTo(6, 1, 0, 4); C.quadraticCurveTo(-6, 1, 0, -7); C.closePath();
    C.fillStyle = '#d86bff'; C.fill(); C.strokeStyle = OL; C.lineWidth = 1.6; C.stroke();
    circ(-1.5, -0.5, 1.4); luz('rgba(255,255,255,0.7)');
    C.restore();
  }
}

function pampero(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const ph = a.anda * 1.2;
  const s = Math.sin(ph) * m;
  const bob = m * Math.abs(Math.cos(ph)) * 2.5;
  const cab = '#efeaf6', cabO = '#c9c3d8';
  for (const [x, f] of [[-12, s], [-6, -s], [8, -s], [13, s]]) {
    const lift = Math.max(0, f) * 3.5;
    rr(x - 2.2 + f * 3.4, -12 - lift, 4.4, 12, 2); fill(cabO, 1.6);
    rr(x - 2.6 + f * 3.4, -3 - lift, 5.2, 3, 1.2); fill('#5a5668', 1.2);
  }
  C.save(); C.translate(0, -bob);
  C.beginPath(); C.moveTo(-15, -22); C.quadraticCurveTo(-25, -24 + s * 2, -27, -16); trazo(OL, 5.6); trazo('#b8d8ff', 3.5);
  ell(-1, -20, 16, 8.5); fill(cab);
  ell(-3, -23.5, 9, 3.4); luz('#ffffff');
  rr(-9, -28.5, 13, 9, 3); fill(eq.p, 1.8);
  C.beginPath(); C.moveTo(8, -25); C.lineTo(15, -36); C.lineTo(21.5, -33); C.lineTo(14.5, -18); C.closePath(); fill(cab);
  C.beginPath(); C.moveTo(9.5, -27); C.quadraticCurveTo(12.5, -37, 17, -38.5); trazo('#b8d8ff', 3.2);
  poli([16.5, -37, 17.5, -42.5, 20.5, -37.5]); fill(cab, 1.4);
  rr(16.5, -38.5, 11.5, 7.2, 3.4); fill(cab);
  if (!TINTE) { circ(26.6, -33.6, 0.9); luz('#5a5668'); circ(20.5, -35.8, 1.2); luz('#1d1530'); }
  poli([-6, -40, -17, -37 + Math.sin(a.t * 8 + a.semilla) * 2.5, -15, -31, -6, -33]); fill(eq.o, 1.4);
  rr(-6, -44, 10, 15, 4); fill(eq.p);
  circ(-1, -48.5, 5.6); fill(PIEL);
  if (!a.espalda) { ojo(1.7, -49, 1.5, 0.35); C.beginPath(); C.moveTo(-0.6, -45.8); C.quadraticCurveTo(2, -44.8, 4.6, -46); trazo('#3b2416', 1.5); }
  ell(-1, -53, 9.5, 2.3); fill('#3c2a22'); rr(-5.5, -60, 9, 7.5, 3); fill('#3c2a22');
  const ang = -1.1 - a.alza * 1.1 + a.golpe * 1.9;
  C.save(); C.translate(3, -40); C.rotate(ang);
  rr(0, -1.5, 9, 3, 1.4); fill(PIEL, 1.2);
  poli([9, -1.8, 22, 0, 9, 1.8]); fill(METAL_L, 1.2);
  rr(6.5, -3, 2.6, 6, 1); fill(ORO, 1);
  C.restore();
  C.restore();
  if (!TINTE) for (let i = 0; i < 3; i++) {
    const k = (a.t * 1.2 + i / 3) % 1;
    C.globalAlpha = (1 - k) * 0.8;
    C.beginPath(); C.arc(-18 - k * 10, -14 - i * 10, 4 + k * 3, 0.5, 4.5); trazo('#e0f2ff', 1.8);
    C.globalAlpha = 1;
  }
}

// ---- El Fisura: llega en moto haciendo willy, se baja con el fierro y grita
const JOG = '#3a3d4a', JOG_L = '#d8dbe6', ZAPA = '#f6f6fa', GORRA = '#1c1c24';

function gorrita(x, y, r) {
  C.beginPath(); C.arc(x, y, r, Math.PI, 0); C.closePath(); fill(GORRA, 1.8);
  // visera plana, un poco de costado
  poli([x + r * 0.35, y - 0.6, x + r * 1.75, y - 2.2, x + r * 1.85, y - 0.2, x + r * 0.4, y + 1]); fill('#111116', 1.5);
  if (!TINTE) { C.beginPath(); C.moveTo(x - r * 0.45, y - r * 0.55); C.lineTo(x + r * 0.15, y - r * 0.75); trazo('#ffffff', 1.3); }
}

function fierro(x, y, ang, fogonazo) {
  C.save(); C.translate(x, y); C.rotate(ang);
  rr(0, -1.9, 7, 3.8, 1.8); fill(PIEL, 1.3);
  rr(4.5, -4.2, 9.5, 3.4, 0.9); fill('#2b2b33', 1.3);
  rr(5, -1.2, 3.2, 5.6, 1); fill('#2b2b33', 1.2);
  if (!TINTE) { rr(6, -3.8, 6.5, 1, 0.4); luz('rgba(255,255,255,0.25)'); }
  if (fogonazo > 0 && !TINTE) {
    C.globalAlpha = fogonazo;
    poli([14, -2.5, 19, -6.5, 18, -3.4, 24, -2.5, 18, -1.4, 19, 1.5]); luz('#fff27a');
    circ(15.5, -2.5, 2.2); luz('#ffffff');
    C.globalAlpha = 1;
  }
  C.restore();
}

// el pibe parado: buzo del color del equipo, jogging, zapatillas blancas, gorrita y el fierro
function pibe(a, grita = 0, brazoArriba = 0) {
  const eq = a.eq;
  piernas(a, JOG, ZAPA, 4, 11, 6);
  if (!TINTE) for (const lado of [-1, 1]) { C.beginPath(); C.moveTo(lado * 4 + (lado < 0 ? -2.6 : 2.6), -10.5); C.lineTo(lado * 4 + (lado < 0 ? -2.6 : 2.6), -4.5); trazo(JOG_L, 1); }
  C.save();
  C.translate(0, -rebote(a, 1.2));
  const ang = brazoArriba ? -1.25 * brazoArriba : -0.12 - a.alza * 0.2 - a.golpe * 0.45 + vaiven(a, 0.15) * (1 - a.alza);
  const fog = a.golpe > 0.55 ? (a.golpe - 0.55) / 0.45 : 0;
  if (a.espalda) fierro(4, -24, ang, 0);
  // capucha atrás y buzo
  ell(-3.5, -30.5, 6.5, 3.2); fill(eq.o, 1.6);
  rr(-8, -31, 16, 21, 6); fill(eq.p);
  if (!TINTE) {
    C.beginPath(); C.moveTo(0.5, -29); C.lineTo(0.5, -12); trazo(eq.o, 1.4);
    rr(-8, -15, 16, 3.5, 1.5); luz(eq.o);
    C.beginPath(); C.moveTo(-7.5, -27); C.lineTo(-7.5, -16); trazo('#ffffff', 1.3);
  }
  // cabeza
  circ(0, -37, 7); fill(PIEL);
  if (!a.espalda) {
    ojo(3.4, -37.6, 1.6, 0.4); ojo(-0.8, -37.6, 1.5, 0.4);
    if (!TINTE) {
      // ojos entrecerrados, de fisura
      ell(3.4, -38.6, 2.1, 1.1); luz(PIEL_O); ell(-0.8, -38.6, 2, 1.05); luz(PIEL_O);
      C.beginPath(); C.moveTo(1.8, -40.5); C.lineTo(5.2, -40); trazo('#3b2416', 1.2);
      // barbita rala
      for (const [x, y] of [[1, -31.5], [3, -31.2], [5, -32], [-1, -31.8]]) { circ(x, y, 0.45); luz('#6b4a32'); }
    }
    if (grita > 0) { ell(3.6, -33, 2.4, 1.2 + grita * 1.8); fill('#5a1a1a', 1.2); if (!TINTE) { rr(2.2, -34.6 - grita * 1.4, 2.8, 1, 0.4); luz('#fff'); } }
    else { C.beginPath(); C.moveTo(1.4, -33.2); C.quadraticCurveTo(3.8, -32.2, 6, -33.6); trazo('#3b2416', 1.4); }
  }
  gorrita(0, -40.5, 7.6);
  if (!a.espalda) fierro(4, -24, ang, fog);
  C.restore();
}

// la moto (origen: en el piso, en el medio de las dos ruedas)
function moto(eq, t, conRuedas = true) {
  for (const x of [-13, 13]) {
    circ(x, -7, 7); fill('#2a2433', 2);
    circ(x, -7, 3.4); fill(METAL, 1.3);
    if (conRuedas && !TINTE) for (let i = 0; i < 3; i++) {
      const an = t * 18 + (i * TAU) / 3;
      C.beginPath(); C.moveTo(x, -7); C.lineTo(x + Math.cos(an) * 5.6, -7 + Math.sin(an) * 5.6); trazo(METAL_O, 1);
    }
  }
  C.beginPath(); C.moveTo(-13, -7); C.lineTo(-2, -14); C.lineTo(9, -14); trazo(OL, 4.2); trazo(METAL_O, 2.4);
  C.beginPath(); C.moveTo(13, -7); C.lineTo(8.5, -23); trazo(OL, 4.2); trazo(METAL, 2.4);
  C.beginPath(); C.moveTo(6, -24.5); C.lineTo(11.5, -25.5); trazo(OL, 3.8); trazo('#3a3a44', 2);
  rr(-17, -12, 12, 2.8, 1.3); fill(METAL_O, 1.2);
  poli([-17, -17.5, -6, -17, -8, -13, -18, -14]); fill(eq.o, 1.4);
  C.beginPath(); C.moveTo(-3.5, -15); C.quadraticCurveTo(1, -23, 9.5, -19.5); C.lineTo(8.5, -14); C.closePath(); fill(eq.p, 1.8);
  rr(-15, -19.5, 12.5, 4.2, 2); fill('#1f1a26', 1.5);
  circ(11.4, -19.8, 1.9); fill('#fff6b0', 1);
}

// el pibe arriba de la moto (en el sistema de la moto)
function jinete(eq) {
  C.beginPath(); C.moveTo(-7, -19); C.lineTo(2, -17.5); trazo(OL, 6.6); trazo(JOG, 4.6);
  C.beginPath(); C.moveTo(2, -17.5); C.lineTo(1.5, -9.5); trazo(OL, 6.2); trazo(JOG, 4.2);
  rr(-0.5, -10.5, 6.5, 3.6, 1.6); fill(ZAPA, 1.4);
  rr(-13, -34, 11, 17, 5); fill(eq.p);
  C.beginPath(); C.moveTo(-5, -30); C.lineTo(9, -25); trazo(OL, 5.6); trazo(eq.p, 3.6);
  circ(9.5, -25, 2.2); fill(PIEL, 1.2);
  circ(-6, -39.5, 6.4); fill(PIEL);
  if (!TINTE) {
    ojo(-2.6, -40, 1.4, 0.45);
    C.beginPath(); C.moveTo(-3.8, -35.8); C.quadraticCurveTo(-1.6, -34.6, 0.4, -36.2); trazo('#3b2416', 1.3);
  }
  gorrita(-6, -42.6, 7);
}

function fisura(a) {
  if (a.retrato) {
    // en la carta: la moto estacionada atrás
    C.save(); C.translate(-17, -1); C.scale(0.85, 0.85); moto(a.eq, 0, false); C.restore();
    pibe(a, a.golpe > 0.3 ? 0.6 : 0);
    return;
  }
  const k = a.moto;
  if (k === undefined || k >= 1) { pibe(a); return; }
  const MX = -18; // donde queda la moto
  const humo = (x) => {
    if (TINTE) return;
    for (let i = 0; i < 3; i++) {
      const f = (a.t * 2.5 + i / 3) % 1;
      C.globalAlpha = (1 - f) * 0.5;
      circ(x - 18 - f * 16, -9 - f * 6, 2 + f * 4); luz('#bfb8c8');
    }
    C.globalAlpha = 1;
  };
  if (k < 0.6) {
    // viene a toda velocidad, en una rueda
    const p = k / 0.6, e = 1 - (1 - p) * (1 - p);
    const x = MX - 190 * (1 - e);
    const willy = -0.45 + Math.sin(a.t * 14) * 0.05;
    humo(x);
    C.save(); C.translate(x - 13, 0); C.rotate(willy); C.translate(13, 0);
    moto(a.eq, a.t); jinete(a.eq);
    C.restore();
    return;
  }
  // baja la rueda, frena y se tira de la moto
  const q = Math.min(1, (k - 0.6) / 0.18);
  const willy = -0.45 * Math.max(0, 1 - q * 1.6);
  C.save();
  if (k > 0.88) C.globalAlpha = Math.max(0, 1 - (k - 0.88) / 0.12);
  C.save(); C.translate(MX - 13, 0); C.rotate(willy); C.translate(13, 0); moto(a.eq, a.t * (1 - q), q < 1); C.restore();
  C.restore();
  if (q < 1) {
    const x = MX - 6 + (6 - MX) * q, salto = Math.sin(q * Math.PI) * 13;
    C.save(); C.translate(x - 6 * (1 - q), -salto); pibe({ ...a, mov: false }, 0, 0.3); C.restore();
  } else {
    // ¡muerte a la gorra!
    const g = Math.min(1, (k - 0.78) / 0.06);
    pibe({ ...a, mov: false, alza: 0, golpe: 0 }, g, g);
  }
}

// ---- v2.9: tanque, helicóptero, patrullero con milicos y motochorros
const OLIVA = '#5d6d3a', OLIVA_L = '#7f9150', OLIVA_O = '#3e4a26';

function tanque(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const bob = m * Math.abs(Math.sin(a.anda * 2.5)) * 0.7;
  // orugas
  rr(-29, -14, 58, 14, 7); fill('#2f2f38', 2.2);
  if (!TINTE) {
    const des = (a.anda * 6) % 6;
    C.save(); rr(-28, -13, 56, 12, 6); C.clip();
    C.beginPath(); for (let x = -32 + des; x < 30; x += 6) { C.moveTo(x, -13); C.lineTo(x - 2, -1); } trazo('#4a4a56', 1.6);
    C.restore();
  }
  for (const x of [-20, -10, 0, 10, 20]) { circ(x, -7, 4.2); fill('#5a5a66', 1.5); if (!TINTE) { circ(x, -7, 1.5); luz('#8f8fa0'); } }
  C.save(); C.translate(0, -bob);
  // casco
  poli([-28, -14, -24, -25, 25, -25, 30, -14]); fill(OLIVA);
  if (!TINTE) { poli([-24, -24, 24, -24, 26, -21, -25, -21]); luz(OLIVA_L); }
  rr(-22, -20.5, 44, 3, 1.4); fill(eq.p, 1.3);
  // torreta
  const alza = a.alza * 0.12, ret = a.golpe * 5;
  C.save(); C.translate(6, -30); C.rotate(-0.05 - alza);
  rr(4 - ret, -2.6, 28, 5.2, 2); fill(OLIVA_O, 1.6);
  rr(29 - ret, -3.6, 6, 7.2, 1.5); fill('#2f3a1e', 1.5);
  if (a.golpe > 0.6 && !TINTE) {
    C.globalAlpha = (a.golpe - 0.6) / 0.4;
    poli([35 - ret, 0, 42, -7, 41, -2, 49, 0, 41, 2, 42, 7]); luz('#fff27a');
    circ(37 - ret, 0, 3.5); luz('#ffffff');
    C.globalAlpha = 1;
  }
  C.restore();
  rr(-15, -36, 26, 12, 5.5); fill(OLIVA);
  if (!TINTE) { rr(-12, -34.5, 18, 3, 1.5); luz(OLIVA_L); }
  ell(-4, -36, 6, 2.4); fill(OLIVA_O, 1.4);
  // antena con banderita del equipo
  C.beginPath(); C.moveTo(-12, -35); C.lineTo(-14, -52); trazo(OL, 1.6);
  const fl = Math.sin(a.t * 6 + a.semilla) * 1.5;
  poli([-14, -52, -24, -50 + fl, -14, -46]); fill(eq.p, 1.2);
  C.restore();
  // humo del escape
  if (!TINTE && m) for (let i = 0; i < 3; i++) {
    const k = (a.t * 1.4 + i / 3) % 1;
    C.globalAlpha = (1 - k) * 0.45; circ(-30 - k * 10, -20 - k * 12, 2.5 + k * 4); luz('#9a98a8');
  }
  C.globalAlpha = 1;
}

function helicoptero(a) {
  const eq = a.eq;
  C.save();
  C.rotate(a.mov ? 0.1 : Math.sin(a.t * 1.7 + a.semilla) * 0.03);
  // cola
  poli([-8, -21, -36, -23, -36, -19, -8, -15]); fill(eq.o, 1.8);
  poli([-34, -23, -40, -33, -36, -33, -31, -22]); fill(eq.p, 1.5);
  // rotor de cola
  if (!TINTE) {
    const k = Math.sin(a.t * 50);
    C.beginPath(); C.moveTo(-36, -21 - 6 * k); C.lineTo(-36, -21 + 6 * k); trazo('#3a3a44', 2);
    circ(-36, -21, 6.5); luz('rgba(220,220,230,0.18)');
  }
  // patines
  C.beginPath(); C.moveTo(-14, -2); C.lineTo(16, -2); C.quadraticCurveTo(20, -2, 21, -5); trazo(OL, 3.2); trazo('#8f9ab4', 1.6);
  for (const x of [-8, 8]) { C.beginPath(); C.moveTo(x, -2); C.lineTo(x + 1.5, -9); trazo(OL, 2.4); trazo('#8f9ab4', 1.2); }
  // cuerpo
  ell(0, -17, 16, 10); fill(eq.p);
  if (!TINTE) { ell(-3, -22, 10, 3.2); luz(eq.l); rr(-14, -14, 26, 2.4, 1.2); luz(eq.o); }
  // vidrio
  C.beginPath(); C.moveTo(4, -26); C.quadraticCurveTo(16, -24, 16, -15); C.lineTo(5, -15); C.closePath(); fill('#bfe6ff', 1.6);
  if (!TINTE) { C.beginPath(); C.moveTo(7, -24); C.quadraticCurveTo(12, -23, 13, -19); trazo('#ffffff', 1.4); circ(8, -19, 2.3); luz(PIEL); rr(5.5, -22.5, 5, 1.8, 0.8); luz('#2d3140'); }
  // ametralladora
  rr(6, -9.5, 13, 2.6, 1); fill('#2b2b33', 1.2);
  if (a.golpe > 0.4 && !TINTE) {
    C.globalAlpha = (a.golpe - 0.4) / 0.6;
    poli([19, -8.2, 24, -12, 23, -9, 28, -8.2, 23, -7.4, 24, -4.5]); luz('#fff27a');
    C.globalAlpha = 1;
  }
  // mástil y aspas
  rr(-2, -31, 4, 5, 1); fill('#3a3a44', 1.3);
  if (!TINTE) { ell(0, -31, 36, 4.5); luz('rgba(230,235,245,0.16)'); }
  const g = a.t * 34;
  for (const k of [Math.cos(g), Math.cos(g + Math.PI / 2)]) {
    rr(-36 * Math.abs(k), -32.2, 72 * Math.abs(k) + 0.5, 2.4, 1.2); fill('#2a2a33', 1);
  }
  circ(0, -31, 2.4); fill('#8f9ab4', 1.2);
  C.restore();
}

// milico: uniforme azul, chaleco, gorra con visera y la escopeta
function milico(a) {
  const eq = a.eq;
  piernas(a, '#24304f', '#15151c', 4, 10, 6);
  C.save(); C.translate(0, -rebote(a, 1.2));
  const ang = -0.1 - a.alza * 0.25 - a.golpe * 0.35 + vaiven(a, 0.12) * (1 - a.alza);
  const fog = a.golpe > 0.5 ? (a.golpe - 0.5) / 0.5 : 0;
  const escopeta = () => {
    C.save(); C.translate(3, -20); C.rotate(ang);
    rr(-6, -1.6, 10, 3.6, 1.2); fill('#7a4a28', 1.3);
    rr(2, -2.6, 20, 3, 1); fill('#2b2b33', 1.3);
    rr(6, 0.2, 9, 2.2, 0.8); fill('#3b3b44', 1.1);
    circ(4, 1, 2.3); fill(PIEL, 1.1);
    if (fog > 0 && !TINTE) { C.globalAlpha = fog; poli([22, -1.1, 27, -5, 26, -1.8, 32, -1.1, 26, -0.3, 27, 3]); luz('#fff27a'); circ(23.5, -1.1, 2.2); luz('#fff'); C.globalAlpha = 1; }
    C.restore();
  };
  if (a.espalda) escopeta();
  rr(-8, -30, 16, 20, 5); fill('#3b5a9a');
  rr(-8.5, -28, 17, 13, 3); fill('#2b2f3c', 1.6);
  if (!TINTE) { rr(-7, -25, 14, 2.6, 1); luz(eq.p); rr(-7.5, -27, 3, 11, 1); luz('rgba(255,255,255,0.1)'); }
  rr(-8.5, -14, 17, 3, 1.2); fill('#15151c', 1.3);
  if (!TINTE) { rr(-1.5, -14, 3, 3, 0.6); luz(ORO); }
  circ(0, -36, 6.8); fill(PIEL);
  if (!a.espalda) {
    ojo(3.4, -36.8, 1.5, 0.4);
    if (!TINTE) {
      // bigote de milico
      C.beginPath(); C.moveTo(0.6, -32.6); C.quadraticCurveTo(3.4, -34.4, 6.4, -32.4); trazo('#3b2416', 2.2);
      C.beginPath(); C.moveTo(2, -38.9); C.lineTo(5.4, -39.6); trazo('#3b2416', 1.3);
    }
  }
  // gorra de policía
  rr(-7.5, -44.5, 15, 6.5, 2.5); fill('#22305a');
  rr(-7, -40, 14, 2.4, 1); fill(eq.p, 1.2);
  poli([2, -38.5, 11, -38, 10.5, -36, 2, -36.6]); fill('#111116', 1.3);
  if (!TINTE) { circ(0.5, -42, 1.5); luz(ORO); }
  if (!a.espalda) escopeta();
  C.restore();
}

function auto(eq, t, a, giro) {
  for (const x of [-16, 16]) {
    circ(x, -6, 6.2); fill('#24242c', 2);
    circ(x, -6, 3); fill('#cfd8e8', 1.2);
    if (!TINTE) { C.beginPath(); C.moveTo(x + Math.cos(giro) * 2.6, -6 + Math.sin(giro) * 2.6); C.lineTo(x - Math.cos(giro) * 2.6, -6 - Math.sin(giro) * 2.6); trazo('#8f9ab4', 1); }
  }
  // carrocería blanca con la franja del equipo
  C.beginPath(); C.moveTo(-28, -7); C.lineTo(-28, -16); C.quadraticCurveTo(-27, -18, -22, -18.5);
  C.lineTo(-13, -19); C.lineTo(-8, -28); C.lineTo(9, -28); C.lineTo(15, -19); C.lineTo(25, -18);
  C.quadraticCurveTo(29, -17, 29, -12); C.lineTo(29, -7); C.closePath(); fill('#f4f6fb');
  if (!TINTE) {
    rr(-27, -15, 55, 4, 1.5); luz(eq.p);
    rr(-27, -11.4, 55, 1.4, 0.6); luz(eq.o);
    // vidrios
    poli([-11, -19.5, -7, -26.5, -1, -26.5, -1, -19.5]); luz('#a9dcff');
    poli([1, -19.5, 1, -26.5, 8, -26.5, 12.5, -19.5]); luz('#a9dcff');
    C.beginPath(); C.moveTo(-6, -25); C.lineTo(-8.5, -21); trazo('#ffffff', 1.2);
    rr(26, -16, 3, 3, 1); luz('#fff6b0');
    rr(-28, -16, 2.4, 3, 1); luz('#ff4a4a');
    rr(-29, -9, 58, 2.4, 1); luz('#8f9ab4');
  }
  // balizas: rojo y azul que se prenden a turnos
  rr(-6, -31.5, 12, 3.8, 1.5); fill('#2d3140', 1.4);
  const k = Math.sin(t * 14) > 0;
  rr(-5.5, -32.5, 5, 3, 1.2); fill(k ? '#ff4a4a' : '#7a2a2a', 1.1);
  rr(0.5, -32.5, 5, 3, 1.2); fill(k ? '#3a4a8a' : '#4aa8ff', 1.1);
  if (!TINTE) {
    C.globalAlpha = 0.35;
    circ(k ? -3 : 3, -31, 9); luz(k ? '#ff4a4a' : '#4aa8ff');
    C.globalAlpha = 1;
  }
}

function patrullero(a) {
  if (a.retrato) {
    C.save(); C.translate(2, -14); C.scale(0.9, 0.9); auto(a.eq, a.t, a, 0); C.restore();
    for (const [dx, s] of [[-24, 0.66], [25, 0.7]]) { C.save(); C.translate(dx, 4); C.scale(s, s); milico({ ...a, mov: false }); C.restore(); }
    return;
  }
  const k = a.moto;
  const m = a.mov ? 1 : 0;
  if (k === undefined || k >= 1) {
    const bob = m * Math.abs(Math.sin(a.anda * 3)) * 0.6;
    C.save(); C.translate(0, -bob); auto(a.eq, a.t, a, a.anda * 2.2); C.restore();
    return;
  }
  // llega a toda velocidad y clava los frenos (los milicos se bajan al 70 %)
  const p = Math.min(1, k / 0.55), e = 1 - (1 - p) * (1 - p);
  const x = -170 * (1 - e);
  const fren = k > 0.45 && k < 0.7 ? Math.sin(((k - 0.45) / 0.25) * Math.PI) * 0.08 : 0;
  if (!TINTE && k < 0.6) for (let i = 0; i < 3; i++) { const f = (a.t * 3 + i / 3) % 1; C.globalAlpha = (1 - f) * 0.5; circ(x - 30 - f * 14, -5 - f * 4, 2 + f * 3); luz('#bfb8c8'); }
  C.globalAlpha = 1;
  C.save(); C.translate(x + 22, 0); C.rotate(fren); C.translate(-22, 0); auto(a.eq, a.t, a, (1 - e) * 40); C.restore();
  // puertas abiertas cuando se bajan
  if (k > 0.68 && !TINTE) { poli([-6, -19, -14, -26, -14, -12, -6, -8]); luz('#e8ebf3'); C.beginPath(); C.moveTo(-6, -19); C.lineTo(-14, -26); C.lineTo(-14, -12); C.lineTo(-6, -8); trazo(OL, 1.6); }
}

// dos pibes en una moto: el de adelante maneja y el de atrás revolea piedras
function motochorros(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0;
  const willy = m ? -0.06 - Math.max(0, Math.sin(a.anda * 0.7 + a.semilla)) * 0.12 : 0;
  const bob = m * Math.abs(Math.sin(a.anda * 3)) * 0.7;
  C.save(); C.translate(-13, -bob); C.rotate(willy); C.translate(13, 0);
  moto(eq, m ? a.t : 0, true);
  // el de atrás: buzo con capucha, brazo para revolear
  const brazo = -2.2 * a.alza + 2.6 * a.golpe - 0.9 + (a.alza || a.golpe ? 0 : Math.sin(a.t * 2 + a.semilla) * 0.1);
  C.beginPath(); C.moveTo(-14, -20); C.lineTo(-8, -18); trazo(OL, 6.4); trazo(JOG, 4.4);
  C.beginPath(); C.moveTo(-8, -18); C.lineTo(-9, -10); trazo(OL, 6); trazo(JOG, 4);
  rr(-21, -36, 11, 17, 5); fill(eq.o);
  circ(-15, -40.5, 6.4); fill(PIEL);
  C.beginPath(); C.arc(-15, -41, 7.4, Math.PI * 0.95, Math.PI * 2.05); C.lineTo(-9.6, -36.5); C.lineTo(-21.6, -36.5); C.closePath(); fill(eq.o, 1.6);
  if (!TINTE) { ojo(-11.6, -40.8, 1.3, 0.45); C.beginPath(); C.moveTo(-12.6, -37.4); C.lineTo(-10, -37.6); trazo('#3b2416', 1.2); }
  C.save(); C.translate(-14, -32); C.rotate(brazo);
  rr(-1.6, -12, 3.6, 12, 1.6); fill(eq.o, 1.4);
  circ(0.2, -12.5, 2.2); fill(PIEL, 1.1);
  if (a.golpe < 0.3) { circ(1.4, -14, 2.4); fill('#9b96aa', 1.2); }
  C.restore();
  jinete(eq);
  C.restore();
  if (!TINTE && m) for (let i = 0; i < 2; i++) { const f = (a.t * 2.6 + i / 2) % 1; C.globalAlpha = (1 - f) * 0.4; circ(-34 - f * 12, -8 - f * 5, 1.8 + f * 3); luz('#bfb8c8'); }
  C.globalAlpha = 1;
}

// ---- modo Zombis
const ZP = '#9cc47a', ZP_O = '#6f9a52', ZP_L = '#c2e3a2', SANGRE = '#7a1f2a';

function brazoZ(x, y, ang, largo, piel, manga) {
  C.save(); C.translate(x, y); C.rotate(ang);
  rr(0, -2.3, largo, 4.6, 2.2); fill(piel, 1.4);
  if (manga) { rr(-1, -2.8, largo * 0.45, 5.6, 2.4); fill(manga, 1.3); }
  circ(largo, 0, 2.8); fill(piel, 1.3);
  if (!TINTE) { C.beginPath(); C.moveTo(largo + 1.5, -1.6); C.lineTo(largo + 3.6, -2.4); C.moveTo(largo + 2, 0.4); C.lineTo(largo + 4, 0.3); trazo(OL, 1); }
  C.restore();
}

// cara de zombi: un ojo en blanco, el otro chiquito y rojo, boca rota con dientes
function caraZ(x, y, r, piel, abierta = 0) {
  circ(x, y, r); fill(piel);
  if (TINTE) return;
  circ(x - r * 0.5, y - r * 0.55, r * 0.35); luz('#3a2f2a'); circ(x - r * 0.1, y - r * 0.85, r * 0.3); luz('#3a2f2a');
  circ(x + r * 0.45, y - r * 0.1, r * 0.3); fill('#f6f8d8', 1.1);
  circ(x - r * 0.12, y - r * 0.12, r * 0.18); luz('#fff'); circ(x - r * 0.08, y - r * 0.1, r * 0.09); luz('#d02a2a');
  C.beginPath(); C.moveTo(x + r * 0.05, y + r * 0.42); C.lineTo(x + r * 0.35, y + r * (0.33 + abierta * 0.4)); C.lineTo(x + r * 0.62, y + r * 0.45); C.lineTo(x + r * 0.85, y + r * 0.35);
  trazo('#2a1a1a', 1.6);
  if (abierta > 0) { ell(x + r * 0.45, y + r * 0.5, r * 0.3, r * 0.25 * abierta + 0.5); luz('#3a1a1a'); }
  rr(x + r * 0.25, y + r * 0.33, r * 0.16, r * 0.18, 0.4); luz('#f4f0d8');
  C.beginPath(); C.moveTo(x - r * 0.75, y + r * 0.1); C.lineTo(x - r * 0.35, y + r * 0.35); trazo(SANGRE, 1.1);
  C.beginPath(); for (let i = 0; i < 3; i++) { C.moveTo(x - r * 0.68 + i * r * 0.15, y + r * 0.08 + i * r * 0.08); C.lineTo(x - r * 0.58 + i * r * 0.15, y + r * 0.28 + i * r * 0.08); } trazo('#2a1a1a', 0.8);
}

function zombi(a, o = {}) {
  const eq = a.eq;
  const piel = o.piel || ZP;
  piernas(a, o.pant || '#4a4258', o.bota || '#3a2e2a', 4, 9, 6);
  C.save();
  C.translate(0, -rebote(a, 0.8));
  C.rotate(o.incl ?? 0.08);
  const ang = (o.ang ?? -0.12) + Math.sin(a.t * 3 + a.semilla) * 0.07 - a.alza * 1.3 + a.golpe * 1.2;
  if (!o.sinBrazoAtras) brazoZ(-1, -26, ang - 0.15, 13, ZP_O, o.ropaO || eq.o);
  rr(-8, -31, 16, 21, 5); fill(o.ropa || eq.p);
  if (!TINTE) {
    poli([-8, -12, -5.5, -8.5, -3, -12, -0.5, -8.5, 2, -12, 4.5, -8.5, 7, -12, 8, -10, 8, -13, -8, -13]); luz(o.ropa || eq.p);
    ell(-2.5, -21, 2.6, 2.2); luz(piel);
    C.beginPath(); C.moveTo(-4, -21.5); C.lineTo(-1, -21.5); C.moveTo(-4, -20); C.lineTo(-1, -20); trazo(ZP_O, 0.8);
    C.beginPath(); C.moveTo(3, -29); C.lineTo(5, -24); trazo(SANGRE, 1.4);
  }
  if (o.chaleco) { rr(-8.5, -29, 17, 15, 3); fill('#ff8a1e', 1.5); if (!TINTE) { rr(-8, -24, 16, 2.4, 0.8); luz('#f4f8ff'); rr(-8, -19, 16, 2.4, 0.8); luz(eq.p); } }
  if (o.torso) o.torso();
  caraZ(1.5, -37, 7, piel, o.boca ?? a.golpe * 0.8);
  if (!TINTE && !o.casco) { poli([-5, -42, -3, -46, -1, -42.5, 1, -45.5, 2.5, -43]); luz('#3a2f2a'); }
  if (o.casco) { C.beginPath(); C.arc(1.5, -39.5, 7.6, Math.PI, 0); C.closePath(); fill('#ffd23a', 1.6); rr(-7.5, -40.5, 18, 2.4, 1); fill('#e0a800', 1.2); }
  if (o.cabeza) o.cabeza();
  if (o.mano) o.mano(ang);
  else brazoZ(3, -26, ang, 14, piel, o.ropa || eq.p);
  C.restore();
}

function caminantes(a) { zombi(a, { incl: 0.1 }); }
function corredor(a) { zombi(a, { incl: a.mov ? 0.32 : 0.12, ropa: '#e8e4da', ropaO: '#b8b4aa', pant: '#2f4a7a', ang: -0.35, torso: () => { if (!TINTE) { rr(-8, -27, 16, 3, 1); luz(a.eq.p); ell(1, -17, 3, 2); luz(SANGRE); } } }); }
function blindado(a) {
  zombi(a, { chaleco: true, casco: true, pant: '#3a4a6a', ropa: '#5a6a7a', mano: (ang) => {
    C.save(); C.translate(3, -26); C.rotate(ang - 0.3);
    rr(0, -2.3, 10, 4.6, 2.2); fill(ZP, 1.3);
    rr(6, -1.2, 18, 2.4, 1); fill('#8a5a34', 1.2);
    poli([23, -5, 31, -4, 31, 4, 23, 5]); fill('#9aa4b4', 1.4);
    circ(9, 0, 2.8); fill(ZP, 1.2);
    C.restore();
  } });
}
function escupidor(a) {
  zombi(a, { ropa: '#6a5a3a', ropaO: '#4a3e28', boca: 0.3 + a.golpe, cabeza: () => {
    if (TINTE) return;
    ell(4.5, -33.5, 3.4, 2.6); luz('#b9e36a');
    const k = (a.t * 1.3 + a.semilla) % 1;
    C.globalAlpha = 1 - k; ell(6, -31 + k * 8, 1.2, 1.8 + k); luz('#9be33a'); C.globalAlpha = 1;
  } });
}
function hinchado(a) {
  const eq = a.eq;
  piernas(a, '#4a4258', '#3a2e2a', 5.5, 8, 7);
  C.save(); C.translate(0, -rebote(a, 0.6));
  const ang = -0.1 + Math.sin(a.t * 2 + a.semilla) * 0.06 - a.alza * 1.1 + a.golpe;
  brazoZ(-6, -24, ang - 0.2, 11, ZP_O, null);
  ell(0, -20, 13.5, 13); fill('#b4cf7a');
  if (!TINTE) {
    ell(-3, -24, 7, 5); luz('rgba(255,255,255,0.18)');
    for (const [x, y, r] of [[5, -16, 2.6], [-6, -13, 2], [8, -24, 1.7], [-2, -28, 1.5]]) { circ(x, y, r); luz('#d8e35a'); circ(x - r * 0.3, y - r * 0.3, r * 0.35); luz('#fff8b0'); }
    C.beginPath(); C.arc(1, -16, 3, 0.2, Math.PI - 0.2); trazo(ZP_O, 1);
  }
  rr(-10, -33, 20, 7, 3); fill(eq.p, 1.6);
  caraZ(2, -38, 6.5, ZP, a.golpe * 0.8);
  brazoZ(6, -24, ang, 11, ZP, null);
  C.restore();
  if (!TINTE) for (let i = 0; i < 2; i++) { const k = (a.t * 0.7 + i * 0.5 + a.semilla * 0.1) % 1; C.globalAlpha = (1 - k) * 0.5; circ(-6 + i * 10, -36 - k * 14, 2 + k * 3); luz('#b9e36a'); }
  C.globalAlpha = 1;
}
function gigante(a) {
  C.save(); C.scale(1.5, 1.5);
  zombi(a, { incl: 0.05, pant: '#3a4a6a', torso: () => {
    if (TINTE) return;
    rr(-6, -29, 3, 17, 1); luz('#2f3a58'); rr(3, -29, 3, 17, 1); luz('#2f3a58');
    circ(-4.5, -27, 1.2); luz(ORO); circ(4.5, -27, 1.2); luz(ORO);
  } });
  C.restore();
}
function enterrados(a) {
  zombi(a, { ropa: '#7a5a3a', ropaO: '#5a4028', pant: '#5a4a3a', torso: () => {
    if (TINTE) return;
    for (const [x, y, r] of [[-5, -15, 2.4], [4, -22, 1.8], [-1, -28, 1.6], [6, -14, 2]]) { circ(x, y, r); luz('#6a4a2a'); }
    rr(-8, -18, 16, 2.4, 1); luz(a.eq.p);
  } });
}
function perrosZ(a) {
  const eq = a.eq, m = a.mov ? 1 : 0;
  const s = Math.sin(a.anda * 1.4) * m;
  C.save(); C.translate(0, -Math.abs(s) * 1.2);
  for (const [x, f] of [[-7, s], [5, -s]]) { rr(x + f * 2 - 1.6, -9, 3.4, 9, 1.4); fill('#6a7a5a', 1.4); }
  poli([10, -17, 14, -13, 11, -11]); fill('#7a8a62', 1.2);
  C.beginPath(); C.moveTo(-10, -14); C.quadraticCurveTo(-16, -18 - s, -17, -22); trazo(OL, 3.2); trazo('#7a8a62', 1.6);
  ell(-1, -13, 11, 5.6); fill('#8a9a6a');
  if (!TINTE) { C.beginPath(); for (let i = 0; i < 4; i++) { C.moveTo(-5 + i * 3, -16.5); C.lineTo(-5.5 + i * 3, -10.5); } trazo('#e8e4c8', 1.2); rr(-6, -11, 9, 2.2, 1); luz(eq.p); }
  for (const [x, f] of [[-6, -s], [6, s]]) { rr(x + f * 2 - 1.6, -9, 3.4, 9, 1.4); fill('#8a9a6a', 1.4); }
  C.save(); C.translate(10, -16); C.rotate(-0.15 + a.golpe * 0.35);
  ell(3, 0, 6.5, 4.6); fill('#8a9a6a');
  poli([6, 0.5, 14, -0.5, 14, 3.5, 6, 4]); fill('#7a8a62', 1.3);
  poli([-1, -3, 1, -9, 4, -3.5]); fill('#7a8a62', 1.2);
  if (!TINTE) { circ(5, -1.5, 1.5); luz('#ff4a3a'); for (let i = 0; i < 3; i++) { poli([8 + i * 2, 3.5, 9 + i * 2, 5.5, 10 + i * 2, 3.5]); luz('#fff'); } }
  C.restore();
  C.restore();
}
function cuervosZ(a) {
  const eq = a.eq;
  const flap = Math.sin(a.t * 26 + a.semilla * 5);
  C.save(); C.translate(0, Math.sin(a.t * 6 + a.semilla) * 1.5);
  const ala = (lado) => {
    C.save(); C.translate(-1, -12); C.scale(1, lado); C.rotate(-flap * 0.5);
    poli([0, 0, -6, -9, -2, -7, 2, -10, 4, -6, 8, -8, 6, -1]); fill('#3a3440', 1.4);
    if (!TINTE) { C.beginPath(); C.moveTo(-3, -6); C.lineTo(2, -2); C.moveTo(1, -8); C.lineTo(4, -2); trazo('#e8e4c8', 0.9); }
    C.restore();
  };
  ala(1);
  ell(0, -11, 7, 4.5); fill('#4a4450', 1.5);
  if (!TINTE) { rr(-4, -10, 7, 1.8, 0.8); luz(eq.p); }
  circ(6, -14, 3.8); fill('#4a4450', 1.4);
  poli([9, -15, 14, -13.5, 9, -12]); fill('#c8b04a', 1.1);
  if (!TINTE) { circ(7, -15, 1.1); luz('#ff4a3a'); }
  poli([-6, -12, -11, -14, -10, -9]); fill('#3a3440', 1.2);
  C.restore();
}
function nigromante(a) {
  const eq = a.eq;
  C.save(); C.translate(0, -rebote(a, 1));
  const s = a.mov ? Math.sin(a.anda) * 1.5 : 0;
  poli([-10 - s, 0, -7, -26, 7, -26, 10 + s, 0]); fill('#3a2a4a');
  if (!TINTE) { C.beginPath(); C.moveTo(-9.5, -2.5); C.lineTo(9.5, -2.5); trazo(eq.p, 2); C.beginPath(); C.moveTo(0, -24); C.lineTo(0, -3); trazo('#2a1e36', 1.2); }
  C.beginPath(); C.arc(0, -32, 8.5, Math.PI * 0.85, Math.PI * 2.15); C.lineTo(7, -24); C.lineTo(-7, -24); C.closePath(); fill('#3a2a4a');
  circ(1.5, -31, 5.6); fill('#d8dcc8', 1.3);
  if (!TINTE) { circ(0, -32, 1.6); luz('#7dff6a'); circ(3.6, -32, 1.6); luz('#7dff6a'); C.beginPath(); C.moveTo(0, -28); C.lineTo(4, -28); trazo('#2a1a1a', 1); }
  const ang = -1.2 - a.alza * 0.4 + a.golpe * 0.5;
  C.save(); C.translate(6, -20); C.rotate(ang);
  rr(-1, -1.4, 30, 2.8, 1.2); fill('#5a4030', 1.3);
  circ(31, 0, 4.4); fill('#e8ecd8', 1.4);
  if (!TINTE) { circ(30, -1.5, 1.1); luz('#2a1a1a'); circ(30, 1.5, 1.1); luz('#2a1a1a'); C.globalAlpha = 0.35 + a.alza * 0.5; circ(31, 0, 8 + Math.sin(a.t * 6) * 1.5); luz('#7dff6a'); C.globalAlpha = 1; }
  circ(0, 0, 2.6); fill('#d8dcc8', 1.1);
  C.restore();
  C.restore();
}
function jineteZ(a) {
  const eq = a.eq, m = a.mov ? 1 : 0;
  const s = Math.sin(a.anda * 1.3) * m;
  C.save(); C.translate(0, -Math.abs(s) * 1.6);
  for (const [x, f] of [[-10, s], [7, -s]]) { rr(x + f * 3 - 1.8, -13, 3.6, 13, 1.5); fill('#4a4450', 1.4); }
  C.beginPath(); C.moveTo(-14, -21); C.quadraticCurveTo(-21, -18 + s, -21, -10); trazo(OL, 4); trazo('#2a2430', 2.4);
  ell(-2, -19, 14, 7); fill('#5a5460');
  if (!TINTE) { C.beginPath(); for (let i = 0; i < 4; i++) { C.moveTo(-8 + i * 3.4, -23); C.lineTo(-8.5 + i * 3.4, -16); } trazo('#d8d4c0', 1.3); }
  for (const [x, f] of [[-8, -s], [9, s]]) { rr(x + f * 3 - 1.8, -13, 3.6, 13, 1.5); fill('#5a5460', 1.4); }
  C.save(); C.translate(10, -24); C.rotate(-0.6 + a.golpe * 0.4);
  rr(-2, -3, 8, 7, 3); fill('#5a5460', 1.4);
  ell(9, 0, 6.5, 4); fill('#d8d4c0');
  if (!TINTE) { circ(9, -1, 1.4); luz('#ff4a3a'); }
  poli([4, -3, 5, -9, 7, -3.5]); fill('#5a5460', 1.2);
  C.restore();
  // el jinete sin cabeza
  rr(-8, -42, 12, 17, 4); fill('#2a2430');
  rr(-8.5, -30, 13, 3, 1.2); fill(eq.p, 1.2);
  poli([-8, -42, -18 + s * 2, -36, -16 + s * 2, -27, -8, -32]); fill(eq.o, 1.4);
  ell(-2, -43, 3.5, 1.6); fill(SANGRE, 1.2);
  const ang = -0.6 - a.alza * 0.8 + a.golpe * 1.4;
  C.save(); C.translate(2, -37); C.rotate(ang);
  rr(0, -1.4, 24, 2.8, 1); fill('#5a4030', 1.2);
  C.beginPath(); C.moveTo(24, 0); C.quadraticCurveTo(28, -11, 18, -15); C.quadraticCurveTo(24, -8, 21, -1); C.closePath(); fill('#cfd8e8', 1.3);
  C.restore();
  C.restore();
}
function vampiro(a) {
  const eq = a.eq;
  const flap = Math.sin(a.t * 9 + a.semilla);
  C.save(); C.translate(0, Math.sin(a.t * 4 + a.semilla) * 1.5);
  for (const lado of [-1, 1]) {
    C.save(); C.translate(0, -24); C.scale(lado, 1); C.rotate(flap * 0.25);
    C.beginPath(); C.moveTo(0, 0); C.quadraticCurveTo(10, -12, 20, -8); C.quadraticCurveTo(17, -3, 18, 2); C.quadraticCurveTo(13, -1, 11, 4); C.quadraticCurveTo(7, 0, 4, 6); C.closePath();
    fill('#2a1e2e', 1.5);
    if (!TINTE) { C.beginPath(); C.moveTo(2, 1); C.quadraticCurveTo(10, -6, 18, -5); trazo(eq.o, 1.2); }
    C.restore();
  }
  poli([-6, -28, 6, -28, 8, -8, 0, -5, -8, -8]); fill('#1e1a26');
  if (!TINTE) { poli([-3, -28, 3, -28, 0, -20]); luz('#f4f4f8'); rr(-6, -14, 12, 2, 1); luz(eq.p); }
  circ(0, -33, 6); fill('#d8e0e8');
  if (!TINTE) {
    poli([-6, -35, 0, -41, 6, -35, 3, -38, 0, -34, -3, -38]); luz('#1a1420');
    circ(2.4, -33.5, 1.3); luz('#ff3a3a'); circ(-1.6, -33.5, 1.3); luz('#ff3a3a');
    poli([-0.5, -29.5, 0.3, -27, 1, -29.5]); luz('#fff'); poli([1.6, -29.5, 2.4, -27, 3.1, -29.5]); luz('#fff');
  }
  const ang = 0.4 - a.alza * 1.2 + a.golpe * 1.2;
  C.save(); C.translate(4, -24); C.rotate(ang); rr(0, -1.8, 10, 3.6, 1.6); fill('#1e1a26', 1.2); circ(10, 0, 2.2); fill('#d8e0e8', 1.1); C.restore();
  C.restore();
}
function llorona(a) {
  const eq = a.eq;
  C.save(); C.translate(0, -3 + Math.sin(a.t * 2 + a.semilla) * 1.5);
  const s = Math.sin(a.t * 3 + a.semilla) * 2;
  C.beginPath(); C.moveTo(-8, -28); C.lineTo(-12 + s, 0); C.quadraticCurveTo(-6, 3, -3 + s, 0); C.quadraticCurveTo(1, 3, 4 + s, 0); C.quadraticCurveTo(8, 3, 11 + s, 0); C.lineTo(7, -28); C.closePath();
  fill('#eef2f8');
  if (!TINTE) { C.beginPath(); C.moveTo(-3, -25); C.lineTo(-5 + s, -2); C.moveTo(2, -25); C.lineTo(3 + s, -2); trazo('#c8d0dc', 1.2); rr(-7, -21, 14, 2.4, 1); luz(eq.p); }
  C.beginPath(); C.moveTo(-8, -38); C.quadraticCurveTo(-10, -24, -12, -14); C.lineTo(-4, -20); C.lineTo(-2, -38); C.closePath(); fill('#1a1420', 1.4);
  circ(1, -34, 6.2); fill('#e0e6ee');
  if (!TINTE) {
    ell(3.4, -35, 1.6, 2); luz('#1a1420'); ell(-0.8, -35, 1.4, 1.8); luz('#1a1420');
    rr(3, -33.5, 1, 5 + Math.sin(a.t * 4) * 1, 0.5); luz('#8fd0ff');
    ell(2, -30.5, 1.6, 1 + a.golpe); luz('#3a2a3a');
  }
  C.beginPath(); C.arc(1, -35, 7, Math.PI * 1.05, Math.PI * 1.95); C.lineTo(-2, -36); C.closePath(); fill('#1a1420', 1.4);
  const ang = -0.5 - a.alza * 0.6 + a.golpe * 0.6;
  C.save(); C.translate(4, -25); C.rotate(ang); rr(0, -1.6, 11, 3.2, 1.5); fill('#eef2f8', 1.2); circ(11, 0, 2.1); fill('#e0e6ee', 1.1); C.restore();
  C.restore();
}
function abominacion(a) {
  const eq = a.eq;
  const m = a.mov ? 1 : 0, s = Math.sin(a.anda) * m;
  for (const [x, f] of [[-7, s], [7, -s]]) { rr(x - 4 + f * 2, -12 - Math.max(0, f) * 2, 8, 12, 3); fill('#7a8a5a', 1.8); }
  C.save(); C.translate(0, -rebote(a, 1));
  const ang = 0.2 + Math.sin(a.t * 2 + a.semilla) * 0.05 - a.alza * 1.6 + a.golpe * 1.8;
  const brazo = (x, y, an, color) => { C.save(); C.translate(x, y); C.rotate(an); rr(-3, -4, 22, 8, 4); fill(color, 1.8); circ(21, 0, 5.5); fill(color, 1.6); if (!TINTE) { C.beginPath(); C.moveTo(8, -4); C.lineTo(8, 4); trazo('#3a2a2a', 1); for (let k = -3; k <= 3; k += 2) { C.moveTo(6, k); C.lineTo(10, k); } trazo('#3a2a2a', 0.8); } C.restore(); };
  brazo(-8, -30, ang + 0.3, '#8a9a6a');
  ell(0, -24, 16, 15); fill('#a8bc7a');
  if (!TINTE) {
    C.save(); ell(0, -24, 16, 15); C.clip(); ell(-9, -18, 9, 9); luz('#c9a882'); ell(9, -30, 8, 7); luz('#8a9a9a'); C.restore();
    C.beginPath(); C.moveTo(-2, -38); C.quadraticCurveTo(-5, -24, -1, -10); trazo('#3a2a2a', 1.3);
    for (let y = -36; y < -12; y += 3.5) { C.beginPath(); C.moveTo(-5, y); C.lineTo(1, y + 1); trazo('#3a2a2a', 1); }
    rr(-15, -16, 30, 4, 2); luz(eq.p);
    for (const [x, y] of [[8, -20], [-10, -28], [4, -32]]) { circ(x, y, 1.8); luz('#d8e35a'); }
  }
  caraZ(5, -40, 6, '#b4c88a', a.golpe);
  brazo(9, -30, ang, '#9aae72');
  C.restore();
}
function lapida(a) {
  const eq = a.eq;
  ell(0, -4, 22, 9); fill('#5a4030', 2);
  if (!TINTE) { ell(-4, -6, 14, 4); luz('#6e5038'); for (const [x, y] of [[-12, -5], [10, -3], [4, -8]]) { circ(x, y, 1.6); luz('#3a2a20'); } }
  rr(-11, -36, 22, 32, 10); fill('#9a98a8');
  if (!TINTE) { rr(-8, -33, 6, 26, 3); luz('#b8b6c6'); C.beginPath(); C.moveTo(5, -30); C.lineTo(2, -22); C.lineTo(6, -16); trazo('#6a687a', 1.2); }
  rr(-1.6, -31, 3.2, 14, 1); fill('#6a687a', 1.1); rr(-5.5, -27, 11, 3.2, 1); fill('#6a687a', 1.1);
  rr(-11, -12, 22, 3, 1.4); fill(eq.p, 1.3);
  // una mano que sale de la tierra cada tanto
  const k = (a.t * 0.5 + a.semilla * 0.1) % 1;
  const sube = Math.max(0, Math.sin(k * Math.PI)) * (a.retrato ? 1 : 1);
  if (sube > 0.05 || a.retrato) {
    const h = (a.retrato ? 1 : sube) * 12;
    C.save(); C.beginPath(); C.rect(8, -40, 20, 34); C.clip();
    rr(14, -4 - h, 4.5, h + 2, 2); fill(ZP, 1.3);
    for (let i = 0; i < 4; i++) { rr(13 + i * 1.6, -9 - h, 1.6, 5, 0.8); fill(ZP, 0.9); }
    C.restore();
  }
}

// ---------------------------------------------------------------- v3.3

function bondi(a) {
  const eq = a.eq, m = a.mov ? 1 : 0, giro = a.anda * 1.6;
  const bob = m * Math.abs(Math.sin(a.anda * 2.4)) * 1.1 + Math.sin(a.t * 16) * 0.25;
  const bandera = Math.sin(a.t * 6 + a.semilla) * 3;
  C.save(); C.translate(0, -bob);
  // un hincha colgado de la ventana con la bandera
  C.beginPath(); C.moveTo(-14, -30); C.lineTo(-22, -47); trazo(OL, 3.4); trazo('#8a5a34', 1.7);
  C.beginPath(); C.moveTo(-22, -47); C.quadraticCurveTo(-31, -49 + bandera * 0.5, -39, -45 + bandera); C.lineTo(-37, -36 + bandera); C.quadraticCurveTo(-29, -40 + bandera * 0.5, -19.5, -38.5); C.closePath(); fill(eq.p, 1.6);
  if (!TINTE) { C.beginPath(); C.moveTo(-20.8, -43); C.quadraticCurveTo(-30, -45 + bandera * 0.5, -38, -40.5 + bandera); trazo('#fff', 2.4); }
  // carrocería
  C.beginPath(); C.moveTo(-32, -7); C.lineTo(-32, -33); C.quadraticCurveTo(-32, -38, -26, -38); C.lineTo(24, -38); C.quadraticCurveTo(31, -38, 32, -30); C.lineTo(34, -14); C.lineTo(34, -7); C.closePath(); fill(eq.p);
  if (!TINTE) {
    rr(-31, -36.5, 60, 5, 2); luz('#fdf3da');
    rr(-31, -16, 64, 3.4, 1); luz('#fdf3da'); rr(-31, -11.6, 64.5, 1.8, 0.8); luz(ORO);
    // filete porteño
    for (let i = 0; i < 4; i++) { const x = -24 + i * 13; C.beginPath(); C.arc(x, -14.4, 2.6, Math.PI, 0); C.arc(x + 4, -14.4, 1.4, Math.PI, 0, true); trazo(i % 2 ? '#d8342e' : '#2f8f4a', 1.1); }
  }
  // ventanas con la gente adentro
  for (let i = 0; i < 4; i++) {
    const x = -28 + i * 11.5;
    rr(x, -31, 9.5, 11, 1.6); fill('#bfe6ff', 1.4);
    if (!TINTE) { const s = Math.sin(a.t * 7 + i * 1.9) * 0.9; circ(x + 4.7, -23.4 + s, 3.2); luz(i % 2 ? PIEL : '#c98f62'); C.beginPath(); C.arc(x + 4.7, -24.2 + s, 3.4, Math.PI, 0); luz(i % 2 ? '#3b2416' : eq.o); rr(x + 1, -30, 2, 9, 1); luz('rgba(255,255,255,0.5)'); }
  }
  C.beginPath(); C.moveTo(19.5, -31); C.lineTo(28.5, -31); C.lineTo(30.6, -17.5); C.lineTo(19.5, -17.5); C.closePath(); fill('#d8f1ff', 1.5);
  if (!TINTE) { circ(23.5, -23.5, 3.3); luz(PIEL); rr(19.9, -28, 7.4, 2.6, 1.2); luz('#24304e'); circ(32.4, -12.5, 1.9); luz('#fff6b0'); rr(-32, -13, 2, 4, 1); luz('#ff4a4a'); }
  rr(-33.5, -9.5, 69, 3.6, 1.6); fill('#4a4658', 1.4);
  for (const x of [-19, 19]) { circ(x, -6.2, 6.4); fill('#24202e', 2); circ(x, -6.2, 3); fill(METAL, 1.2); if (!TINTE) { C.beginPath(); C.moveTo(x + Math.cos(giro) * 2.6, -6.2 + Math.sin(giro) * 2.6); C.lineTo(x - Math.cos(giro) * 2.6, -6.2 - Math.sin(giro) * 2.6); trazo(METAL_O, 1); } }
  C.restore();
  if (!TINTE && m) for (let i = 0; i < 3; i++) { const f = (a.t * 1.6 + i / 3) % 1; C.globalAlpha = (1 - f) * 0.45; circ(-36 - f * 13, -8 - f * 8, 2 + f * 4); luz('#4a4652'); }
  if (!TINTE) C.globalAlpha = 1;
}

function hincha(a) {
  const eq = a.eq;
  piernas(a, '#2f3a5c', ZAPA, 3.4, 9, 5.4);
  C.save(); C.translate(0, -rebote(a, 2.2));
  const s = a.mov ? Math.sin(a.anda) : Math.sin(a.t * 6 + a.semilla) * 0.4;
  C.save(); C.translate(-5.5, -21); C.rotate(-2.3 + s * 0.35); rr(-1.6, 0, 3.4, 11, 1.6); fill(PIEL, 1.3); C.restore();
  rr(-6.8, -23, 13.6, 14.5, 4.5); fill('#fff');
  if (!TINTE) { C.save(); rr(-6.8, -23, 13.6, 14.5, 4.5); C.clip(); C.fillStyle = eq.p; for (const x of [-6.8, -1.6, 3.6]) C.fillRect(x, -23, 2.7, 15); C.restore(); rr(-6.8, -23, 13.6, 14.5, 4.5); trazo(OL, 2); }
  circ(0, -28.5, 6.4); fill('#d99a68');
  C.beginPath(); C.arc(0, -30, 6.6, Math.PI * 0.98, Math.PI * 2.02); C.closePath(); fill('#2a1c16', 1.6);
  if (!a.espalda) {
    ojo(2.9, -28.8, 1.4, 0.4); ojo(-1, -28.8, 1.3, 0.4);
    ell(2.6, -25, 2.2, 1.7 + Math.abs(s) * 0.5); fill('#6a1a1a', 1.1);
    if (!TINTE) { rr(3.6, -27.4, 2.4, 1.3, 0.5); luz(eq.p); }
  }
  // el tirante con el que pega el bombo
  C.save(); C.translate(5.5, -20); C.rotate(-1.05 - a.alza * 0.9 + a.golpe * 1.7 + s * 0.3); rr(-1.5, -1.7, 9, 3.4, 1.6); fill('#d99a68', 1.3); rr(7, -1.2, 11, 2.4, 1); fill('#8a5a34', 1.2); circ(18, 0, 2.6); fill('#f4e8cf', 1.2); C.restore();
  C.restore();
}

function abuela(a) {
  const eq = a.eq;
  const s = a.mov ? Math.sin(a.anda) * 1.6 : 0;
  rr(-5.5 + s, -4, 6, 4, 1.8); fill('#e78ab0', 1.6); rr(0.5 - s, -4, 6, 4, 1.8); fill('#e78ab0', 1.6);
  C.save(); C.translate(0, -rebote(a, 1.1));
  poli([-10, -3, -7.5, -20, 7.5, -20, 10, -3]); fill('#8fb7e8');
  if (!TINTE) for (const [x, y, c] of [[-5, -7, '#fff'], [1, -10, '#ffd34a'], [6, -6, '#fff'], [-3, -14, '#ff8fb0'], [4, -15, '#fff']]) { for (let i = 0; i < 5; i++) { const q = i * TAU / 5; circ(x + Math.cos(q) * 1.1, y + Math.sin(q) * 1.1, 0.75); luz(c); } circ(x, y, 0.6); luz('#e0533a'); }
  // el chal del color del equipo
  C.beginPath(); C.moveTo(-9.5, -17); C.quadraticCurveTo(-9, -28, 0, -28); C.quadraticCurveTo(9, -28, 9.5, -17); C.quadraticCurveTo(4, -14, 0, -12.5); C.quadraticCurveTo(-4, -14, -9.5, -17); C.closePath(); fill(eq.p);
  if (!TINTE) { C.beginPath(); C.moveTo(-8, -18.5); C.quadraticCurveTo(0, -13, 8, -18.5); trazo(eq.l, 1.3); }
  circ(-4.5, -40, 4.6); fill('#dfe3ee');
  circ(0, -33.5, 7.4); fill('#f3c39c');
  C.beginPath(); C.arc(0, -34.6, 7.8, Math.PI * 0.86, Math.PI * 2.02); C.quadraticCurveTo(3, -40.5, -1, -37.5); C.quadraticCurveTo(-5, -36, -6.8, -31.5); C.closePath(); fill('#dfe3ee', 1.7);
  if (!a.espalda) {
    circ(3.6, -33.6, 2.9); fill('#eaf6ff', 1.4); circ(-1.8, -33.6, 2.7); fill('#eaf6ff', 1.4);
    if (!TINTE) { circ(4.4, -33.4, 1.1); luz('#1d1530'); circ(-1, -33.4, 1.1); luz('#1d1530'); C.beginPath(); C.moveTo(1.4, -38); C.lineTo(6, -36.4); C.moveTo(0, -37.4); C.lineTo(-4, -37.4); trazo('#8a8f9e', 1.4); circ(6.6, -30.6, 1.2); luz('#ef9a8a'); }
    if (a.alza > 0.2 || a.golpe > 0.2) { ell(3, -28.6, 2.2, 1.8); fill('#7a2424', 1.1); } else { C.beginPath(); C.moveTo(0.8, -28.4); C.quadraticCurveTo(3, -29.6, 5.2, -28.2); trazo('#8a3a2e', 1.4); }
  }
  // brazo y chancleta
  C.save(); C.translate(6, -23); C.rotate(-0.9 - a.alza * 1.3 + a.golpe * 2.1 + vaiven(a, 0.2));
  rr(-1.4, -2, 11, 4, 2); fill(eq.p, 1.5); circ(10, 0, 2.5); fill('#f3c39c', 1.2);
  if (a.golpe < 0.45) { C.translate(11, 0); C.rotate(-0.5); chancleta(); }
  C.restore();
  C.restore();
}
export function pintarChancleta(ctx) { const antes = C; C = ctx; chancleta(); C = antes; }
export function chancleta() {
  ell(5, 0, 8, 3.8); fill('#e0457a', 1.6); ell(5, -0.6, 6.4, 2.6); fill('#ff9ac0', 0);
  C.beginPath(); C.moveTo(7, -3.6); C.quadraticCurveTo(9.5, -7, 11, -2.6); trazo(OL, 3.4); trazo('#fff', 1.8);
}

function parrillero(a) {
  const eq = a.eq;
  piernas(a, '#4a5478', BOTA, 4.2, 9, 6.4);
  C.save(); C.translate(0, -rebote(a, 1.3));
  const pinza = () => {
    C.save(); C.translate(8, -22); C.rotate(-0.7 - a.alza * 1.1 + a.golpe * 1.9 + vaiven(a, 0.2));
    rr(-2, -2.2, 10, 4.4, 2.1); fill(eq.p, 1.5); circ(9, 0, 2.6); fill(PIEL, 1.2);
    C.beginPath(); C.moveTo(9, -0.6); C.lineTo(22, -3.2); C.moveTo(9, 0.8); C.lineTo(22, 2.4); trazo(OL, 3); trazo(METAL, 1.5);
    if (a.golpe < 0.4) { circ(23.5, -0.4, 3.6); fill('#ff7a1e', 1.4); if (!TINTE) { circ(23, -1.2, 1.8); luz('#ffe27a'); C.globalAlpha = 0.35; circ(23.5, -0.4, 6.5); luz('#ff8a2a'); C.globalAlpha = 1; } }
    C.restore();
  };
  if (a.espalda) pinza();
  ell(0, -18.5, 11.5, 10.5); fill(eq.p);
  if (!a.espalda) {
    C.beginPath(); C.moveTo(-5, -28); C.lineTo(7, -28); C.quadraticCurveTo(12.5, -18, 9, -8.5); C.lineTo(-7, -8.5); C.quadraticCurveTo(-9.5, -18, -5, -28); C.closePath(); fill('#fff8ea', 1.7);
    if (!TINTE) { rr(-3.5, -15.5, 9.5, 5, 1.2); trazo('#c9bfa8', 1.2); ell(5, -21, 1.8, 1.2); luz('#b8452a'); ell(-2.5, -19.5, 1.1, 1.6); luz('#b8452a'); }
  }
  circ(0, -34, 7.6); fill('#f0b283');
  if (!a.espalda) {
    ojo(3.4, -35, 1.5, 0.4); ojo(-1, -35, 1.4, 0.4);
    circ(5.6, -32.6, 1.9); fill('#e08a62', 1.1);
    C.beginPath(); C.moveTo(-2, -30.4); C.quadraticCurveTo(1, -33.5, 3.6, -31.4); C.quadraticCurveTo(6.5, -33.2, 9, -29.8); C.quadraticCurveTo(5.5, -28.6, 3.4, -30); C.quadraticCurveTo(1, -28.4, -2, -30.4); C.closePath(); fill('#3b2a20', 1.1);
  }
  // boina
  ell(-1, -40, 9.4, 3.8, -0.1); fill('#3a3140'); rr(-7, -39.6, 14.6, 2.6, 1.2); fill('#574a60', 1.2); circ(-1.6, -44, 1.3); fill('#3a3140', 1.1);
  if (!a.espalda) pinza();
  C.restore();
  if (!TINTE) for (let i = 0; i < 2; i++) { const f = (a.t * 0.7 + i / 2 + a.semilla) % 1; C.globalAlpha = (1 - f) * 0.35; circ(20 + Math.sin(f * 5 + i) * 2, -30 - f * 16, 1.6 + f * 3.2); luz('#e9e4ee'); }
  if (!TINTE) C.globalAlpha = 1;
}

function arquero(a) {
  const eq = a.eq;
  piernas(a, '#1f2438', '#ffb020', 4, 10, 5.8);
  C.save(); C.translate(0, -rebote(a, 1.5));
  const ab = 0.25 + a.alza * 0.5 + a.golpe * 0.9;
  const brazo = (l) => {
    C.save(); C.translate(l * 7, -26); C.rotate(l > 0 ? -0.55 - a.alza * 0.9 + a.golpe * 1.4 : Math.PI + 0.6 + ab * 0.6);
    rr(-1.5, -2.3, 10.5, 4.6, 2.2); fill('#c6f03a', 1.6);
    rr(8, -4.4, 8.6, 8.8, 3); fill('#fff', 1.7); if (!TINTE) { rr(9.4, -3, 5.6, 5.8, 1.6); luz(eq.p); }
    for (let i = 0; i < 3; i++) { rr(15, -4.4 + i * 3, 4.6, 2.6, 1.2); fill('#fff', 1.1); }
    C.restore();
  };
  brazo(-1);
  rr(-8, -29.5, 16, 19, 5); fill('#c6f03a');
  if (!TINTE) { rr(-8, -23, 16, 4.4, 1); luz(eq.p); rr(-8, -13.4, 16, 3, 1); luz('#8fb81c'); rr(-1.2, -19.6, 2, 5, 0.6); luz('#1d1530'); }
  circ(0, -36, 7); fill(PIEL);
  C.beginPath(); C.arc(0, -37, 7.2, Math.PI * 0.95, Math.PI * 2.05); C.quadraticCurveTo(4, -40, 0, -39.4); C.quadraticCurveTo(-4, -39, -7, -35.6); C.closePath(); fill('#5a3a22', 1.6);
  rr(-7.4, -39.6, 14.8, 2.6, 1.2); fill(eq.p, 1.2);
  if (!a.espalda) { ojo(3.2, -36, 1.6, 0.4); ojo(-1, -36, 1.5, 0.4); C.beginPath(); C.moveTo(0.6, -31.8); C.quadraticCurveTo(3, -30, 5.8, -32.4); trazo('#3b2416', 1.5); if (!TINTE) { C.beginPath(); C.moveTo(1.6, -38.8); C.lineTo(5.4, -37.8); trazo('#3b2416', 1.3); } }
  brazo(1);
  C.restore();
}

function chatarrero(a) {
  const eq = a.eq, m = a.mov ? 1 : 0, s = Math.sin(a.anda) * m;
  const bob = m * Math.abs(Math.sin(a.anda * 1.2)) * 1.3;
  // el caballo
  C.save(); C.translate(17, -bob);
  for (const [x, f] of [[-7, s], [-4, -s], [6, -s], [9, s]]) { C.save(); C.translate(x, -11); C.rotate(f * 0.45); rr(-1.6, 0, 3.4, 11 + bob * 0.6, 1.4); fill(f === s ? '#8a5c38' : '#6f4629', 1.5); rr(-1.8, 9 + bob * 0.6, 4, 2.6, 1); fill('#2a1c16', 1.1); C.restore(); }
  ell(1, -15.5, 11.5, 6.6); fill('#a06c42');
  C.beginPath(); C.moveTo(7, -19); C.lineTo(12, -31); C.lineTo(17, -29); C.lineTo(12.5, -14); C.closePath(); fill('#a06c42');
  C.beginPath(); C.moveTo(10.5, -32); C.quadraticCurveTo(17, -34, 23, -26.5); C.quadraticCurveTo(22, -23.5, 18, -25); C.lineTo(13, -27.5); C.closePath(); fill('#a06c42', 1.8);
  poli([12, -32, 12.6, -36.5, 15, -32.8]); fill('#a06c42', 1.4); ojo(15.6, -30.2, 1.2, 0.4);
  C.beginPath(); C.moveTo(11, -33); C.quadraticCurveTo(5, -27, 5.5, -19.5); C.lineTo(9, -21); C.quadraticCurveTo(9, -27, 12.4, -31); C.closePath(); fill('#3b2416', 1.4);
  C.beginPath(); C.moveTo(-10, -17); C.quadraticCurveTo(-16, -14 + s * 2, -14, -6); trazo(OL, 4); trazo('#3b2416', 2.4);
  rr(-3, -21.5, 7, 3, 1.2); fill(eq.p, 1.3);
  C.restore();
  C.save(); C.translate(-13, -bob * 0.6);
  C.beginPath(); C.moveTo(10, -14); C.lineTo(33, -14.5); trazo(OL, 4); trazo('#8a5a34', 2.2);
  // chatarra: lavarropas, heladera, caños
  C.save(); C.translate(-12, -18); C.rotate(-0.12); rr(-6, -24, 12, 24, 1.8); fill('#eef2f8', 1.8); if (!TINTE) { C.beginPath(); C.moveTo(-6, -15); C.lineTo(6, -15); trazo('#a8b0c4', 1.3); rr(3, -21, 1.4, 4, 0.6); luz('#8f9ab4'); rr(3, -13, 1.4, 5, 0.6); luz('#8f9ab4'); } C.restore();
  C.save(); C.translate(1, -18); C.rotate(0.08); rr(-6.5, -13, 13, 13, 1.8); fill('#dfe6f0', 1.8); circ(0, -6, 4.2); fill('#6fb4e6', 1.4); if (!TINTE) { circ(-1.2, -7.2, 1.3); luz('#fff'); rr(-5, -12, 4, 1.6, 0.6); luz(eq.p); } C.restore();
  C.beginPath(); C.moveTo(-16, -20); C.lineTo(-22, -39); C.moveTo(-3, -31); C.lineTo(-1, -42); trazo(OL, 3.6); trazo('#b8683a', 1.9);
  rr(-20, -19, 34, 8.5, 1.6); fill('#9a6638'); if (!TINTE) { C.beginPath(); C.moveTo(-19, -14.8); C.lineTo(13, -14.8); trazo('#74481f', 1.2); rr(-20, -19, 34, 2.6, 1); luz(eq.p); }
  // el chatarrero sentado adelante, revoleando fierros
  C.translate(9, -17);
  rr(-5, -14, 10, 13, 4); fill('#6a7a5a'); rr(-1, -4, 10, 4.4, 2); fill('#3e4a6a', 1.6);
  circ(0.5, -19.5, 6); fill('#d99a68');
  if (!a.espalda) { ojo(3.4, -20, 1.3, 0.4); ojo(-0.4, -20, 1.2, 0.4); C.beginPath(); C.moveTo(-3, -16.6); C.quadraticCurveTo(1.6, -11.5, 6, -17); C.closePath(); fill('#8f8794', 1.2); }
  C.beginPath(); C.arc(0.5, -21, 6.4, Math.PI, 0); C.closePath(); fill(eq.p, 1.6); rr(4, -22.4, 6.4, 2, 0.9); fill(eq.o, 1.2);
  C.save(); C.translate(3, -11); C.rotate(-1 - a.alza * 1.2 + a.golpe * 2.1 + vaiven(a, 0.15)); rr(-1.4, -1.9, 9, 3.8, 1.8); fill('#6a7a5a', 1.4); circ(8.4, 0, 2.2); fill('#d99a68', 1.1); if (a.golpe < 0.4) { rr(8, -1.5, 9, 3, 0.8); fill('#b8c0d0', 1.3); circ(17, 0, 2.8); fill('#8f9ab4', 1.3); } C.restore();
  C.restore();
  for (const x of [-24, -5]) { circ(x, -7.4, 7.4); fill('#6b4527', 2); circ(x, -7.4, 4.8); fill('#e3cda0', 1.2); if (!TINTE) { C.beginPath(); for (let i = 0; i < 4; i++) { const q = a.anda * 1.1 + i * TAU / 8; C.moveTo(x + Math.cos(q) * 4.8, -7.4 + Math.sin(q) * 4.8); C.lineTo(x - Math.cos(q) * 4.8, -7.4 - Math.sin(q) * 4.8); } trazo('#6b4527', 1.1); } circ(x, -7.4, 1.5); fill('#6b4527', 1); }
}

// El Pombero: todo negro y todo torcido. La silueta le tiembla; lo único que se le ve son los ojos y los dientes.
const NEG = '#0b080f', NEG_B = '#4a4266';
function negro(lw = 1.5) { C.fillStyle = TINTE || NEG; C.fill(); if (!TINTE) { C.lineWidth = lw; C.strokeStyle = NEG_B; C.lineJoin = 'round'; C.stroke(); C.fill(); } }
function pombero(a) {
  if (a.retrato) { C.save(); C.translate(-13, -9); C.scale(0.98, 0.98); cuevaPombero({ ...a, retrato: false }); C.restore(); C.translate(4, 3); }
  const t = a.t, m = a.mov ? 1 : 0, s = Math.sin(a.anda) * m;
  const tic = Math.sin(t * 23) * Math.max(0, Math.sin(t * 1.7 + a.semilla)) * 0.7;
  const gr = a.grito || 0;
  const vibra = gr ? Math.sin(t * 70) * gr * 1.1 : 0;
  C.save(); C.translate(tic + vibra, 0);
  // patas: una larga y finita, la otra corta y gorda
  C.beginPath(); C.moveTo(-6, -14); C.quadraticCurveTo(-13 - s * 3, -9, -8 + s * 5, 0); C.lineTo(-3 + s * 5, 0); C.quadraticCurveTo(-7 - s * 2, -8, -1, -13); C.closePath(); negro();
  C.beginPath(); C.moveTo(2, -12); C.quadraticCurveTo(10 - s * 2, -9, 5 - s * 5, 0); C.lineTo(12 - s * 5, 0); C.quadraticCurveTo(14 - s * 2, -7, 9, -13); C.closePath(); negro();
  // brazo de atrás, chiquito y quebrado
  C.beginPath(); C.moveTo(-8, -24); C.lineTo(-17, -29 + tic * 3); C.lineTo(-15, -20 + tic * 2); C.lineTo(-18.5, -17); C.lineTo(-12.5, -19); C.lineTo(-13, -24.5); C.lineTo(-7, -19); C.closePath(); negro();
  // joroba y cuerpo
  C.beginPath(); C.moveTo(-10, -11);
  C.bezierCurveTo(-17, -20, -14, -34 + Math.sin(t * 3) * 1.4, -4, -34); C.bezierCurveTo(2, -36, 9, -31, 12, -23); C.bezierCurveTo(15, -15, 11, -8, 3, -9); C.bezierCurveTo(-2, -10, -6, -7, -10, -11); C.closePath(); negro();
  for (let i = 0; i < 4; i++) { const x = -12 + i * 4, y = -25 - Math.sin(i * 1.1 + 0.4) * 9; poli([x - 1.5, y, x - 3.6 + Math.sin(t * 5 + i) * 0.8, y - 7 - (i % 2) * 3, x + 2, y - 1]); negro(1.1); }
  // cabeza: ladeada, con un bulto a un costado
  C.save(); C.translate(7, -30); C.rotate(0.22 + Math.sin(t * 1.3 + a.semilla) * 0.12 + tic * 0.12 - gr * 0.35);
  C.beginPath(); C.moveTo(-8, 2); C.bezierCurveTo(-12, -6, -9, -14, -2, -13); C.bezierCurveTo(1, -18, 9, -15, 8, -9); C.bezierCurveTo(13, -5, 11, 4, 5, 5 + gr * 4); C.bezierCurveTo(1, 7 + gr * 4, -5, 7, -8, 2); C.closePath(); negro();
  poli([-7, -9, -13, -15, -4, -13]); negro(1.1);
  if (!a.espalda || gr > 0) {
    if (!TINTE) {
      const br = Math.sin(t * 2.1 + a.semilla) > -0.96 ? 1 : 0.15;
      C.globalAlpha = 0.13; circ(5, -6, 6.5); luz('#ff2a2a'); C.globalAlpha = 1;
      ell(6, -6.5, 3, 3.4 * br, 0.2); luz('#f6f2ff'); ell(-1.4, -4.6, 1.7, 1.9 * br, -0.2); luz('#f6f2ff');
      circ(6.6, -6.3, 0.95); luz('#c00a1a'); circ(-1.1, -4.5, 0.65); luz('#c00a1a');
      // la boca: una rajadura con dientes desparejos
      const ab = 1.1 + gr * 7 + a.golpe * 3;
      C.beginPath(); C.moveTo(-3.5, 0.4); C.quadraticCurveTo(3, 1 + ab * 0.2, 9, -1); C.quadraticCurveTo(7, 1 + ab, 2.4, 1.2 + ab); C.quadraticCurveTo(-2, 1 + ab, -3.5, 0.4); C.closePath(); luz('#5a0712');
      for (let i = 0; i < 5; i++) { const x = -2 + i * 2.3; poli([x, 0.7, x + 1.5, 0.6, x + 0.6, 2 + (i % 2) * 1.3 + gr * 1.5]); luz('#efe9d2'); }
    }
  }
  C.restore();
  // el brazo largo, que le llega al piso, con garras
  C.save(); C.translate(9, -22); C.rotate(-a.alza * 1.5 + a.golpe * 0.9 + s * 0.28 - gr * 0.9);
  C.beginPath(); C.moveTo(-3, -2); C.quadraticCurveTo(12, 2, 8, 12); C.quadraticCurveTo(6, 17, 11, 20); C.lineTo(15, 23); C.lineTo(9.5, 21.6); C.lineTo(10.5, 26); C.lineTo(6.6, 21.5); C.lineTo(4.4, 25); C.lineTo(4.2, 19); C.quadraticCurveTo(1, 14, 4, 10); C.quadraticCurveTo(6, 4, -3, 4); C.closePath(); negro();
  C.restore();
  C.restore();
  if (!TINTE) for (let i = 0; i < 3; i++) { const f = (t * 0.5 + i / 3 + a.semilla * 0.1) % 1; C.globalAlpha = (1 - f) * 0.4; ell(Math.sin(i * 2.4 + t) * 11, -4 - f * 34, 2.6 - f * 1.6, 3.4 - f * 2); luz('#17101f'); }
  if (!TINTE) C.globalAlpha = 1;
}

function cuevaPombero(a) {
  const eq = a.eq;
  ell(0, -2, 27, 9); fill('#3a3444', 2);
  C.beginPath(); C.moveTo(-26, -2); C.lineTo(-24, -15); C.lineTo(-17, -20); C.lineTo(-14, -31); C.lineTo(-3, -36); C.lineTo(9, -34); C.lineTo(15, -25); C.lineTo(23, -19); C.lineTo(26, -4); C.closePath(); fill('#57506a');
  if (!TINTE) { poli([-24, -15, -17, -20, -14, -31, -3, -36, -6, -28, -14, -18]); luz('#766d8e'); poli([15, -25, 23, -19, 26, -4, 18, -8]); luz('#3f394f'); C.beginPath(); C.moveTo(-3, -36); C.lineTo(1, -29); C.moveTo(15, -25); C.lineTo(12, -20); trazo('#3a3448', 1.4); }
  C.beginPath(); C.moveTo(-13, 1); C.bezierCurveTo(-16, -14, -9, -25, 0, -25); C.bezierCurveTo(10, -25, 15, -13, 13, 1); C.closePath(); fill('#07050b', 2.2);
  if (!TINTE) {
    // lo que se ve adentro
    const p = Math.sin(a.t * 1.4 + a.semilla);
    if (p > -0.7) for (const [x, y, r] of [[-4, -12, 1.5], [3, -13, 2]]) { ell(x, y, r, r * Math.min(1, (p + 0.7) * 4)); luz('#ff4a3a'); }
    for (const [x, h] of [[-9, 6], [-4, 4], [4, 5], [9, 7]]) { poli([x - 1.6, -21 + Math.abs(x) * 0.5, x + 1.6, -21 + Math.abs(x) * 0.5, x, -21 + Math.abs(x) * 0.5 + h]); luz('#4a4460'); }
    C.globalAlpha = 0.25; for (let i = 0; i < 3; i++) { const f = (a.t * 0.35 + i / 3) % 1; ell(-8 + i * 8 + Math.sin(a.t + i) * 3, -3 - f * 8, 8 + f * 5, 2.6); luz('#a89cd0'); } C.globalAlpha = 1;
    for (const [x, y] of [[-21, -1], [20, 0]]) { circ(x, y - 4, 3); luz('#d8d2c0'); rr(x - 1.7, y - 3, 3.4, 3, 0.8); luz('#d8d2c0'); circ(x - 1.1, y - 4.2, 0.8); luz('#16101c'); circ(x + 1.1, y - 4.2, 0.8); luz('#16101c'); }
  }
  C.beginPath(); C.moveTo(19, -20); C.lineTo(22, -38); trazo(OL, 3.4); trazo('#4a3a2a', 1.8);
  poli([21.8, -38, 32, -35.5, 21, -31]); fill(eq.p, 1.4);
}

export const SPRITES = { escudero, honderos: hondero, ratas: rata, gauchos: gaucho, carpincho, mole, hechicera, buho, abejas: abeja, torreta,
  pomberitos: pomberito, tatu, condor, yaguarete, granadero, hormiguero, hormiga, catapulta, globo,
  nandu, tucan, murcielagos: murcielago, cerbatanera, llama, vizcachas: vizcacha, cepo, boleador, mangrullo, yarara, mula, sapo,
  payador, yacare, luzMala, fogon, trochita, fogonero, curandera, gliptodonte, lobizon, yerbatal, pampero, fisura,
  tanque, helicoptero, patrullero, milico, motochorros,
  caminantes, corredor, perrosZ, cuervosZ, escupidor, hinchado, blindado, gigante, lapida, nigromante, enterrados, jinete: jineteZ, vampiro, llorona, abominacion,
  bondi, hincha, abuela, parrillero, arquero, chatarrero, pombero, cuevaPombero };

// Altura visual (en casillas) para ubicar barras de vida
export const ALTURA_SPRITE = {
  escudero: 1.45, honderos: 1.15, ratas: 0.85, gauchos: 1.5, carpincho: 1.65, mole: 2.0, hechicera: 1.75, buho: 1.25, abejas: 0.6, torreta: 1.3,
  pomberitos: 1.0, tatu: 1.15, condor: 0.95, yaguarete: 1.0, granadero: 2.0, hormiguero: 1.3, hormiga: 0.65, catapulta: 1.15, globo: 2.0,
  nandu: 1.4, tucan: 0.9, murcielagos: 0.65, cerbatanera: 1.2, llama: 1.5, vizcachas: 0.85, cepo: 0.5, boleador: 1.3, mangrullo: 2.0,
  yarara: 0.7, mula: 1.2, sapo: 0.6, payador: 1.4, yacare: 0.6, luzMala: 0.9, fogon: 1.15, trochita: 1.3, fogonero: 1.15,
  curandera: 1.3, gliptodonte: 1.4, lobizon: 1.65, yerbatal: 1.3, pampero: 1.95, fisura: 1.55,
  tanque: 1.7, helicoptero: 1.1, patrullero: 1.15, milico: 1.45, motochorros: 1.5,
  caminantes: 1.45, corredor: 1.45, perrosZ: 0.75, cuervosZ: 0.6, escupidor: 1.45, hinchado: 1.4, blindado: 1.5, gigante: 2.2,
  lapida: 1.2, nigromante: 1.45, enterrados: 1.45, jinete: 1.5, vampiro: 1.3, llorona: 1.4, abominacion: 1.7,
  bondi: 1.45, hincha: 1.15, abuela: 1.4, parrillero: 1.4, arquero: 1.4, chatarrero: 1.45, pombero: 1.45, cuevaPombero: 1.2,
};
export const VUELO = { buho: 1.05, abejas: 0.75, condor: 1.2, globo: 1.6, tucan: 1.0, murcielagos: 0.8, luzMala: 1.0, helicoptero: 1.45, cuervosZ: 0.9, vampiro: 1.0 };

export function dibujarSprite(ctx, carta, a) {
  C = ctx;
  SPRITES[carta](a);
}

// ------------------------------------------------------------------ torres

function ladrillos(x0, y0, w, h, paso = 12) {
  if (TINTE) return;
  C.save();
  rr(x0, y0, w, h, 6); C.clip();
  // cada ladrillo con un tono apenas distinto y un brillito arriba
  let sem = (Math.round(x0 * 7 + y0 * 13 + w * 3) >>> 0) || 1;
  const azar = () => ((sem = (Math.imul(sem, 1103515245) + 12345) >>> 0) / 4294967296);
  let f = 0;
  for (let y = y0; y < y0 + h; y += paso, f++) {
    for (let x = x0 + (f % 2 ? 9 : 0) - 18; x < x0 + w; x += 18) {
      const r = azar();
      if (r < 0.24) { C.fillStyle = 'rgba(255,255,255,0.17)'; C.fillRect(x + 1, y + 1, 16, paso - 2); }
      else if (r > 0.78) { C.fillStyle = 'rgba(60,50,90,0.13)'; C.fillRect(x + 1, y + 1, 16, paso - 2); }
      C.fillStyle = 'rgba(255,255,255,0.14)'; C.fillRect(x + 1.5, y + 1.2, 15, 1.6);
      if (r > 0.93) { C.fillStyle = 'rgba(110,160,80,0.35)'; C.beginPath(); C.ellipse(x + 4 + azar() * 8, y + paso - 2, 4, 2, 0, 0, TAU); C.fill(); }
    }
  }
  C.strokeStyle = 'rgba(60,50,80,0.3)';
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

// tronera (ventanita angosta) con marco de piedra
function tronera(x, y) {
  rr(x - 4.5, y - 9, 9, 18, 4.5); fill(PIEDRA_L, 1.6);
  rr(x - 2.2, y - 6.5, 4.4, 13, 2.2); luz('#2a2140');
  if (!TINTE) { rr(x - 1.4, y - 5.5, 1.4, 5, 0.7); luz('rgba(255,220,140,0.55)'); }
}

// llama de antorcha que titila (se dibuja en cada cuadro)
function antorcha(x, y, t, fase) {
  const f = Math.sin(t * 13 + fase) * 0.6 + Math.sin(t * 21 + fase * 2) * 0.4;
  if (!TINTE) {
    const g = C.createRadialGradient(x, y - 5, 1, x, y - 5, 17 + f * 1.5);
    g.addColorStop(0, 'rgba(255,205,100,0.5)'); g.addColorStop(1, 'rgba(255,150,60,0)');
    C.fillStyle = g; C.beginPath(); C.arc(x, y - 5, 18 + f * 1.5, 0, TAU); C.fill();
  }
  C.beginPath(); C.moveTo(x - 3.6, y); C.quadraticCurveTo(x - 4.8, y - 6, x + f, y - 13 - f * 1.4); C.quadraticCurveTo(x + 4.8, y - 6, x + 3.6, y); C.closePath();
  fill('#ff8f2a', 1.3);
  C.beginPath(); C.moveTo(x - 1.8, y); C.quadraticCurveTo(x - 2.2, y - 4, x + f * 0.6, y - 8 - f); C.quadraticCurveTo(x + 2.2, y - 4, x + 1.8, y); C.closePath();
  luz('#ffe98a');
}

// banderín que flamea (se dibuja en cada cuadro)
function banderin(x, y, t, color, fase, largo = 12) {
  const w = Math.sin(t * 5.5 + fase), w2 = Math.sin(t * 5.5 + fase - 1.3);
  C.beginPath();
  C.moveTo(x, y);
  C.quadraticCurveTo(x + largo * 0.5, y + w * 1.8, x + largo + w2 * 0.9, y + 4.5 + w2 * 1.6);
  C.quadraticCurveTo(x + largo * 0.5, y + 9 + w * 1.8, x, y + 9);
  C.closePath();
  fill(color, 1.4);
  if (!TINTE) {
    C.beginPath(); C.moveTo(x + 1.5, y + 2.5); C.quadraticCurveTo(x + largo * 0.45, y + 2.5 + w * 1.6, x + largo * 0.75, y + 4 + w2 * 1.4);
    trazo('rgba(255,255,255,0.35)', 1.4);
  }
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
    if (!TINTE) { rr(-43, 16, 86, 6, 3); luz('rgba(255,255,255,0.14)'); }
    rr(-41, -60, 82, 86, 8); fill(PIEDRA);
    ladrillos(-41, -60, 82, 86);
    rr(-41, -60, 12, 86, 6); luz('rgba(255,255,255,0.12)');
    tronera(-28, -36); tronera(28, -36);
    estandarte(-13, -50, 26, 40, eq);
    // mástil de atrás
    rr(31, -128, 3, 34, 1.5); fill('#6d4a2c', 1.2);
    circ(32.5, -129, 2.6); fill(ORO, 1.2);
    rr(-46, -92, 92, 36, 10); fill(PIEDRA_L);
    rr(-38, -88, 76, 22, 8); luz('#c9c5d6');
    // almenas de atrás
    for (const x of [-40, -20, 0, 20, 40]) { rr(x - 6, -100, 12, 10, 3); fill(PIEDRA); }
  }
  if (parte === 'todo' || parte === 'arma') ballesta(a);
  if (parte === 'todo' || parte === 'frente') {
    rr(-46, -66, 92, 9, 4); fill(PIEDRA);
    for (const x of [-38, -19, 0, 19, 38]) {
      rr(x - 6.5, -75, 13, 12, 3); fill(PIEDRA);
      if (!TINTE) { rr(x - 4.5, -73.5, 9, 2.6, 1.3); luz('rgba(255,255,255,0.3)'); }
    }
  }
  if (parte === 'todo' || parte === 'banderas') banderin(34, -127, a.t || 0, eq.p, (a.fase || 0) + 1.7, 15);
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
    // arco de piedra y portón con herrajes
    C.beginPath(); C.moveTo(-20, 26); C.lineTo(-20, 4); C.arc(0, 4, 20, Math.PI, TAU); C.lineTo(20, 26); C.closePath();
    fill(PIEDRA_L, 2);
    if (!TINTE) { for (let i = 0; i <= 6; i++) { const an = Math.PI + (i * Math.PI) / 6; C.beginPath(); C.moveTo(Math.cos(an) * 15, 4 + Math.sin(an) * 15); C.lineTo(Math.cos(an) * 20, 4 + Math.sin(an) * 20); trazo('rgba(60,50,80,0.35)', 1.3); } }
    C.beginPath(); C.moveTo(-15, 26); C.lineTo(-15, 4); C.arc(0, 4, 15, Math.PI, TAU); C.lineTo(15, 26); C.closePath();
    fill('#5b3b25');
    if (!TINTE) {
      for (const x of [-8, 0, 8]) { C.beginPath(); C.moveTo(x, -9); C.lineTo(x, 26); trazo('rgba(0,0,0,0.3)', 1.6); }
      C.beginPath(); C.moveTo(-6, -9); C.lineTo(-6, 26); trazo('rgba(255,255,255,0.1)', 2);
      for (const y of [0, 15]) { rr(-14.5, y, 29, 3.4, 1.2); luz('#3a2a22'); for (const x of [-10, -3, 4, 11]) { circ(x, y + 1.7, 1.1); luz('#c9a24a'); } }
      circ(6, 9, 2.2); luz('#c9a24a');
    }
    // soportes de las antorchas
    for (const x of [-25, 25]) { rr(x - 2.5, -8, 5, 9, 1.5); fill('#4a3a30', 1.4); rr(x - 4, -11, 8, 4, 1.5); fill('#6d4a2c', 1.4); }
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
      rr(x - 1, -138, 2.4, 16, 1); fill('#6d4a2c', 1.2);
      circ(x + 0.2, -139, 2.2); fill(ORO, 1.1);
    }
    if (!TINTE) for (const x of [-34, -12, 12, 34]) { rr(x - 5, -88.5, 10, 2.8, 1.4); luz('rgba(255,255,255,0.3)'); }
  }
  if (parte === 'todo' || parte === 'banderas') {
    for (const lado of [-1, 1]) banderin(lado * 55 + 1.2, -137, a.t || 0, eq.l, lado + (a.fase || 0), 13);
    for (const lado of [-1, 1]) antorcha(lado * 25, -11, a.t || 0, lado * 2 + (a.fase || 0));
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
  madera: { claro: '#d99a5c', cuerpo: '#b06f38', oscuro: '#6d3b1a', bandaC: '#b9bdd2', banda: '#767b98', bandaO: '#474b66', gema: '#78c6ff', dentro: '#ffd89a' },
  plata: { claro: '#f4f8ff', cuerpo: '#b9c6de', oscuro: '#6d7ba0', bandaC: '#8fb4ff', banda: '#4a6cc0', bandaO: '#26397c', gema: '#5ef0ff', dentro: '#cfeeff' },
  oro: { claro: '#fff3a6', cuerpo: '#ffc62e', oscuro: '#c67608', bandaC: '#ff8a5a', banda: '#c23a2a', bandaO: '#74160f', gema: '#ff4d6a', dentro: '#fff0a0' },
  embrujado: { claro: '#b46cff', cuerpo: '#6a2ab8', oscuro: '#2c0c62', bandaC: '#8a93b8', banda: '#4a5078', bandaO: '#23264a', gema: '#7dff6a', dentro: '#b8ff8a' },
  sol: { claro: '#d8f2ff', cuerpo: '#58b2f2', oscuro: '#1c62b8', bandaC: '#fff3a6', banda: '#ffc62e', bandaO: '#c67608', gema: '#fff6c8', dentro: '#fff6b0' },
};

// El sol con cara de la bandera
function solDeMayo(x, y, r, t) {
  C.save(); C.translate(x, y);
  C.save(); C.rotate(t * 0.25);
  C.beginPath();
  for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU, q = i % 2 ? r * 1.02 : r * (i % 4 ? 1.55 : 1.8); C.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  C.closePath(); fill('#ffb81f', 1.8);
  C.restore();
  ell(0, 0, r, r); fill('#ffd84a', 1.8);
  ell(-r * 0.25, -r * 0.35, r * 0.5, r * 0.35); luz('rgba(255,255,255,0.45)');
  for (const s of [-1, 1]) { ell(s * r * 0.36, -r * 0.1, r * 0.11, r * 0.16); luz('#7a3a08'); C.beginPath(); C.arc(s * r * 0.36, -r * 0.22, r * 0.24, Math.PI * 1.15, Math.PI * 1.85); trazo('#a85a10', r * 0.1); }
  C.beginPath(); C.moveTo(0, -r * 0.1); C.lineTo(r * 0.08, r * 0.22); C.lineTo(-r * 0.05, r * 0.24); trazo('#a85a10', r * 0.09);
  C.beginPath(); C.arc(0, r * 0.3, r * 0.3, 0.35, Math.PI - 0.35); trazo('#7a3a08', r * 0.12);
  C.restore();
}

export function dibujarCofre(ctx, tipo, { abierto = 0, t = 0 } = {}) {
  C = ctx;
  const k = COFRES[tipo] || COFRES.madera, bruja = tipo === 'embrujado', sol = tipo === 'sol';
  const grad = (y0, y1, ...c) => { const g = C.createLinearGradient(0, y0, 0, y1); c.forEach((q, i) => g.addColorStop(i / (c.length - 1), q)); return g; };
  const metal = (y0, y1) => grad(y0, y1, k.bandaC, k.banda, k.bandaO);
  const tapa = (e) => { // la tapa cerrada; e la aplasta mientras se abre
    C.save(); C.translate(0, -7); C.scale(1, e); C.translate(0, 7);
    if (bruja) for (const s of [-1, 1]) { // cuernos
      C.beginPath(); C.moveTo(s * 25, -29); C.quadraticCurveTo(s * 36, -36, s * 33, -48); C.quadraticCurveTo(s * 50, -36, s * 37, -20); C.closePath(); fill('#e9dcc0', 2.6);
      C.beginPath(); C.moveTo(s * 34, -40); C.lineTo(s * 40, -36); C.moveTo(s * 33, -34); C.lineTo(s * 41, -29); trazo('rgba(120,80,60,0.6)', 1.6);
    }
    const forma = () => { C.beginPath(); C.moveTo(-38, -4); C.lineTo(-38, -15); C.quadraticCurveTo(-38, -34, -19, -34); C.lineTo(19, -34); C.quadraticCurveTo(38, -34, 38, -15); C.lineTo(38, -4); C.closePath(); };
    forma(); fill(grad(-34, -4, k.claro, k.cuerpo, k.cuerpo, k.oscuro), 3);
    C.save(); forma(); C.clip();
    for (const y of [-25, -16]) { C.beginPath(); C.moveTo(-40, y); C.lineTo(40, y); trazo(k.oscuro, 1.3); }
    rr(-31, -32, 62, 4, 2); luz('rgba(255,255,255,0.5)');
    C.restore();
    for (const x of [-28, 20]) { rr(x, -34, 8, 30, 2); fill(metal(-34, -4), 2.2); for (const y of [-28, -14]) { ell(x + 4, y, 1.5, 1.5); luz('rgba(255,255,255,0.7)'); } }
    forma(); trazo(OL, 3);
    C.restore();
  };

  ell(0, 27, 42, 8); luz('rgba(0,0,0,0.28)');
  if (abierto > 0) { // el fondo de la tapa, volcada para atrás
    const h = 34 * abierto;
    C.beginPath(); C.moveTo(-36, -6); C.lineTo(-37, -10 - h * 0.55); C.quadraticCurveTo(-34, -10 - h, -18, -10 - h); C.lineTo(18, -10 - h); C.quadraticCurveTo(34, -10 - h, 37, -10 - h * 0.55); C.lineTo(36, -6); C.closePath();
    fill(grad(-10 - h, -6, k.cuerpo, k.oscuro, '#1a0d22'), 3);
    rr(-29, -6 - h, 58, h, 8); luz('rgba(10,4,20,0.4)');
    if (bruja) for (const s of [-1, 1]) { C.beginPath(); C.moveTo(s * 24, -8 - h); C.quadraticCurveTo(s * 36, -14 - h, s * 33, -26 - h); C.quadraticCurveTo(s * 50, -14 - h, s * 36, -2 - h); C.closePath(); fill('#e9dcc0', 2.6); }
    rr(-36, -12, 72, 14, 5); fill('#1a0d22', 2.6);
    if (!TINTE) {
      const g = C.createRadialGradient(0, -8, 3, 0, -8, 62);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, k.dentro); g.addColorStop(1, 'rgba(255,240,160,0)');
      C.save(); C.globalAlpha *= abierto; C.fillStyle = g; C.fillRect(-33, -11, 66, 10); C.translate(0, -4); C.scale(1, 0.66); C.fillRect(-64, -72, 128, 70); C.restore();
      if (!bruja) for (let i = 0; i < 9; i++) { ell(-28 + i * 7, -6 - Math.abs(Math.sin(i * 2.4)) * 4, 5, 4); fill(i % 2 ? '#ffd23f' : '#ffe680', 1.5); }
    }
  }
  // cuerpo de tablas
  rr(-36, -7, 72, 34, 7); fill(grad(-7, 27, k.cuerpo, k.cuerpo, k.oscuro), 3);
  C.save(); rr(-36, -7, 72, 34, 7); C.clip();
  for (const y of [3, 14]) { C.beginPath(); C.moveTo(-38, y); C.lineTo(38, y); trazo(k.oscuro, 1.4); C.beginPath(); C.moveTo(-38, y + 1.5); C.lineTo(38, y + 1.5); trazo('rgba(255,255,255,0.16)', 1); }
  C.restore();
  for (const x of [-28, 20]) { rr(x, -7, 8, 34, 2); fill(metal(-7, 27), 2.2); for (const y of [4, 20]) { ell(x + 4, y, 1.5, 1.5); luz('rgba(255,255,255,0.7)'); } }
  for (const s of [-1, 1]) { C.beginPath(); C.moveTo(s * 38, 27.5); C.lineTo(s * 38, 15); C.lineTo(s * 33, 18); C.lineTo(s * 25, 27.5); C.closePath(); fill(metal(15, 28), 2); }
  rr(-36, -7, 72, 34, 7); trazo(OL, 3);
  if (abierto < 1) tapa(1 - abierto);
  if (abierto < 0.4) {
    rr(-40, -9, 80, 7, 3); fill(metal(-10, -1), 2.4);
    rr(-37, -8, 74, 2, 1); luz('rgba(255,255,255,0.45)');
  }
  // cerradura
  if (sol) solDeMayo(0, -2, 9.5, t);
  else if (bruja) {
    C.beginPath(); C.arc(0, -4, 10.5, Math.PI * 0.86, Math.PI * 0.14); C.lineTo(6, 7); C.lineTo(-6, 7); C.closePath(); fill('#f0e8d8', 2.4);
    const v = 0.7 + 0.3 * Math.sin(t * 5);
    for (const s of [-1, 1]) { ell(s * 4.3, -4.5, 3, 3.5); luz('#1a0d22'); ell(s * 4.3, -4.5, 2.2 * v, 2.6 * v); luz(k.gema); }
    poli([0, -0.5, 1.6, 2.5, -1.6, 2.5]); luz('#1a0d22');
    for (const x of [-2.6, 0, 2.6]) { C.beginPath(); C.moveTo(x, 4); C.lineTo(x, 7); trazo('#1a0d22', 1); }
  } else {
    rr(-9, -13, 18, 20, 5); fill(metal(-13, 7), 2.4);
    poli([0, -10, 5.5, -3, 0, 4, -5.5, -3]); fill(k.gema, 1.8);
    poli([0, -8.5, 2.6, -4, -1, -3.5, -3, -5]); luz('rgba(255,255,255,0.65)');
  }
}

// ------------------------------------------------------------------ retratos de cartas

// Fondo de escenario según la rareza: cielo con rayos que giran, lucecitas y un pedestal
const FONDOS = {
  comun: { cielo: ['#c4e6ff', '#6ea6e6', '#2f4f88'], rayo: 'rgba(255,255,255,', piso: ['#2f7a35', '#5fae3e', '#93d468'], luz: '#eaf6ff', mancha: '#3f8f3a' },
  especial: { cielo: ['#fff0b8', '#ffaa4a', '#b14f10'], rayo: 'rgba(255,248,215,', piso: ['#8a5020', '#c98a3a', '#f0c070'], luz: '#fff4c8', mancha: '#a8682e' },
  negra: { cielo: ['#3a1420', '#150a18', '#020104'], rayo: 'rgba(255,40,40,', piso: ['#050308', '#120a16', '#2a1420'], luz: '#ff5a4a', mancha: '#0a060e' },
  epica: { cielo: ['#f6d6ff', '#b36bf0', '#3f1478'], rayo: 'rgba(255,232,255,', piso: ['#3a1f66', '#6a45b0', '#a988ee'], luz: '#ffe9ff', mancha: '#56339a' },
};
const LUCES = Array.from({ length: 14 }, (_, i) => { let r = (i * 2654435761) >>> 0; const f = () => ((r = (Math.imul(r, 1103515245) + 12345) >>> 0) / 4294967296); return [f(), f() * 0.75, 0.015 + f() * 0.04, f() * 6]; });

export function fondoRetrato(ctx, w, h, rareza, hechizo, t = 0) {
  const f = FONDOS[rareza] || FONDOS.comun;
  const g = ctx.createRadialGradient(w / 2, h * 0.36, w * 0.04, w / 2, h * 0.5, h * 0.78);
  g.addColorStop(0, f.cielo[0]); g.addColorStop(0.42, f.cielo[1]); g.addColorStop(1, f.cielo[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // rayos de luz
  ctx.save();
  ctx.translate(w / 2, h * 0.42);
  ctx.rotate(t * 0.12);
  const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, h * 0.8);
  gr.addColorStop(0, f.rayo + '0.26)'); gr.addColorStop(0.6, f.rayo + '0.09)'); gr.addColorStop(1, f.rayo + '0)');
  ctx.fillStyle = gr;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) { const an = (i * TAU) / 12; ctx.moveTo(0, 0); ctx.arc(0, 0, h, an - 0.1, an + 0.1); ctx.closePath(); }
  ctx.fill();
  ctx.restore();
  // lucecitas (en las épicas, estrellitas)
  for (const [x, y, r, fase] of LUCES) {
    const k = 0.55 + 0.45 * Math.sin(t * 1.8 + fase * 3);
    ctx.globalAlpha = (rareza === 'epica' ? 0.75 : 0.32) * k;
    ctx.fillStyle = f.luz;
    const px = x * w, py = y * h, rr = r * w * (rareza === 'epica' ? 0.8 : 1.4);
    if (rareza === 'epica' || rareza === 'negra') {
      ctx.beginPath();
      ctx.moveTo(px, py - rr * 2); ctx.quadraticCurveTo(px, py, px + rr * 2, py); ctx.quadraticCurveTo(px, py, px, py + rr * 2);
      ctx.quadraticCurveTo(px, py, px - rr * 2, py); ctx.quadraticCurveTo(px, py, px, py - rr * 2); ctx.fill();
    } else { ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  // resplandor detrás del personaje
  const gb = ctx.createRadialGradient(w / 2, h * 0.52, 0, w / 2, h * 0.52, w * 0.48);
  gb.addColorStop(0, f.rayo + '0.2)'); gb.addColorStop(1, f.rayo + '0)');
  ctx.fillStyle = gb; ctx.fillRect(0, 0, w, h);
  // pedestal (o círculo de luz para los hechizos)
  const px = w / 2, py = h * 0.86, rx = w * 0.41, ry = h * 0.072;
  if (!hechizo) {
    ctx.fillStyle = 'rgba(10,5,30,0.3)';
    ctx.beginPath(); ctx.ellipse(px, py + ry * 0.75, rx * 1.04, ry * 1.05, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = f.piso[0];
    ctx.beginPath(); ctx.ellipse(px, py + ry * 0.38, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.fillRect(px - rx, py, rx * 2, ry * 0.38);
    ctx.fillStyle = f.piso[1];
    ctx.beginPath(); ctx.ellipse(px, py, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = f.mancha; ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.ellipse(px + rx * 0.3, py + ry * 0.15, rx * 0.45, ry * 0.45, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.65; ctx.fillStyle = f.piso[2];
    ctx.beginPath(); ctx.ellipse(px - rx * 0.28, py - ry * 0.32, rx * 0.5, ry * 0.34, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    if (rareza === 'comun') {
      ctx.strokeStyle = f.piso[0]; ctx.lineWidth = Math.max(1, w * 0.008); ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 9; i++) {
        const an = Math.PI * (0.12 + i * 0.095), bx = px + Math.cos(an) * rx * 0.98, by = py + Math.sin(an) * ry * 0.98;
        ctx.moveTo(bx, by); ctx.lineTo(bx - w * 0.008, by - h * 0.022); ctx.moveTo(bx, by); ctx.lineTo(bx + w * 0.01, by - h * 0.018);
      }
      ctx.stroke();
    } else if (rareza === 'epica') {
      ctx.strokeStyle = 'rgba(230,200,255,0.75)'; ctx.lineWidth = Math.max(1, w * 0.01);
      ctx.beginPath(); ctx.ellipse(px, py, rx * 0.82, ry * 0.72, 0, 0, TAU); ctx.stroke();
    }
  } else {
    const gl = ctx.createRadialGradient(px, py, 0, px, py, rx);
    gl.addColorStop(0, f.rayo + '0.55)'); gl.addColorStop(1, f.rayo + '0)');
    ctx.fillStyle = gl;
    ctx.beginPath(); ctx.ellipse(px, py, rx, ry * 1.6, 0, 0, TAU); ctx.fill();
    ctx.save();
    ctx.translate(px, py); ctx.scale(1, ry / rx);
    ctx.rotate(t * 0.6);
    ctx.strokeStyle = f.rayo + '0.7)'; ctx.lineWidth = Math.max(1, w * 0.012);
    ctx.setLineDash([w * 0.05, w * 0.035]);
    ctx.beginPath(); ctx.arc(0, 0, rx * 0.8, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

// Viñeta y brillo de arriba, encima de todo
export function terminarRetrato(ctx, w, h) {
  const v = ctx.createRadialGradient(w / 2, h * 0.46, w * 0.3, w / 2, h * 0.5, h * 0.76);
  v.addColorStop(0, 'rgba(10,5,30,0)'); v.addColorStop(1, 'rgba(10,5,30,0.42)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  const b = ctx.createLinearGradient(0, 0, 0, h * 0.32);
  b.addColorStop(0, 'rgba(255,255,255,0.2)'); b.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = b; ctx.fillRect(0, 0, w, h * 0.32);
}

const GRUPOS = {
  honderos: [[-12, -4, 0.9], [11, 2, 1]],
  ratas: [[-14, -6, 0.9], [14, -6, 0.9], [0, 2, 1]],
  gauchos: [[-15, -6, 0.85], [15, -6, 0.85], [0, 2, 1]],
  abejas: [[-17, -40, 0.9], [15, -46, 0.9], [-4, -24, 1.1], [18, -16, 0.95], [-20, -10, 0.95]],
  pomberitos: [[-13, -5, 0.9], [13, -5, 0.9], [0, 2, 1]],
  murcielagos: [[-16, -38, 0.9], [15, -44, 0.95], [-6, -18, 1.1], [17, -12, 1]],
  vizcachas: [[-13, -6, 0.9], [14, -5, 0.9], [0, 2, 1]],
  motochorros: [[-10, -10, 0.85], [8, 2, 1]],
  caminantes: [[-15, -6, 0.85], [15, -6, 0.85], [0, 2, 1]],
  perrosZ: [[-13, -6, 0.9], [13, -5, 0.9], [0, 2, 1]],
  cuervosZ: [[-16, -38, 0.9], [15, -44, 0.95], [-6, -18, 1.1], [17, -12, 1]],
  enterrados: [[-12, -4, 0.9], [11, 2, 1]],
};
const ESCALA_RETRATO = {
  escudero: 2.75, honderos: 2.5, ratas: 3.0, gauchos: 2.3, carpincho: 2.2, mole: 1.95, hechicera: 2.4, buho: 2.9, abejas: 2.6, torreta: 2.5,
  pomberitos: 3.1, tatu: 2.8, condor: 2.55, yaguarete: 2.4, granadero: 1.75, hormiguero: 2.4, hormiga: 3.4, catapulta: 2.4, globo: 1.95,
  nandu: 2.55, tucan: 2.9, murcielagos: 2.5, cerbatanera: 2.9, llama: 2.4, vizcachas: 2.7, cepo: 3.3, boleador: 2.5, mangrullo: 1.75,
  yarara: 2.9, mula: 2.35, sapo: 3.2, payador: 2.45, yacare: 2.3, luzMala: 3.2, fogon: 2.6, trochita: 2.2, fogonero: 2.8,
  curandera: 2.6, gliptodonte: 1.62, lobizon: 2.25, yerbatal: 2.2, pampero: 1.75, fisura: 2.2,
  tanque: 1.75, helicoptero: 1.85, patrullero: 1.85, milico: 2.6, motochorros: 1.45,
  caminantes: 2.3, corredor: 2.6, perrosZ: 2.4, cuervosZ: 2.5, escupidor: 2.6, hinchado: 2.3, blindado: 2.5, gigante: 1.75,
  lapida: 2.4, nigromante: 2.3, enterrados: 2.3, jinete: 2.0, vampiro: 2.7, llorona: 2.5, abominacion: 2.05,
  bondi: 1.95, hincha: 3, abuela: 2.6, parrillero: 2.5, arquero: 2.5, chatarrero: 1.75, pombero: 2.5, cuevaPombero: 2.2,
};
const PIE_RETRATO = { buho: -18, abejas: 0, torreta: -4, mole: 0, carpincho: 0, condor: -12, globo: 2, tucan: -16, luzMala: -14, cepo: -14, yarara: -6, yacare: -8, helicoptero: -20, cuervosZ: 6, vampiro: -10, llorona: -4 };
const DX_RETRATO = { carpincho: -5, yaguarete: -4, granadero: -7, catapulta: -1, nandu: -3, cerbatanera: -5, llama: -4, yacare: -3, gliptodonte: 9, pampero: -7, mula: -3, trochita: 1, payador: -3, fisura: 5, tanque: -6, helicoptero: 3, motochorros: 3, chatarrero: 0, pombero: -2 };
const NEGRAS = new Set(['pombero', 'cuevaPombero']); // las cartas todas negras
const ICONO_HECHIZO = {};
export const esHechizo = (id) => !!ICONO_HECHIZO[id];

// Dibuja los personajes (o el ícono del hechizo) en una capa aparte y les da volumen con luz y sombra
function capaPersonajes(capa, id, w, h, a, anim = null) {
  const ctx = capa.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  C = ctx;
  if (ICONO_HECHIZO[id]) {
    const esc = (w / 160) * 2.9;
    ctx.save(); ctx.translate(w / 2, h / 2);
    if (anim) { ctx.translate(0, Math.sin(anim.t * 2.2) * h * 0.02); ctx.rotate(Math.sin(anim.t * 1.5) * 0.06); const k = 1 + Math.sin(anim.t * 3) * 0.025; ctx.scale(k, k); }
    ctx.scale(esc, esc);
    ICONO_HECHIZO[id]();
    ctx.restore();
  } else {
    const lista = GRUPOS[id] || [[0, 0, 1]];
    const k = (ESCALA_RETRATO[id] || 2.5) * (w / 160);
    const dxBase = DX_RETRATO[id] || 0;
    lista.forEach(([dx, dy, sc], i) => {
      ctx.save();
      ctx.translate(w / 2 + (dx + dxBase) * k, h * 0.86 + ((PIE_RETRATO[id] || 0) + dy) * k);
      ctx.scale(k * sc, k * sc);
      a.semilla = dx + dy;
      if (anim) anim.cuerpo(ctx, i);
      SPRITES[id](a);
      ctx.restore();
    });
  }
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const g = ctx.createLinearGradient(w * 0.3, h * 0.3, w * 0.72, h * 0.88);
  g.addColorStop(0, 'rgba(255,246,220,0.16)'); g.addColorStop(0.4, 'rgba(255,246,220,0)');
  g.addColorStop(0.58, 'rgba(25,10,45,0)'); g.addColorStop(1, 'rgba(25,10,45,0.34)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // los pies, más oscuros (como si tocaran el piso)
  const g2 = ctx.createLinearGradient(0, h * 0.74, 0, h * 0.88);
  g2.addColorStop(0, 'rgba(25,10,45,0)'); g2.addColorStop(1, 'rgba(25,10,45,0.22)');
  ctx.fillStyle = g2; ctx.fillRect(0, h * 0.74, w, h * 0.26);
  ctx.restore();
}

function ponerCapa(ctx, capa, w) {
  ctx.save();
  ctx.shadowColor = 'rgba(15,5,35,0.5)';
  ctx.shadowBlur = w * 0.035;
  ctx.shadowOffsetY = w * 0.018;
  ctx.drawImage(capa, 0, 0);
  ctx.restore();
}

export function retrato(id, rareza, w = 160, h = 200, equipo = 0) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  if (NEGRAS.has(id)) rareza = 'negra';
  fondoRetrato(ctx, w, h, rareza, !!ICONO_HECHIZO[id], 0);
  const capa = document.createElement('canvas');
  capa.width = w; capa.height = h;
  const a = { eq: EQUIPOS[equipo], anda: 0, mov: false, alza: 0, golpe: 0, espalda: false, t: 0.4, semilla: 1, ang: -0.5, retrato: true };
  capaPersonajes(capa, id, w, h, a);
  ponerCapa(ctx, capa, w);
  terminarRetrato(ctx, w, h);
  return cv;
}

// Retrato animado para el detalle de la carta: la tropa respira, camina y ataca en un ciclo.
// Devuelve una función para frenarlo. También se frena solo si el lienzo sale de la página o se oculta.
export function animarRetrato(cv, id, rareza, equipo = 0) {
  if (NEGRAS.has(id)) rareza = 'negra';
  const w = cv.width, h = cv.height;
  const ctx = cv.getContext('2d');
  const capa = document.createElement('canvas');
  capa.width = w; capa.height = h;
  const hechizo = !!ICONO_HECHIZO[id];
  const t0 = performance.now();
  let vivo = true;
  const CICLO = 4.2;
  const a = { eq: EQUIPOS[equipo], anda: 0, mov: false, alza: 0, golpe: 0, espalda: false, t: 0, semilla: 1, ang: -0.5, cargando: false, retrato: true };
  const paso = (ahora) => {
    // se frena solo cuando el lienzo sale de la página o queda oculto (modal cerrado)
    if (!vivo || !cv.isConnected || cv.offsetParent === null) return;
    requestAnimationFrame(paso);
    const t = (ahora - t0) / 1000;
    const c = t % CICLO;
    a.t = t;
    a.mov = c > 1.2 && c < 2.4;
    a.anda = t * 9;
    a.alza = 0; a.golpe = 0;
    // ataque: carga y golpe, dos veces
    for (const ini of [2.6, 3.4]) {
      const d = c - ini;
      if (d >= 0 && d < 0.45) a.alza = d / 0.45;
      else if (d >= 0.45 && d < 0.75) a.golpe = 1 - (d - 0.45) / 0.3;
    }
    a.ang = -0.5 + Math.sin(t * 0.9) * 0.6;
    a.cargando = id === 'granadero' && a.mov;
    const anim = {
      t,
      cuerpo(cx, i) {
        if (a.mov) {
          const p = Math.cos(a.anda * 2 + i);
          cx.scale(1 - p * 0.03, 1 + p * 0.035);
          cx.rotate(0.05);
        } else {
          const r = Math.sin(t * 2.4 + i);
          cx.scale(1 - r * 0.014, 1 + r * 0.02);
        }
        cx.rotate(-0.1 * a.alza + 0.15 * a.golpe);
        cx.translate(a.golpe * 3.5 - a.alza * 1.4, 0);
      },
    };
    fondoRetrato(ctx, w, h, rareza, hechizo, t);
    capaPersonajes(capa, id, w, h, a, anim);
    ponerCapa(ctx, capa, w);
    // estela del golpe
    if (!hechizo && a.golpe > 0.3) {
      ctx.save();
      ctx.strokeStyle = `rgba(255,255,255,${(a.golpe - 0.3) * 1.2})`;
      ctx.lineWidth = w * 0.025; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(w * 0.55, h * 0.58, w * 0.3, -1.2, 0.7 - (1 - a.golpe) * 0.8); ctx.stroke();
      ctx.restore();
    }
    terminarRetrato(ctx, w, h);
  };
  requestAnimationFrame(paso);
  return () => { vivo = false; };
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

function iconoFardo() {
  C.beginPath(); for (const y of [-13, 0, 13]) { C.moveTo(-38, y); C.lineTo(-25, y); } trazo('rgba(255,255,255,0.85)', 3.4);
  rr(-22, -21, 34, 42, 10); fill('#e8c46a', 2.6);
  if (!TINTE) {
    C.beginPath(); for (const y of [-14, -6, 2, 10]) { C.moveTo(-18, y); C.lineTo(8, y + 1.5); } trazo('#c9a04a', 1.4);
  }
  ell(12, 0, 12.5, 21); fill('#f3d47e', 2.6);
  if (!TINTE) {
    C.beginPath();
    for (let i = 0; i < 44; i++) { const an = i * 0.55, r = i * 0.42; C.lineTo(12 + Math.cos(an) * r * 0.58, Math.sin(an) * r); }
    trazo('#c9a04a', 1.5);
  }
  for (const x of [-13, 0]) { rr(x, -21.5, 3.2, 43, 1.2); fill('#c0392b', 1.4); }
}

function iconoRelampago() {
  if (!TINTE) { const g = C.createRadialGradient(0, 4, 2, 0, 4, 34); g.addColorStop(0, 'rgba(255,250,170,0.75)'); g.addColorStop(1, 'rgba(255,250,170,0)'); C.fillStyle = g; C.beginPath(); C.arc(0, 4, 34, 0, TAU); C.fill(); }
  ell(0, -24, 27, 10); fill('#5b5a7a', 2.4);
  ell(-11, -28, 12, 9); fill('#6d6c8e', 2.4);
  ell(9, -29, 13.5, 10); fill('#6d6c8e', 2.4);
  poli([3, -19, -10, 5, -1, 5, -8, 30, 13, -3, 3.5, -3, 11, -19]); fill('#fff27a', 2.6);
  poli([4, -15, -5, 2, 1, 2, -2, 16, 8, -1, 1.5, -1, 7, -15]); luz('#ffffff');
}

function iconoMate() {
  if (!TINTE) {
    C.beginPath();
    for (const x of [-6, 4]) { C.moveTo(x, -22); C.bezierCurveTo(x - 6, -28, x + 6, -33, x, -40); }
    trazo('rgba(255,255,255,0.7)', 2.6);
  }
  C.save(); C.translate(6, -10); C.rotate(0.32);
  rr(-1.8, -30, 3.6, 34, 1.6); fill('#d8dde8', 1.8);
  rr(-2.6, -32, 5.2, 4, 1.4); fill(ORO, 1.4);
  C.restore();
  ell(0, 8, 19, 21); fill('#7aa83a', 2.6);
  if (!TINTE) { ell(-8, 4, 4, 9, 0.3); luz('rgba(255,255,255,0.3)'); C.beginPath(); C.moveTo(-14, 14); C.quadraticCurveTo(0, 20, 14, 14); trazo('#5a8a2a', 2); }
  rr(-14, -14, 28, 6, 2.6); fill(METAL, 2);
  ell(0, -14, 11, 3.4); fill('#4a3020', 1.6);
  if (!TINTE) { ell(0, -14.2, 8, 2.2); luz('#8fc24a'); }
}

function iconoHelada() {
  if (!TINTE) { const g = C.createRadialGradient(0, 0, 2, 0, 0, 36); g.addColorStop(0, 'rgba(210,248,255,0.85)'); g.addColorStop(1, 'rgba(160,230,255,0)'); C.fillStyle = g; C.beginPath(); C.arc(0, 0, 36, 0, TAU); C.fill(); }
  const brazo = (w, color) => {
    C.beginPath();
    for (let i = 0; i < 6; i++) {
      const an = (i / 6) * TAU - Math.PI / 2;
      const ca = Math.cos(an), sa = Math.sin(an);
      C.moveTo(0, 0); C.lineTo(ca * 28, sa * 28);
      for (const d of [12, 20]) {
        const px = ca * d, py = sa * d, l = d === 12 ? 8 : 6;
        C.moveTo(px, py); C.lineTo(px + Math.cos(an + 0.7) * l, py + Math.sin(an + 0.7) * l);
        C.moveTo(px, py); C.lineTo(px + Math.cos(an - 0.7) * l, py + Math.sin(an - 0.7) * l);
      }
    }
    C.strokeStyle = TINTE || color; C.lineWidth = w; C.lineCap = 'round'; C.stroke();
  };
  brazo(7.5, OL); brazo(4.2, '#c8f4ff');
  poli([0, -7, 6, -3.5, 6, 3.5, 0, 7, -6, 3.5, -6, -3.5]); fill('#eafcff', 2);
}

function brillo(r, c0, c1, y = 0) {
  if (TINTE) return;
  const g = C.createRadialGradient(0, y, 2, 0, y, r);
  g.addColorStop(0, c0); g.addColorStop(1, c1);
  C.fillStyle = g; C.beginPath(); C.arc(0, y, r, 0, TAU); C.fill();
}

function iconoYuyos() {
  brillo(36, 'rgba(170,255,140,0.7)', 'rgba(120,230,100,0)');
  C.beginPath(); C.moveTo(17, 4); C.quadraticCurveTo(30, 0, 30, -10); trazo(OL, 6.5); trazo('#5a8a3a', 3.8);
  C.beginPath(); C.arc(-19, 8, 8, Math.PI * 0.5, Math.PI * 1.5); trazo(OL, 6); trazo('#4a7030', 3.2);
  ell(0, 10, 20, 16); fill('#5a8a3a', 2.6);
  if (!TINTE) { ell(-8, 5, 4, 9, 0.3); luz('rgba(255,255,255,0.3)'); }
  rr(-12, -8, 24, 6, 2.5); fill('#4a7030', 2.2);
  rr(-4, -14, 8, 6, 2); fill('#3a5a28', 2);
  for (const [x, y, r] of [[-6, -18, -0.6], [2, -22, 0.1], [9, -17, 0.7]]) { C.save(); C.translate(x, y); C.rotate(r); ell(0, -5, 3.2, 6.5); fill('#8fdc4a', 1.8); C.restore(); }
  for (const [x, y, k] of [[-24, -20, 1], [24, -24, 0.8]]) {
    rr(x - 5 * k, y - 1.7 * k, 10 * k, 3.4 * k, 1.2); fill('#d8ffc0', 1.4);
    rr(x - 1.7 * k, y - 5 * k, 3.4 * k, 10 * k, 1.2); fill('#d8ffc0', 1.4);
  }
}

function iconoSismo() {
  poli([-34, 8, -20, -4, 22, -6, 34, 6, 20, 20, -22, 22]); fill('#a87448', 2.6);
  if (!TINTE) { poli([-30, 9, -19, 0, 20, -2, 30, 7, 19, 16, -20, 17]); luz('#c89a68'); }
  C.beginPath(); C.moveTo(-6, -4); C.lineTo(-2, 4); C.lineTo(-9, 10); C.lineTo(-3, 21); C.moveTo(-2, 4); C.lineTo(9, 7); C.lineTo(14, 18); C.moveTo(9, 7); C.lineTo(18, -4);
  trazo(OL, 4); trazo('#3a2416', 2);
  for (const [x, y, r] of [[-16, -16, 5], [10, -22, 6.5], [24, -14, 4], [-26, -6, 3.5]]) {
    C.save(); C.translate(x, y); C.rotate(x * 0.05);
    poli([-r, -r * 0.3, -r * 0.2, -r, r, -r * 0.5, r * 0.8, r * 0.7, -r * 0.5, r]); fill('#9a95ab', 2);
    C.restore();
  }
  C.beginPath(); for (const x of [-31, 31]) { C.moveTo(x, -28); C.lineTo(x + 3, -22); C.lineTo(x - 2, -16); C.lineTo(x + 2, -10); } trazo('rgba(255,255,255,0.85)', 2.6);
}

function iconoPoncho() {
  brillo(38, 'rgba(255,230,150,0.6)', 'rgba(255,200,100,0)');
  const forma = () => { C.beginPath(); C.moveTo(-8, -26); C.lineTo(8, -26); C.lineTo(32, -10); C.lineTo(28, 22); C.lineTo(-28, 22); C.lineTo(-32, -10); C.closePath(); };
  C.beginPath(); for (let x = -26; x <= 26; x += 4) { C.moveTo(x, 21); C.lineTo(x, 29); } trazo(OL, 2.6);
  if (!TINTE) { C.beginPath(); for (let x = -26; x <= 26; x += 4) { C.moveTo(x, 21); C.lineTo(x, 28.5); } trazo('#f2d27a', 1.3); }
  forma(); fill('#b5482f', 2.6);
  if (!TINTE) {
    C.save(); forma(); C.clip();
    for (const [y, col] of [[-6, '#1a2a5a'], [0, '#f2d27a'], [6, '#1a2a5a'], [14, '#f2d27a']]) { C.fillStyle = col; C.fillRect(-40, y, 80, 3); }
    C.fillStyle = 'rgba(255,255,255,0.15)'; C.fillRect(-40, -30, 80, 18);
    C.restore();
    forma(); trazo(OL, 2.6);
  }
  ell(0, -24, 7, 3); fill('#3a2416', 2);
}

function iconoLluviaSapos() {
  ell(0, -26, 30, 10); fill('#5b6a8a', 2.4);
  ell(-11, -30, 13, 9); fill('#6d7c9e', 2.4); ell(10, -31, 14, 10); fill('#6d7c9e', 2.4);
  if (!TINTE) { C.beginPath(); for (const x of [-22, -8, 6, 20]) { C.moveTo(x, -14); C.lineTo(x - 3, -6); } trazo('rgba(190,230,255,0.8)', 1.8); }
  const a = { eq: EQUIPOS[0], anda: 0, mov: false, alza: 0, golpe: 0, espalda: false, t: 0.3, semilla: 0 };
  for (const [x, y, k, r] of [[-15, 8, 1.15, -0.25], [13, 2, 1, 0.3], [0, 28, 1.35, 0]]) { C.save(); C.translate(x, y); C.rotate(r); C.scale(k, k); sapo(a); C.restore(); }
}

function iconoJejenes() {
  brillo(36, 'rgba(120,110,80,0.55)', 'rgba(120,110,80,0)');
  let r = 7;
  const f = () => ((r = (Math.imul(r, 1103515245) + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < 46; i++) { const an = f() * TAU, d = Math.sqrt(f()) * 30; circ(Math.cos(an) * d, Math.sin(an) * d * 0.8, 1.3 + f()); fill('#2b2235', 0); }
  for (const [x, y, k] of [[-12, -6, 1.3], [12, 8, 1.5], [3, -20, 1.1]]) {
    C.save(); C.translate(x, y); C.scale(k, k);
    ell(-3, -4, 3, 5, -0.5); fill('rgba(230,245,255,0.9)', 1.2); ell(3, -4, 3, 5, 0.5); fill('rgba(230,245,255,0.9)', 1.2);
    ell(0, 0, 3, 5.5); fill('#4a4258', 1.6);
    circ(0, -6, 2.6); fill('#4a4258', 1.4);
    C.beginPath(); C.moveTo(0, -8.5); C.lineTo(0, -13); trazo(OL, 1.2);
    if (!TINTE) { circ(-1, -6.5, 0.9); luz('#ff5a4a'); circ(1, -6.5, 0.9); luz('#ff5a4a'); }
    C.restore();
  }
}

function iconoZonda() {
  for (let i = 0; i < 6; i++) {
    const y = -28 + i * 10, w = 30 - i * 4.2;
    C.beginPath(); C.ellipse(Math.sin(i * 1.1) * 4, y, w, 4.5, 0, 0.3, TAU - 0.6);
    trazo(OL, 5.5); trazo(i % 2 ? '#f2d8a8' : '#e8c48a', 3.4);
  }
  if (!TINTE) for (const [x, y, r] of [[-26, 10, 2.5], [24, -4, 2], [18, 20, 3], [-20, -18, 2]]) { circ(x, y, r); luz('#c89a68'); }
  for (const [x, y, r] of [[-22, 22, 4], [20, 10, 3.5]]) { C.save(); C.translate(x, y); C.rotate(x); poli([-r, 0, 0, -r, r, 0, 0, r]); fill('#9a95ab', 1.6); C.restore(); }
}

function iconoGranizo() {
  ell(0, -24, 30, 11); fill('#7a8aa8', 2.4);
  ell(-11, -28, 13, 9.5); fill('#9aaac8', 2.4); ell(10, -29, 14, 10); fill('#9aaac8', 2.4);
  if (!TINTE) { ell(-6, -32, 9, 3); luz('rgba(255,255,255,0.45)'); }
  for (const [x, y, r] of [[-20, -2, 5], [-4, 6, 6.5], [14, -4, 5.5], [24, 14, 4.5], [-14, 22, 5], [6, 26, 6]]) {
    if (!TINTE) { C.beginPath(); C.moveTo(x - 2, y - r - 2); C.lineTo(x - 5, y - r - 10); trazo('rgba(220,245,255,0.8)', 2); }
    circ(x, y, r); fill('#e6f8ff', 2);
    if (!TINTE) { circ(x - r * 0.35, y - r * 0.35, r * 0.35); luz('#ffffff'); }
  }
}

function iconoEspejismo() {
  brillo(40, 'rgba(255,240,180,0.75)', 'rgba(255,200,120,0)', -6);
  const a = { eq: EQUIPOS[0], anda: 0, mov: false, alza: 0, golpe: 0, espalda: false, t: 0.3, semilla: 0 };
  if (!TINTE) {
    C.save(); C.globalAlpha = 0.55; TINTE = '#8fd8ff'; C.translate(14, 30); escudero(a); TINTE = null; C.restore();
  }
  C.save(); C.translate(-12, 32); escudero(a); C.restore();
  if (!TINTE) {
    C.beginPath();
    for (const y of [-30, -22, 36]) { C.moveTo(-30, y); C.bezierCurveTo(-15, y - 4, -5, y + 4, 10, y); C.bezierCurveTo(20, y - 4, 25, y + 3, 32, y); }
    trazo('rgba(255,255,255,0.75)', 2);
  }
}

function iconoSalamanca() {
  C.beginPath(); C.moveTo(-36, 26); C.lineTo(-30, -10); C.lineTo(-14, -30); C.lineTo(8, -32); C.lineTo(28, -18); C.lineTo(36, 26); C.closePath(); fill('#8b86a0', 2.6);
  if (!TINTE) { poli([-26, -8, -12, -26, 4, -27, -6, -14]); luz('#b7b3c6'); }
  C.beginPath(); C.moveTo(-18, 26); C.quadraticCurveTo(-18, -14, 0, -14); C.quadraticCurveTo(18, -14, 18, 26); C.closePath(); fill('#1d1530', 2.4);
  if (!TINTE) {
    const g = C.createRadialGradient(0, 10, 2, 0, 10, 20); g.addColorStop(0, 'rgba(255,120,60,0.7)'); g.addColorStop(1, 'rgba(255,60,30,0)');
    C.fillStyle = g; C.beginPath(); C.arc(0, 10, 18, 0, TAU); C.fill();
    for (const [x, y] of [[-8, 2], [6, -3], [2, 13]]) { ell(x - 2, y, 1.6, 1.1); luz('#ffe36b'); ell(x + 2, y, 1.6, 1.1); luz('#ffe36b'); }
  }
  for (const [x, y, k] of [[-10, 24, 1], [9, 26, 0.9]]) {
    C.save(); C.translate(x, y); C.scale(k, k);
    ell(0, 0, 10, 2.8); fill('#e8c46a', 1.8); rr(-5, -6, 10, 6, 2.5); fill('#e8c46a', 1.8); rr(-5, -2.4, 10, 1.8, 0.8); fill('#ec3a3f', 1);
    C.restore();
  }
}

const achicar = (fn, dy, k) => () => { C.save(); C.translate(0, dy); C.scale(k, k); fn(); C.restore(); };
Object.assign(ICONO_HECHIZO, { meteorito: iconoMeteorito, chispas: iconoChispas, fardo: iconoFardo, relampago: achicar(iconoRelampago, 7, 0.86), mate: achicar(iconoMate, 6, 0.88), helada: iconoHelada,
  yuyos: achicar(iconoYuyos, 4, 0.92), sismo: achicar(iconoSismo, 2, 0.8), poncho: achicar(iconoPoncho, 2, 0.74), lluviaSapos: achicar(iconoLluviaSapos, 6, 0.84), jejenes: iconoJejenes,
  zonda: achicar(iconoZonda, 0, 0.9), granizo: achicar(iconoGranizo, 4, 0.88), espejismo: achicar(iconoEspejismo, -2, 0.95), salamanca: iconoSalamanca });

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
