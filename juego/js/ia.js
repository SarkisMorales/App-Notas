// Rival controlado por la computadora. Piensa cada medio segundo, más o menos como una persona:
// defiende lo que le entra, aprovecha los hechizos, arma empujes cuando junta elixir y no desperdicia elixir.

import { W, H, CARRILES } from './config.js';
import { CARTAS, statsCarta, puedeAereo } from './cartas.js';
import { mulberry32 } from './motor.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// hechizos que hacen daño (los otros ayudan o congelan)
const DANINOS = new Set(['chispas', 'meteorito', 'relampago', 'fardo', 'jejenes', 'granizo', 'zonda', 'lluviaSapos', 'sismo']);
// los que ayudan a las tropas propias
const AYUDAN = new Set(['mate', 'yuyos', 'poncho', 'espejismo']);
const golpeDe = (o) => (o.id === 'lluviaSapos' ? 160 : (o.s.dano || 0) * (o.s.pulsos || 1));

export class IA {
  constructor(batalla, team, { habilidad = 0.6, semilla = 7, jugador = team } = {}) {
    this.b = batalla;
    this.team = team;
    this.quien = jugador; // en la Defensa los dos jugadores son del mismo equipo
    this.hab = habilidad; // 0 = torpe, 1 = muy buena
    this.rng = mulberry32(semilla);
    this.t = 1.2 + this.rng() * 1.5;
    this.umbral = this.nuevoUmbral();
  }

  get yo() { return this.b.jug[this.quien]; }

  // y "relativa": distancia desde mi fondo (mi rey está en ry = 3, el río en ry = 15..17)
  Y(ry) { return this.team === 1 ? ry : H - ry; }
  R(y) { return this.team === 1 ? y : H - y; }

  nuevoUmbral() { return 7.8 + this.rng() * 2.2; }

  paso(dt) {
    const b = this.b;
    if (b.fase === 'fin' || b.eligiendo) return;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.35 + (1 - this.hab) * 0.7 + this.rng() * 0.45;

    if (b.modo === 'defensa' && this.usarTormenta()) return;
    const amen = this.analizar();
    if (this.defender(amen)) return;
    if (this.hechizoValor()) return;
    if (this.apoyar()) return;
    // con una carta carísima en la mano (el Fisura), junta hasta poder tirarla
    const caro = this.yo.mano.find((id) => CARTAS[id].costo >= 9);
    if (caro && this.yo.elixir < CARTAS[caro].costo) return;
    const umbral = b.multElixir > 1 ? Math.min(this.umbral, 6 + this.rng() * 2) : this.umbral;
    if (this.yo.elixir >= umbral || this.yo.elixir >= 9.6) {
      if (this.atacar()) this.umbral = this.nuevoUmbral();
      else if (this.yo.elixir >= 9.6) this.ciclarHechizo();
    }
  }

  // Defensa: la Tormenta va donde más enemigos se juntan (o sobre un jefe que ya llega a las torres)
  usarTormenta() {
    const b = this.b;
    if (!b.carga || !(b.carga[this.quien] >= 1) || b.faseOla !== 'ataque') return false;
    const en = b.ents.filter((e) => e.viva && e.team !== this.team && e.clase !== 'torre');
    const area = 3.3;
    let mejor = null, bs = 0, urgente = false;
    for (const c of en) {
      const ry = this.R(c.y);
      if (ry > 23) continue; // todavía saliendo del portal
      if (ry < 13) urgente = true;
      let s = 0;
      for (const e of en) if (Math.hypot(e.x - c.x, e.y - c.y) <= area) s += this.valorUnidad(e) * (e.jefe ? 2.5 : 1);
      if (s > bs) { bs = s; mejor = c; }
    }
    if (!mejor || bs < (urgente ? 3 : 7)) return false;
    return b.tormenta(this.quien, mejor.x, mejor.y) === 'ok';
  }

