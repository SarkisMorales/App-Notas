// Modo Primera persona: sos uno de tus personajes. Tirás una carta desde la torre, te metés en ella y peleás con tus manos.
// Acá está todo lo del jugador: dedos, cámara, a quién maneja, lo que se ve en pantalla y el bucle de la partida.

import { Carteles } from './carteles1p.js';
import { anotarTope } from './app.js';
import { W, H, RIO_A, RIO_B, PUENTES, TORRES, posicionesTorres } from './config.js';
import { CARTAS } from './cartas.js';
import { EQUIPOS } from './dibujo.js';
import { PALETAS } from './arena.js';
import { ico } from './iconos.js';
import { sonido } from './audio.js';
import { vibrar } from './sensacion.js';
import { Mundo3D, alturaDe, vueloU, ojoDe, foto3d } from './mundo3d.js';
import { Yo1p } from './red1p.js';
import { usarEspecial, especialDe, faltaEspecial, COSAS, CAMAS, RACHAS } from './accion1p.js';
import { MEDALLAS, Marca } from './medallas1p.js';
import { potenciadorN } from './caos.js';

const PASO = 1 / 60, TAU = Math.PI * 2, NORTE = -Math.PI / 2;
const lim = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const dif = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)); // cuánto falta de b para llegar a a
const suave = (k) => k * k * (3 - 2 * k);
const OJO_TORRE = 5.5;
const guardado = (k, d) => { const v = localStorage.getItem('fortines-fps-' + k); return v === null ? d : v; };

const HTML = `
  <div class="fps-hud"></div>
  <canvas class="fps-mapa"></canvas>
  <div class="fps-toques"></div>
  <div class="fps-arriba">
    <button class="fps-pausa" aria-label="Pausa"><i></i><i></i></button>
    <button class="fps-emo oculto" aria-label="Mandar un mensaje">💬</button>
    <div class="fps-marcador"><span class="az">${ico('corona')}<b>0</b></span><b class="fps-reloj">3:00</b><span class="ro"><b>0</b>${ico('corona')}</span><small class="fps-ping"></small></div>
  </div>
  <div class="aviso"></div><div class="cuenta"></div><div class="fps-pista"></div><div class="fps-medalla"></div>
  <div class="fps-botones">
    <button class="fps-b cambiar"><span>🔄</span><small>Cambiar</small></button>
    <button class="fps-b esquivar"><span>💨</span><small>Esquivar</small><i></i></button>
    <button class="fps-b especial"><span>⭐</span><small>Especial</small><i></i></button><u class="fps-brillo"></u>
    <button class="fps-b atacar"><span>⚔️</span><i></i></button>
  </div>
  <div class="fps-efectos"></div>
  <div class="mods-fila rival"></div><div class="mods-fila yo"></div>
  <div class="fps-abajo">
    <div class="fps-yo"><div class="fps-cara"></div><div class="fps-vida"><small></small><div><i></i><b></b></div></div></div>
    <div class="fps-mano"></div>
    <div class="fps-elixir"><div class="gota">${ico('elixir')}<span>5</span></div><div class="barra"><div class="relleno"></div><div class="marcas"></div></div></div>
  </div>
  <div class="fps-lag oculto"></div><div class="fps-globo oculto"></div><div class="fps-emos oculto"></div>
  <div class="caos oculto"></div>
  <div class="fps-menu oculto"><div class="modal-caja"></div></div>`;

export class PrimeraPersona {
  // op: B (batalla), ia, rival (el campeón de la compu), nombreRival, paleta, liviano, numeros, locutor, crearCarta, imgCarta, alTerminar(datos)
  // caos: { hud(), elegir(i), poner(el, id), tocar(e) } si se juega con potenciadores (la pantalla de elegir la maneja main.js)
  // red (con un amigo): { rol: 'anfitrion' | 'invitado', vista, nombre, ... } ver redPrimera() en main.js
  constructor(cont, op) {
    this.cont = cont; this.op = op; this.B = op.B;
    this.red = op.red || null;
    this.B.primera = [true, !!this.red || !!op.rival];
    this.otro = this.red ? this.red.nombre : op.nombreRival || 'El rival';
    this.marca = new Marca(); this.medallas = []; this.tMedalla = 0; this.frenoHasta = 0; this.frenada = false;
    this.yo1p = this.red && this.red.rol === 'invitado' ? new Yo1p(this.red.vista, (buf) => this.red.control(buf)) : null;
    cont.innerHTML = HTML;
    const q = (s) => cont.querySelector(s);
    this.dom = {
      hud: q('.fps-hud'), mapa: q('.fps-mapa'), toques: q('.fps-toques'), pausa: q('.fps-pausa'), reloj: q('.fps-reloj'), cor: [q('.az'), q('.ro')], aviso: q('.aviso'), cuenta: q('.cuenta'), pista: q('.fps-pista'),
      cambiar: q('.cambiar'), esquivar: q('.esquivar'), especial: q('.especial'), atacar: q('.atacar'), medalla: q('.fps-medalla'), efectos: q('.fps-efectos'), caos: q('.caos'), modsRival: q('.mods-fila.rival'), modsYo: q('.mods-fila.yo'), abajo: q('.fps-abajo'), yo: q('.fps-yo'), cara: q('.fps-cara'), nombre: q('.fps-vida small'), vida: q('.fps-vida div'),
      vidaI: q('.fps-vida i'), vidaB: q('.fps-vida b'), mano: q('.fps-mano'), gota: q('.fps-elixir .gota'), num: q('.fps-elixir span'), relleno: q('.fps-elixir .relleno'), menu: q('.fps-menu'), emo: q('.fps-emo'), emos: q('.fps-emos'), globo: q('.fps-globo'), lag: q('.fps-lag'), ping: q('.fps-ping'), botones: q('.fps-botones'),
    };
    this.car = new Carteles(this.dom.hud);
    this.mundo = new Mundo3D(cont, op.paleta, { liviano: op.liviano });
    this.mundo.alTrueno = () => sonido.play('trueno');
    this.sens = parseFloat(guardado('sens', '1')) || 1;
    this.auto = guardado('auto', 'no') === 'si';
    this.inv = guardado('inv', 'no') === 'si';
    this.vivo = true; this.pausado = false; this.t = 0; this.acum = 0; this.lentoHasta = 0;
    this.ang = NORTE; this.pitch = -0.2;
    this.dedos = new Map(); this.teclas = new Set();
    this.jx = 0; this.jy = 0; this.fuego = false; this.fuegoRaton = false; this.preview = null;
    this.yo = null; this.muerte = null; this.tr = null; this.vista = { x: 9, y: 37, h: 13, ang: NORTE, pitch: -0.45, roll: 0 };
    this.arma = { golpe: 0, listo: 1, mov: 0, anda: 0, vai: 0, giraX: 0, giraY: 0, gira: 0, baja: 1, combo: 0, t: 0, fuego: false, eq: EQUIPOS[0], incl: 0 };
    this.numeros = []; this.bajasTxt = []; this.marcaT = 0; this.marcaMata = false; this.golpes = []; this.rojo = 0;
    this.manoVista = []; this.cola = null; this.finEn = 0;
    this.esc = []; // cosas para desconectar al salir
    this.controles();
    this.minimapa();
    this.medir();
  }

  oir(el, ev, fn, o) { el.addEventListener(ev, fn, o); this.esc.push(() => el.removeEventListener(ev, fn, o)); }

  // ---------------------------------------------------------------- arranque y bucle

  // Deja todo cargado (texturas, sombras, programas de la placa de video) antes de mostrarse
  async preparar() {
    this.medir();
    await this.mundo.calentar(this.B, () => this.vivo);
    if (this.vivo) { this.poner(); this.mundo.dibujar(this.B, 1, 0.016, null); }
  }

  empezar() {
    this.medir();
    this.tomar(this.B.torre(0, 'centro'), 2.3);
    this.introHasta = performance.now() + 2350; this.cuentaN = 0;
    this.ultimo = performance.now();
    this.cuadro = this.cuadro.bind(this);
    requestAnimationFrame(this.cuadro);
  }

  cuadro(ahora) {
    if (!this.vivo) return;
    requestAnimationFrame(this.cuadro);
    const real = (ahora - this.ultimo) / 1000, dt = lim(real, 0, 0.05);
    this.ultimo = ahora;
    if (this.pausado) { if (this.introHasta) this.introHasta += real * 1000; if (this.sucio) { this.sucio = false; this.mundo.dibujar(this.B, 1, 0, this.oculto(), { manos: this.manos() }); this.pintarHud(0); } return; }
    if (!document.hidden) this.vigilar(real);
    if (this.introHasta) this.intro(ahora);
    const vel = ahora < this.lentoHasta ? 0.3 : ahora < this.frenoHasta ? 0.06 : 1, red = this.red;
    if (red) red.cuadro(ahora);
    const quieta = red && red.esperando(); // el anfitrión frena todo mientras el amigo vuelve
    this.t += dt;
    if (this.op.caos) { this.op.caos.hud(); if (!!this.B.eligiendo !== this.frenada) this.frenar(!!this.B.eligiendo); }
    this.entrada(dt);
    if (!this.introHasta && !quieta) this.acum += dt * (this.yo1p ? 1 : vel);
    let n = 0;
    if (this.yo1p) this.alpha = red.vista.actualizar(ahora);
    while (this.acum >= PASO && n < 5) {
      if (this.op.bot) this.op.bot(this, PASO);
      if (this.yo1p) this.yo1p.paso();
      else {
        if (this.op.ia) this.op.ia.paso(PASO);
        if (this.op.rival) this.op.rival.paso(PASO);
        if (red) red.antes(PASO);
        this.B.paso(PASO);
        this.eventos();
        if (red) red.despues();
      }
      this.acum -= PASO; n++;
    }
    if (n === 5) this.acum = 0;
    this.alphaYo = Math.min(1, this.acum / PASO);
    if (this.yo1p) { this.eventos(); this.llegaron(); } else this.alpha = this.alphaYo;
    this.seguirYo(dt);
    this.poner(dt);
    this.mundo.dibujar(this.B, this.alpha, dt * vel, this.oculto(), { ocultarTorre: this.yo && this.yo.clase === 'torre' ? this.yo : null, manos: this.manos() });
    this.pintarHud(dt);
    this.domHud();
    if (this.finEn && ahora >= this.finEn) { this.finEn = 0; this.op.alTerminar({ B: this.B, marca: this.marca, usadas: this.usadas || {} }); }
  }

