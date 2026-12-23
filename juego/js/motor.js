// Motor de la batalla: reglas, movimiento, combate, elixir, tiempo y coronas.
// No dibuja nada: el render lee el estado y los "eventos" que deja cada paso.

import {
  W, H, MEDIO, RIO_A, RIO_B, PUENTES, DUR_NORMAL, DUR_EXTRA, DOBLE_EN, MULT_EXTRA,
  ELIXIR_MAX, ELIXIR_INICIAL, SEG_ELIXIR, FACTOR_TORRE, BOLSILLO, TORRES, posicionesTorres,
} from './config.js';
import { CARTAS, statsCarta } from './cartas.js';
import { pasoArena1p, pasoEspecial, pasoImpulso, pisarCama, golpeHeroe, sumarBaja, alEsquivar, cadHeroe, velHeroe } from './accion1p.js';

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// Primera persona: el personaje que manejás es el héroe de la batalla (más vida y más rápido que una tropa común)
export const HEROE = { vida: 1.7, dano: 1.2, cadencia: 0.85, alcanceTorre: 9.5, velEsq: 11, durEsq: 0.22, esperaEsq: 3.2, sinDano: 4.5, regen: 0.07 };
const MAX_GENERADAS = 18; // tope de tropas vivas que saca un edificio generador (por equipo)

export class Batalla {
  constructor({ mazos, niveles = [{}, {}], semilla = (Math.random() * 1e9) | 0 }) {
    this.rng = mulberry32(semilla);
    this.t = 0;
    this.fase = 'normal'; // normal | extra | fin
    this.restante = DUR_NORMAL;
    this.ents = [];
    this.proys = [];
    this.hechizos = [];
    this.eventos = [];
    this.coronas = [0, 0];
    this.ganador = null;
    this.motivo = '';
    this.sigId = 1;
    this.avisoDoble = false;
    // modo Comandante: las tropas de ese equipo se quedan donde caen y van adonde las mande el jugador
    this.mando = [false, false];
    // modo Primera persona: qué equipos tienen un personaje manejado a mano (u.ctrl)
    this.primera = [false, false];
    this.subGolpe = ''; // si el golpe fue especial (en la cabeza, por la espalda…)
    this.cosas = []; this.tCosas = 9; // cosas para agarrar en el mapa
    this.jalones = []; // tropas que alguien está arrastrando hacia él
    this.rachas = [0, 0]; // bajas seguidas de cada personaje sin morir
    this.espLibre = [0, 0];
    this.espejo = false; // la vista del invitado: acá no se hace daño, solo se muestra
    this.porHeroe = 0; // el daño que se está haciendo ahora es del personaje manejado (1 + su equipo)
    this.stats = [{ jugadas: 0, elixirGastado: 0, danoTorres: 0 }, { jugadas: 0, elixirGastado: 0, danoTorres: 0 }];
    this.jug = [0, 1].map((e) => this.crearJugador(mazos[e], niveles[e] || {}));
    for (const e of [0, 1]) for (const p of posicionesTorres(e)) this.crearTorre(e, p);
  }

  ev(tipo, datos = {}) {
    this.eventos.push({ tipo, ...datos });
  }

  crearJugador(mazo, niveles) {
    const m = [...mazo];
    for (let i = m.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [m[i], m[j]] = [m[j], m[i]];
    }
    return { elixir: ELIXIR_INICIAL, mano: m.slice(0, 4), cola: m.slice(4), niveles };
  }

  get multElixir() {
    if (this.fase === 'extra') return MULT_EXTRA;
    return this.restante <= DOBLE_EN ? 2 : 1;
  }

  crearTorre(team, p) {
    const d = TORRES[p.tipo];
    this.ents.push({
      id: this.sigId++, team, clase: 'torre', tipoTorre: p.tipo, lado: p.lado,
      x: p.x, y: p.y, px: p.x, py: p.y, r: d.radio, medio: d.medio,
      hp: d.hp, hpMax: d.hp, dano: d.dano, cadencia: d.cadencia, carga: d.carga, alcance: d.alcance,
      objetivos: 'ambos', proyectil: d.proyectil, altura: d.altura, aereo: false, masa: 999,
      activa: p.tipo !== 'rey', obj: null, tAtk: 0, tBusca: 0, flash: 0, lentoT: 0, lentoF: 1,
      estado: 'quieto', viva: true, ultimoGolpe: -9,
      mira: team === 0 ? -Math.PI / 2 : Math.PI / 2,
    });
  }

  crearUnidad(team, id, nivel, x, y, extraDespliegue = 0) {
    const c = CARTAS[id];
    const s = statsCarta(id, nivel);
    const desp = (s.despliegue ?? 1) + extraDespliegue;
    const u = {
      id: this.sigId++, team, clase: c.tipo === 'edificio' ? 'edificio' : 'tropa', carta: id, nivel,
      x, y, px: x, py: y, r: s.radio, masa: s.masa || 5, aereo: !!s.aereo, cruzaRio: !!s.cruzaRio,
      hp: s.hp, hpMax: s.hp, dano: s.dano, cadencia: s.cadencia, carga: s.carga, alcance: s.alcance,
      vel: s.vel || 0, objetivos: s.objetivos, vision: s.vision || 5.5, area: s.area || 0,
      lento: s.lento || null, proyectil: s.proyectil || null, dmgMuerte: s.dmgMuerte || null,
      vida: s.vida || 0, desplegando: desp, despliegueTotal: desp,
      alcanceMin: s.alcanceMin || 0, alturaVuelo: s.alturaVuelo || 1.1,
      embestida: s.embestida || null, recorrido: 0, cargando: false,
      genera: s.genera || null, tGen: s.genera ? 0.5 : 0, efecto: null,
      factorTorre: s.factorTorre ?? 1, aturde: s.aturde || 0, veneno: s.veneno || null, alAparecer: s.alAparecer || null,
      aura: s.aura || null, cura: s.cura || null, cadena: s.cadena || null, kamikaze: s.kamikaze || null, furia: s.furia || null,
      muerteCrea: s.muerteCrea || null, bajan: s.bajan || null, grito: s.grito || null, trampa: s.trampa || null, elixir: s.elixir || null, quema: !!s.quemaAlrededor,
      suelta: s.suelta || null, sueltos: 0, ataja: s.ataja || null, tAtaja: 0, junta: s.junta || null, crece: s.crece || null, tam: 1, aullido: s.aullido || null, tAullido: 0,
      tPulso: 0.3, tElix: 0, escudo: 0, escudoMax: 0, venT: 0, venD: 0, clon: false, enFuria: false, quien: team,
      estado: 'mover', obj: null, tAtk: 0, tBusca: 0, lentoT: 0, lentoF: 1, flash: 0,
      anda: this.rng() * 6, dirX: 0, dirY: team === 0 ? -1 : 1, viva: true, nacio: this.t,
      ultimoGolpe: -9, mira: team === 0 ? -Math.PI / 2 : Math.PI / 2,
    };
    if (s.suelta) u.tGen = s.suelta.cada * 0.7;
    if (u.crece) { u.crecido = 0; u.creceBase = { hp: s.hp, dano: s.dano, r: s.radio, masa: u.masa }; u.tam = u.crece.tam0; u.r = s.radio * u.tam; }
    this.ents.push(u);
    return u;
  }

  // Cuánto elixir le cuesta esta carta a este jugador (en el modo Caos puede cambiar)
  costoDe(quien, id) { return CARTAS[id].costo; }

  ajustarCasilla(x, y) {
    return [clamp(Math.floor(x) + 0.5, 0.5, W - 0.5), clamp(Math.floor(y) + 0.5, 0.5, H - 0.5)];
  }

  torre(team, lado) {
    return this.ents.find((e) => e.clase === 'torre' && e.team === team && e.lado === lado);
  }

  // ¿Se puede tirar esta carta en (x, y)?
  zonaValida(team, id, x, y) {
    const c = CARTAS[id];
    if (!c) return false;
    if (x < 0 || x > W || y < 0 || y > H) return false;
    if (c.tipo === 'hechizo') return true;
    if (y > RIO_A && y < RIO_B) return false;
    for (const t of this.ents) {
      if (t.clase !== 'torre' || !t.viva) continue;
      if (Math.abs(x - t.x) < t.medio && Math.abs(y - t.y) < t.medio) return false;
    }
    if (c.dondeSea) return true;
    const propia = team === 0 ? y > RIO_B : y < RIO_A;
    if (propia) return true;
    if (c.tipo === 'edificio') return false;
    return this.enBolsillo(team, x, y);
  }

  enBolsillo(team, x, y) {
    const lado = x < W / 2 ? 'izq' : 'der';
    const t = this.torre(1 - team, lado);
    if (!t || t.viva) return false;
    return team === 0 ? y >= BOLSILLO : y <= H - BOLSILLO;
  }

  // quien: qué jugador tira la carta (en la Defensa los dos juegan para el mismo equipo)
  jugar(team, slot, x, y, quien = team) {
    if (this.fase === 'fin') return 'fin';
    const j = this.jug[quien];
    const id = j.mano[slot];
    if (!id) return 'carta';
    const c = CARTAS[id];
    const costo = this.costoDe(quien, id);
    if (j.elixir < costo) return 'elixir';
    [x, y] = this.ajustarCasilla(x, y);
    if (!this.zonaValida(team, id, x, y)) return 'zona';
    j.elixir -= costo;
    j.mano[slot] = j.cola.shift();
    j.cola.push(id);
    this.stats[quien].jugadas++;
    this.stats[quien].elixirGastado += costo;
    const nivel = j.niveles[id] || 1;
    this.ultimoGrupo = 0;
    if (c.tipo === 'hechizo') {
      this.lanzarHechizo(team, id, nivel, x, y, quien);
    } else {
      const offs = c.offsets || [[0, 0]];
      const grupo = this.mando[team] ? this.sigId++ : 0;
      const banda = this.primera[team] ? this.sigId++ : 0;
      this.ultimoGrupo = grupo;
      offs.forEach(([ox, oy], i) => {
        const yy = team === 0 ? oy : -oy;
        const u = this.crearUnidad(team, id, nivel, clamp(x + ox, 0.3, W - 0.3), clamp(y + yy, 0.3, H - 0.3), i * 0.04);
        u.quien = quien;
        if (banda) u.banda = banda;
        if (grupo && u.clase === 'tropa') this.aGuardia(u, grupo);
        if (c.stats.casa) this.hacerCasa(u, c.stats.casa);
      });
    }
    this.ev('jugar', { team, p: quien, carta: id, x, y });
    return 'ok';
  }