  // Con el elixir lleno y solo hechizos en la mano: usarlos igual en vez de quedarse trabado
  // Modo Defensa: no hay torres que atacar; arma una línea propia frente al puente más cargado
  reforzar(opciones) {
    const o = opciones.sort((a, b) => b.c.costo - a.c.costo)[0];
    let izq = 0, der = 0;
    for (const e of this.b.ents) if (e.team !== this.team && e.viva) { if (e.x < W / 2) izq++; else der++; }
    const x = izq === der ? CARRILES[this.rng() < 0.5 ? 0 : 1] : CARRILES[izq > der ? 0 : 1];
    return this.tirar(o.slot, x, this.Y(12));
  }

  ciclarHechizo() {
    if (this.b.modo === 'defensa') return false;
    const o = this.manoJugable().find((x) => x.c.tipo === 'hechizo');
    if (!o) return false;
    const rival = 1 - this.team;
    if (AYUDAN.has(o.id)) {
      const mia = this.b.ents.find((e) => e.viva && e.team === this.team && e.clase !== 'torre' && e.desplegando <= 0);
      if (mia) return this.tirar(o.slot, mia.x, mia.y);
      return false;
    }
    // el resto, a la torre rival más golpeada
    const torres = this.b.ents.filter((e) => e.clase === 'torre' && e.team === rival && e.viva && (e.tipoTorre !== 'rey' || !this.b.ents.some((t) => t.clase === 'torre' && t.team === rival && t.viva && t.tipoTorre !== 'rey')));
    if (!torres.length) return false;
    const t = torres.reduce((a, x) => (x.hp < a.hp ? x : a));
    return this.tirar(o.slot, t.x, t.y);
  }

  manoJugable() {
    const j = this.yo;
    return j.mano.map((id, slot) => ({ id, slot, c: CARTAS[id], s: statsCarta(id, j.niveles[id] || 1) }))
      .filter((o) => this.b.costoDe(this.quien, o.id) <= j.elixir);
  }

  valorUnidad(u) {
    const c = CARTAS[u.carta];
    return (c.costo / (c.cantidad || 1)) * (0.35 + 0.65 * (u.hp / u.hpMax));
  }

  analizar() {
    const carriles = [0, 1].map(() => ({ valor: 0, unidades: [], aire: 0, tierra: 0, enjambre: 0, tanque: false, edif: false, frente: 99 }));
    for (const e of this.b.ents) {
      if (!e.viva || e.team === this.team || e.clase !== 'tropa') continue;
      const ry = this.R(e.y);
      if (ry > 20.5) continue; // todavía lejos, en su campo
      const L = carriles[e.x < W / 2 ? 0 : 1];
      L.unidades.push(e);
      L.valor += this.valorUnidad(e);
      if (e.aereo) L.aire++; else L.tierra++;
      if (e.hpMax <= 320) L.enjambre++;
      if (e.hpMax >= 1300) L.tanque = true;
      if (e.objetivos === 'edificios') L.edif = true;
      L.frente = Math.min(L.frente, ry);
    }
    for (const L of carriles) {
      if (!L.unidades.length) continue;
      let sx = 0, sy = 0;
      for (const u of L.unidades) { sx += u.x; sy += u.y; }
      L.cx = sx / L.unidades.length;
      L.cy = sy / L.unidades.length;
      const lider = L.unidades.reduce((a, u) => (this.R(u.y) < this.R(a.y) ? u : a));
      L.lider = lider;
    }
    return carriles;
  }

  defensaPropia(L) {
    let v = 0;
    for (const e of this.b.ents) {
      if (!e.viva || e.team !== this.team || e.clase === 'torre') continue;
      if (Math.hypot(e.x - L.cx, e.y - L.cy) < 6.5) v += this.valorUnidad(e) * (e.clase === 'edificio' ? 1 : 1.1);
    }
    return v;
  }