  // Regulador: si los cuadros no llegan, baja la definición de a poco hasta que lleguen, y se acuerda para la próxima.
  // Si bajar no cambia nada (modo ahorro de batería, por ejemplo) la deja como estaba.
  vigilar(real) {
    const V = this.vig || (this.vig = { n: 0, s: 0, bajas: 0, antes: 0, dpr0: 0, listo: false });
    if (this.introHasta && this.introHasta - this.ultimo > 1700) return; // recién entra: todavía está acomodando todo
    if (V.listo || real > 0.12 || real <= 0) return;
    V.s += real; if (++V.n < 40) return;
    const medio = V.s / V.n, M = this.mundo; V.n = V.s = 0;
    if (V.salta) { V.salta = false; return; } // el rato después de cambiar no cuenta
    if (medio < 0.0188) {
      if (V.bajas && !V.anotado && !M.ultra) { V.anotado = true; anotarTope(M.dpr, true); }
      return;
    }
    if (!V.bajas) { V.antes = medio; V.dpr0 = M.dpr; }
    if (V.bajas >= 3 && medio > V.antes * 0.88) { this.rendirse(V, M, medio); return; }
    if (M.ponerDpr(M.dpr * 0.85)) { V.bajas++; V.salta = true; V.anotado = false; } else if (V.bajas && medio > V.antes * 0.88) this.rendirse(V, M, medio); else if (!V.anotado && !M.ultra) { V.anotado = true; anotarTope(M.dpr, true); }
  }

  // Bajar la definición no sirvió: vuelve a como estaba. Si no es el tope de 30 del modo ahorro, lo que pesa es otra cosa,
  // así que se dibujan menos contornos y menos detalle de lejos.
  rendirse(V, M, medio) {
    V.listo = true; M.ponerDpr(V.dpr0); if (!M.ultra) anotarTope(V.dpr0, true);
    if (Math.abs(medio - 0.0333) > 0.0012) M.alivio = true;
  }

  intro(ahora) {
    const resta = this.introHasta - ahora;
    if (resta <= 0) { this.introHasta = 0; this.dom.cuenta.className = 'cuenta'; this.aviso(this.red ? `¡A PELEAR!<small>contra ${this.otro}</small>` : '¡A PELEAR!', 'pelear'); sonido.play('pelear'); vibrar('fuerte'); this.pista('Tirá una tropa y te metés en ella', 5); return; }
    const c = Math.ceil(resta / 600);
    if (c <= 3 && c !== this.cuentaN) { this.cuentaN = c; this.contar(c, 'inicio'); sonido.play('cuenta'); vibrar('toque'); }
  }
  contar(n, clase = '') { const e = this.dom.cuenta; e.textContent = n; e.className = 'cuenta'; void e.offsetWidth; e.className = `cuenta ver ${clase}`; }
  aviso(html, clase = '') { this.pistaT = 0; this.avisoHasta = this.t + 1.85; this.dom.pista.classList.remove('ver'); const a = this.dom.aviso; a.className = 'aviso'; a.innerHTML = html; void a.offsetWidth; a.className = `aviso ver ${clase}`; }
  pista(txt, seg = 2.4) { const p = this.dom.pista; p.textContent = txt; p.classList.add('ver'); this.pistaT = this.t + seg; }

  // Modo Caos: mientras se eligen los potenciadores no se mueve nada, y los dedos sueltan todo
  frenar(si) {
    this.frenada = si;
    if (!si) { this.acum = 0; return; }
    this.pistaT = 0; this.dom.pista.classList.remove('ver');
    this.dedos.clear(); this.jx = this.jy = 0; this.soltarFuego(); this.preview = null; this.teclas.clear();
    this.dom.atacar.classList.remove('apretado'); this.dom.mano.querySelectorAll('.elegida').forEach((x) => x.classList.remove('elegida'));
    if (document.pointerLockElement) document.exitPointerLock();
  }
  // Cambiaron los potenciadores: se vuelven a pintar las cartas de la mano
  modsNuevos() { this.manoVista = []; }

  // Un frenito al pegar fuerte: se siente el golpe (con un amigo no, que la batalla es de los dos)
  freno(ms) { if (!this.red) this.frenoHasta = Math.max(this.frenoHasta, performance.now() + ms); }

  // ---------------------------------------------------------------- a quién manejo

  mias() { return this.B.ents.filter((e) => e.viva && e.team === 0 && e.clase === 'tropa'); }

  // Un personaje por carta tirada (el resto de su banda lo sigue), del más nuevo al más viejo; al final, la torre
  elegibles() {
    const vistas = new Set(), l = [];
    if (this.yo && this.yo.banda) { vistas.add(this.yo.banda); l.push(this.yo); }
    for (const e of this.mias().sort((a, b) => b.id - a.id)) { if (e === this.yo) { if (!e.banda) l.push(e); continue; } if (e.banda) { if (vistas.has(e.banda)) continue; vistas.add(e.banda); } l.push(e); }
    l.sort((a, b) => (b.banda || b.id) - (a.banda || a.id));
    const t = this.B.torre(0, 'centro');
    if (t && t.viva) l.push(t);
    return l;
  }

  tomar(u, dur) {
    if (!u || !u.viva || u === this.yo) return;
    const antes = this.yo;
    if (antes) this.B.liberar(antes);
    const v = this.yo1p && { hp: u.hp, hpMax: u.hpMax, dano: u.dano };
    this.B.poseer(u);
    if (v) { Object.assign(u, v); this.yo1p.tomar(u); this.red.soy(u.clase === 'torre' ? 0 : u.id); } // la vida la manda el anfitrión
    this.yo = u; this.muerte = null;
    const d = Math.hypot(u.x - this.vista.x, u.y - this.vista.y);
    this.tr = { k: 0, dur: dur || lim(0.32 + d * 0.035, 0.4, 0.95), de: { ...this.vista } };
    if (u.clase === 'torre') { if (antes) this.ang = NORTE; this.pitch = -0.2; } else { this.pitch = -0.03; if (u.aereo) this.pitch = -0.2; }
    this.arma.baja = 1; this.arma.ult = u.ultimoGolpe; this.arma.golpe = 0;
    this.hpVisto = u.hp; this.hpBarra = u.hp / u.hpMax;
    this.pintarYo();
    if (antes || this.B.t > 0) { sonido.play('woosh'); vibrar('toque'); }
  }

  cambiar() {
    if (this.introHasta || this.frenada || this.B.fase === 'fin') return;
    const l = this.elegibles();
    if (l.length < 2) { this.pista('Tirá una carta para tener a quién manejar'); sonido.play('error'); return; }
    this.tomar(l[(l.indexOf(this.yo) + 1) % l.length]);
  }

  // Cae el que manejabas: se ve el golpe un momento y seguís con otro de la banda, con la tropa más cercana o en la torre
  morir() {
    const u = this.yo;
    this.B.liberar(u);
    this.yo = null; this.soltarFuego();
    this.muerte = { t: 0, dur: 1.5, x: u.x, y: u.y, h: this.vista.h, u };
    this.rojo = 1; vibrar('torre'); this.mundo.sacudir(0.9);
    const s = this.siguiente();
    const cor = this.marca.cai(this.B.t, !!this.matoRival);
    const quien = (this.matoRival ? `Te bajó ${this.otro}` : 'Te bajaron') + (cor >= 3 ? ` y te cortó la racha de ${cor}` : ''); this.matoRival = false;
    this.pista(s && s.clase === 'tropa' ? `${quien}. Seguís con ${CARTAS[s.carta].nombre}` : `${quien}. Volvés a la torre`, 1.8);
  }
  siguiente() {
    const m = this.muerte || { x: 9, y: 29, u: {} };
    const d = (e) => Math.hypot(e.x - m.x, e.y - m.y);
    const l = this.mias().filter((e) => !e.clon);
    const banda = l.filter((e) => m.u.banda && e.banda === m.u.banda);
    return (banda.length ? banda : l).sort((a, b) => d(a) - d(b))[0] || this.B.torre(0, 'centro');
  }

  seguirYo(dt) {
    if (this.yo && !this.yo.viva) this.morir();
    if (this.muerte) {
      this.muerte.t += dt;
      if (this.muerte.t >= this.muerte.dur && this.B.fase !== 'fin') { const s = this.siguiente(); if (s && s.viva) this.tomar(s); else this.muerte.t = this.muerte.dur - 0.2; }
      return;
    }
    const u = this.yo;
    if (!u) return;
    // ¿me pegaron?
    if (u.hp < this.hpVisto - 0.5) {
      const p = (this.hpVisto - u.hp) / u.hpMax;
      this.rojo = Math.min(1, this.rojo + 0.25 + p * 2.2);
      this.mundo.sacudir(0.16 + p * 1.6);
      if (this.B.t - (this.ultVib || -9) > 0.25) { vibrar('golpe'); this.ultVib = this.B.t; }
      let o = this.agresor, m = 99;
      if (!o) for (const e of this.B.ents) { if (e.viva && e.team === 1 && e.obj === u) { const d = Math.hypot(e.x - u.x, e.y - u.y); if (d < m) { m = d; o = e; } } }
      if (o && u.clase === 'tropa') this.golpes.push({ x: o.x, y: o.y, t: 1.1 });
    }
    this.agresor = null; this.hpVisto = u.hp;
    this.hpBarra = lerp(this.hpBarra, u.hp / u.hpMax, Math.min(1, dt * 10));
    // golpe del arma
    const a = this.arma, dur = lim(u.cadencia * 0.5, 0.2, 0.42);
    if (u.ultimoGolpe !== a.ult && u.ultimoGolpe !== undefined) { a.ult = u.ultimoGolpe; a.combo++; if (u.clase === 'torre' || u.alcance >= 2) this.mundo.sacudir(u.clase === 'torre' || u.dano > 200 ? 0.35 : 0.1); }
    a.golpe = lim(1 - (this.B.t - Math.max(u.ultimoGolpe, this.tGesto ?? -9)) / dur, 0, 1);
    a.listo = u.dano > 0 ? lim(u.tAtk / (u.cadencia * 0.85), 0, 1) : 1;
    a.fuego = this.disparando; a.t = this.t;
    const quiere = u.clase === 'tropa' && u.estado === 'mover' ? 1 : 0;
    a.mov = lerp(a.mov, quiere, Math.min(1, dt * 9));
    a.anda += dt * (u.clase === 'tropa' ? 6 + this.B.velControl(u) * 1.6 : 6); a.vai = Math.sin(a.anda) * a.mov;
    const pie = Math.floor(a.anda * 0.5 / Math.PI + 0.5);
    if (pie !== this.pie) { this.pie = pie; if (a.mov > 0.5 && !u.aereo) sonido.play('paso'); }
    a.baja = Math.max(this.tr && this.tr.k < 0.75 ? 1 : 0, a.baja - dt * 3.2);
    a.gira = lerp(a.gira, lim(this.jx, -1, 1), Math.min(1, dt * 7));
    a.incl = a.gira * 0.04;
  }