  lanzarHechizo(team, id, nivel, x, y, quien = team) {
    const s = statsCarta(id, nivel);
    const rey = this.torre(team, 'centro') || { x: 9, y: team === 0 ? 29 : 3 };
    const h = { id: this.sigId++, tipo: id, team, nivel, quien, x, y, t: 0, s, pulso: 0, creados: 0, fin: false, x0: rey.x, y0: rey.y - (team === 0 ? 1 : -1) * 2 };
    if (id === 'meteorito') h.dur = 0.45 + Math.hypot(x - rey.x, y - rey.y) / s.velViaje;
    if (s.dur) h.dur = s.dur;
    if (id === 'fardo') { h.dir = team === 0 ? -1 : 1; h.y0 = y; h.golpeados = new Set(); }
    this.hechizos.push(h);
    this.ev('hechizo', { tipo: id, team, x, y, dur: h.dur || 0, area: s.area });
  }

  // ---------------------------------------------------------------- paso de simulación

  paso(dt) {
    if (this.fase === 'fin') return;
    this.t += dt;
    this.restante -= dt;
    if (!this.avisoDoble && this.fase === 'normal' && this.restante <= DOBLE_EN) {
      this.avisoDoble = true;
      this.ev('doble');
    }
    const m = this.multElixir;
    for (const j of this.jug) j.elixir = Math.min(ELIXIR_MAX, j.elixir + (dt * m * (j.ritmo || 1)) / SEG_ELIXIR);

    for (const e of this.ents) {
      e.px = e.x; e.py = e.y;
      if (e.flash > 0) e.flash -= dt;
      if (e.venT > 0 && e.viva) {
        e.venT -= dt;
        this.danar(e, e.venD * dt, -1, true);
      }
    }
    for (const t of [0, 1]) if (this.primera[t]) this.seguirHeroe(t);
    if (this.primera[0] || this.primera[1]) pasoArena1p(this, dt);
    for (const e of this.ents) {
      if (!e.viva) continue;
      if (e.clase === 'torre') { if (e.ctrl) this.combateControl(e, dt); else if (e.activa) this.combate(e, dt, false); }
      else if (e.clase === 'edificio') this.actEdificio(e, dt);
      else this.actTropa(e, dt);
    }
    this.colisiones();
    this.actProyectiles(dt);
    this.actHechizos(dt);
    this.limpiarMuertos();
    this.chequearTiempo();
  }

  // el lento, la helada o el mate se gastan aunque la tropa todavía se esté desplegando
  pasarEfecto(e, dt) {
    if (e.lentoT <= 0) return;
    e.lentoT -= dt;
    if (e.lentoT <= 0) { e.lentoT = 0; e.lentoF = 1; e.efecto = null; }
  }

  actTropa(u, dt) {
    if (u.alAparecer && !u.aparecio && u.despliegueTotal - u.desplegando >= Math.min(0.28, u.despliegueTotal)) this.aparecer(u);
    if (u.desplegando > 0) {
      u.desplegando -= dt;
      this.pasarEfecto(u, dt);
      // el grito sale cuando ya se bajó de la moto (el final del despliegue)
      if (u.grito && !u.grito.hecho && u.desplegando <= u.despliegueTotal * 0.2) { u.grito = { ...u.grito, hecho: true }; this.gritar(u); }
      // el patrullero clava los frenos y se bajan los milicos
      if (u.bajan && !u.bajaron && u.desplegando <= u.despliegueTotal * 0.3) this.bajar(u);
      return;
    }
    if (u.aura || u.cura) this.pulsos(u, dt);
    this.vivir(u, dt);
    if (u.ctrl) this.combateControl(u, dt);
    else if (u.mando) this.combateMando(u, dt);
    else this.combate(u, dt, true);
  }

  // El Fisura se baja de la moto y grita: las tropas enemigas de alrededor se quedan duras del susto
  gritar(u) {
    const g = u.grito;
    for (const e of this.ents) {
      if (!e.viva || e.team === u.team || e.clase !== 'tropa') continue;
      if (Math.hypot(e.x - u.x, e.y - u.y) - e.r > g.area) continue;
      this.aplicarEfecto(e, 0, g.aturde, 'aturde');
    }
    this.ev('grito', { team: u.team, x: u.x, y: u.y, area: g.area, carta: u.carta });
  }

  // Se bajan del vehículo (a los costados de atrás) y quedan en el mismo grupo del Comandante
  bajar(u) {
    u.bajaron = true;
    const b = u.bajan, atras = u.team === 0 ? 1 : -1;
    for (let i = 0; i < b.cant; i++) {
      const ox = b.cant > 1 ? (i / (b.cant - 1) - 0.5) * 1.5 : 0;
      const m = this.crearUnidad(u.team, b.carta, u.nivel, clamp(u.x + ox, 0.4, W - 0.4), clamp(u.y + atras * 0.35, 0.4, H - 0.4));
      m.quien = u.quien;
      if (u.banda) m.banda = u.banda;
      if (u.clon) { m.hp = m.hpMax = 1; m.clon = true; }
      if (u.jefe) m.hp = m.hpMax = Math.round(m.hp * 1.5);
      if (!m.aereo && !m.cruzaRio) this.salirDelRio(m);
      if (u.grupo) this.aGuardia(m, u.grupo);
    }
    this.ev('bajan', { team: u.team, x: u.x, y: u.y, carta: u.carta });
  }

  // La cueva del Pombero: queda atrás de él (él sale de adentro)
  hacerCasa(u, casa) {
    const atras = u.team === 0 ? 1 : -1;
    const e = this.crearUnidad(u.team, casa, u.nivel, u.x, clamp(u.y + atras * 0.5, 0.9, H - 0.9));
    e.quien = u.quien;
    u.y = clamp(u.y - atras * 0.6, 0.4, H - 0.4);
    if (!u.aereo && !u.cruzaRio) this.salirDelRio(u);
    if (u.ancla) { u.ancla.x = u.x; u.ancla.y = u.y; }
    return e;
  }

  // El Pombero se agranda de a poco: gana vida, golpe y tamaño (lo que ya le sacaron sigue sacado)
  crecer(u, dt) {
    const c = u.crece, b = u.creceBase;
    if (u.crecido >= 1 || u.clon) return;
    const antes = u.crecido, k = u.crecido = Math.min(1, antes + dt / c.dur);
    const hero = u.heroe;
    const mas = b.hp * (c.hp - 1) * (k - antes) * (hero ? u.hk.vida : 1);
    u.hp += mas; u.hpMax += mas;
    u.dano += b.dano * (c.dano - 1) * (k - antes) * (hero ? u.hk.dano : 1);
    u.tam = (c.tam0 + (c.tam1 - c.tam0) * k) * (b.tam || 1);
    u.r = b.r * u.tam;
    u.masa = b.masa * (1 + k * 4);
    if (Math.floor(antes * 3) !== Math.floor(k * 3) || (k >= 1 && antes < 1)) this.ev('crece', { team: u.team, x: u.x, y: u.y, k: Math.round(k * 100) });
  }

  // Lo que hace la tropa mientras vive, además de pelear
  vivir(u, dt) {
    if (u.tAtaja > 0) u.tAtaja -= dt;
    if (u.crece) this.crecer(u, dt);
    if (u.aullido) {
      u.tAullido -= dt;
      if (u.tAullido <= 0) { u.tAullido += u.aullido.cada; this.ev('aullido', { team: u.team, x: u.x, y: u.y, k: Math.round((u.crecido || 0) * 100), id: u.id, n: (u.nAullido = (u.nAullido ?? -1) + 1) }); }
    }
    if (u.suelta && u.sueltos < u.suelta.max) {
      u.tGen -= dt * (u.lentoT > 0 ? u.lentoF : 1);
      if (u.tGen <= 0) {
        u.tGen += u.suelta.cada; u.sueltos++;
        const atras = u.team === 0 ? 1 : -1, lado = u.sueltos % 2 ? 1 : -1;
        const m = this.crearUnidad(u.team, u.suelta.carta, u.nivel, clamp(u.x + lado * (u.r + 0.2), 0.4, W - 0.4), clamp(u.y + atras * 0.3, 0.4, H - 0.4));
        m.quien = u.quien;
        if (u.banda) m.banda = u.banda;
        if (u.clon) { m.hp = m.hpMax = 1; m.clon = true; }
        if (!m.aereo && !m.cruzaRio) this.salirDelRio(m);
        if (u.grupo) this.aGuardia(m, u.grupo);
        this.ev('baja1', { team: u.team, x: m.x, y: m.y, carta: u.carta });
      }
    }
  }

  // El Arquero ataja el tiro y se lo devuelve al que lo mandó
  atajar(o, p) {
    const espejo = (o.reflejoHasta || 0) > this.t; // con el escudo del especial rebota todo
    if ((!o.ataja || o.tAtaja > 0) && !espejo) return false;
    if (o.desplegando > 0 || p.devuelto || (o.lentoT > 0 && o.lentoF === 0)) return false;
    const de = this.ents.find((e) => e.id === p.de && e.viva);
    if (o.ataja) o.tAtaja = o.ataja.cada;
    o.ultimoGolpe = this.t;
    this.ev('ataja', { team: o.team, x: o.x, y: o.y });
    if (!de) return true;
    this.proys.push({
      ...p, id: this.sigId++, team: o.team, x: o.x, y: o.y, x0: o.x, y0: o.y, z0: 0.6, obj: de, tx: de.x, ty: de.y, de: o.id, fin: false, devuelto: true, libre: false, heroe: false, esp: false, sub: '', gran: false, autor: o,
      objetivos: 'ambos', aereoObj: de.aereo, factorTorre: 0.35, total: Math.max(0.5, Math.hypot(de.x - o.x, de.y - o.y)),
    });
    return true;
  }