  defender(carriles) {
    const urgentes = carriles.filter((L) => L.valor > 0 && L.frente < 19.5);
    if (!urgentes.length) return false;
    urgentes.sort((a, b) => b.valor - a.valor);
    const L = urgentes[0];
    const propia = this.defensaPropia(L);
    // Con poco ataque y las torres cerca, a veces dejamos que defiendan las torres
    if (propia >= L.valor * 0.95) return false;
    if (L.valor < 1.6 && L.frente > 9 && this.rng() < 0.6) return false;

    const opciones = this.manoJugable();
    if (!opciones.length) return false;
    const soloAire = L.aire > 0 && L.tierra === 0;
    let mejor = null, ms = -Infinity;
    for (const o of opciones) {
      const { c, id, s } = o;
      let sc = 8 - c.costo * 1.1;
      if (c.tipo === 'hechizo') {
        if (id === 'chispas') sc += L.enjambre >= 3 ? 9 : -20;
        else if (id === 'meteorito') sc += L.unidades.length >= 2 && L.valor >= 4 ? 3 : -20;
        else if (id === 'relampago') sc += L.enjambre >= 2 ? 7 : L.unidades.some((u) => u.cargando) ? 4 : -20;
        else if (id === 'fardo') sc += L.enjambre >= 2 && L.tierra >= 2 ? 8 : -20;
        else if (id === 'helada') sc += L.valor >= 8 && L.frente < 12 ? 2 : -25;
        else if (id === 'jejenes') sc += L.unidades.length >= 2 && L.valor >= 4 ? 5 : -20;
        else if (id === 'granizo') sc += L.unidades.length >= 2 && L.valor >= 6 ? 4 : -20;
        else if (id === 'zonda') sc += L.unidades.length >= 3 ? 5 : -20;
        else if (id === 'sismo') sc += L.enjambre >= 3 && L.tierra >= 3 ? 3 : -20;
        else if (id === 'lluviaSapos') sc += L.tierra >= 1 && !(L.aire && !L.tierra) ? 3 : -20;
        else sc -= 30;
      } else {
        if (L.aire && !puedeAereo(id)) sc -= soloAire ? 60 : 6;
        if (L.aire && puedeAereo(id)) sc += 4;
        if (L.enjambre >= 3 && s.area) sc += 7;
        if (L.enjambre >= 3 && (c.cantidad || 1) >= 3 && !s.area) sc -= 3;
        if (L.tanque && (c.rol.includes('dps') || id === 'torreta')) sc += 6;
        if (L.edif && c.tipo === 'edificio') sc += 8;
        if (c.rol.includes('trampa')) sc += L.tierra ? 5 : -40;
        if (c.rol.includes('elixir')) sc -= 40;
        if (c.tipo === 'edificio' && !L.edif && !L.tanque) sc -= 3;
        if (c.rol.includes('ataque') || c.rol.includes('tanque')) sc -= 12;
        if (c.rol.includes('asedio') || c.rol.includes('presion')) sc -= 15;
        if (c.costo > L.valor + 2.5) sc -= 4;
      }
      sc += (this.rng() - 0.5) * (5 - this.hab * 3);
      if (sc > ms) { ms = sc; mejor = o; }
    }
    if (!mejor || ms < -4) return false;
    return this.colocarDefensa(mejor, L);
  }

  colocarDefensa(o, L) {
    const { c, s, slot, id } = o;
    const lider = L.lider;
    if (c.tipo === 'hechizo') {
      // el fardo rueda hacia el rival: se tira un poco detrás de ellos para que los atropelle
      if (id === 'fardo') return this.tirar(slot, L.cx, L.cy + (this.team === 1 ? -1.2 : 1.2));
      // apuntar un poco adelante de donde van
      const ade = id === 'meteorito' ? 1.2 : 0.6;
      const dy = this.team === 1 ? -ade : ade;
      return this.tirar(slot, L.cx, L.cy + dy);
    }
    const ladoX = lider.x < W / 2 ? 0 : 1;
    if (c.rol.includes('trampa') && !lider.aereo) {
      // el cepo, justo en el camino del que viene
      const ry = clamp(this.R(lider.y) - 1.6, 1, 14);
      return this.tirar(slot, lider.x, this.Y(ry));
    }
    if (c.tipo === 'edificio') {
      const x = ladoX === 0 ? 7.5 : 10.5;
      return this.tirar(slot, x, this.Y(9.5));
    }
    const ryLider = this.R(lider.y);
    if (s.alcance >= 3) {
      // a distancia: detrás, cerca del rey, del lado del ataque
      const x = ladoX === 0 ? 6.5 : 11.5;
      return this.tirar(slot, x + (this.rng() - 0.5), this.Y(clamp(ryLider - 5, 3.5, 9.5)));
    }
    // cuerpo a cuerpo o aéreos: justo enfrente del que viene
    const ry = clamp(ryLider - (lider.aereo ? 1.5 : 2.2), 2.5, 13.5);
    const x = clamp(lider.x + (W / 2 - lider.x) * 0.15, 1, W - 1);
    return this.tirar(slot, x, this.Y(ry));
  }