  // ---------------------------------------------------------------- cámara

  oculto() { return this.yo && (!this.tr || this.tr.k > 0.82) ? this.yo : null; }

  poner(dt = 0) {
    const v = this.vista;
    let m;
    if (this.muerte) {
      const q = this.muerte, k = suave(Math.min(1, q.t / 0.9));
      m = { x: q.x - Math.cos(this.ang) * k * 2.2, y: q.y - Math.sin(this.ang) * k * 2.2, h: q.h + k * 2.4, ang: this.ang, pitch: lerp(this.pitch, -0.75, k), roll: 0.14 * (1 - k) };
    } else if (this.yo) {
      const u = this.yo, torre = u.clase === 'torre', al = this.alphaYo ?? 1;
      const x = lerp(u.px, u.x, al), y = lerp(u.py, u.y, al);
      let h = torre ? OJO_TORRE : ojoDe(u.carta, u.tam);
      if (!torre) {
        const a = this.arma;
        h += Math.abs(Math.sin(a.anda * 0.5)) * 0.06 * a.mov + (u.aereo ? Math.sin(this.t * 1.9) * 0.06 : 0);
        if (u.ctrl && u.ctrl.esquivando > 0) h -= 0.16;
        if (u.cruzaRio && u.y > RIO_A + 0.1 && u.y < RIO_B - 0.1 && !PUENTES.some((p) => Math.abs(u.x - p.x) < p.w / 2)) h = Math.max(0.35, h - 0.55);
        if (u.desplegando > 0 && u.despliegueTotal - u.desplegando < 0.28) h += 0.6;
        u.ctrl.ojo = h;
        h += u.alto || 0; // en el aire: cama elástica o salto
      }
      m = { x, y, h, ang: this.ang, pitch: this.pitch, roll: -this.arma.gira * 0.018 + this.rojo * 0.03 * Math.sin(this.t * 30) };
      if (torre) { m.x += Math.cos(this.ang) * 0.35; m.y += Math.sin(this.ang) * 0.35; }
    } else m = v;
    if (this.tr) {
      const t = this.tr; t.k = Math.min(1, t.k + dt / t.dur);
      const k = suave(t.k), d = t.de, dist = Math.hypot(m.x - d.x, m.y - d.y);
      Object.assign(v, { x: lerp(d.x, m.x, k), y: lerp(d.y, m.y, k), h: lerp(d.h, m.h, k) + Math.sin(k * Math.PI) * dist * 0.1, ang: d.ang + dif(m.ang, d.ang) * k, pitch: lerp(d.pitch, m.pitch, k), roll: m.roll * k });
      if (t.k >= 1) this.tr = null;
    } else Object.assign(v, m);
    const im = this.yo && this.yo.ctrl && this.yo.ctrl.imp, rapido = this.yo && (this.yo.cargando || (this.yo.ctrl && this.yo.ctrl.esquivando > 0));
    this.fovX = lerp(this.fovX || 0, im ? 15 : rapido ? 9 : this.yo && this.yo.furiaHasta > this.B.t ? 6 : 0, Math.min(1, dt * 10));
    this.mundo.fov(this.fovX);
    this.mundo.camara(v.x, v.y, v.h, v.ang, v.pitch, v.roll);
    // de dónde salen los tiros: de la mano, no del medio de la cara
    const c = this.mundo.cam.position, lado = this.yo && this.yo.clase === 'torre' ? 0 : 0.24;
    this.mundo.boca = { x: c.x + Math.cos(v.ang) * 0.9 - Math.sin(v.ang) * lado, y: c.y - 0.3 + Math.sin(v.pitch) * 0.9, z: c.z + Math.sin(v.ang) * 0.9 + Math.cos(v.ang) * lado };
  }

  // ---------------------------------------------------------------- dedos, mouse y teclado

  mirar(dx, dy, k = 1) {
    // cerca de un enemigo la mira se frena un poquito, así no te pasás de largo
    const f = 0.0056 * this.sens * k * (this.blanco ? 0.72 : 1);
    this.ang += dx * f;
    this.pitch = lim(this.pitch - dy * f * 0.85 * (this.inv ? -1 : 1), -1.25, 0.95);
    this.arma.giraX = lim(this.arma.giraX + dx * 0.02, -1.4, 1.4); this.arma.giraY = lim(this.arma.giraY + dy * 0.02, -1.2, 1.2);
    if (Math.abs(dx) + Math.abs(dy) > 1) this.ultimoGiro = this.t;
  }

  soltarFuego() { this.fuego = false; this.fuegoRaton = false; }