  // Golpe al caer (sapos, vizcachas que salen de la tierra, el viento del Pampero)
  aparecer(u) {
    u.aparecio = true;
    const a = u.alAparecer;
    this.areaDano(u.team, u.x, u.y, a.area, a.dano, 'tierra', { factorTorre: FACTOR_TORRE, empuje: a.empuje || 0 });
    this.ev('aparece', { team: u.team, x: u.x, y: u.y, area: a.area, visual: a.visual, carta: u.carta });
  }

  // Aura del payador y curación de la curandera: cada tanto, a las tropas propias de alrededor
  pulsos(u, dt) {
    u.tPulso -= dt;
    if (u.tPulso > 0) return;
    if (u.aura) {
      u.tPulso = 0.5;
      for (const e of this.ents) {
        if (!e.viva || e.team !== u.team || e.clase === 'torre' || e === u) continue;
        if (Math.hypot(e.x - u.x, e.y - u.y) - e.r > u.aura.area) continue;
        if (e.lentoT > 0 && (e.lentoF < 1 || e.lentoF > u.aura.factor)) continue;
        this.aplicarEfecto(e, u.aura.factor, 0.7, 'musica');
      }
      this.ev('musica', { team: u.team, x: u.x, y: u.y, area: u.aura.area });
    }
    if (u.cura) {
      u.tPulso = u.cura.cada;
      let alguno = false;
      for (const e of this.ents) {
        if (!e.viva || e.team !== u.team || e.clase !== 'tropa' || e.clon || e.hp >= e.hpMax) continue;
        if (Math.hypot(e.x - u.x, e.y - u.y) - e.r > u.cura.area) continue;
        // dos curanderas juntas no curan el doble: cada tropa recibe una cura por vez
        if (e.tCurada !== undefined && this.t - e.tCurada < u.cura.cada * 0.9) continue;
        e.tCurada = this.t;
        e.hp = Math.min(e.hpMax, e.hp + u.cura.cant * (e === u ? 0.5 : 1));
        alguno = true;
      }
      if (alguno) this.ev('cura', { team: u.team, x: u.x, y: u.y, area: u.cura.area });
    }
  }

  actEdificio(e, dt) {
    if (e.desplegando > 0) { e.desplegando -= dt; this.pasarEfecto(e, dt); return; }
    e.hp -= (e.hpMax / e.vida) * dt;
    if (e.trampa) {
      for (const o of this.ents) {
        if (!o.viva || o.team === e.team || o.clase !== 'tropa' || o.aereo) continue;
        if (Math.hypot(o.x - e.x, o.y - e.y) - o.r > e.r + e.trampa.dispara) continue;
        this.areaDano(e.team, e.x, e.y, e.trampa.area, e.dano, 'tierra', { factorTorre: FACTOR_TORRE, aturde: e.trampa.aturde });
        this.ev('trampa', { team: e.team, x: e.x, y: e.y, area: e.trampa.area });
        e.hp = 0;
        break;
      }
      return;
    }
    if (e.elixir) {
      e.tElix += dt * (e.lentoT > 0 ? e.lentoF : 1);
      if (e.tElix >= e.elixir.cada) {
        e.tElix -= e.elixir.cada;
        const j = this.jug[e.quien ?? e.team];
        if (j) j.elixir = Math.min(ELIXIR_MAX, j.elixir + e.elixir.cant);
        this.ev('elixirGen', { team: e.team, p: e.quien ?? e.team, x: e.x, y: e.y, cant: e.elixir.cant });
      }
    }
    if (e.genera) {
      const f = e.lentoT > 0 ? e.lentoF : 1;
      e.tGen -= dt * f;
      if (e.tGen <= 0) {
        e.tGen += e.genera.cada;
        const frente = e.team === 0 ? -1 : 1;
        // tope: si ya hay muchas de las que saca (en Defensa no tienen torre a la que ir), espera
        let vivas = 0;
        for (const o of this.ents) if (o.viva && o.team === e.team && o.carta === e.genera.carta) vivas++;
        if (vivas + e.genera.cant <= MAX_GENERADAS) {
          for (let i = 0; i < e.genera.cant; i++) {
            const ox = e.genera.cant > 1 ? (i / (e.genera.cant - 1) - 0.5) * 1.1 : 0;
            this.crearUnidad(e.team, e.genera.carta, e.nivel, clamp(e.x + ox, 0.4, W - 0.4), clamp(e.y + frente * (e.r + 0.4), 0.4, H - 0.4));
          }
          this.ev('genera', { team: e.team, x: e.x, y: e.y, carta: e.carta });
        }
      }
    }
    if (e.dano > 0) this.combate(e, dt, false);
    else this.pasarEfecto(e, dt);
  }

  // Efectos que cambian la velocidad: lento (<1), apurado (>1) o congelado/aturdido (0)
  aplicarEfecto(e, factor, dur, tipo) {
    if (e.lentoT > 0 && e.lentoF === 0 && factor !== 0) return; // un congelado no se cura con otro efecto
    if (e.ctrl && factor === 0) dur *= 0.6; // al que manejás vos se le pasa antes
    e.lentoT = Math.max(factor === e.lentoF ? e.lentoT : 0, dur);
    e.lentoF = factor;
    e.efecto = tipo;
    if (factor === 0) {
      e.tAtk = 0; // pierde el golpe que estaba cargando
      e.recorrido = 0; e.cargando = false;
    }
  }

  puedeAtacar(u, e) {
    if (!e.viva || e.oculto || e.team === u.team) return false;
    if (u.objetivos === 'edificios' && !u.ctrl) return e.clase !== 'tropa';
    if (e.aereo) return u.objetivos === 'ambos';
    return true;
  }

  buscar(u, vis) {
    let mejor = null, md = Infinity;
    for (const e of this.ents) {
      if (!this.puedeAtacar(u, e)) continue;
      const d = Math.hypot(e.x - u.x, e.y - u.y) - u.r - e.r;
      if (d > vis || (u.alcanceMin && d < u.alcanceMin)) continue;
      if (d < md) { md = d; mejor = e; }
    }
    return mejor;
  }

  torreCarril(u) {
    const rival = 1 - u.team;
    const lado = u.x < W / 2 ? 'izq' : 'der';
    const t = this.torre(rival, lado);
    if (t && t.viva) return t;
    const rey = this.torre(rival, 'centro');
    return rey && rey.viva ? rey : null;
  }

  // Velocidad de la tropa en este paso: lento, congelado o con furia
  factorVel(u) {
    let f = u.lentoT > 0 ? u.lentoF : 1;
    if (u.furia && u.hp < u.hpMax * u.furia.umbral) {
      if (!u.enFuria) { u.enFuria = true; this.ev('furia', { team: u.team, x: u.x, y: u.y, carta: u.carta }); }
      if (f > 0) f *= u.furia.factor;
    }
    return f;
  }

  // Si el objetivo está a tiro, le pega (devuelve true); si no, devuelve false
  pegar(u, o, dt, f) {
    const dx = o.x - u.x, dy = o.y - u.y;
    const d = Math.hypot(dx, dy) - u.r - o.r;
    const margen = u.estado === 'ataque' ? 0.3 : 0;
    if (d > u.alcance + margen) return false;
    if (u.estado !== 'ataque') {
      u.estado = 'ataque';
      // al galope, el lanzazo sale enseguida
      u.tAtk = u.cargando ? u.cadencia * 0.85 : Math.max(0, u.cadencia - u.carga);
    }
    if (u.clase === 'tropa') { const L = Math.hypot(dx, dy) || 1; u.dirX = dx / L; u.dirY = dy / L; }
    u.mira = Math.atan2(dy, dx);
    u.tAtk += dt * f;
    if (u.tAtk >= u.cadencia) {
      u.tAtk -= u.cadencia;
      this.atacar(u, o);
    }
    return true;
  }

  combate(u, dt, movil) {
    const f = this.factorVel(u);
    this.pasarEfecto(u, dt);
    u.tBusca -= dt;
    let o = u.obj;
    if (o && !this.puedeAtacar(u, o)) o = u.obj = null;
    if (u.estado !== 'ataque' && u.tBusca <= 0) {
      u.tBusca = 0.25;
      const n = this.buscar(u, movil ? u.vision : u.alcance);
      if (n) u.obj = o = n;
      else if (movil && o && o.clase === 'tropa') o = u.obj = null;
    }
    if (!o && movil) o = u.obj = this.torreCarril(u);
    if (!o) { u.estado = 'quieto'; return; }

    const d = Math.hypot(o.x - u.x, o.y - u.y) - u.r - o.r;
    if (u.alcanceMin && d < u.alcanceMin) { u.obj = null; u.estado = 'quieto'; return; }
    if (this.pegar(u, o, dt, f)) return;
    if (!movil) { u.obj = null; u.estado = 'quieto'; return; }
    u.estado = 'mover';
    this.moverHacia(u, o, dt, f);
  }

  // ---------------------------------------------------------------- modo Comandante

  aGuardia(u, grupo) {
    u.mando = true;
    u.grupo = grupo;
    u.ancla = { x: u.x, y: u.y };
    u.destino = null;
    u.foco = null;
  }

  // Cuánto se aleja de su puesto para perseguir: los de cuerpo a cuerpo salen a buscar lo que se acerca,
  // los de distancia pegan solo a lo que tienen a tiro.
  radioGuardia(u) {
    return u.alcance < 2 ? 2.6 : u.alcance + u.r;
  }

  // Un punto adonde puede llegar una tropa de tierra: si cae en el agua, se corre a la orilla o al puente
  puntoPisable(u, x, y) {
    x = clamp(x, u.r * 0.6, W - u.r * 0.6);
    y = clamp(y, u.r * 0.6, H - u.r * 0.6);
    if (u.aereo || u.cruzaRio || !(y > RIO_A && y < RIO_B)) return { x, y };
    const p = { x, y };
    this.salirDelRio(p);
    if (p.y === RIO_A) p.y -= 0.35;
    else if (p.y === RIO_B) p.y += 0.35;
    return p;
  }