  hechizoValor() {
    const j = this.yo;
    const opciones = this.manoJugable().filter((o) => o.c.tipo === 'hechizo');
    if (!opciones.length) return false;
    const enemigos = this.b.ents.filter((e) => e.viva && e.team !== this.team);
    for (const o of opciones) {
      if (AYUDAN.has(o.id)) { if (this.ayudaAtaque(o)) return true; continue; }
      if (o.id === 'salamanca') { if (this.invocarEnTorre(o)) return true; continue; }
      if (o.id === 'helada') { if (this.heladaAtaque(o)) return true; continue; }
      if (!DANINOS.has(o.id)) continue;
      const area = o.s.area;
      // Rematar una torre
      if (o.id === 'meteorito') {
        for (const t of enemigos) {
          if (t.clase === 'torre' && t.hp <= o.s.dano * 0.3 * 0.98) return this.tirar(o.slot, t.x, t.y);
        }
      }
      if (j.elixir < o.c.costo + 1) continue;
      let mejor = null, mv = 0;
      for (const e of enemigos) {
        if (e.clase !== 'tropa') continue;
        let v = 0, n = 0, chicos = 0;
        if ((o.id === 'fardo' || o.id === 'sismo' || o.id === 'lluviaSapos') && e.aereo) continue;
        for (const f of enemigos) {
          if (Math.hypot(f.x - e.x, f.y - e.y) - f.r > area * 0.85) continue;
          if ((o.id === 'fardo' || o.id === 'sismo' || o.id === 'lluviaSapos') && f.aereo) continue;
          if (f.clase === 'torre') { v += 0.6; continue; }
          const golpe = golpeDe(o);
          const mata = f.hp <= golpe;
          v += this.valorUnidad(f) * (mata ? 1 : 0.4);
          n++;
          if (mata) chicos++;
        }
        if (o.id !== 'meteorito' && o.id !== 'granizo' && chicos < 2 + (o.id === 'chispas' ? 1 : 0)) continue;
        if (v > mv) { mv = v; mejor = e; }
      }
      const necesita = o.c.costo + 0.5 + (1 - this.hab) * 1.5;
      if (mejor && mv >= necesita) {
        if (o.id === 'fardo') return this.tirar(o.slot, mejor.x, mejor.y + (this.team === 1 ? -1.2 : 1.2));
        const ade = o.id === 'meteorito' ? 0.9 : 0.4;
        return this.tirar(o.slot, mejor.x + mejor.dirX * ade, mejor.y + mejor.dirY * ade);
      }
    }
    return false;
  }

  // Mate, poncho y espejismo: ayudar a las tropas propias que ya cruzaron y están por pegarle a una torre.
  // Yuyos: curar a las tropas propias más golpeadas, estén donde estén.
  ayudaAtaque(o) {
    const yuyos = o.id === 'yuyos';
    const mias = this.b.ents.filter((e) => e.viva && e.team === this.team && e.clase === 'tropa' && !e.clon && e.desplegando <= 0
      && (yuyos || (this.R(e.y) > (o.id === 'mate' ? 17 : 14))));
    let mejor = null, mv = 0;
    for (const e of mias) {
      let v = 0;
      for (const f of mias) {
        if (Math.hypot(f.x - e.x, f.y - e.y) >= o.s.area * 0.85) continue;
        v += yuyos ? Math.min(o.s.cura, f.hpMax - f.hp) / 120 : this.valorUnidad(f);
      }
      if (v > mv) { mv = v; mejor = e; }
    }
    const minimo = o.id === 'mate' ? 3 : o.id === 'espejismo' ? 4.5 : 3.5;
    if (!mejor || mv < (this.yo.elixir >= 8 ? minimo : minimo + 2) + (1 - this.hab) * 2) return false;
    return this.tirar(o.slot, mejor.x, mejor.y);
  }

