// Parámetros generales de la batalla. Todas las medidas están en "casillas" (la arena mide 18 x 32).

export const VERSION_APP = 'fortines-v34'; // igual que VERSION en sw.js: con esto el juego sabe si hay algo más nuevo
export const W = 18;
export const H = 32;
export const MEDIO = 16;
export const RIO_A = 15; // borde de arriba del río
export const RIO_B = 17; // borde de abajo del río
export const PUENTES = [
  { x: 3.5, w: 2.4 },
  { x: 14.5, w: 2.4 },
];
export const CARRILES = [3.5, 14.5];

// Tiempo
export const DUR_NORMAL = 180; // 3:00
export const DUR_EXTRA = 60; // 1:00 de muerte súbita
export const DOBLE_EN = 60; // el elixir va x2 cuando quedan 60 s
export const MULT_EXTRA = 3; // en la muerte súbita va x3

// Elixir
export const ELIXIR_MAX = 10;
export const ELIXIR_INICIAL = 5;
export const SEG_ELIXIR = 2.8; // segundos por punto (a velocidad normal)

// Los hechizos le hacen menos daño a las torres
export const FACTOR_TORRE = 0.3;

// Hasta dónde se puede tirar del lado rival cuando cae una torre lateral (y desde el fondo rival)
export const BOLSILLO = 9;

export const TORRES = {
  rey: {
    hp: 4100, dano: 95, cadencia: 1.0, carga: 0.15, alcance: 5.2, radio: 2.0, medio: 2.0,
    proyectil: { vel: 11, visual: 'bala' }, altura: 2.6,
  },
  lateral: {
    hp: 2400, dano: 88, cadencia: 0.8, carga: 0.1, alcance: 6.0, radio: 1.5, medio: 1.5,
    proyectil: { vel: 15, visual: 'virote' }, altura: 2.2,
  },
};

export function posicionesTorres(equipo) {
  const base = [
    { tipo: 'lateral', lado: 'izq', x: 3.5, y: 25.5 },
    { tipo: 'lateral', lado: 'der', x: 14.5, y: 25.5 },
    { tipo: 'rey', lado: 'centro', x: 9, y: 29 },
  ];
  return base.map((p) => (equipo === 0 ? p : { ...p, y: H - p.y }));
}

export const VERSION = '1.0.0';