  // El jugador manda a las tropas elegidas a (x, y). grupos: Set de grupos, o 'todas'.
  // Se mueven en formación (la forma del grupo, apretada) y en el camino no pelean.
  // Si el punto cae sobre un enemigo (tropa, edificio o torre), la orden es atacarlo: van hasta tenerlo a tiro y le pegan.
  enemigoEn(team, x, y) {
    let mejor = null, md = Infinity;
    for (const e of this.ents) {
      if (!e.viva || e.team === team) continue;
      const dy = e.aereo ? Math.min(Math.abs(e.y - y), Math.abs(e.y - 1.3 - y)) : Math.abs(e.y - y);
      const d = Math.hypot(e.x - x, dy) - (e.clase === 'torre' ? e.medio : e.r);
      const lim = e.clase === 'torre' ? 0.2 : 0.75;
      if (d < lim && d < md) { md = d; mejor = e; }
    }
    return mejor;
  }

  ordenar(team, grupos, x, y) {
    const us = this.tropasMando(team, grupos);
    if (!us.length) return 0;
    const blanco = this.enemigoEn(team, x, y);
    let atacan = 0;
    for (const u of us) {
      if (!blanco || !this.puedeAtacar(u, blanco)) continue;
      u.foco = blanco; u.destino = null; u.obj = null; u.tBusca = 0;
      u.corre = this.t + 1;
      atacan++;
    }
    let cx = 0, cy = 0;
    for (const u of us) { cx += u.x; cy += u.y; }
    cx /= us.length; cy /= us.length;
    const maxR = 0.45 + 0.3 * Math.sqrt(us.length);
    let lejos = 0;
    for (const u of us) lejos = Math.max(lejos, Math.hypot(u.x - cx, u.y - cy));
    const k = lejos > maxR ? maxR / lejos : 1;
    for (const u of us) {
      if (u.foco === blanco && blanco) continue;
      u.foco = null;
      u.destino = this.puntoPisable(u, x + (u.x - cx) * k, y + (u.y - cy) * k);
      u.obj = null;
      u.corre = this.t + 1; // un segundo corriendo sin pelear: sirve para sacarla de una pelea
      if (u.estado === 'ataque') u.estado = 'mover';
      u.mChequeo = 0.6; u.mx = u.x; u.my = u.y;
    }
    this.ev('orden', { team, x, y, n: us.length, ataque: atacan > 0 });
    return us.length;
  }

  // Las tropas elegidas dejan de obedecer y van solas a la torre, como en una batalla común
  soltar(team, grupos) {
    const us = this.tropasMando(team, grupos);
    for (const u of us) { u.mando = false; u.destino = null; u.foco = null; u.obj = null; }
    return us.length;
  }

  tropasMando(team, grupos) {
    return this.ents.filter((u) => u.viva && u.mando && u.team === team && (grupos === 'todas' || grupos.has(u.grupo)));
  }

  // Pega a lo que tenga a tiro sin moverse. Prefiere a "pref" (el que le marcaste) si lo alcanza;
  // con libre = false solo puede pegarle a ese (recién mandada: corre sin pelear).
  pegarATiro(u, dt, f, pref, libre) {
    const aTiro = (e, m) => {
      const d = Math.hypot(e.x - u.x, e.y - u.y) - u.r - e.r;
      return d <= u.alcance + m && !(u.alcanceMin && d < u.alcanceMin);
    };
    const margen = u.estado === 'ataque' ? 0.3 : 0;
    if (pref && aTiro(pref, margen)) { u.obj = pref; return this.pegar(u, pref, dt, f); }
    if (!libre) return false;
    let o = u.obj;
    if (o && (!this.puedeAtacar(u, o) || !aTiro(o, margen))) o = u.obj = null;
    if (!o) {
      u.tBusca -= dt;
      if (u.tBusca > 0) return false;
      u.tBusca = 0.2;
      let md = Infinity;
      for (const e of this.ents) {
        if (!this.puedeAtacar(u, e) || !aTiro(e, 0)) continue;
        const d = Math.hypot(e.x - u.x, e.y - u.y);
        if (d < md) { md = d; o = e; }
      }
      u.obj = o;
      if (!o) return false;
    }
    return this.pegar(u, o, dt, f);
  }

  combateMando(u, dt) {
    const f = this.factorVel(u);
    this.pasarEfecto(u, dt);
    const libre = this.t >= (u.corre || 0);
    // 0) le marcaste a quién atacar: lo sigue hasta tenerlo a tiro y le pega hasta que caiga
    //    (en el camino pega a lo que tenga a tiro, como siempre)
    if (u.foco) {
      const muyCerca = u.alcanceMin && Math.hypot(u.foco.x - u.x, u.foco.y - u.y) - u.r - u.foco.r < u.alcanceMin;
      if (this.puedeAtacar(u, u.foco) && !muyCerca) {
        if (this.pegarATiro(u, dt, f, u.foco, libre)) return;
        u.estado = 'mover';
        u.obj = null;
        this.moverHacia(u, u.foco, dt, f);
        return;
      }
      u.foco = null;
      u.ancla = { x: u.x, y: u.y };
      u.obj = null;
      u.estado = 'quieto';
      u.tBusca = 0;
    }
    // 1) yendo adonde lo mandaste: si algo le queda a tiro, frena y le pega; después sigue
    if (u.destino) {
      if (libre && this.pegarATiro(u, dt, f, null, true)) { u.mChequeo = 0.5; u.mx = u.x; u.my = u.y; return; }
      const d = Math.hypot(u.destino.x - u.x, u.destino.y - u.y);
      let llego = d < 0.22;
      // si algo lo tapa (una torre, un edificio, otras tropas) y no avanza, se planta donde está
      u.mChequeo -= dt;
      if (!llego && u.mChequeo <= 0) {
        u.mChequeo = 0.5;
        if (f > 0 && Math.hypot(u.x - u.mx, u.y - u.my) < u.vel * f * 0.5 * 0.15) llego = true;
        u.mx = u.x; u.my = u.y;
      }
      if (!llego) {
        u.estado = 'mover';
        u.obj = null;
        this.moverHacia(u, u.destino, dt, f);
        return;
      }
      u.ancla = { x: u.x, y: u.y };
      u.destino = null;
      u.estado = 'quieto';
      u.tBusca = 0;
    }
    // 2) de guardia: pega a lo que tenga a tiro; los de cuerpo a cuerpo persiguen un poco y vuelven
    const R = this.radioGuardia(u);
    const a = u.ancla;
    let o = u.obj;
    if (o && (!this.puedeAtacar(u, o) || Math.hypot(o.x - a.x, o.y - a.y) - o.r > R + 1)) o = u.obj = null;
    u.tBusca -= dt;
    if (u.estado !== 'ataque' && u.tBusca <= 0) {
      u.tBusca = 0.2;
      let mejor = null, md = Infinity;
      for (const e of this.ents) {
        if (!this.puedeAtacar(u, e)) continue;
        const d = Math.hypot(e.x - u.x, e.y - u.y) - u.r - e.r;
        if (u.alcanceMin && d < u.alcanceMin) continue;
        if (d > u.alcance && Math.hypot(e.x - a.x, e.y - a.y) - e.r > R) continue;
        if (d < md) { md = d; mejor = e; }
      }
      u.obj = o = mejor;
    }
    if (o && u.alcanceMin && Math.hypot(o.x - u.x, o.y - u.y) - u.r - o.r < u.alcanceMin) o = u.obj = null;
    if (o) {
      if (this.pegar(u, o, dt, f)) return;
      if (u.alcance < 2) { u.estado = 'mover'; this.moverHacia(u, o, dt, f); return; }
      u.obj = null;
    }
    // sin nadie a tiro: vuelve a su puesto si lo empujaron o persiguió a alguien
    if (Math.hypot(a.x - u.x, a.y - u.y) > 0.35) { u.estado = 'mover'; this.moverHacia(u, a, dt, f); return; }
    u.estado = 'quieto';
  }

  // ---------------------------------------------------------------- modo Primera persona

  // El jugador pasa a manejar esta tropa (o la torre del rey). La entrada se escribe en u.ctrl:
  // mx, my: hacia dónde camina (en la arena) · ang, pitch: adónde mira · dist: a qué distancia apunta en el piso
  // hk: cuánto se fortalece (el campeón de la compu puede venir más flojo o más duro)
  poseer(u, hk = HEROE) {
    u.ctrl = { mx: 0, my: 0, ang: u.mira, pitch: 0, ojo: 1.2, dist: 5, fuego: false, esquivando: 0, tEsq: 0, ex: 0, ey: 0, sinDano: 9, sinFuego: 9, cabeza: false, imp: null, torb: null, raf: null };
    u.espListo = Math.max(u.espListo ?? 0, this.t + 1.2, this.espLibre[u.team]);
    u.obj = null; u.estado = 'quieto'; u.recorrido = 0; u.cargando = false;
    if (u.clase !== 'tropa') return u;
    if (u.mando) { u.mando = false; u.destino = null; u.foco = null; }
    u.tAtk = u.cadencia;
    if (!u.clon) { u.hk = hk; u.hp *= hk.vida; u.hpMax *= hk.vida; u.dano *= hk.dano; u.heroe = true; }
    return u;
  }

  // Deja de manejarla: vuelve a pelear sola, como una tropa común (y su banda también)
  liberar(u) {
    if (!u || !u.ctrl) return;
    u.ctrl = null; u.alto = 0;
    if (u.humoHasta) { u.humoHasta = 0; u.golpeX = 0; u.oculto = false; }
    u.estado = 'quieto'; u.tAtk = 0; u.tBusca = 0; u.obj = null; u.recorrido = 0; u.cargando = false;
    if (u.heroe) { u.hp /= u.hk.vida; u.hpMax /= u.hk.vida; u.dano /= u.hk.dano; u.heroe = false; u.hk = null; }
    if (u.banda) for (const e of this.ents) if (e.banda === u.banda && e.mando) { e.mando = false; e.foco = null; e.destino = null; e.obj = null; }
  }

  velControl(u) { return Math.min(5.2, 1.3 + u.vel * 0.75) * velHeroe(this, u); }

  alcanceControl(u) {
    if (u.clase === 'torre') return HEROE.alcanceTorre;
    return u.alcance + (u.alcance < 2 ? 0.55 : 0.7);
  }