  // Salamanca: abrir la cueva al lado de la torre rival más golpeada cuando sobra elixir
  invocarEnTorre(o) {
    const rival = 1 - this.team;
    // Defender: una tanda de pomberitos encima de un empuje de tierra que ya cruzó
    const mitad = H / 2;
    const entran = this.b.ents.filter((e) => e.viva && e.team === rival && e.clase === 'tropa' && !e.aereo && (this.team === 0 ? e.y > mitad : e.y < mitad));
    let peso = 0;
    for (const e of entran) peso += this.valorUnidad(e);
    if (peso >= 4) {
      const lider = entran.reduce((a, e) => (this.valorUnidad(e) > this.valorUnidad(a) ? e : a));
      return this.tirar(o.slot, clamp(lider.x, 1, W - 1), lider.y + (this.team === 0 ? 1.2 : -1.2));
    }
    // Atacar: sólo si mis tropas ya están en la torre o me sobra elixir
    if (this.yo.elixir < o.c.costo + 2) return false;
    const torres = this.b.ents.filter((t) => t.clase === 'torre' && t.team === rival && t.viva && t.tipoTorre !== 'rey');
    const lista = torres.length ? torres : this.b.ents.filter((t) => t.clase === 'torre' && t.team === rival && t.viva);
    if (!lista.length) return false;
    const t = lista.reduce((a, x) => (x.hp < a.hp ? x : a));
    let apoyo = 0;
    for (const e of this.b.ents) if (e.viva && e.team === this.team && e.clase === 'tropa' && Math.hypot(e.x - t.x, e.y - t.y) < t.r + 4) apoyo += this.valorUnidad(e);
    if (apoyo < 2.5 && this.yo.elixir < 9.5) return false;
    return this.tirar(o.slot, t.x + (t.x < W / 2 ? 1.5 : -1.5), t.y + (this.team === 1 ? -2.2 : 2.2));
  }

  // Helada: congelar la torre rival cuando mis tropas ya le están pegando
  heladaAtaque(o) {
    const rival = 1 - this.team;
    for (const t of this.b.ents) {
      if (t.clase !== 'torre' || t.team !== rival || !t.viva) continue;
      let v = 0;
      for (const e of this.b.ents) {
        if (e.viva && e.team === this.team && e.clase === 'tropa' && Math.hypot(e.x - t.x, e.y - t.y) < t.r + 3) v += this.valorUnidad(e);
      }
      if (v >= (this.yo.elixir >= 8 ? 3.5 : 5.5)) return this.tirar(o.slot, t.x, t.y + (this.team === 1 ? -1 : 1));
    }
    return false;
  }

  apoyar() {
    const j = this.yo;
    if (j.elixir < 3) return false;
    const tanque = this.b.ents.find((e) => e.viva && e.team === this.team && e.clase === 'tropa' && e.hpMax >= 1300 && this.R(e.y) > 6 && this.R(e.y) < 15);
    if (!tanque) return false;
    const cerca = this.b.ents.filter((e) => e.viva && e.team === this.team && e.clase === 'tropa' && e !== tanque && Math.hypot(e.x - tanque.x, e.y - tanque.y) < 4).length;
    if (cerca >= 2) return false;
    const opciones = this.manoJugable().filter((o) => o.c.tipo === 'tropa' && !o.c.rol.includes('tanque'));
    if (!opciones.length) return false;
    opciones.sort((a, b) => this.puntajeApoyo(b) - this.puntajeApoyo(a));
    const o = opciones[0];
    const ry = clamp(this.R(tanque.y) - 2.5, 1, 14.5);
    return this.tirar(o.slot, tanque.x, this.Y(ry));
  }

  puntajeApoyo(o) {
    let s = 0;
    if (o.c.rol.includes('apoyo')) s += 5;
    if (o.c.rol.includes('area')) s += 3;
    if (o.c.rol.includes('dps')) s += 2;
    if (o.c.rol.includes('ataque')) s += 2;
    return s + this.rng() * 2;
  }