  controles() {
    const D = this.dom, dedos = this.dedos;
    const agarrar = (el, e, d) => { e.preventDefault(); sonido.desbloquear?.(); try { el.setPointerCapture(e.pointerId); } catch (x) { /* ya se soltó */ } dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), ...d }); };
    const mover = (e) => {
      const d = dedos.get(e.pointerId);
      if (!d) return;
      e.preventDefault();
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.x = e.clientX; d.y = e.clientY;
      if (d.rol === 'mover') {
        const R = this.radio; let vx = d.x - d.x0, vy = d.y - d.y0; const L = Math.hypot(vx, vy);
        if (L > R) { d.x0 += vx * (1 - R / L); d.y0 += vy * (1 - R / L); vx = d.x - d.x0; vy = d.y - d.y0; } // la palanca sigue al dedo
        const m = Math.min(1, L / R), z = m < 0.14 ? 0 : (m - 0.14) / 0.86, n = Math.hypot(vx, vy) || 1;
        this.jx = (vx / n) * Math.min(1, z * 1.25); this.jy = (-vy / n) * Math.min(1, z * 1.25);
      } else if (d.rol === 'carta') {
        // se apunta arrastrando; si volvés con el dedo a las cartas, no se tira
        this.mirar(dx, dy, 0.7);
        d.lejos = Math.max(d.lejos || 0, d.y0 - d.y);
        if (this.preview) this.preview.cancela = d.lejos > 60 && d.y > D.mano.getBoundingClientRect().top;
      } else this.mirar(dx, dy);
    };
    const soltar = (e) => {
      const d = dedos.get(e.pointerId);
      if (!d) return;
      dedos.delete(e.pointerId);
      if (d.rol === 'mover') { this.jx = this.jy = 0; }
      if (d.rol === 'fuego') { this.fuego = false; D.atacar.classList.remove('apretado'); }
      if (d.rol === 'carta') { const p = this.preview; this.preview = null; if (e.type === 'pointerup' && p && !p.cancela) this.tirar(p.slot); D.mano.querySelectorAll('.elegida').forEach((x) => x.classList.remove('elegida')); }
    };
    const Z = D.toques;
    this.oir(Z, 'pointerdown', (e) => {
      if (e.pointerType === 'mouse') {
        if (document.pointerLockElement !== Z) { Z.requestPointerLock?.(); return; }
        if (e.button === 0) this.fuegoRaton = true; else if (e.button === 2) this.especial();
        return;
      }
      const r = this.cont.getBoundingClientRect(), izq = e.clientX - r.left < r.width * 0.46;
      const hay = [...dedos.values()].some((d) => d.rol === 'mover');
      agarrar(Z, e, { rol: izq && !hay ? 'mover' : 'mirar' });
    });
    this.oir(document, 'mousemove', (e) => { if (document.pointerLockElement === Z && !this.menuAbierto) this.mirar(lim(e.movementX, -120, 120), lim(e.movementY, -120, 120), 0.45); });
    this.oir(document, 'mouseup', () => { this.fuegoRaton = false; });
    this.oir(Z, 'touchstart', (e) => e.preventDefault(), { passive: false }); // que en el iPhone no vuelva a la página anterior al arrastrar desde el borde
    this.oir(Z, 'contextmenu', (e) => e.preventDefault());
    this.oir(D.atacar, 'pointerdown', (e) => { agarrar(D.atacar, e, { rol: 'fuego' }); this.fuego = true; this.toqueFuego = this.t; D.atacar.classList.add('apretado'); });
    this.oir(D.esquivar, 'pointerdown', (e) => { agarrar(D.esquivar, e, { rol: 'mirar' }); this.esquivar(); });
    this.oir(D.especial, 'pointerdown', (e) => { agarrar(D.especial, e, { rol: 'mirar' }); this.especial(); });
    if (this.op.caos) { this.oir(D.caos, 'click', (e) => { const b = e.target.closest('[data-i]'); if (b) this.op.caos.elegir(+b.dataset.i); }); for (const f of [D.modsRival, D.modsYo]) this.oir(f, 'click', (e) => { const b = e.target.closest('[data-c]'); if (b) this.pista(this.op.caos.texto(b), 3.5); }); }
    this.oir(D.cambiar, 'pointerdown', (e) => { agarrar(D.cambiar, e, { rol: 'nada' }); this.cambiar(); });
    this.oir(D.mano, 'pointerdown', (e) => {
      const el = e.target.closest('[data-slot]');
      if (!el || this.preview || this.introHasta || this.pausado || this.frenada) return;
      agarrar(D.mano, e, { rol: 'carta' });
      this.preview = { slot: +el.dataset.slot };
      el.firstElementChild?.classList.add('elegida');
      sonido.play('carta');
    });
    for (const el of [Z, D.atacar, D.esquivar, D.especial, D.cambiar, D.mano]) { this.oir(el, 'pointermove', mover); this.oir(el, 'pointerup', soltar); this.oir(el, 'pointercancel', soltar); }
    this.oir(this.cont, 'touchmove', (e) => { if (!e.target.closest('.fps-menu, .caos')) e.preventDefault(); }, { passive: false });
    this.oir(D.pausa, 'click', () => this.pausar());
    this.oir(window, 'keydown', (e) => {
      if (e.repeat || this.op.escribiendo?.()) return;
      const k = e.key.toLowerCase();
      if (k === 'escape' || k === 'p') { if (this.menuAbierto) this.seguir(); else this.pausar(); return; }
      if (this.menuAbierto) return;
      if (this.frenada) { if (k === '1' || k === '2') this.op.caos.elegir(+k - 1); return; }
      this.teclas.add(k);
      if (k === ' ') { e.preventDefault(); this.esquivar(); }
      if (k === 'f' || k === 'r') this.especial();
      if (k === 'e' || k === 'tab' || k === 'q') { e.preventDefault(); this.cambiar(); }
      if ('1234'.includes(k)) this.tirar(+k - 1);
    });
    this.oir(window, 'keyup', (e) => this.teclas.delete(e.key.toLowerCase()));
    this.oir(window, 'blur', () => { this.teclas.clear(); this.soltarFuego(); });
    this.oir(document, 'visibilitychange', () => { if (document.hidden && !this.red) this.pausar(); });
    this.oir(window, 'resize', () => this.medir());
    this.oir(window, 'orientationchange', () => setTimeout(() => this.vivo && this.medir(), 250));
  }

  // Lo que hacen los dedos pasa al personaje
  entrada(dt) {
    const T = this.teclas, tec = (...k) => (k.some((x) => T.has(x)) ? 1 : 0);
    let jx = this.jx, jy = this.jy;
    const kx = tec('d', 'arrowright') - tec('a', 'arrowleft'), ky = tec('w', 'arrowup') - tec('s', 'arrowdown');
    if (kx || ky) { const L = Math.hypot(kx, ky); jx = kx / L; jy = ky / L; }
    this.arma.giraX *= Math.exp(-dt * 9); this.arma.giraY *= Math.exp(-dt * 9);
    this.rojo = Math.max(0, this.rojo - dt * 1.5);
    this.marcaT = Math.max(0, this.marcaT - dt);
    const u = this.yo;
    if (!u || !u.ctrl || !u.viva) { this.blanco = null; this.disparando = false; return; }
    const c = u.ctrl;
    const co = Math.cos(this.ang), se = Math.sin(this.ang);
    c.mx = co * jy - se * jx; c.my = se * jy + co * jx;
    c.ang = this.ang; c.pitch = this.pitch;
    if (u.clase === 'torre') c.ojo = 3.4; // la bala sale de la mitad de la torre: así no hace falta apuntar tan abajo
    this.blanco = u.dano > 0 ? this.B.blancoMira(u) : null;
    const ojo = u.clase === 'torre' ? OJO_TORRE : c.ojo;
    c.dist = this.pitch < -0.02 ? ojo / Math.tan(-this.pitch) : 40;
    const listo = !this.introHasta && !this.frenada && this.B.fase !== 'fin' && !(this.tr && this.tr.k < 0.7);
    this.disparando = listo && (this.fuego || this.fuegoRaton || (this.auto && !!this.blanco && u.clase === 'tropa'));
    c.fuego = this.disparando;
    // ayuda para apuntar: mientras pegás, la mira se va sola hacia el que tenés adelante
    const o = this.blanco;
    if (o && this.disparando) {
      const D = Math.hypot(o.x - u.x, o.y - u.y) || 1, cerca = u.alcance < 2 && u.clase === 'tropa';
      const quieto = this.t - (this.ultimoGiro || -9) > 0.12;
      const f = Math.min(1, dt * (cerca ? 5 : 3.2) * (quieto ? 1 : 0.35));
      this.ang += dif(Math.atan2(o.y - u.y, o.x - u.x), this.ang) * f;
      // para arriba y abajo solo ayuda si le estás errando: si ya apuntás a la cabeza, no te la saca de ahí
      const a0 = o.clase === 'torre' ? 1.2 : vueloU(o) + (o.alto || 0), a1 = o.clase === 'torre' ? 3.4 : a0 + alturaDe(o.carta, o.tam), mide = (h) => lim(Math.atan2(h - ojo, Math.max(0.9, D)), -0.7, 0.8);
      const p0 = mide(a0 + (a1 - a0) * 0.25), p1 = mide(a0 + (a1 - a0) * 0.95), va = this.pitch < p0 ? mide(a0 + (a1 - a0) * 0.45) : this.pitch > p1 ? mide(a0 + (a1 - a0) * 0.75) : null;
      if (quieto && va !== null) this.pitch += (va - this.pitch) * f * 0.6;
    }
    c.cabeza = this.enCabeza(u, o);
    // empujando contra el río: se cruza por los puentes
    if (!this.yaRio && u.clase === 'tropa' && !u.aereo && !u.cruzaRio && Math.abs(c.my) > 0.5 && !PUENTES.some((b) => Math.abs(u.x - b.x) < b.w / 2 + 0.2) && (c.my < 0 ? Math.abs(u.y - RIO_B) < 0.9 : Math.abs(u.y - RIO_A) < 0.9)) {
      this.tRio = (this.tRio || 0) + dt; if (this.tRio > 0.6) { this.yaRio = true; this.pista('El río se cruza por los puentes de madera', 3.5); }
    }
    if (this.preview) this.preview.p = this.lugar(this.preview.slot);
    const p = this.preview;
    if (p && p.p && !p.cancela) { const s = CARTAS[p.id].stats; this.mundo.ponerMarca(p.p, p.hechizo ? s.area || s.ancho / 2 || 1.5 : 0.9, this.B.jug[0].elixir >= this.B.costoDe(0, p.id) ? '#7dff8a' : '#ff6a6a'); } else this.mundo.ponerMarca(null);
  }

  // ¿La mira está en la cabeza del que tengo adelante? (solo los que tiran de lejos)
  enCabeza(u, o) {
    if (!o || o.clase !== 'tropa' || u.alcance < 2) return false;
    const al = alturaDe(o.carta, o.tam), z = vueloU(o) + (o.alto || 0), M = this.mundo;
    const a = M.proyectar(o.x, o.y, z + al * 0.86), b = M.proyectar(o.x, o.y, z);
    if (!a || !b) return false;
    const R = Math.max(10, Math.abs(b.y - a.y) * 0.2);
    return Math.abs(a.x - this.w / 2) < R * 1.15 && Math.abs(a.y - this.h * M.centro) < R;
  }

  especial() {
    const u = this.yo, B = this.B;
    if (!u || !u.ctrl || this.introHasta || this.frenada || this.pausado || B.fase === 'fin') return;
    const D = this.dom.especial, e = especialDe(u);
    if (faltaEspecial(B, u) > 0) { sonido.play('error'); D.classList.remove('no'); void D.offsetWidth; D.classList.add('no'); return; }
    if (!(this.yo1p ? this.yo1p.especial() : usarEspecial(B, u))) return;
    this.marca.especiales++; this.tGesto = B.t; this.arma.combo++;
    vibrar('fuerte'); this.mundo.sacudir(0.25);
    if (this.op.numeros !== false) this.nombreEsp = { t: 0.9, txt: `${e.i} ¡${e.n}!` };
    this.eventos();
  }

  esquivar() {
    const u = this.yo;
    if (!u || this.introHasta || this.frenada) return;
    if (u.clase === 'torre') { this.pista('Desde la torre no se esquiva: tirá una tropa'); return; }
    if (this.B.esquivar1p(u)) { vibrar('toque'); this.eventos(); }
  }

  // Adónde cae la carta: donde mirás (o sobre el enemigo que tenés adelante, si es un hechizo)
  lugar(slot) {
    const id = this.B.jug[0].mano[slot], c = CARTAS[id], hechizo = c.tipo === 'hechizo';
    const v = this.vista, torre = !this.yo || this.yo.clase === 'torre';
    const max = hechizo ? (torre ? 24 : 17) : torre ? 12.5 : 8;
    let d = this.pitch < -0.04 ? v.h / Math.tan(-this.pitch) : hechizo ? max * 0.55 : max;
    d = lim(d, 1.3, max);
    let x = v.x + Math.cos(this.ang) * d, y = v.y + Math.sin(this.ang) * d;
    if (hechizo && !c.stats.cura && this.pitch > -0.3) {
      let mp = 0.24;
      for (const e of this.B.ents) {
        if (!e.viva || e.team !== 1) continue;
        const D = Math.hypot(e.x - v.x, e.y - v.y); if (D > max) continue;
        const a = Math.abs(dif(Math.atan2(e.y - v.y, e.x - v.x), this.ang)) + Math.abs(Math.atan2((e.aereo ? 1.6 : 0.6) - v.h, D) - this.pitch) * 0.5 + (e.clase === 'torre' ? 0.05 : 0);
        if (a < mp) { mp = a; x = e.x; y = e.y; }
      }
    }
    if (this.preview) { this.preview.id = id; this.preview.hechizo = hechizo; }
    return this.B.lugarCarta(0, id, x, y);
  }

  tirar(slot) {
    if (this.introHasta || this.frenada || this.B.fase === 'fin' || this.pausado) return;
    const id = this.B.jug[0].mano[slot], c = CARTAS[id];
    const el = this.dom.mano.children[slot];
    if (this.B.jug[0].elixir < this.B.costoDe(0, id)) { sonido.play('error'); this.pista('Te falta elixir'); el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); return; }
    const p = this.lugar(slot);
    if (!p) { sonido.play('error'); return; }
    if (this.yo1p) {
      // la tira el anfitrión: cuando la tropa aparece, me meto en ella
      if (!this.red.jugar(slot, id, p.x, p.y)) { sonido.play('error'); return; }
      vibrar('toque'); (this.usadas = this.usadas || {})[id] = (this.usadas[id] || 0) + 1;
      return;
    }
    if (this.red && this.red.esperando()) { sonido.play('error'); return; }
    const antes = this.B.sigId;
    if (this.B.jugar(0, slot, p.x, p.y) !== 'ok') { sonido.play('error'); return; }
    vibrar('toque');
    (this.usadas = this.usadas || {})[id] = (this.usadas[id] || 0) + 1;
    this.eventos();
    if (c.tipo !== 'tropa') return;
    const u = this.B.ents.find((e) => e.id >= antes && e.team === 0 && e.clase === 'tropa' && e.carta === id);
    if (u) this.nacio(u, id);
  }

  // invitado: el anfitrión avisó qué tropa salió de mi carta; hay que esperar a verla
  llegaron() {
    const e = this.espero;
    if (!e) return;
    const u = this.B.ents.find((x) => x.id === e.id);
    if (u) { this.espero = null; this.nacio(u, u.carta); } else if (this.t - e.t > 3) this.espero = null;
  }

  // Salió una tropa mía: si estaba en la torre me meto en ella
  nacio(u, id) {
    if (!this.yo || this.yo.clase === 'torre') { this.tomar(u); if (!this.yaPista) { this.yaPista = true; this.pista(u.alcance < 2 ? `¡Sos ${CARTAS[id].nombre}! Acercate y mantené apretado el botón rojo` : `¡Sos ${CARTAS[id].nombre}! Apuntá y mantené apretado el botón rojo`, 5); } } else {
      this.nueva = u; this.dom.cambiar.classList.remove('late'); void this.dom.cambiar.offsetWidth; this.dom.cambiar.classList.add('late');
      if (!this.yaPista2) { this.yaPista2 = true; this.pista(`${CARTAS[id].nombre} pelea solo. Tocá Cambiar para manejarlo`, 3.5); }
    }
  }

  // ---------------------------------------------------------------- eventos del motor

  eventos() {
    const B = this.B, yo = this.yo;
    if (this.red && B.eventos.length) this.red.eventos(B.eventos);
    for (const e of B.eventos) {
      this.mundo.evento(e, B, yo);
      this.sonar(e);
      switch (e.tipo) {
        case 'golpe': if (yo && e.team === 1 && (e.a === yo.id || Math.abs(e.x - yo.x) + Math.abs(e.y - yo.y) < 0.05)) this.agresor = { x: e.ox, y: e.oy }; break;
        case 'acierto': if (e.team === 0) this.acierto(e); else if (e.mata && yo && e.id === yo.id) this.matoRival = true; else if (e.team === 1 && e.sub && yo && e.id === yo.id) this.pista(e.sub === 'marulo' ? '¡Te dio en el marulo!' : e.sub === 'espalda' ? '¡Te pegó por la espalda!' : '¡Te sorprendió!', 1.2); break;
        case 'racha': this.festejar(e); break;
        case 'campeon': if (e.team === 1) { const n = CARTAS[e.carta].nombre; if (!this.yaCampeon) { this.yaCampeon = true; this.aviso(`👑 ¡OJO!<small>${this.otro} se metió en ${n}</small>`, 'naranja'); } else this.pista(`👑 ${this.otro} ahora es ${n}`, 2.2); } break;
        case 'cayoHeroe': if (e.team === 1 && e.racha >= 3) this.medalla('corte'); break;
        case 'bajoHeroe': if (e.team === 0) this.masTxt('+2 elixir', '#f7a8ff'); break;
        case 'cosaSale': if (!this.yaCosa) { this.yaCosa = true; this.pista('Aparecieron cosas para agarrar: pasales por arriba', 4); } break;
        case 'cosaVa': if (yo && e.uid === yo.id) { const c = COSAS[e.sub]; this.marca.cosas++; this.pista(`${c.i} ${c.n}: ${c.d}`, 2.4); vibrar('fuerte'); } break;
        case 'cama': if (yo && e.team === 0 && yo.ctrl && yo.ctrl.imp) { vibrar('fuerte'); this.pistaCama(); } break;
        case 'planchazo': if (yo && e.team === 0 && Math.hypot(e.x - yo.x, e.y - yo.y) < 0.6) { vibrar('golpe'); this.freno(45); } break;
        case 'esquiva': this.arma.baja = 0.35; break;
        case 'torreCae': vibrar('torre'); break;
        case 'corona':
          this.dom.cor[e.team].querySelector('b').textContent = Math.min(3, e.total);
          this.dom.cor[e.team].classList.remove('salta'); void this.dom.cor[e.team].offsetWidth; this.dom.cor[e.team].classList.add('salta');
          if (e.total < 3) this.aviso(e.team === 0 ? '¡TORRE DESTRUIDA!' : '¡PERDISTE UNA TORRE!', e.team === 0 ? '' : 'naranja');
          break;
        case 'doble': this.aviso('¡ELIXIR x2!<small>Último minuto</small>', 'morado'); sonido.acelerarMusica(); break;
        case 'extra': this.aviso('¡MUERTE SÚBITA!<small>La próxima torre gana · Elixir x3</small>', 'naranja'); break;
        case 'fin': this.fin(e); break;
      }
    }
    B.eventos.length = 0;
  }

  // Cada cosa suena de donde está: a la izquierda, a la derecha, más bajito de lejos
  sonar(e) {
    if (e.x === undefined || e.tipo === 'torreCae' || e.tipo === 'corona') { sonido.evento(e); return; }
    const v = this.vista, dx = e.x - v.x, dy = e.y - v.y, D = Math.hypot(dx, dy);
    sonido.desde(D < 0.8 ? 0 : Math.sin(dif(Math.atan2(dy, dx), v.ang)) * Math.min(1, D / 3), lim(1.12 - D / 20, 0.16, 1), () => sonido.evento(e));
  }

  medalla(id) { this.marca.dar([], id); this.mostrarMedalla(id); }
  mostrarMedalla(id) { if (this.medallas.length < 4) this.medallas.push(id); }
  masTxt(txt, col) { this.sueltos = this.sueltos || []; this.sueltos.push({ txt, col, t: 1.4 }); }
  pistaCama() { if (!this.yaCama) { this.yaCama = true; this.pista('En el aire elegís adónde caer: si caés arriba de alguien, lo aplastás', 3.6); } }

  // Racha de bajas sin que te bajen
  festejar(e) {
    if (e.team !== 0) { if (e.n >= 5) this.pista(`${this.otro} viene de ${e.n} bajas seguidas. ¡Paralo!`, 2.6); return; }
    const r = RACHAS.find((q) => q[0] === e.n), [n, d] = r ? [r[1], r[2]] : [`¡${e.n} SEGUIDAS!`, 'Especial listo y +2 de elixir'];
    this.aviso(`${n}<small>${d}</small>`, 'morado'); sonido.play('racha'); vibrar('victoria');
    if (this.op.locutor) setTimeout(() => sonido.decir(n.toLowerCase(), { pitch: 0.9, rate: 1.05, prio: 4 }), 120);
  }

  acierto(e) {
    const o = this.B.ents.find((x) => x.id === e.id) || null;
    if (e.cant < 0.5) return;
    this.marcaMata = e.mata || (this.marcaMata && this.marcaT > 0.08); this.marcaT = 0.22; this.marcaSub = e.sub || (this.marcaT > 0.1 ? this.marcaSub : '');
    sonido.play(e.mata ? 'acierto-mata' : e.sub === 'marulo' ? 'marulo' : e.sub ? 'critico' : 'acierto');
    if (e.sub) { this.mundo.sacudir(0.22); if (o && !e.mata) this.freno(28); }
    for (const id of this.marca.acierto(e, o, this.yo, this.B.t)) this.mostrarMedalla(id);
    if (o && this.op.numeros) {
      const n = this.numeros.find((q) => q.id === e.id && q.t > 0.75);
      if (n) { n.cant += e.cant; n.t = 0.95; n.sub = n.sub || e.sub; } else this.numeros.push({ id: e.id, x: o.x, y: o.y, z: o.clase === 'torre' ? 2.6 : vueloU(o) + (alturaDe(o.carta) || 1) * 0.9, cant: e.cant, sub: e.sub, t: 0.95, dx: (Math.random() - 0.5) * 26 });
    }
    if (e.mata) {
      vibrar('golpe'); this.freno(e.rival ? 130 : 42);
      if (e.clase === 'tropa') {
        const b = this.bajasTxt.find((q) => q.carta === e.carta);
        if (b) { b.n++; b.t = 2.2; } else this.bajasTxt.push({ carta: e.carta, n: 1, t: 2.2 });
        if (this.bajasTxt.length > 3) this.bajasTxt.shift();
      }
    }
  }

  fin(e) {
    this.preview = null; this.soltarFuego(); this.jx = this.jy = 0;
    if (this.menuAbierto) this.seguir();
    this.medallas.length = 0; this.frenada = false;
    this.lentoHasta = performance.now() + 1500;
    sonido.pararMusica();
    const g = e.ganador;
    vibrar(g === 0 ? 'victoria' : g === 1 ? 'derrota' : 'golpe');
    setTimeout(() => { if (!this.vivo) return; sonido.play(g === 0 ? 'victoria' : g === 1 ? 'derrota' : 'empate'); this.aviso(g === 0 ? '¡VICTORIA!' : g === 1 ? 'DERROTA' : 'EMPATE', g === 1 ? 'naranja' : ''); }, 900);
    this.finEn = performance.now() + 3600;
    if (document.pointerLockElement) document.exitPointerLock();
  }

  // ---------------------------------------------------------------- pausa

  pausar() {
    if (this.pausado || this.menuAbierto || !this.vivo || this.B.fase === 'fin') return;
    this.menuAbierto = true;
    this.pausado = !this.red; // con un amigo la batalla no se puede frenar
    this.dedos.clear(); this.jx = this.jy = 0; this.soltarFuego(); this.preview = null; this.teclas.clear();
    this.dom.atacar.classList.remove('apretado');
    if (document.pointerLockElement) document.exitPointerLock();
    if (!this.red) sonido.pararMusica();
    sonido.play('boton');
    const m = this.dom.menu, caja = m.firstElementChild;
    const sw = (id, txt, on) => `<div class="ajuste"><span>${txt}</span><button class="interruptor ${on ? 'si' : ''}" data-sw="${id}"></button></div>`;
    caja.innerHTML = `<h2>${this.red ? 'Ajustes' : 'Pausa'}</h2>${this.red ? '<p>La batalla sigue mientras tanto.</p>' : ''}
      <div class="aj-grupo"><div class="ajuste"><span>👁️ Velocidad para girar</span></div><input type="range" class="deslizador" min="40" max="220" value="${Math.round(this.sens * 100)}" aria-label="Velocidad para girar">
      ${sw('auto', '⚔️ Atacar solo al apuntar', this.auto)}${sw('inv', '↕️ Invertir arriba y abajo', this.inv)}</div>
      <div class="botonera"><button class="btn-rojo" data-a="salir">Rendirse</button><button class="btn-verde" data-a="seguir">Seguir</button></div>`;
    m.classList.remove('oculto');
    const r = caja.querySelector('input'), pinta = () => r.style.setProperty('--v', ((r.value - 40) / 180) * 100 + '%');
    pinta();
    r.oninput = () => { this.sens = r.value / 100; localStorage.setItem('fortines-fps-sens', this.sens); pinta(); };
    caja.onclick = (e) => {
      const s = e.target.closest('[data-sw]'), a = e.target.closest('[data-a]');
      if (s) { const k = s.dataset.sw; this[k] = !this[k]; localStorage.setItem('fortines-fps-' + k, this[k] ? 'si' : 'no'); s.classList.toggle('si', this[k]); sonido.play('boton'); }
      if (a && a.dataset.a === 'seguir') this.seguir();
      if (a && a.dataset.a === 'salir') { this.seguir(); if (this.red) this.red.rendirse(); else { this.B.terminar(1, 'rendicion'); this.eventos(); } }
    };
  }
  seguir() { if (!this.menuAbierto) return; sonido.play('boton'); this.dom.menu.classList.add('oculto'); this.menuAbierto = this.pausado = false; if (this.red) return; this.ultimo = performance.now(); sonido.iniciarMusica(this.B.multElixir > 1 ? 150 : 128); sonido.lluvia(this.op.paleta === 'villa'); }

  // ---------------------------------------------------------------- pantalla

  medir() {
    this.w = this.cont.clientWidth || innerWidth; this.h = this.cont.clientHeight || innerHeight;
    this.apaisado = this.arma.apaisado = this.w > this.h;
    this.cont.classList.toggle('apaisado', this.apaisado);
    this.car.medir(this.w, this.h);
    this.mundo.medir();
    const r = this.caja = this.cont.getBoundingClientRect(), caja = this.dom.mano.getBoundingClientRect();
    this.radio = this.apaisado ? 52 : 58;
    this.base = this.apaisado ? this.h + 6 : caja.height ? caja.top - r.top - 8 : this.h - 150;
    const p = this.dom.pausa.getBoundingClientRect();
    this.sa = p.height ? { arriba: p.top - r.top, der: p.left - r.left } : { arriba: 10, der: 10 };
    this.sucio = true;
  }

  pintarYo() {
    const u = this.yo, D = this.dom;
    D.cara.innerHTML = '';
    if (u.clase === 'torre') { D.cara.textContent = '🏰'; D.nombre.textContent = 'Torre del rey'; } else { const i = document.createElement('img'); i.src = foto3d(u.carta) || this.op.imgCarta(u.carta); D.cara.appendChild(i); D.nombre.textContent = CARTAS[u.carta].nombre; }
    D.cara.classList.remove('entra'); void D.cara.offsetWidth; D.cara.classList.add('entra');
    this.cont.classList.toggle('en-torre', u.clase === 'torre');
    const lejos = u.clase === 'torre' || u.alcance >= 2;
    const e = especialDe(u); D.especial.firstElementChild.textContent = e.i; D.especial.children[1].textContent = e.n; this.espVisto = undefined;
    if (this.B.t > 1 && !this.yaEsp && u.clase === 'tropa') { this.yaEsp = true; setTimeout(() => this.vivo && this.yo === u && this.pista(`${e.i} ${e.n}: ${e.d}`, 4), 5200); }
    D.atacar.firstElementChild.textContent = u.dano > 0 ? (lejos ? '🎯' : '⚔️') : '✋';
  }

  // La torta que se vacía en cada botón: de a saltitos, y solo se toca si cambió (cada cambio hace repintar el botón)
  reloj360(el, k) { const v = Math.ceil(k * 24) / 24; if (el._k !== v) { el._k = v; el.style.setProperty('--k', v.toFixed(3)); } }

  domHud() {
    const D = this.dom, B = this.B, j = B.jug[0], u = this.yo;
    if (this.pistaT && this.t > this.pistaT) { this.pistaT = 0; D.pista.classList.remove('ver'); }
    const s = Math.max(0, Math.ceil(B.restante)), txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (txt !== this.relojTxt) {
      this.relojTxt = txt; D.reloj.textContent = txt; D.reloj.classList.toggle('urgente', s <= 30);
      if (s <= 10 && s > 0 && B.fase !== 'fin' && B.t > 1) { this.contar(s); sonido.play('tic'); }
    }
    if (j.mano.join() !== this.manoVista.join()) {
      if (D.mano.children.length !== 4) D.mano.innerHTML = '<div data-slot="0"></div><div data-slot="1"></div><div data-slot="2"></div><div data-slot="3"></div>';
      for (let i = 0; i < 4; i++) if (j.mano[i] !== this.manoVista[i]) { const h = D.mano.children[i]; h.innerHTML = ''; const el = this.op.crearCarta(j.mano[i], { clase: this.manoVista.length ? 'entra' : '' }), f = foto3d(j.mano[i]); if (f) el.querySelector('.arte').src = f; if (this.op.caos) this.op.caos.poner(el, j.mano[i]); h.appendChild(el); }
      this.manoVista = [...j.mano];
    }
    for (let i = 0; i < 4; i++) D.mano.children[i].firstElementChild.classList.toggle('cara', B.costoDe(0, j.mano[i]) > j.elixir || !!(this.yo1p && this.red.vista.slotsPendientes.has(i)));
    const ent = Math.floor(j.elixir);
    const an = Math.round(j.elixir * 20) / 2; if (an !== this.anElixir) { this.anElixir = an; D.relleno.style.transform = `translateX(${an - 100}%)`; }
    if (ent !== this.ent) { this.ent = ent; D.num.textContent = ent; }
    const ver = u || this.muerte?.u;
    if (ver) {
      const k = lim(u ? this.hpBarra : 0, 0, 1), hp = Math.max(0, Math.ceil(ver.hp));
      const av = Math.round(k * 200) / 2; if (av !== this.anVida) { this.anVida = av; D.vidaI.style.transform = `translateX(${av - 100}%)`; } D.vida.classList.toggle('poca', k < 0.3 && k > 0);
      if (this.hpTxt !== hp) { this.hpTxt = hp; D.vidaB.textContent = hp; }
    }
    if (u && u.ctrl) {
      this.reloj360(D.esquivar, u.clase === 'torre' ? 1 : lim(u.ctrl.tEsq / 3.2, 0, 1));
      D.esquivar.classList.toggle('apagado', u.clase === 'torre' || u.ctrl.tEsq > 0);
      const falta = faltaEspecial(B, u);
      this.reloj360(D.especial, falta); D.especial.classList.toggle('lista', falta <= 0);
      if (this.espVisto > 0 && falta <= 0) { sonido.play('esp-listo'); D.especial.classList.remove('avisa'); void D.especial.offsetWidth; D.especial.classList.add('avisa'); }
      this.espVisto = falta;
      this.reloj360(D.atacar, 1 - this.arma.listo);
      D.atacar.classList.toggle('en-mira', !!this.blanco);
    }
    // lo que tenés encima
    const t = B.t, ef = !u ? [] : [[u.furiaHasta, '😤'], [u.mateHasta, '🧉'], [u.filoHasta, '🔪'], [u.reflejoHasta, '🪞'], [u.humoHasta || (u.oculto ? t + 9 : 0), '👻'], [u.escudo > 0 ? t + 9 : 0, `🛡️<b>${Math.ceil(u.escudo)}</b>`]].filter((q) => q[0] > t);
    const r = Math.floor(this.marca.racha), est = (r >= 2 ? `<span class="racha">🔥<b>${r}</b></span>` : '') + ef.map(([h, i]) => `<span${h - t < 1.5 && !this.yo1p ? ' class="poco"' : ''}>${i}</span>`).join('');
    if (est !== this.efVisto) { this.efVisto = est; D.efectos.innerHTML = est; }
    if (this.medallas.length && this.t > this.tMedalla && this.t > (this.avisoHasta || 0)) { // de a una y sin taparse con los carteles
      const [i, n] = MEDALLAS[this.medallas.shift()];
      this.tMedalla = this.t + (this.medallas.length ? 0.75 : 1.15); this.medFin = this.t + 1.5;
      D.medalla.className = 'fps-medalla'; D.medalla.innerHTML = `<i>${i}</i><b>${n}</b>`; void D.medalla.offsetWidth; D.medalla.className = 'fps-medalla ver'; sonido.play('medalla');
    } else if (this.medFin && this.t > this.medFin) { this.medFin = 0; D.medalla.className = 'fps-medalla'; }
    if (this.red && this.t > (this.pingT || 0)) {
      this.pingT = this.t + 0.5;
      const p = this.red.ping, mudo = this.red.silencio > 2.5;
      D.ping.textContent = mudo ? '…' : p ? `${p} ms` : ''; D.ping.className = `fps-ping ${mudo || p > 280 ? 'malo' : p > 140 ? 'medio' : ''}`;
    }
    const n = this.elegibles().length;
    if (n !== this.nEleg) { this.nEleg = n; D.cambiar.classList.toggle('apagado', n < 2); }
  }

  // ---------------------------------------------------------------- con un amigo

  // Mensajitos rápidos y cartel de conexión
  armarRed(emotes) {
    const D = this.dom;
    D.emo.classList.remove('oculto');
    D.emos.innerHTML = emotes.map((t, i) => `<button data-i="${i}">${t}</button>`).join('');
    this.oir(D.emo, 'click', () => { sonido.play('boton'); D.emos.classList.toggle('oculto'); });
    this.oir(D.emos, 'click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; D.emos.classList.add('oculto'); if (this.red.emote(+b.dataset.i)) this.globo(emotes[+b.dataset.i], true); });
  }
  globo(txt, mio = false) {
    const g = this.dom.globo;
    g.innerHTML = mio ? '' : `<small>${this.red.nombre}</small>`; g.append(txt);
    g.className = 'fps-globo'; void g.offsetWidth; g.className = `fps-globo ver ${mio ? 'mio' : ''}`;
    if (!mio) sonido.play('carta');
    clearTimeout(this.tGlobo); this.tGlobo = setTimeout(() => g.classList.remove('ver'), 2600);
  }
  cartelRed(html) { const l = this.dom.lag; l.classList.toggle('oculto', !html); l.innerHTML = html; }
  esRival(e) { return e.team === 1 && (!!e.heroe || !!e.ctrl) && e.clase === 'tropa' || (!!this.red && e.team === 1 && (!!e.heroe || !!e.ctrl)); }

  minimapa() {
    const k = 8, c = document.createElement('canvas'); c.width = W * k; c.height = H * k;
    const x = c.getContext('2d'), P = PALETAS[this.op.paleta];
    x.fillStyle = P.pasto[0]; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = 'rgba(255,255,255,0.14)'; x.fillRect(2.4 * k, 0, 2.2 * k, H * k); x.fillRect(13.4 * k, 0, 2.2 * k, H * k);
    x.fillStyle = 'rgba(255,60,60,0.14)'; x.fillRect(0, 0, c.width, RIO_A * k); x.fillStyle = 'rgba(60,140,255,0.16)'; x.fillRect(0, RIO_B * k, c.width, c.height);
    x.fillStyle = P.agua[0]; x.fillRect(0, RIO_A * k, c.width, 2 * k);
    x.fillStyle = P.madera; for (const b of PUENTES) x.fillRect((b.x - b.w / 2) * k, (RIO_A - 0.3) * k, b.w * k, 2.6 * k);
    this.mapa = c;
  }

  // tus manos: las dibuja el mundo 3D por delante de todo
  manos() {
    const u = this.yo;
    if (!u || this.muerte || (this.tr && this.tr.k <= 0.7)) return null;
    return { id: u.clase === 'torre' ? 'torre' : u.carta, a: this.arma, base: this.base, esc: this.apaisado ? this.h / 470 : this.w / 390 };
  }

  pintarHud(dt) {
    const C = this.car, w = this.w, h = this.h, M = this.mundo, B = this.B, u = this.yo;
    const cy = h * M.centro; // el medio de la mirada
    C.empezar();
    this.barras(C);
    // textos sueltos del mundo y números de daño
    for (const t of M.textos) { const p = M.proyectar(t.x, t.y, t.z); if (p) C.texto(t, t.txt, p.x, p.y, lim((t.tam * 9) / p.d, 11, t.tam * 1.3), t.color, Math.min(1, t.t * 2.5)); }
    for (let i = this.numeros.length - 1; i >= 0; i--) {
      const n = this.numeros[i]; n.t -= dt;
      if (n.t <= 0) { this.numeros.splice(i, 1); continue; }
      const p = M.proyectar(n.x, n.y, n.z), q = 1 - n.t / 0.95;
      if (p) C.texto(n, `${Math.round(n.cant)}${n.sub === 'marulo' ? '!' : ''}`, p.x + n.dx * (0.5 + q), p.y - 34 * q - 6, lim(150 / p.d, 17, 32) * (q < 0.12 ? 1.35 - q * 3 : 1) * (n.sub ? 1.35 : 1), n.sub === 'marulo' ? '#ff6a5a' : n.sub ? '#ffb23a' : '#fff3a0', Math.min(1, n.t * 3));
    }
    // lo que se puede agarrar, para verlo de lejos
    for (const q of B.cosas || []) { const p = M.proyectar(q.x, q.y, 2.2); if (p && p.d > 4.5) C.texto(`cosa${q.sub}${q.x}${q.y}`, COSAS[q.sub].i, p.x, p.y + Math.sin(this.t * 3) * 3, lim(260 / p.d, 15, 30), '#fff', 0.95, 0); }
    this.bordes(C, w, h, u);
    // rojo en los bordes cuando te pegan (y latiendo si te queda poca vida)
    const poca = u && u.clase === 'tropa' && u.hp < u.hpMax * 0.3 ? 0.3 + 0.16 * Math.sin(this.t * 6) : 0;
    C.halo('rojo', '200,10,25', Math.max(this.rojo * 0.75, poca), 0.32);
    const lento = u && u.lentoT > 0 && u.lentoF < 1;
    C.halo('frio', '170,235,255', lento ? (u.lentoF === 0 ? 0.6 : 0.35) : 0, 0.3, 0.6);
    if (lento && u.lentoF === 0) C.texto('lento', u.efecto === 'helada' ? '¡Congelado!' : '¡Aturdido!', w / 2, h * 0.36, 26, '#dff6ff');
    C.halo('veneno', '110,220,50', u && u.venT > 0 ? 0.1 : 0, 0);
    if (u && (!this.tr || this.tr.k > 0.7)) this.mira(C, w / 2, cy);
    // de dónde viene el golpe
    for (let i = this.golpes.length - 1; i >= 0; i--) {
      const g = this.golpes[i]; g.t -= dt; if (g.t <= 0) { this.golpes.splice(i, 1); continue; }
      const a = dif(Math.atan2(g.y - this.vista.y, g.x - this.vista.x), this.vista.ang), R = Math.min(w, h) * 0.3, m = R * 0.978; // m: el medio del arco, para que gire alrededor de la mira
      C.poner(g, `golpe${R}`, R * 0.62 + 12, 24, (c) => { c.translate(0, m); c.beginPath(); c.arc(0, 0, R, -Math.PI / 2 - 0.3, -Math.PI / 2 + 0.3); c.lineWidth = 9; c.strokeStyle = 'rgba(30,5,15,0.6)'; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#ff4a4a'; c.stroke(); }, w / 2 + Math.sin(a) * m, cy - Math.cos(a) * m, Math.min(1, g.t * 1.6) * 0.9, 1, a);
    }
    if (this.nombreEsp) { const n = this.nombreEsp; n.t -= dt; if (n.t <= 0) this.nombreEsp = null; else C.texto('especial', n.txt, w / 2, cy - (this.apaisado ? 46 : 56) - (0.9 - n.t) * 10, 24, '#fff0a0', Math.min(1, n.t * 3)); }
    for (let i = (this.sueltos || []).length - 1; i >= 0; i--) { const q = this.sueltos[i]; q.t -= dt; if (q.t <= 0) { this.sueltos.splice(i, 1); continue; } C.texto(q, q.txt, w / 2, h - (this.apaisado ? 96 : 190) - (1.4 - q.t) * 26, 19, q.col, Math.min(1, q.t * 2)); }
    // a quién bajaste
    let yy = cy + (this.apaisado ? 44 : 64);
    for (let i = this.bajasTxt.length - 1; i >= 0; i--) { const b = this.bajasTxt[i]; b.t -= dt; if (b.t <= 0) { this.bajasTxt.splice(i, 1); continue; } C.texto(b, `Bajaste a ${CARTAS[b.carta]?.nombre || 'uno'}${b.n > 1 ? ` x${b.n}` : ''}`, w / 2, yy, 17, '#ffe27a', Math.min(1, b.t * 2)); yy += 22; }
    // el mapa chico tiene su lienzo y se redibuja uno de cada tres cuadros
    const L = this.dom.mapa, km = this.apaisado ? 3.5 : 4.4, mw = Math.ceil(W * km + 16), mh = Math.ceil(H * km + 16), mx = w - mw, my = this.sa.arriba - 6, k = C.dpr, sitio = `${mw},${mh},${mx},${my},${k}`;
    this.vezMapa = (this.vezMapa || 0) + 1;
    if (sitio !== this.sitioMapa) { this.sitioMapa = sitio; L.width = Math.round(mw * k); L.height = Math.round(mh * k); L.style.cssText = `width:${mw}px;height:${mh}px;left:${mx}px;top:${my}px`; this.vezMapa = 0; }
    if (this.vezMapa % 3 === 0 || !dt) { const x = L.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, mw, mh); x.translate(-mx, -my); this.mapita(x); }
    // palanca
    const d = [...this.dedos.values()].find((q) => q.rol === 'mover');
    const caja = this.caja, R = this.radio;
    const x0 = d ? d.x0 - caja.left : this.apaisado ? 118 : 84, y0 = d ? d.y0 - caja.top : this.apaisado ? this.h * 0.6 : this.base - 96;
    if (!(u && u.clase === 'torre' && !d)) {
      const al = d ? 0.85 : 0.4, kx = d ? lim(d.x - d.x0, -R, R) : 0, ky = d ? lim(d.y - d.y0, -R, R) : 0;
      C.poner('palanca', `p${R}`, R * 2 + 6, R * 2 + 6, (c) => { c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fillStyle = 'rgba(15,12,40,0.32)'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.65)'; c.stroke(); }, x0, y0, al);
      C.poner('perilla', `p${R}`, R * 0.9 + 6, R * 0.9 + 6, (c) => { c.beginPath(); c.arc(0, 0, R * 0.45, 0, TAU); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#1b1030'; c.stroke(); }, x0 + kx, y0 + ky, al);
    }
    if (this.preview && this.preview.id) C.texto('soltar', this.preview.cancela ? 'Soltá acá para guardarla' : `Soltá para tirar ${CARTAS[this.preview.id].nombre}`, w / 2, cy + 46, 17, this.preview.cancela ? '#ffb0a8' : '#fff');
    if (B.fase !== 'fin' && this.muerte) C.texto('muerte', '💀', w / 2, h * 0.42, 54, '#fff', Math.min(1, this.muerte.t * 3));
    C.terminar();
  }

  // Bordes de la pantalla según lo que tenés encima, y rayas de velocidad cuando salís volando
  bordes(C, w, h, u) {
    const t = this.B.t, si = u && u.ctrl;
    C.halo('furia', '255,110,20', si && u.furiaHasta > t ? 0.34 + 0.1 * Math.sin(this.t * 11) : 0);
    C.halo('oculto', '60,40,110', si && u.oculto ? 0.75 : 0);
    C.halo('reflejo', '255,214,90', si && u.reflejoHasta > t ? 0.3 : 0);
    if (!si || !(u.ctrl.imp || u.ctrl.torb)) return;
    // las rayas se pintan una vez y se mueven girando y agrandándose
    const R = Math.hypot(w, h) * 0.62, torb = !!u.ctrl.torb, q = Math.floor(this.t * 20);
    for (let i = 0; i < 26; i++) {
      const az = (n) => { const x = Math.sin((i * 12.9 + q * 78.2 + n * 37.7)) * 43758.5; return x - Math.floor(x); }; // al azar, distinto cada 50 ms
      const a = (i / 26) * TAU + az(1) * 0.2 + (torb ? this.t * 9 : 0), r0 = R * (0.52 + az(2) * 0.22), largo = torb ? r0 * 0.22 : R - r0, m = torb ? r0 : (r0 + R) / 2;
      C.poner(`raya${i}`, 'raya', 240, 4, (c) => { c.lineCap = 'round'; c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.moveTo(-118, 0); c.lineTo(118, 0); c.stroke(); }, w / 2 + Math.cos(a) * m, h * this.mundo.centro + Math.sin(a) * m, 0.5 + az(3) * 0.5, largo / 240, torb ? a + Math.PI / 2 : a);
    }
  }

  // La mira: se pone roja con un enemigo a tiro, se llena mientras cargás y marca cuando le pegás
  mira(C, x, y) {
    const e = this.blanco, col = e ? '#ff5148' : '#ffffff', a = this.arma, ab = Math.round((7 + a.mov * 3 + a.golpe * 7) * 2) / 2;
    const cabeza = !!(this.yo.ctrl && this.yo.ctrl.cabeza), listo = a.listo < 1 && this.yo.cadencia > 0.7 ? Math.round(a.listo * 40) / 40 : 1, k = this.marcaT > 0 ? Math.ceil((this.marcaT / 0.22) * 12) / 12 : 0;
    C.poner('mira', `${col}${ab}${cabeza}${listo}|${k}${this.marcaMata}${this.marcaSub}`, 72, 72, (c) => this.pintarMira(c, 0, 0, { col, ab, cabeza, listo, k }), x, y);
  }
  pintarMira(c, x, y, { col, ab, cabeza, listo, k }) {
    c.lineCap = 'round';
    for (const [lw, st] of [[5, 'rgba(20,10,35,0.75)'], [2.5, col]]) {
      c.lineWidth = lw; c.strokeStyle = st; c.beginPath();
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(x + ax * ab, y + ay * ab); c.lineTo(x + ax * (ab + 7), y + ay * (ab + 7)); }
      c.stroke();
    }
    c.fillStyle = col; c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill();
    if (cabeza) { c.lineWidth = 4.5; c.strokeStyle = 'rgba(20,10,35,0.7)'; c.beginPath(); c.arc(x, y, 11.5, 0, TAU); c.stroke(); c.lineWidth = 2.4; c.strokeStyle = '#ffe14a'; c.stroke(); } // justo en la cabeza
    if (listo < 1) { c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.arc(x, y, 21, -Math.PI / 2, -Math.PI / 2 + listo * TAU); c.stroke(); }
    if (k > 0) {
      const r = 9 + (1 - k) * 6, L = this.marcaMata || this.marcaSub ? 12 : 8;
      for (const [lw, st] of [[6, 'rgba(20,10,35,0.7)'], [3.2, this.marcaMata ? '#ff3b3b' : this.marcaSub ? '#ffb23a' : '#ffffff']]) { c.globalAlpha = Math.min(1, k * 2); c.lineWidth = lw; c.strokeStyle = st; c.beginPath(); for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { c.moveTo(x + sx * r, y + sy * r); c.lineTo(x + sx * (r + L), y + sy * (r + L)); } c.stroke(); }
      c.globalAlpha = 1;
    }
  }

  // Barra de vida arriba de cada uno
  barras(C) {
    const M = this.mundo, v = this.vista, l = [];
    for (const e of this.B.ents) {
      if (!e.viva || e === this.yo || (e.oculto && e.team === 1)) continue;
      const D = Math.hypot(e.x - v.x, e.y - v.y), torre = e.clase === 'torre';
      const riv = this.esRival(e);
      if (!torre && D > (riv ? 45 : 17)) continue;
      const z = torre ? (e.tipoTorre === 'rey' ? 6.9 : 4.9) : vueloU(e) + (e.alto || 0) + alturaDe(e.carta, e.tam) + 0.22;
      const p = M.proyectar(e.x, e.y, z);
      if (!p || p.x < -80 || p.x > this.w + 80) continue;
      l.push([p.d, e, p, riv]);
    }
    l.sort((a, b) => b[0] - a[0]);
    for (const [d, e, p, riv] of l) {
      const torre = e.clase === 'torre', k = lim(e.hp / e.hpMax, 0, 1), mio = e.team === 0;
      const par = (n) => Math.round(n / 2) * 2; // de a saltitos, para no pintarla en cada paso
      const an = par(torre ? lim(560 / d, 34, 92) : riv ? lim(300 / d, 40, 80) : lim(230 / d, 17, 64)), al = Math.round(torre ? lim(80 / d, 5, 11) : lim(36 / d, 4, 8));
      const y = lim(p.y, this.sa.arriba + 6, this.h), dice = torre || riv || e === this.blanco;
      if (!torre && e.modN && d < 15) { const q = potenciadorN(e.modN), tam = lim(120 / d, 13, 24); if (q) C.texto(`mod${e.id}`, q.i, p.x, y - tam * 0.36 - (k >= 1 && mio ? 12 : riv || e === this.blanco ? al + 21 : al + 6), tam, '#fff', 1, 0); }
      if (!torre && k >= 1 && mio) { C.poner(`barra${e.id}`, 'punta', 14, 10, (c) => { c.translate(0, 4); c.fillStyle = '#1b1030'; c.beginPath(); c.moveTo(-7, -9); c.lineTo(7, -9); c.lineTo(0, 1); c.fill(); c.fillStyle = '#5ab0ff'; c.beginPath(); c.moveTo(-4, -7); c.lineTo(4, -7); c.lineTo(0, -1.5); c.fill(); }, p.x, y - 4); continue; }
      const t = !dice ? '' : riv ? `${this.red ? '👁' : '👑'} ${this.otro}` : torre ? `${Math.ceil(e.hp)}` : CARTAS[e.carta].nombre, tam = !dice ? 0 : torre ? Math.round(lim(200 / d, 11, 17)) : 13;
      const lleno = Math.round(an * k * 2) / 2, alto = al + 4 + (dice ? tam * 1.3 + 4 : 0), ancho = Math.max(an + 4, dice ? C.ancho(t) * tam + 6 : 0);
      C.poner(`barra${e.id}`, `${an},${al},${lleno},${mio},${riv},${t},${tam}`, ancho, alto, (c, w, h) => {
        c.translate(0, h / 2 - 2); const x = -an / 2;
        c.fillStyle = '#1b1030'; c.beginPath(); c.roundRect(x - 2, -al - 2, an + 4, al + 4, 4); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x, -al, an, al);
        c.fillStyle = mio ? '#4aa0ff' : '#ff4f4f'; c.fillRect(x, -al, lleno, al); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x, -al, lleno, al * 0.35);
        if (dice) { c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = `${tam}px Lilita, sans-serif`; c.lineWidth = 3.5; c.lineJoin = 'round'; c.strokeStyle = '#1b1030'; c.fillStyle = riv ? '#ffe14a' : torre ? '#fff' : '#ffd9d4'; c.strokeText(t, 0, -al - 4); c.fillText(t, 0, -al - 4); }
      }, p.x, y + 2 - Math.ceil(alto) / 2, d > 13 && !torre && !riv ? 0.75 : 1);
    }
  }

  // Mapa chico arriba a la derecha, con la arena de siempre
  mapita(c) {
    const k = this.apaisado ? 3.5 : 4.4, w = W * k, h = H * k, x0 = this.w - w - 10, y0 = this.sa.arriba, v = this.vista;
    c.save(); c.globalAlpha = 0.9; c.fillStyle = '#1b1030'; c.beginPath(); c.roundRect(x0 - 3, y0 - 3, w + 6, h + 6, 9); c.fill();
    c.beginPath(); c.roundRect(x0, y0, w, h, 6); c.clip(); c.globalAlpha = 0.85; c.drawImage(this.mapa, x0, y0, w, h); c.globalAlpha = 1;
    // lo que ves
    const px = x0 + v.x * k, py = y0 + v.y * k, f = 0.55;
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.moveTo(px, py); c.arc(px, py, 26, v.ang - f, v.ang + f); c.fill();
    for (const q of CAMAS) { c.strokeStyle = '#ffd23a'; c.lineWidth = 1.6; c.fillStyle = '#2c3f78'; c.beginPath(); c.arc(x0 + q.x * k, y0 + q.y * k, 0.85 * k, 0, TAU); c.fill(); c.stroke(); }
    for (const q of this.B.cosas || []) { const r = 3.4 + Math.sin(this.t * 6) * 0.7; c.fillStyle = '#fff'; c.beginPath(); c.arc(x0 + q.x * k, y0 + q.y * k, r + 1.3, 0, TAU); c.fill(); c.fillStyle = COSAS[q.sub].col; c.beginPath(); c.arc(x0 + q.x * k, y0 + q.y * k, r, 0, TAU); c.fill(); }
    for (const e of this.B.ents) {
      if (!e.viva || e === this.yo || (e.oculto && e.team === 1)) continue;
      const x = x0 + e.x * k, y = y0 + e.y * k, col = e.team === 0 ? '#4aa0ff' : '#ff4b4b';
      c.fillStyle = '#1b1030';
      if (e.clase === 'torre') { const m = e.medio * k * 0.85, t = e.flash > 0 && Math.sin(this.t * 40) > 0; c.fillRect(x - m, y - m, m * 2, m * 2); c.fillStyle = t ? '#fff' : col; c.fillRect(x - m + 1.5, y - m + 1.5, m * 2 - 3, m * 2 - 3); } else { const r = 2.1 + Math.min(1.6, e.r); c.beginPath(); c.arc(x, y, r + 1.2, 0, TAU); c.fill(); c.fillStyle = this.esRival(e) ? '#ffe14a' : col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    }
    for (const q of this.B.hechizos) { if (q.team !== 1) continue; c.strokeStyle = '#ff3b3b'; c.lineWidth = 2; c.beginPath(); c.arc(x0 + q.x * k, y0 + q.y * k, (q.s.area || 1.4) * k, 0, TAU); c.stroke(); }
    c.translate(px, py); c.rotate(v.ang); c.fillStyle = '#1b1030'; c.beginPath(); c.moveTo(8, 0); c.lineTo(-6, 6.4); c.lineTo(-3, 0); c.lineTo(-6, -6.4); c.fill(); c.fillStyle = '#ffe14a'; c.beginPath(); c.moveTo(5.6, 0); c.lineTo(-4, 4); c.lineTo(-1.8, 0); c.lineTo(-4, -4); c.fill();
    c.restore();
  }

  soltar() {
    if (!this.vivo) return;
    this.vivo = false;
    for (const f of this.esc) f();
    if (document.pointerLockElement) document.exitPointerLock();
    this.mundo.soltar();
    this.cont.innerHTML = '';
    this.cont.className = 'capa oculto';
  }
}
