// Primera persona: medallas y números de la partida (lo que se festeja en el momento y lo que se cuenta al final).

import { CARTAS } from './cartas.js';

// dibujito, cartel, cómo se dice en el resumen
export const MEDALLAS = {
  sangre: ['🩸', '¡PRIMERA SANGRE!', 'Primera sangre'],
  doble: ['✌️', '¡DOBLE BAJA!', 'Doble baja'],
  triple: ['🔥', '¡TRIPLE BAJA!', 'Triple baja'],
  masacre: ['💀', '¡MASACRE!', 'Masacre'],
  marulo: ['🎯', '¡EN EL MARULO!', 'En el marulo'],
  espalda: ['🗡️', '¡POR LA ESPALDA!', 'Por la espalda'],
  sorpresa: ['👻', '¡NI TE VIO!', 'Ni te vio'],
  venganza: ['😈', '¡VENGANZA!', 'Venganza'],
  campeon: ['👑', '¡BAJASTE AL CAMPEÓN!', 'Bajaste al campeón'],
  salvada: ['🛡️', '¡SALVASTE LA TORRE!', 'Salvaste la torre'],
  corte: ['✂️', '¡LE CORTASTE LA RACHA!', 'Cortaste una racha'],
  demoledor: ['🏰', '¡LA TIRASTE VOS!', 'Demoledor'],
};

export class Marca {
  constructor() {
    this.bajas = 0; this.muertes = 0; this.marulos = 0; this.criticos = 0; this.campeones = 0; this.rachaMax = 0; this.torres = 0; this.especiales = 0; this.cosas = 0; this.dano = 0;
    this.racha = 0; this.serie = 0; this.tSerie = -9; this.meBajo = -99; this.medallas = {}; this.con = {}; // con: bajas con cada carta
  }

  dar(l, ...ids) { for (const id of ids) { this.medallas[id] = (this.medallas[id] || 0) + 1; l.push(id); } return l; }

  // Un golpe mío que entró. o: a quién (si todavía está), yo: qué personaje era. Devuelve las medallas que ganó.
  acierto(e, o, yo, t) {
    const l = [];
    this.dano += e.cant;
    if (e.sub === 'marulo') this.marulos++;
    if (e.sub) this.criticos++;
    if (!e.mata) return l;
    if (e.clase === 'torre') { this.torres++; return this.dar(l, 'demoledor'); }
    if (e.clase !== 'tropa') return l;
    this.bajas++;
    if (yo && yo.clase === 'tropa') this.con[yo.carta] = (this.con[yo.carta] || 0) + 1;
    const peso = o && o.hpMax < 150 ? 0.5 : 1; // los bichitos valen la mitad
    this.racha += peso; this.rachaMax = Math.max(this.rachaMax, Math.floor(this.racha));
    if (this.bajas === 1) this.dar(l, 'sangre');
    if (e.rival) {
      this.campeones++; this.dar(l, 'campeon');
      if (t - this.meBajo < 20) { this.meBajo = -99; this.dar(l, 'venganza'); }
    } else if (e.sub === 'marulo' || e.sub === 'espalda' || e.sub === 'sorpresa') this.dar(l, e.sub);
    if (o && o.obj && o.obj.clase === 'torre' && o.obj.viva && o.obj.hp < o.obj.hpMax * 0.35) this.dar(l, 'salvada');
    const antes = Math.floor(this.serie);
    this.serie = t - this.tSerie < 3 ? this.serie + peso : peso; this.tSerie = t;
    const n = Math.floor(this.serie);
    if (n > antes && n >= 2) { if (n === 2) this.dar(l, 'doble'); else if (n === 3) this.dar(l, 'triple'); else if (n === 4) this.dar(l, 'masacre'); }
    return l;
  }

  cai(t, porRival) { this.muertes++; if (porRival) this.meBajo = t; const r = Math.floor(this.racha); this.racha = 0; this.serie = 0; return r; }

  // La carta con la que más bajaste, para el resumen
  get estrella() { const [id, n] = Object.entries(this.con).sort((a, b) => b[1] - a[1])[0] || []; return id && CARTAS[id] ? { id, n } : null; }
  // Oro de regalo por las medallas (con tope, para que no convenga hacer trampa)
  get oro() { return Math.min(12, Object.values(this.medallas).reduce((a, b) => a + b, 0)); }
}