  carrilDebil() {
    const rival = 1 - this.team;
    const [i, d] = ['izq', 'der'].map((l) => this.b.torre(rival, l));
    const hi = i.viva ? i.hp : 0, hd = d.viva ? d.hp : 0;
    if (!i.viva && d.viva) return this.rng() < 0.7 ? 0 : 1;
    if (!d.viva && i.viva) return this.rng() < 0.7 ? 1 : 0;
    if (Math.abs(hi - hd) > 300) return hi < hd ? 0 : 1;
    return this.rng() < 0.5 ? 0 : 1;
  }

  atacar() {
    const opciones = this.manoJugable().filter((o) => o.c.tipo !== 'hechizo');
    if (!opciones.length) return false;
    if (this.b.modo === 'defensa') return this.reforzar(opciones);
    const carril = this.carrilDebil();
    const cx = CARRILES[carril];
    const hacia = carril === 0 ? 1 : -1; // hacia el centro
    const pick = (fn) => opciones.find(fn);

    const tanque = pick((o) => o.c.costo >= 9) || pick((o) => o.c.rol.includes('tanque'));
    if (tanque) return this.tirar(tanque.slot, cx + hacia * 2.5, this.Y(1.5));

    // el Pombero sale bien de atrás: cuanto más tarda en llegar, más grande llega
    const pomb = pick((o) => o.id === 'pombero');
    if (pomb && this.rng() < 0.8) return this.tirar(pomb.slot, cx + hacia * 2.5, this.Y(1.5));

    // con elixir de sobra y nadie atacando, plantar el yerbatal atrás
    const yerba = pick((o) => o.c.rol.includes('elixir'));
    if (yerba && this.yo.elixir >= 9 && this.rng() < 0.6) return this.tirar(yerba.slot, 9 + (this.rng() < 0.5 ? -4 : 4), this.Y(2));

    // vizcachas: salen al lado de la torre rival
    const cava = pick((o) => o.c.dondeSea && o.c.tipo === 'tropa');
    if (cava && this.rng() < 0.75) {
      const t = this.b.torre(1 - this.team, carril === 0 ? 'izq' : 'der');
      if (t && t.viva) return this.tirar(cava.slot, t.x + hacia * 1.2, this.Y(23.4));
    }

    const rapido = pick((o) => o.c.rol.includes('ataque'));
    if (rapido && this.rng() < 0.8) return this.tirar(rapido.slot, cx, this.Y(14.5));

    // Algo que aguante adelante en el puente
    const frente = pick((o) => o.c.rol.includes('tanqueChico') || o.c.rol.includes('grupo'));
    if (frente) return this.tirar(frente.slot, cx, this.Y(13.5));

    // Edificios de ataque: la catapulta cerca del río, el hormiguero atrás
    const asedio = pick((o) => o.c.rol.includes('asedio'));
    if (asedio && this.rng() < 0.7) return this.tirar(asedio.slot, cx + hacia * 1.5, this.Y(13));
    const presion = pick((o) => o.c.rol.includes('presion'));
    if (presion && this.rng() < 0.7) return this.tirar(presion.slot, cx + hacia * 2, this.Y(7.5));

    const edif = opciones.filter((o) => o.c.tipo !== 'edificio' && !o.c.rol.includes('elixir'));
    if (!edif.length) return false;
    // Lo más barato, atrás, para ciclar sin regalar elixir
    edif.sort((a, b) => a.c.costo - b.c.costo);
    const o = edif[0];
    const atras = o.s.alcance >= 3 ? 4.5 : 1.5;
    return this.tirar(o.slot, cx + hacia * 2, this.Y(atras));
  }

  tirar(slot, x, y) {
    const id = this.yo.mano[slot];
    const jit = (1 - this.hab) * 0.8;
    x += (this.rng() - 0.5) * jit;
    y += (this.rng() - 0.5) * jit;
    const pasos = [[0, 0], [1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, -2], [0, 2]];
    for (const [dx, dy] of pasos) {
      const xx = clamp(x + dx, 0.5, W - 0.5);
      const yy = clamp(y + dy, 0.5, H - 0.5);
      const [ax, ay] = this.b.ajustarCasilla(xx, yy);
      if (this.b.zonaValida(this.team, id, ax, ay)) return this.b.jugar(this.team, slot, ax, ay, this.quien) === 'ok';
    }
    return false;
  }
}