  // Los que salieron con la misma carta (o se bajaron del patrullero) lo siguen y pelean con él
  seguirHeroe(team) {
    const h = this.ents.find((e) => e.ctrl && e.viva && e.team === team);
    if (!h || !h.banda) return;
    const dx = Math.cos(h.ctrl.ang), dy = Math.sin(h.ctrl.ang);
    let i = 0;
    for (const e of this.ents) {
      if (!e.viva || e === h || e.banda !== h.banda || e.clase !== 'tropa') continue;
      if (!e.mando) this.aGuardia(e, h.banda);
      // a los costados y un poco adelante, para que se los vea
      const lado = (i % 2 ? 1 : -1) * (1.35 + Math.floor(i / 2) * 0.6), frente = 1.3 - Math.floor(i / 2) * 1.1;
      const p = this.puntoPisable(e, h.x + dx * frente - dy * lado, h.y + dy * frente + dx * lado);
      e.ancla.x = p.x; e.ancla.y = p.y;
      if (e.foco && Math.hypot(e.foco.x - h.x, e.foco.y - h.y) > 5.5) e.foco = null;
      i++;
    }
  }

  // El enemigo que está en la mira y a tiro. Perdona bastante: en el teléfono no se apunta fino.
  blancoMira(u, alc = this.alcanceControl(u)) {
    const c = u.ctrl;
    const cerca = alc < 2;
    let mejor = null, mp = Infinity;
    for (const e of this.ents) {
      if (!this.puedeAtacar(u, e)) continue;
      const dx = e.x - u.x, dy = e.y - u.y, D = Math.hypot(dx, dy) || 0.01;
      const d = D - u.r - e.r;
      if (d > alc) continue;
      let da = Math.atan2(dy, dx) - c.ang;
      da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da)));
      const tol = Math.atan2(e.r * 1.1 + 0.2, Math.max(0.3, D)) + (cerca ? 0.6 : 0.07);
      if (da > tol) continue;
      let p = da + Math.max(0, d) * 0.05;
      if (e.clase !== 'torre') {
        const alto = e.aereo ? (e.alturaVuelo || 1.1) + 0.4 : 0.6;
        p += Math.abs(c.pitch - Math.atan2(alto - c.ojo, Math.max(0.6, D))) * 0.45;
      }
      if (p < mp) { mp = p; mejor = e; }
    }
    return mejor;
  }

  // Caminar, esquivar y cargar del que se maneja a mano. En el online también lo corre el invitado, para no esperar a la red.
  moverControl(u, dt, f) {
    const c = u.ctrl;
    if (c.imp) { pasoImpulso(this, u, dt); return; } // va por el aire o embistiendo
    u.dirX = Math.cos(c.ang); u.dirY = Math.sin(c.ang);
    let mx = c.mx, my = c.my, vel = this.velControl(u);
    const L = Math.hypot(mx, my);
    if (L > 1) { mx /= L; my /= L; }
    if (c.esquivando > 0) { c.esquivando -= dt; mx = c.ex; my = c.ey; vel = HEROE.velEsq; }
    else {
      if (u.embestida) {
        // al galope: hay que correr derecho un rato, sin pegar
        if (L > 0.7 && f > 0 && mx * u.dirX + my * u.dirY > 0.6) {
          u.recorrido += vel * f * dt;
          if (!u.cargando && u.recorrido >= u.embestida.dist * 1.6) { u.cargando = true; this.ev('carga', { team: u.team, x: u.x, y: u.y, carta: u.carta }); }
        } else { u.recorrido = 0; u.cargando = false; }
        if (u.cargando) vel = u.embestida.vel * 1.7;
      }
      if (c.fuego && u.alcance < 2 && !u.cargando) vel *= 0.85;
    }
    const paso = vel * f * dt;
    u.x += mx * paso; u.y += my * paso;
    if (c.remoto && f > 0) {
      // lo maneja el amigo desde su celular: él ya sabe dónde está, acá se lo sigue sin saltos (y sin dejarlo volar)
      const ex = c.rx - u.x, ey = c.ry - u.y, D = Math.hypot(ex, ey), max = (vel * 0.9 + 1) * dt;
      if (D > 0.001) { const k = D > 5 ? 0 : Math.min(D * Math.min(1, dt * 9), max) / D; u.x += ex * k; u.y += ey * k; }
    }
    u.anda += Math.min(1, L) * paso * 3.2;
    u.estado = L > 0.1 && f > 0 ? 'mover' : 'quieto';
    if (f > 0 && !c.remoto) pisarCama(this, u);
    if (c.sinDano > HEROE.sinDano && u.hp < u.hpMax && !u.clon) u.hp = Math.min(u.hpMax, u.hp + u.hpMax * HEROE.regen * dt);
  }

  combateControl(u, dt) {
    const c = u.ctrl, torre = u.clase === 'torre';
    const f = this.factorVel(u);
    this.pasarEfecto(u, dt);
    c.tEsq = Math.max(0, c.tEsq - dt);
    c.sinDano += dt;
    c.sinFuego = c.fuego ? 0 : c.sinFuego + dt;
    // la torre sigue disparando sola si está despierta y no la estás usando
    if (torre && u.activa && c.sinFuego > 1.2) { this.combate(u, dt, false); return; }
    u.mira = c.ang;
    if (!torre) this.moverControl(u, dt, f);
    const ocupado = pasoEspecial(this, u);
    if (!(u.dano > 0) || ocupado) return;
    const cad = u.cadencia * HEROE.cadencia * cadHeroe(this, u);
    u.tAtk = Math.min(cad, u.tAtk + dt * f);
    if (c.remoto) {
      // cada golpe del amigo llega contado; si se adelanta un poco (la red no es pareja) se guarda hasta que le toque
      if (c.golpes > 0 && c.sinGolpe > 0.5) c.golpes = 0;
      c.sinGolpe += dt;
      if (!c.golpes || u.tAtk < cad * 0.8 || f <= 0) return;
      c.golpes = 0;
    } else if (!c.fuego || u.tAtk < cad || f <= 0 || c.esquivando > 0) return;
    const alc = this.alcanceControl(u);
    const o = c.remoto ? this.blancoAmigo(u, alc) : this.blancoMira(u, alc);
    if (u.kamikaze && !o) return; // la mula guarda la explosión para cuando tenga a quién
    u.tAtk = 0;
    if (o) {
      const g = golpeHeroe(this, u, o), dano = u.dano, sig = this.sigId;
      this.porHeroe = u.proyectil ? 0 : 1 + u.team; this.subGolpe = u.proyectil ? '' : g.sub;
      u.dano *= g.k;
      this.atacar(u, o);
      u.dano = dano;
      this.porHeroe = 0; this.subGolpe = '';
      if (g.sub && u.proyectil) for (const p of this.proys) if (p.id >= sig && p.de === u.id) p.sub = g.sub;
      if (u.banda) for (const e of this.ents) if (e.mando && e.banda === u.banda && this.puedeAtacar(e, o)) e.foco = o;
      return;
    }
    u.ultimoGolpe = this.t;
    if (u.oculto) { u.oculto = false; u.humoHasta = 0; }
    if (u.proyectil) {
      // tiro libre: sale derecho y le pega a lo primero que cruza
      const d = clamp(c.dist, 0.6, alc + u.r);
      const tx = clamp(u.x + Math.cos(c.ang) * d, 0, W), ty = clamp(u.y + Math.sin(c.ang) * d, 0, H);
      this.proys.push({
        id: this.sigId++, de: u.id, team: u.team, x: u.x, y: u.y, x0: u.x, y0: u.y, z0: torre ? u.altura : 0.6, obj: null, tx, ty,
        vel: u.proyectil.vel, visual: u.proyectil.visual, dano: u.dano * golpeHeroe(this, u, null).k, area: u.area || 0, aturde: u.aturde, veneno: u.veneno, factorTorre: u.factorTorre ?? 1,
        objetivos: u.objetivos, lento: u.lento, aereoObj: false, fin: false, libre: true, heroe: true, autor: u,
        total: Math.max(0.5, Math.hypot(tx - u.x, ty - u.y)),
      });
      this.ev('disparo', { team: u.team, x: u.x, y: u.y, visual: u.proyectil.visual, clase: u.clase, heroe: true });
    } else this.ev('aire', { team: u.team, x: u.x, y: u.y, carta: u.carta, heroe: true });
  }

  // El amigo le apuntó a uno en su pantalla (que va un pelito atrasada): si está más o menos a tiro, vale
  blancoAmigo(u, alc) {
    const o = u.ctrl.blanco ? this.ents.find((e) => e.id === u.ctrl.blanco) : null;
    if (o && this.puedeAtacar(u, o) && Math.hypot(o.x - u.x, o.y - u.y) - u.r - o.r < alc + 0.9) return o;
    return this.blancoMira(u, alc);
  }

  chocarLibre(p) {
    for (const e of this.ents) {
      if (!e.viva || e.team === p.team || (e.aereo && p.objetivos !== 'ambos')) continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) < e.r + 0.25) { p.obj = e; p.aereoObj = e.aereo; return; }
    }
  }

  // Salto corto hacia donde camina (o para atrás si está quieto): no recibe daño mientras dura
  esquivar1p(u) {
    const c = u && u.ctrl;
    if (!c || u.clase !== 'tropa' || c.tEsq > 0 || c.imp || u.desplegando > 0 || (u.lentoT > 0 && u.lentoF === 0)) return false;
    let x = c.mx, y = c.my;
    const L = Math.hypot(x, y);
    if (L < 0.2) { x = -Math.cos(c.ang); y = -Math.sin(c.ang); } else { x /= L; y /= L; }
    c.ex = x; c.ey = y; c.esquivando = HEROE.durEsq; c.tEsq = HEROE.esperaEsq;
    this.ev('esquiva', { team: u.team, x: u.x, y: u.y });
    alEsquivar(this, u);
    return true;
  }

  // Dónde cae de verdad una carta tirada mirando a (x, y): el lugar permitido más cercano
  lugarCarta(team, id, x, y) {
    [x, y] = this.ajustarCasilla(clamp(x, 0, W - 0.01), clamp(y, 0, H - 0.01));
    if (this.zonaValida(team, id, x, y)) return { x, y, movida: false };
    let mejor = null, md = Infinity;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const d = Math.hypot(i + 0.5 - x, j + 0.5 - y);
      if (d < md && this.zonaValida(team, id, i + 0.5, j + 0.5)) { md = d; mejor = { x: i + 0.5, y: j + 0.5, movida: true }; }
    }
    return mejor;
  }

  moverHacia(u, o, dt, f) {
    const [gx, gy] = this.ruta(u, o.x, o.y);
    let dx = gx - u.x, dy = gy - u.y;
    const L = Math.hypot(dx, dy);
    if (L < 0.01) return;
    dx /= L; dy /= L;
    if (!u.aereo) {
      [dx, dy] = this.esquivar(u, dx, dy, o);
      [dx, dy] = this.rodear(u, dx, dy, dt, f);
    }
    let vel = u.vel;
    if (u.embestida && f > 0) {
      if (u.cargando) vel = u.embestida.vel;
      else {
        u.recorrido += u.vel * f * dt;
        if (u.recorrido >= u.embestida.dist) {
          u.cargando = true;
          this.ev('carga', { team: u.team, x: u.x, y: u.y, carta: u.carta });
        }
      }
    }
    const paso = vel * f * dt;
    u.x += dx * paso;
    u.y += dy * paso;
    u.dirX = dx; u.dirY = dy;
    u.anda += paso * 3.2;
  }

  mejorPuente(x, gx) {
    let mejor = PUENTES[0], mc = Infinity;
    for (const b of PUENTES) {
      const c = Math.abs(x - b.x) + Math.abs(gx - b.x);
      if (c < mc) { mc = c; mejor = b; }
    }
    return mejor;
  }

  // Punto intermedio para llegar a (gx, gy): las tropas de tierra cruzan el río por los puentes
  ruta(u, gx, gy) {
    if (u.aereo || u.cruzaRio) return [gx, gy];
    const ladoG = gy < MEDIO ? 0 : 1;
    const enRio = u.y > RIO_A - 0.05 && u.y < RIO_B + 0.05;
    if (enRio) {
      const b = this.mejorPuente(u.x, u.x);
      const lim = b.w / 2 - 0.35;
      return [clamp(u.x, b.x - lim, b.x + lim), ladoG === 0 ? RIO_A - 0.6 : RIO_B + 0.6];
    }
    const ladoU = u.y < MEDIO ? 0 : 1;
    if (ladoU === ladoG) return [gx, gy];
    const b = this.mejorPuente(u.x, gx);
    const lim = b.w / 2 - 0.35;
    const entradaY = ladoU === 0 ? RIO_A - 0.5 : RIO_B + 0.5;
    if (Math.abs(u.x - b.x) <= lim && Math.abs(u.y - entradaY) < 0.8) {
      return [clamp(u.x, b.x - lim, b.x + lim), ladoG === 0 ? RIO_A - 0.6 : RIO_B + 0.6];
    }
    return [clamp(u.x, b.x - lim, b.x + lim) * 0.3 + b.x * 0.7, entradaY];
  }

  // Si una tropa de tierra lleva un rato sin avanzar (encerrada entre una torre y un edificio, por ejemplo),
  // sale un momento de costado hacia el centro de la arena; si vuelve a trabarse, prueba para el otro lado.
  rodear(u, dx, dy, dt, f) {
    if (this.t - (u.ultMover ?? -9) > 0.1) { u.ux = u.x; u.uy = u.y; u.chequeo = 0.5; u.atasco = 0; }
    u.ultMover = this.t;
    u.chequeo -= dt;
    if (u.chequeo <= 0) {
      u.chequeo = 0.5;
      const avance = Math.hypot(u.x - u.ux, u.y - u.uy);
      u.atasco = f > 0 && avance < u.vel * f * 0.5 * 0.25 ? u.atasco + 1 : 0;
      u.ux = u.x; u.uy = u.y;
      if (u.atasco >= 2 && !(u.rodeo > 0)) {
        u.rodeos = (u.rodeos || 0) + 1;
        const haciaCentro = W / 2 - u.x >= 0 ? 1 : -1;
        u.rodeoLado = u.rodeos % 2 ? haciaCentro : -haciaCentro;
        u.rodeo = 1.1;
        u.atasco = 0;
      }
    }
    if (!(u.rodeo > 0)) return [dx, dy];
    u.rodeo -= dt;
    // de las dos perpendiculares, la que va para el lado elegido
    let px = -dy, py = dx;
    if (Math.sign(px || 1) !== u.rodeoLado) { px = -px; py = -py; }
    // y alejarse de las torres y edificios que la encierran
    let ax = 0, ay = 0;
    for (const e of this.ents) {
      if (!e.viva || (e.clase !== 'torre' && e.clase !== 'edificio')) continue;
      const wx = u.x - e.x, wy = u.y - e.y;
      const d = Math.hypot(wx, wy) || 1;
      if (d > e.r + u.r + 1.2) continue;
      ax += wx / d; ay += wy / d;
    }
    const nx = dx * 0.2 + px * 0.6 + ax * 1.2, ny = dy * 0.2 + py * 0.6 + ay * 1.2;
    const L = Math.hypot(nx, ny) || 1;
    return [nx / L, ny / L];
  }

  // Desvía el rumbo para rodear torres y edificios que no son su objetivo
  esquivar(u, dx, dy, obj) {
    for (const e of this.ents) {
      if (!e.viva || e === obj || (e.clase !== 'torre' && e.clase !== 'edificio')) continue;
      const wx = e.x - u.x, wy = e.y - u.y;
      const t = wx * dx + wy * dy;
      if (t <= 0 || t > 3) continue;
      const cx = u.x + dx * t - e.x, cy = u.y + dy * t - e.y;
      const cd = Math.hypot(cx, cy);
      const R = e.r + u.r + 0.2;
      if (cd >= R) continue;
      let nx, ny;
      if (cd < 1e-3) {
        const s = u.x < e.x ? -1 : 1;
        nx = s; ny = 0;
      } else { nx = cx / cd; ny = cy / cd; }
      const k = ((R - cd) / R) * 1.6;
      dx += nx * k; dy += ny * k;
      const L = Math.hypot(dx, dy) || 1;
      dx /= L; dy /= L;
    }
    return [dx, dy];
  }

  colisiones() {
    const tropas = [];
    const fijos = [];
    for (const e of this.ents) {
      if (!e.viva) continue;
      if (e.clase === 'tropa') tropas.push(e);
      else fijos.push(e);
    }
    const n = tropas.length;
    for (let i = 0; i < n; i++) {
      const a = tropas[i];
      for (let j = i + 1; j < n; j++) {
        const b = tropas[j];
        if (a.aereo !== b.aereo) continue;
        if (a.team !== b.team && a.objetivos === 'edificios' && b.objetivos === 'edificios') continue;
        let dx = b.x - a.x, dy = b.y - a.y;
        const R = (a.r + b.r) * 0.92;
        if (Math.abs(dx) > R || Math.abs(dy) > R) continue;
        let d = Math.hypot(dx, dy);
        if (d >= R) continue;
        if (d < 1e-4) { dx = (this.rng() - 0.5) * 0.01; dy = 0.005; d = Math.hypot(dx, dy); }
        const sol = (R - d) * 0.5;
        const ma = a.masa * (a.estado === 'ataque' ? 3 : 1);
        const mb = b.masa * (b.estado === 'ataque' ? 3 : 1);
        const ka = mb / (ma + mb), kb = ma / (ma + mb);
        const nx = dx / d, ny = dy / d;
        a.x -= nx * sol * ka * 2; a.y -= ny * sol * ka * 2;
        b.x += nx * sol * kb * 2; b.y += ny * sol * kb * 2;
      }
    }
    for (const a of tropas) this.chocarFijos(a, fijos);
  }

  // Que no se meta en torres, edificios, el río ni afuera del mapa
  chocarFijos(a, fijos) {
    if (!a.aereo) {
      for (const f of fijos) {
        const dx = a.x - f.x, dy = a.y - f.y;
        const R = a.r + f.r;
        if (Math.abs(dx) > R || Math.abs(dy) > R) continue;
        const d = Math.hypot(dx, dy);
        if (d >= R) continue;
        if (d < 1e-4) { a.x += 0.01; continue; }
        a.x = f.x + (dx / d) * R;
        a.y = f.y + (dy / d) * R;
      }
      if (!a.cruzaRio && !(a.ctrl && a.ctrl.imp)) this.salirDelRio(a);
    }
    a.x = clamp(a.x, a.r * 0.6, W - a.r * 0.6);
    a.y = clamp(a.y, a.r * 0.6, H - a.r * 0.6);
  }

  salirDelRio(u) {
    if (!(u.y > RIO_A && u.y < RIO_B)) return;
    const b = this.mejorPuente(u.x, u.x);
    const lim = b.w / 2;
    if (Math.abs(u.x - b.x) <= lim) return;
    const dA = u.y - RIO_A, dB = RIO_B - u.y, dL = Math.abs(u.x - b.x) - lim;
    const m = Math.min(dA, dB, dL);
    if (m === dL) u.x = b.x + Math.sign(u.x - b.x) * lim;
    else if (m === dA) u.y = RIO_A;
    else u.y = RIO_B;
  }

  // ---------------------------------------------------------------- daño

  atacar(u, o) {
    if (u.humoHasta) { u.humoHasta = 0; u.oculto = false; }
    u.ultimoGolpe = this.t;
    let dano = u.dano;
    if (u.kamikaze) {
      // la mula explota contra el edificio y se termina
      this.areaDano(u.team, u.x, u.y, u.kamikaze.area + u.r, dano, 'tierra', { factorTorre: 1 });
      this.ev('explosion', { x: u.x, y: u.y, area: u.kamikaze.area, sub: 'polvora', team: u.team });
      u.hp = 0;
      return;
    }
    if (u.quema) {
      // el fogón quema todo lo que tiene alrededor
      this.areaDano(u.team, u.x, u.y, u.alcance + u.r, dano, u.objetivos, { factorTorre: 1 });
      this.ev('llamarada', { team: u.team, x: u.x, y: u.y, area: u.alcance + u.r });
      return;
    }
    if (u.cargando) {
      dano *= u.embestida.mult;
      u.cargando = false;
      this.ev('lanzazo', { team: u.team, x: o.x, y: o.y, carta: u.carta });
    }
    if (u.embestida) u.recorrido = 0;
    if (u.proyectil) {
      const z = u.clase === 'torre' ? u.altura : u.aereo ? u.alturaVuelo : 0.6;
      this.proys.push({
        id: this.sigId++, de: u.id, team: u.team, x: u.x, y: u.y, x0: u.x, y0: u.y, z0: z, obj: u.proyectil.fijo ? null : o, tx: o.x, ty: o.y,
        vel: u.proyectil.vel, visual: u.proyectil.visual, dano, area: u.area, aturde: u.aturde, veneno: u.veneno, factorTorre: u.factorTorre, heroe: !!u.ctrl,
        objetivos: u.objetivos, lento: u.lento, aereoObj: o.aereo, fin: false,
        total: Math.max(0.5, Math.hypot(o.x - u.x, o.y - u.y)), autor: u,
      });
      this.ev('disparo', { team: u.team, x: u.x, y: u.y, visual: u.proyectil.visual, clase: u.clase, heroe: !!u.ctrl });
    } else if (u.cadena) {
      // rayo que salta de enemigo en enemigo
      const pts = [[u.x, u.y], [o.x, o.y]];
      const tocados = new Set([o]);
      this.danar(o, dano * (o.clase === 'torre' ? u.factorTorre : 1), u.team);
      let ult = o;
      for (let i = 0; i < u.cadena.n; i++) {
        let sig = null, md = u.cadena.dist;
        for (const e of this.ents) {
          if (tocados.has(e) || !this.puedeAtacar(u, e)) continue;
          const d = Math.hypot(e.x - ult.x, e.y - ult.y) - e.r;
          if (d < md) { md = d; sig = e; }
        }
        if (!sig) break;
        tocados.add(sig);
        this.danar(sig, dano * (sig.clase === 'torre' ? u.factorTorre : 1), u.team);
        pts.push([sig.x, sig.y]);
        ult = sig;
      }
      this.ev('cadena', { team: u.team, x: u.x, y: u.y, pts, aereo: o.aereo });
    } else {
      if (u.area) this.areaDano(u.team, o.x, o.y, u.area, dano, u.objetivos === 'ambos' ? 'ambos' : 'tierra', { factorTorre: u.factorTorre });
      else this.danar(o, dano * (o.clase === 'torre' ? u.factorTorre : 1), u.team);
      if (u.veneno && o.viva) this.envenenar(o, u.veneno);
      this.ev('golpe', { team: u.team, x: o.x, y: o.y, carta: u.carta, aereo: o.aereo, ox: u.x, oy: u.y, area: u.area || 0, a: o.id, heroe: !!u.ctrl });
    }
  }

  envenenar(e, v) {
    e.venT = Math.max(e.venT, v.dur);
    e.venD = Math.max(e.venT > v.dur ? e.venD : 0, v.dps);
  }

  danar(v, cant, deTeam, sinFlash = false) {
    if (!v.viva) return;
    if (v.ctrl) {
      if (v.ctrl.esquivando > 0) return; // esquivando no lo toca nada
      if (v.ctrl.imp) { if (v.ctrl.imp.tipo !== 'cama') return; cant *= 0.4; } // saltando o embistiendo, tampoco
      v.ctrl.sinDano = 0;
    }
    if (v.escudo > 0) {
      const a = Math.min(v.escudo, cant);
      v.escudo -= a; cant -= a;
      if (v.escudo <= 0) { v.escudo = 0; this.ev('escudoRoto', { team: v.team, x: v.x, y: v.y }); }
    }
    if (v.clon && cant > 0) cant = v.hp;
    v.hp -= cant;
    if (!sinFlash) v.flash = 0.12;
    if (this.porHeroe) {
      const mata = v.hp <= 0 && !v.caido;
      this.ev('acierto', { team: this.porHeroe - 1, id: v.id, cant, mata, clase: v.clase, carta: v.carta, ...(this.subGolpe ? { sub: this.subGolpe } : null), ...(v.ctrl ? { rival: 1 } : null) });
      if (mata) { v.caido = true; if (v.clase !== 'torre' && this.primera[this.porHeroe - 1]) sumarBaja(this, this.porHeroe - 1, v); }
    }
    if (v.clase === 'torre') {
      this.stats[1 - v.team].danoTorres += Math.min(cant, Math.max(0, v.hp + cant));
      if (v.tipoTorre === 'rey' && !v.activa) this.activarRey(v.team);
    }
  }

  activarRey(team) {
    const rey = this.torre(team, 'centro');
    if (rey && rey.viva && !rey.activa) {
      rey.activa = true;
      this.ev('reyActivo', { team, x: rey.x, y: rey.y });
    }
  }

  areaDano(team, x, y, area, dano, objetivos, { factorTorre = 1, factorEdificio = 1, lento = null, empuje = 0, aturde = 0, congela = 0, veneno = null } = {}) {
    for (const e of this.ents) {
      if (!e.viva || e.team === team) continue;
      if (objetivos === 'tierra' && e.aereo) continue;
      if (objetivos === 'edificios' && e.clase === 'tropa') continue;
      const dd = Math.hypot(e.x - x, e.y - y);
      if (dd - e.r > area) continue;
      if (dano) this.danar(e, dano * (e.clase === 'torre' ? factorTorre : e.clase === 'edificio' ? factorEdificio : 1), team);
      if (veneno && e.viva) this.envenenar(e, veneno);
      if (lento && e.clase !== 'torre') this.aplicarEfecto(e, lento.factor, lento.dur, 'lento');
      if (congela) this.aplicarEfecto(e, 0, congela, 'helada');
      else if (aturde) this.aplicarEfecto(e, 0, aturde, 'aturde');
      if (empuje && e.clase === 'tropa') {
        const k = (empuje * (1 - Math.min(1, dd / (area + 0.5)) * 0.5)) / Math.sqrt(Math.max(1, e.masa / 4));
        const L = dd || 1;
        e.x += ((e.x - x) / L) * k;
        e.y += ((e.y - y) / L) * k;
      }
    }
  }

  actProyectiles(dt) {
    for (const p of this.proys) {
      if (p.libre && !p.obj) this.chocarLibre(p);
      if (p.obj && p.obj.viva) { p.tx = p.obj.x; p.ty = p.obj.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      const s = p.vel * dt;
      if (d <= s + 0.05) {
        p.x = p.tx; p.y = p.ty; p.fin = true;
        this.porHeroe = p.heroe || p.esp ? 1 + p.team : 0;
        if (p.obj && p.obj.viva && this.atajar(p.obj, p)) { this.porHeroe = 0; continue; }
        this.subGolpe = p.sub || '';
        this.autor = p.autor || null; // el modo Caos necesita saber quién tiró
        if (p.area > 0) {
          this.areaDano(p.team, p.tx, p.ty, p.area, p.dano, p.objetivos === 'ambos' ? 'ambos' : 'tierra', { lento: p.lento, aturde: p.aturde, veneno: p.veneno, factorTorre: p.factorTorre ?? 1 });
        } else if (p.obj && p.obj.viva) {
          const o = p.obj;
          this.danar(o, p.dano * (o.clase === 'torre' ? p.factorTorre ?? 1 : 1), p.team);
          if (p.lento && o.clase !== 'torre') this.aplicarEfecto(o, p.lento.factor, p.lento.dur, 'lento');
          if (p.aturde && o.viva) this.aplicarEfecto(o, 0, p.aturde, 'aturde');
          if (p.veneno && o.viva) this.envenenar(o, p.veneno);
        }
        this.porHeroe = 0; this.subGolpe = ''; this.autor = null;
        this.ev('impacto', { heroe: !!p.heroe, team: p.team, x: p.tx, y: p.ty, visual: p.visual, area: p.area, aereo: p.aereoObj, ...(p.gran ? { gran: 1 } : null) });
      } else {
        p.x += (dx / d) * s;
        p.y += (dy / d) * s;
      }
    }
    this.proys = this.proys.filter((p) => !p.fin);
  }

  actHechizos(dt) {
    for (const h of this.hechizos) {
      h.t += dt;
      if (h.tipo === 'meteorito') {
        if (h.t >= h.dur) {
          this.areaDano(h.team, h.x, h.y, h.s.area, h.s.dano, 'ambos', { factorTorre: FACTOR_TORRE, empuje: h.s.empuje });
          this.ev('explosion', { x: h.x, y: h.y, area: h.s.area, sub: 'meteorito', team: h.team });
          h.fin = true;
        }
      } else if (h.s.pulsos) {
        // chispas, sismo, nube de jejenes, granizo y viento zonda: varios golpes seguidos
        if (h.s.atrae && h.t >= h.s.demora) this.atraer(h, dt);
        while (h.pulso < h.s.pulsos && h.t >= h.s.demora + h.pulso * h.s.intervalo) {
          this.areaDano(h.team, h.x, h.y, h.s.area, h.s.dano, h.s.objetivos || 'ambos', {
            factorTorre: h.s.factorTorre ?? FACTOR_TORRE, factorEdificio: h.s.factorEdificio || 1, lento: h.s.lento,
          });
          this.ev(h.tipo === 'chispas' ? 'chispazo' : 'pulso', { sub: h.tipo, x: h.x, y: h.y, area: h.s.area, n: h.pulso, team: h.team });
          h.pulso++;
        }
        if (h.pulso >= h.s.pulsos && h.t >= (h.dur || 0)) h.fin = true;
      } else if (h.s.invoca) {
        // lluvia de sapos (de golpe) y salamanca (de a uno, durante un rato)
        const inv = h.s.invoca;
        const tot = h.dur ? Math.min(inv.cant, Math.floor(((h.t - h.s.demora) / h.dur) * inv.cant) + 1) : inv.cant;
        if (h.t >= h.s.demora) {
          while (h.creados < tot) {
            const i = h.creados++;
            const an = h.dur ? this.rng() * Math.PI * 2 : (i / inv.cant) * Math.PI * 2 + 0.6;
            const r = h.dur ? Math.sqrt(this.rng()) * h.s.area * 0.85 : h.s.area * 0.55;
            const x = clamp(h.x + Math.cos(an) * r, 0.4, W - 0.4), y = clamp(h.y + Math.sin(an) * r * 0.8, 0.4, H - 0.4);
            const u = this.crearUnidad(h.team, inv.carta, h.nivel, x, y, h.dur ? 0 : i * 0.05);
            u.quien = h.quien;
            if (!u.aereo && !u.cruzaRio) this.salirDelRio(u);
            if (this.mando[h.team]) this.aGuardia(u, h.id);
            if (h.dur) { u.desplegando = u.despliegueTotal = 0.5; this.ev('brota', { team: h.team, x, y }); }
          }
          if (h.creados >= inv.cant) h.fin = true;
        }
      } else if (h.tipo === 'yuyos' || h.tipo === 'poncho' || h.tipo === 'espejismo') {
        if (h.t >= 0.2) {
          const nuevos = [];
          for (const e of this.ents) {
            if (!e.viva || e.team !== h.team || e.clase === 'torre') continue;
            if (Math.hypot(e.x - h.x, e.y - h.y) - e.r > h.s.area) continue;
            if (h.tipo === 'yuyos') { if (!e.clon && e.clase === 'tropa') e.hp = Math.min(e.hpMax, e.hp + h.s.cura); }
            else if (e.clase !== 'tropa') continue;
            else if (h.tipo === 'poncho') { if (!e.clon) { e.escudo = Math.max(e.escudo, h.s.escudo); e.escudoMax = Math.max(e.escudo, e.escudoMax || 0); } }
            else if (!e.clon && !e.jefe) nuevos.push(e);
          }
          for (const e of nuevos) {
            const c = this.crearUnidad(e.team, e.carta, e.nivel, clamp(e.x + (e.x < h.x ? -0.6 : 0.6), 0.4, W - 0.4), e.y, 0);
            c.desplegando = c.despliegueTotal = 0.35;
            c.hp = c.hpMax = 1; c.clon = true; c.quien = e.quien;
            c.alAparecer = null; c.muerteCrea = null; c.dmgMuerte = null; c.bajan = null; c.suelta = null; c.junta = null;
            if (e.tam !== 1) { c.tam = e.tam; c.r = e.r; }
            if (e.crece) c.dano = e.dano;
            if (!c.aereo && !c.cruzaRio) this.salirDelRio(c);
          }
          this.ev(h.tipo, { x: h.x, y: h.y, area: h.s.area, team: h.team });
          h.fin = true;
        }
      } else if (h.tipo === 'relampago') {
        if (h.t >= 0.12) {
          this.areaDano(h.team, h.x, h.y, h.s.area, h.s.dano, 'ambos', { factorTorre: FACTOR_TORRE, aturde: h.s.aturde });
          this.ev('rayo', { x: h.x, y: h.y, area: h.s.area, team: h.team });
          h.fin = true;
        }
      } else if (h.tipo === 'helada') {
        if (h.t >= 0.25) {
          this.areaDano(h.team, h.x, h.y, h.s.area, h.s.dano, 'ambos', { factorTorre: FACTOR_TORRE, congela: h.s.congela });
          this.ev('helada', { x: h.x, y: h.y, area: h.s.area, team: h.team });
          h.fin = true;
        }
      } else if (h.tipo === 'mate') {
        if (h.t >= 0.2) {
          for (const e of this.ents) {
            if (!e.viva || e.team !== h.team || e.clase === 'torre') continue;
            if (Math.hypot(e.x - h.x, e.y - h.y) - e.r > h.s.area) continue;
            this.aplicarEfecto(e, h.s.factor, h.s.dur, 'mate');
          }
          this.ev('mate', { x: h.x, y: h.y, area: h.s.area, team: h.team });
          h.fin = true;
        }
      } else if (h.tipo === 'fardo') {
        // rueda hacia el lado rival y aplasta lo que encuentra en el camino
        h.y += h.dir * h.s.velRueda * dt;
        const medio = h.s.ancho / 2;
        for (const e of this.ents) {
          if (!e.viva || e.team === h.team || e.aereo || h.golpeados.has(e.id)) continue;
          if (Math.abs(e.x - h.x) > medio + e.r * 0.5 || Math.abs(e.y - h.y) > 0.6 + e.r) continue;
          h.golpeados.add(e.id);
          this.danar(e, h.s.dano * (e.clase === 'torre' ? FACTOR_TORRE : 1), h.team);
          if (e.clase === 'tropa') {
            const k = h.s.empuje / Math.sqrt(Math.max(1, e.masa / 4));
            e.y = clamp(e.y + h.dir * k, 0.3, H - 0.3);
          }
          this.ev('aplasta', { x: e.x, y: e.y, team: h.team });
        }
        if (Math.abs(h.y - h.y0) >= h.s.recorrido || h.y < 0 || h.y > H) h.fin = true;
      }
    }
    this.hechizos = this.hechizos.filter((h) => !h.fin);
  }

  // Viento Zonda: arrastra a las tropas enemigas hacia el centro del remolino
  atraer(h, dt) {
    for (const e of this.ents) {
      if (!e.viva || e.team === h.team || e.clase !== 'tropa') continue;
      const dx = h.x - e.x, dy = h.y - e.y;
      const d = Math.hypot(dx, dy);
      if (d - e.r > h.s.area || d < 0.15) continue;
      const k = Math.min(d, (h.s.atrae * dt) / Math.sqrt(Math.max(1, e.masa / 6)));
      e.x += (dx / d) * k;
      e.y += (dy / d) * k;
      if (!e.aereo && !e.cruzaRio) this.salirDelRio(e);
    }
  }

  limpiarMuertos() {
    let alguna = false;
    const nacen = [];
    for (const e of this.ents) {
      if (!e.viva || e.hp > 0) continue;
      e.viva = false; e.hp = 0; alguna = true;
      if (e.clase === 'torre') {
        const rival = 1 - e.team;
        this.ev('torreCae', { team: e.team, torre: e.tipoTorre, x: e.x, y: e.y, lado: e.lado });
        if (e.tipoTorre === 'rey') {
          this.coronas[rival] = 3;
          this.ev('corona', { team: rival, total: 3 });
          this.terminar(rival, 'rey');
        } else {
          this.coronas[rival]++;
          this.ev('corona', { team: rival, total: this.coronas[rival] });
          this.activarRey(e.team);
        }
      } else {
        if (e.ctrl) { this.ev('cayoHeroe', { team: e.team, x: e.x, y: e.y, carta: e.carta, racha: Math.floor(this.rachas[e.team]) }); this.rachas[e.team] = 0; }
        this.ev('muerte', { id: e.id, team: e.team, x: e.x, y: e.y, carta: e.carta, aereo: e.aereo, r: e.r, clase: e.clase, mira: e.mira });
        if (e.dmgMuerte) {
          this.areaDano(e.team, e.x, e.y, e.dmgMuerte.area, e.dmgMuerte.dano, 'tierra');
          this.ev('explosion', { x: e.x, y: e.y, area: e.dmgMuerte.area, sub: e.dmgMuerte.visual || 'rocas', team: e.team });
        }
        if (e.muerteCrea) nacen.push(e);
        if (e.clase === 'tropa' && !e.clon) this.juntar(e);
      }
    }
    if (alguna) {
      this.ents = this.ents.filter((e) => e.viva || e.clase === 'torre');
      for (const e of this.ents) if (e.obj && !e.obj.viva) e.obj = null;
    }
    for (const e of nacen) {
      const m = e.muerteCrea;
      for (let i = 0; i < m.cant; i++) {
        const ox = m.cant > 1 ? (i / (m.cant - 1) - 0.5) * 1.1 : 0;
        const u = this.crearUnidad(e.team, m.carta, e.nivel, clamp(e.x + ox, 0.4, W - 0.4), clamp(e.y, 0.4, H - 0.4));
        u.quien = e.quien;
        if (e.banda) u.banda = e.banda;
        if (!u.aereo && !u.cruzaRio) this.salirDelRio(u);
        if (e.jefe) { u.hp = u.hpMax = Math.round(u.hp * 1.5); }
      }
      this.ev('genera', { team: e.team, x: e.x, y: e.y, carta: e.carta });
    }
    if (this.fase === 'extra' && this.coronas[0] !== this.coronas[1]) {
      this.terminar(this.coronas[0] > this.coronas[1] ? 0 : 1, 'muerteSubita');
    }
  }

  // El Chatarrero junta lo que cae cerca: elixir para su dueño y un poco de vida para él
  juntar(m) {
    for (const u of this.ents) {
      if (!u.junta || !u.viva || u.team === m.team || u.desplegando > 0 || u.clon) continue;
      if (Math.hypot(u.x - m.x, u.y - m.y) > u.junta.area) continue;
      const c = CARTAS[m.carta], cant = Math.max(0.1, (c.costo / (c.offsets || [0]).length) * u.junta.parte);
      const j = this.jug[u.quien ?? u.team];
      if (j) j.elixir = Math.min(ELIXIR_MAX, j.elixir + cant);
      u.hp = Math.min(u.hpMax, u.hp + u.junta.cura);
      this.ev('junta', { team: u.team, p: u.quien ?? u.team, x: m.x, y: m.y, tx: u.x, ty: u.y, cant: Math.round(cant * 10) / 10 });
      return;
    }
  }

  chequearTiempo() {
    if (this.fase === 'normal' && this.restante <= 0) {
      if (this.coronas[0] !== this.coronas[1]) {
        this.terminar(this.coronas[0] > this.coronas[1] ? 0 : 1, 'tiempo');
      } else {
        this.fase = 'extra';
        this.restante = DUR_EXTRA;
        this.ev('extra');
      }
    } else if (this.fase === 'extra' && this.restante <= 0) {
      // Desempate: gana el que tenga su torre más golpeada con más vida
      const peor = (team) => Math.min(...this.ents.filter((e) => e.clase === 'torre' && e.team === team && e.viva).map((e) => e.hp));
      const a = peor(0), b = peor(1);
      this.terminar(Math.abs(a - b) < 1 ? -1 : a > b ? 0 : 1, 'desempate');
    }
  }

  terminar(ganador, motivo) {
    if (this.fase === 'fin') return;
    this.fase = 'fin';
    this.ganador = ganador;
    this.motivo = motivo;
    this.restante = Math.max(0, this.restante);
    this.ev('fin', { ganador, motivo });
  }

  // Vida de las torres (para la pantalla final y el desempate)
  resumenTorres(team) {
    return this.ents.filter((e) => e.clase === 'torre' && e.team === team).map((e) => ({ tipo: e.tipoTorre, lado: e.lado, hp: Math.max(0, e.hp), hpMax: e.hpMax }));
  }
}
