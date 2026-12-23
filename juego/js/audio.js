// Sonidos sintetizados con Web Audio: no hace falta ningún archivo.

import { CARTAS } from './cartas.js';
import { VOCES, fraseDe } from './voces.js';

// ---------------------------------------------------------------- canción del menú
// "Chacarera del Fortín": tema original en 6/8, en La menor. Cada compás tiene 6 corcheas.
// mel: nota MIDI por corchea, '-' = sigue sonando la anterior, null = silencio.
const ACORDES = {
  Am: [57, 60, 64, 69], Dm: [57, 62, 65, 69], E7: [56, 59, 62, 64], F: [57, 60, 65, 69],
  C: [55, 60, 64, 67], G: [55, 59, 62, 67], Em: [55, 59, 64, 67],
};
const BAJO = { Am: 45, Dm: 50, E7: 40, F: 41, C: 48, G: 43, Em: 40 };
const PARTE_A = [
  { ac: 'Am', mel: [76, '-', '-', 72, 74, 76] },
  { ac: 'Am', mel: [76, '-', 74, 72, '-', 71] },
  { ac: 'Dm', mel: [69, '-', 72, 74, '-', 77] },
  { ac: 'E7', mel: [76, '-', 74, 71, '-', 68] },
  { ac: 'Am', mel: [69, 72, 76, 81, '-', 79] },
  { ac: 'F', mel: [77, '-', 76, 74, 72, '-'] },
  { ac: 'E7', mel: [71, '-', 74, 68, '-', 71] },
  { ac: 'Am', mel: [69, '-', '-', null, null, null] },
];
const PARTE_B = [
  { ac: 'C', mel: [72, 76, 79, '-', 76, 72], brillo: true },
  { ac: 'G', mel: [74, '-', 71, 67, '-', 71], brillo: true },
  { ac: 'Am', mel: [72, '-', 76, 81, '-', 76], brillo: true },
  { ac: 'Em', mel: [79, '-', 76, 71, '-', 74], brillo: true },
  { ac: 'F', mel: [77, '-', 81, 79, 77, 76], brillo: true },
  { ac: 'C', mel: [76, '-', 72, '-', 74, 76], brillo: true },
  { ac: 'Dm', ac2: 'E7', mel: [77, 74, 69, 68, 71, 74], brillo: true },
  { ac: 'Am', mel: [76, '-', '-', 69, '-', null], brillo: true },
];
// la segunda vuelta de la A va una octava más arriba, con la segunda voz
const PARTE_A2 = PARTE_A.map((c) => ({ ...c, mel: c.mel.map((n) => (typeof n === 'number' ? n + 12 : n)), segunda: true }));
const INTRO = [{ ac: 'Am', mel: [null, null, null, null, null, null] }, { ac: 'E7', mel: [null, null, null, null, null, null] }];
const VUELTA = [...PARTE_A, ...PARTE_B, ...PARTE_A2, ...PARTE_B];
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
// tercera de abajo dentro de la escala, para la segunda voz
const TERCERA = { 9: -4, 11: -4, 0: -3, 2: -3, 4: -4, 5: -3, 7: -3, 8: -4 };

class Sonido {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicaGain = null;
    this.ultimo = {};
    this.activo = localStorage.getItem('fortines-sonido') !== 'no';
    this.vocesActivas = localStorage.getItem('fortines-voces') !== 'no'; // las cartas hablan al caer
    this.musicaActiva = localStorage.getItem('fortines-musica') !== 'no';
    const v = (k) => { const x = parseFloat(localStorage.getItem(k)); return Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 1; };
    this.vol = v('fortines-vol'); // volumen de los efectos (0 a 1)
    this.volMusica = v('fortines-vol-musica');
    this.ruidoBuf = null;
    this.musica = null;
  }

  desbloquear() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      // efectos -> master (volumen de efectos) -> salida; música -> musicaGain -> salida
      const salida = this.ctx.createGain();
      salida.gain.value = 0.55;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      salida.connect(comp); comp.connect(this.ctx.destination);
      this.master = this.ctx.createGain();
      this.master.gain.value = this.gananciaEfectos();
      this.master.connect(salida);
      this.musicaGain = this.ctx.createGain();
      this.musicaGain.gain.value = this.gananciaMusica();
      this.musicaGain.connect(salida);
      const n = this.ctx.sampleRate;
      this.ruidoBuf = this.ctx.createBuffer(1, n, n);
      const d = this.ruidoBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.despertarVoz();
  }

  // Una sola voz a la vez: si ya hay alguien hablando, la frase de otra carta no la pisa.
  // prio: 1 carta del rival · 2 carta tuya · 3 gritos del Pombero · 4 el locutor y los gritos grandes
  decir(texto, { pitch, rate = 1.1, prio = 1, vol = 1 } = {}) {
    if (!this.activo || (prio < 4 && !this.vocesActivas)) return false;
    const t = performance.now();
    if (t < (this.vozHasta || 0) && prio <= this.vozPrio) return false;
    this.vozHasta = t + 350 + (texto.length * 62) / rate; this.vozPrio = prio;
    this.hablar(texto, { pitch, rate, vol });
    return true;
  }

  // Cada carta que sale del cofre suena un escalón más arriba que la anterior
  cartaCofre(n, rareza) {
    if (!this.ctx || !this.activo) return;
    const f = 523 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][Math.min(7, n)] / 12);
    [1, 1.26, 1.5].forEach((k, i) => this.osc('triangle', f * k, f * k, 0.3, 0.14, i * 0.035));
    if (rareza !== 'comun') this.play(rareza === 'epica' ? 'revela-epica' : 'revela-especial');
  }

  // El sonido cortito de cada carta. Como mucho tres seguidos: si llueven cartas, no se hace un batifondo.
  sonidoCarta(carta, propia) {
    if (!this.ctx || !this.activo) return;
    const t = performance.now();
    this.recientes = (this.recientes || []).filter((x) => t - x < 700);
    if (this.recientes.length >= (propia ? 3 : 2)) return;
    this.recientes.push(t);
    const k = propia ? 1 : 0.55;
    for (const q of VOCES[carta]?.s || []) {
      if (q[0] === 'o') this.osc(q[1], q[2], q[3], q[4], q[5] * k, q[6]);
      else this.ruido(q[1], q[2] * k, q[3], q[4], q[5], 1.4, q[6]);
    }
  }

  // El aullido del Pombero: un lamento grave que tiembla, un chillido desafinado y un susurro al revés.
  // k: cuánto creció (0 a 1): más grande, más grave y más fuerte
  aullido(k = 0) {
    if (!this.ctx || !this.activo || !this.limite('aullido', 1.2)) return;
    const c = this.ctx, t = c.currentTime + 0.02, D = 1.9, base = 210 - 120 * k, vol = 0.16 + 0.16 * k;
    const sal = c.createGain(); sal.gain.setValueAtTime(0.0001, t);
    sal.gain.exponentialRampToValueAtTime(vol, t + 0.35); sal.gain.setValueAtTime(vol, t + 1.1); sal.gain.exponentialRampToValueAtTime(0.0001, t + D);
    // dos "bocas" que se abren y se cierran
    for (const [f0, f1, f2, q] of [[420, 1050, 300, 7], [1500, 2300, 900, 9]]) {
      const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.Q.value = q;
      fl.frequency.setValueAtTime(f0, t); fl.frequency.linearRampToValueAtTime(f1, t + 0.7); fl.frequency.linearRampToValueAtTime(f2, t + D);
      fl.connect(sal);
      for (const [m, des] of [[1, 0], [1.498, 11], [2.12, -17]]) {
        const o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain();
        o.type = 'sawtooth'; o.detune.value = des;
        o.frequency.setValueAtTime(base * m * 0.7, t); o.frequency.exponentialRampToValueAtTime(base * m * 1.5, t + 0.55); o.frequency.exponentialRampToValueAtTime(base * m * 0.5, t + D);
        l.frequency.setValueAtTime(5, t); l.frequency.linearRampToValueAtTime(17, t + D); lg.gain.value = base * m * 0.07;
        l.connect(lg); lg.connect(o.frequency); o.connect(fl);
        o.start(t); l.start(t); o.stop(t + D + 0.05); l.stop(t + D + 0.05);
      }
    }
    sal.connect(this.sal);
    this.subida('sine', 2600, 3400, 0.8, 0.025 + 0.02 * k, 0.1); this.subida('sine', 2690, 3300, 0.8, 0.025 + 0.02 * k, 0.12);
    this.ruido(1.2, 0.1 + 0.08 * k, 'bandpass', 3000, 700, 3, 0.35);
    this.osc('sine', 62 - 18 * k, 34, 1.5, 0.3 + 0.25 * k, 0.1);
  }

  // Voz del teléfono (para el grito del Fisura). En iPhone hay que "despertarla" con un toque.
  hablar(texto, { pitch = 0.7, rate = 1.1, vol = 1 } = {}) {
    const ss = window.speechSynthesis;
    if (!this.activo || !ss || !window.SpeechSynthesisUtterance) return;
    try {
      const u = new SpeechSynthesisUtterance(texto);
      const voces = ss.getVoices();
      const v = voces.find((x) => /es[-_]AR/i.test(x.lang)) || voces.find((x) => /es[-_](419|MX|US|CO|CL|UY)/i.test(x.lang)) || voces.find((x) => /^es/i.test(x.lang));
      if (v) u.voice = v;
      u.lang = v ? v.lang : 'es-AR';
      u.rate = rate; u.pitch = pitch; u.volume = Math.max(0.05, this.vol * vol);
      if (ss.speaking || ss.pending) ss.cancel();
      ss.speak(u);
    } catch (e) { /* sin voz */ }
  }

  despertarVoz() {
    const ss = window.speechSynthesis;
    if (this.vozLista || !ss || !window.SpeechSynthesisUtterance) return;
    this.vozLista = true;
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; ss.speak(u); ss.getVoices(); } catch (e) { /* nada */ }
  }

  alternar() {
    this.activo = !this.activo;
    localStorage.setItem('fortines-sonido', this.activo ? 'si' : 'no');
    if (this.master) this.master.gain.value = this.gananciaEfectos();
    return this.activo;
  }

  alternarVoces() {
    this.vocesActivas = !this.vocesActivas;
    localStorage.setItem('fortines-voces', this.vocesActivas ? 'si' : 'no');
    if (!this.vocesActivas) { try { window.speechSynthesis?.cancel(); } catch (e) { /* sin voz */ } }
    return this.vocesActivas;
  }

  alternarMusica() {
    this.musicaActiva = !this.musicaActiva;
    localStorage.setItem('fortines-musica', this.musicaActiva ? 'si' : 'no');
    if (this.musicaGain) this.musicaGain.gain.value = this.gananciaMusica();
    return this.musicaActiva;
  }

  gananciaEfectos() { return this.activo ? this.vol : 0; }
  gananciaMusica() { return this.musicaActiva ? 0.16 * this.volMusica : 0; }

  ponerVolumen(v) {
    this.vol = Math.max(0, Math.min(1, v));
    localStorage.setItem('fortines-vol', String(this.vol));
    if (this.master) this.master.gain.value = this.gananciaEfectos();
  }

  ponerVolMusica(v) {
    this.volMusica = Math.max(0, Math.min(1, v));
    localStorage.setItem('fortines-vol-musica', String(this.volMusica));
    if (this.musicaGain) this.musicaGain.gain.value = this.gananciaMusica();
  }

  limite(nombre, seg) {
    const t = performance.now();
    if (this.ultimo[nombre] && t - this.ultimo[nombre] < seg * 1000) return false;
    this.ultimo[nombre] = t;
    return true;
  }

  // Primera persona: lo que suena adentro de fn sale de un costado (-1 a 1) y más bajo cuanto más lejos.
  // Son pocos canales que se van reusando: si suenan mil cosas a la vez no se carga el teléfono.
  desde(lado, vol, fn) {
    if (!this.ctx) { fn(); return; }
    if (!this.canales) this.canales = Array.from({ length: 10 }, () => {
      const g = this.ctx.createGain(), p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null, fl = this.ctx.createBiquadFilter();
      fl.type = 'lowpass'; g.connect(fl); if (p) { fl.connect(p); p.connect(this.master); } else fl.connect(this.master);
      return { g, p, fl };
    });
    const c = this.canales[this.nCanal = ((this.nCanal || 0) + 1) % this.canales.length];
    c.g.gain.value = vol; if (c.p) c.p.pan.value = Math.max(-0.85, Math.min(0.85, lado)); c.fl.frequency.value = 900 + 17000 * vol * vol; // de lejos se oye más apagado
    this.canal = c.g;
    try { fn(); } finally { this.canal = null; }
  }
  get sal() { return this.canal || this.master; }
  luego(fn, ms) { const c = this.canal; setTimeout(() => { this.canal = c; try { fn(); } finally { this.canal = null; } }, ms); }

  osc(tipo, f0, f1, dur, vol, cuando = 0, destino = null) {
    const c = this.ctx, t = c.currentTime + cuando;
    const o = c.createOscillator(), g = c.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(destino || this.sal);
    o.start(t); o.stop(t + dur + 0.02);
  }

  // Como osc, pero el volumen crece hasta el final (para cargas y suspenso)
  subida(tipo, f0, f1, dur, vol, cuando = 0) {
    const c = this.ctx, t = c.currentTime + cuando;
    const o = c.createOscillator(), g = c.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.95);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.06);
    o.connect(g); g.connect(this.sal);
    o.start(t); o.stop(t + dur + 0.1);
  }

  ruido(dur, vol, filtro = 'lowpass', f0 = 1000, f1 = f0, q = 1, cuando = 0) {
    const c = this.ctx, t = c.currentTime + cuando;
    const s = c.createBufferSource();
    s.buffer = this.ruidoBuf;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const fl = c.createBiquadFilter();
    fl.type = filtro; fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(this.sal);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  // Moto del Fisura: llega acelerando con cambios (en willy), corta, petardea y queda en ralentí.
  // Es el sonido más fuerte del juego a propósito.
  motoFuerte() {
    const c = this.ctx, t0 = c.currentTime + 0.02;
    // vueltas del motor [segundo, Hz]: tres marchas, corte, frenada y ralentí
    const rpm = [[0, 34], [0.1, 50], [0.5, 120], [0.56, 74], [0.95, 145], [1.0, 95], [1.32, 172], [1.4, 64], [1.75, 36], [2.2, 27], [3.1, 24]];
    const vol = [[0, 0.0001], [0.07, 0.28], [1.3, 0.78], [1.42, 0.55], [1.7, 0.22], [2.5, 0.12], [3.1, 0.0001]];
    const curva = (osc, k) => { rpm.forEach(([dt, f], n) => n ? osc.frequency.linearRampToValueAtTime(f * k, t0 + dt) : osc.frequency.setValueAtTime(f * k, t0)); };
    const o1 = c.createOscillator(), o2 = c.createOscillator(), sub = c.createOscillator();
    o1.type = 'sawtooth'; o2.type = 'square'; sub.type = 'sine';
    curva(o1, 1); curva(o2, 1.015); curva(sub, 0.5);
    // distorsión: el "brrraaa" áspero del escape
    const sat = c.createWaveShaper(), n = 1024, cur = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; cur[i] = Math.tanh(4 * x); }
    sat.curve = cur;
    const fl = c.createBiquadFilter();
    fl.type = 'lowpass'; fl.Q.value = 4;
    rpm.forEach(([dt, f], n) => n ? fl.frequency.linearRampToValueAtTime(400 + f * 14, t0 + dt) : fl.frequency.setValueAtTime(400 + f * 14, t0));
    const env = c.createGain();
    vol.forEach(([dt, v], n) => n ? env.gain.exponentialRampToValueAtTime(v, t0 + dt) : env.gain.setValueAtTime(v, t0));
    const mezcla = c.createGain(); mezcla.gain.value = 0.6;
    const graves = c.createGain(); graves.gain.value = 0.8;
    o1.connect(mezcla); o2.connect(mezcla); mezcla.connect(sat); sat.connect(fl); fl.connect(env);
    sub.connect(graves); graves.connect(env);
    env.connect(this.sal);
    for (const o of [o1, o2, sub]) { o.start(t0); o.stop(t0 + 3.2); }
    // escape que raspa mientras acelera
    this.ruido(1.35, 0.22, 'bandpass', 900, 3200, 3, 0.05);
    // petardeos al cortar y bajarse
    for (const d of [1.42, 1.56, 1.64, 1.9]) {
      this.ruido(0.07, 0.6, 'lowpass', 1800, 300, 1, d);
      this.osc('sine', 110, 40, 0.12, 0.5, d);
    }
  }

  play(nombre) {
    if (!this.ctx || !this.activo) return;
    switch (nombre) {
      // tecla de madera: golpecito seco abajo y una nota que sube al soltar
      case 'boton': if (this.limite(nombre, 0.05)) { this.osc('sine', 260, 120, 0.05, 0.3); this.ruido(0.025, 0.1, 'bandpass', 2600, 1600, 1.5); this.osc('triangle', 720, 1080, 0.07, 0.17, 0.028); } break;
      case 'pestana': this.ruido(0.11, 0.07, 'bandpass', 700, 2600, 1.4); this.osc('triangle', 520, 780, 0.07, 0.12, 0.02); break;
      case 'ventana': this.ruido(0.12, 0.05, 'bandpass', 900, 2400, 1.2); this.osc('sine', 330, 520, 0.09, 0.1); break;
      case 'compra': [988, 1319].forEach((f, i) => { this.osc('square', f, f, 0.09, 0.05, i * 0.07); this.osc('triangle', f, f, 0.3, 0.16, i * 0.07); }); this.ruido(0.14, 0.12, 'highpass', 5000, 9000, 1, 0.05); break;
      case 'letra': this.osc('sine', 190, 70, 0.1, 0.3); this.ruido(0.05, 0.12, 'bandpass', 2400, 900, 1.2); break;
      case 'porton-va': this.ruido(0.3, 0.16, 'lowpass', 500, 1100, 1); this.osc('sawtooth', 70, 96, 0.26, 0.035); break;
      case 'porton': this.osc('sine', 130, 38, 0.4, 0.6); this.ruido(0.22, 0.32, 'lowpass', 1400, 160); [392, 588, 931].forEach((f) => this.osc('triangle', f, f * 0.99, 0.5, 0.05, 0.02)); break;
      case 'carta': if (this.limite(nombre, 0.04)) this.osc('square', 1200, 1500, 0.04, 0.08); break;
      case 'error': this.osc('square', 220, 160, 0.18, 0.12); break;
      case 'tirar':
        this.osc('sine', 300, 90, 0.18, 0.35);
        this.ruido(0.18, 0.18, 'lowpass', 1400, 300);
        break;
      case 'aterriza': if (this.limite(nombre, 0.05)) { this.osc('sine', 120, 50, 0.2, 0.35); this.ruido(0.16, 0.12, 'lowpass', 800, 200); } break;
      case 'espada':
        if (!this.limite(nombre, 0.05)) break;
        this.ruido(0.09, 0.2, 'bandpass', 3800, 2500, 6);
        this.osc('triangle', 1700 + Math.random() * 400, 900, 0.12, 0.08);
        break;
      case 'golpe':
        if (!this.limite(nombre, 0.05)) break;
        this.ruido(0.12, 0.3, 'lowpass', 900, 200);
        this.osc('sine', 160, 70, 0.12, 0.2);
        break;
      case 'mordisco': if (this.limite(nombre, 0.06)) this.ruido(0.06, 0.18, 'bandpass', 2200, 1500, 4); break;
      case 'zumbido': if (this.limite(nombre, 0.12)) this.osc('sawtooth', 230, 260, 0.12, 0.05); break;
      case 'honda': if (this.limite(nombre, 0.06)) this.ruido(0.12, 0.12, 'highpass', 2500, 5000); break;
      case 'virote': if (this.limite(nombre, 0.06)) { this.ruido(0.1, 0.12, 'bandpass', 2000, 4500, 2); this.osc('triangle', 500, 260, 0.06, 0.08); } break;
      case 'canon':
        if (!this.limite(nombre, 0.07)) break;
        this.osc('sine', 110, 45, 0.3, 0.45);
        this.ruido(0.25, 0.3, 'lowpass', 1200, 150);
        break;
      case 'hielo':
        if (!this.limite(nombre, 0.06)) break;
        this.osc('sine', 1900, 2600, 0.15, 0.12);
        this.osc('sine', 2800, 3600, 0.12, 0.08, 0.04);
        this.ruido(0.15, 0.1, 'highpass', 5000, 7000);
        break;
      case 'fuego':
        if (!this.limite(nombre, 0.06)) break;
        this.ruido(0.35, 0.28, 'bandpass', 900, 300, 1.5);
        this.osc('sine', 140, 60, 0.25, 0.2);
        break;
      case 'impacto': if (this.limite(nombre, 0.05)) this.ruido(0.07, 0.12, 'lowpass', 1500, 400); break;
      case 'explosion':
        this.ruido(0.8, 0.6, 'lowpass', 2000, 80, 1);
        this.osc('sine', 90, 30, 0.6, 0.6);
        break;
      case 'chispas':
        for (let i = 0; i < 5; i++) this.osc('square', 1500 + Math.random() * 1800, 600, 0.08, 0.05, i * 0.03);
        this.ruido(0.25, 0.15, 'highpass', 3000, 6000);
        break;
      case 'meteoro': this.ruido(0.9, 0.18, 'bandpass', 400, 2400, 1.2); break;
      case 'muerte': if (this.limite(nombre, 0.06)) { this.osc('triangle', 700, 180, 0.22, 0.12); this.ruido(0.18, 0.1, 'lowpass', 2000, 500); } break;
      case 'torre':
        this.ruido(1.4, 0.75, 'lowpass', 1600, 60, 1);
        this.osc('sine', 70, 25, 1.2, 0.7);
        this.ruido(0.6, 0.3, 'bandpass', 600, 200, 1, 0.2);
        break;
      case 'corona':
        [784, 988, 1175, 1568].forEach((f, i) => this.osc('triangle', f, f, 0.25, 0.22, 0.25 + i * 0.09));
        break;
      case 'rey': this.osc('sawtooth', 220, 330, 0.35, 0.12); this.osc('sawtooth', 330, 440, 0.35, 0.1, 0.12); break;
      case 'doble':
        [523, 659, 784, 1047].forEach((f, i) => this.osc('square', f, f, 0.14, 0.1, i * 0.08));
        break;
      case 'tic': this.osc('square', 880, 880, 0.07, 0.12); break;
      case 'vs-entra': this.ruido(0.4, 0.2, 'bandpass', 400, 2600, 1.2); this.ruido(0.4, 0.16, 'bandpass', 2600, 500, 1.2, 0.08); break;
      case 'vs-choque':
        // espadas que chocan: metal agudo, golpe grave y un brillo que queda sonando
        this.ruido(0.5, 0.5, 'lowpass', 2400, 90, 1);
        this.osc('sine', 120, 38, 0.45, 0.6);
        [1870, 2490, 3130].forEach((f, i) => this.osc('triangle', f, f * 0.985, 0.9, 0.09 - i * 0.02));
        this.ruido(0.18, 0.25, 'bandpass', 5200, 3800, 5);
        break;
      case 'cuenta': this.osc('square', 660, 660, 0.12, 0.13); this.osc('sine', 165, 120, 0.15, 0.3); break;
      case 'pelear':
        this.ruido(0.5, 0.35, 'lowpass', 1800, 120, 1);
        this.osc('sine', 110, 45, 0.35, 0.5);
        [392, 523, 659, 784].forEach((f, i) => { this.osc('sawtooth', f, f, 0.32, 0.07, 0.05 + i * 0.07); this.osc('triangle', f * 2, f * 2, 0.3, 0.1, 0.05 + i * 0.07); });
        break;
      case 'contador': if (this.limite(nombre, 0.045)) this.osc('square', 1100 + Math.random() * 300, 1500, 0.035, 0.05); break;
      case 'anuncio':
        // golpe de tambor + fanfarria corta, para las rachas
        this.osc('sine', 120, 40, 0.3, 0.5); this.ruido(0.22, 0.25, 'lowpass', 2200, 300);
        [659, 880, 1175].forEach((f, i) => { this.osc('sawtooth', f, f, 0.2, 0.06, 0.08 + i * 0.08); this.osc('triangle', f, f * 1.01, 0.32, 0.14, 0.08 + i * 0.08); });
        break;
      case 'golpe-corona': this.osc('sine', 140, 50, 0.22, 0.45); this.ruido(0.16, 0.22, 'lowpass', 1200, 200); [1047, 1319].forEach((f, i) => this.osc('triangle', f, f, 0.22, 0.12, 0.03 + i * 0.05)); break;
      case 'cofre-llega': this.ruido(0.25, 0.14, 'bandpass', 500, 2200, 1.3); this.osc('sine', 160, 50, 0.25, 0.45, 0.22); this.ruido(0.2, 0.2, 'lowpass', 900, 150, 1, 0.22); break;
      case 'portal': if (this.limite(nombre, 0.15)) { this.osc('sine', 160, 520, 0.4, 0.1); this.ruido(0.45, 0.08, 'bandpass', 300, 1400, 3); } break;
      case 'cuerno': this.osc('sawtooth', 147, 147, 0.55, 0.1); this.osc('sawtooth', 196, 196, 0.7, 0.1, 0.3); this.osc('triangle', 294, 294, 0.7, 0.08, 0.3); break;
      case 'victoria':
        [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { this.osc('triangle', f, f, 0.35, 0.25, i * 0.13); this.osc('square', f / 2, f / 2, 0.3, 0.05, i * 0.13); });
        break;
      case 'derrota':
        [392, 349, 311, 262].forEach((f, i) => this.osc('triangle', f, f * 0.97, 0.45, 0.22, i * 0.22));
        break;
      case 'empate': [440, 440, 523].forEach((f, i) => this.osc('triangle', f, f, 0.3, 0.2, i * 0.18)); break;
      case 'cofre':
        this.ruido(0.3, 0.2, 'bandpass', 600, 1200, 2);
        [659, 784, 988, 1319].forEach((f, i) => this.osc('triangle', f, f, 0.4, 0.18, 0.1 + i * 0.07));
        break;
      case 'carta-sale': this.osc('triangle', 880, 1320, 0.14, 0.18); break;
      case 'entrar':
        this.ruido(0.35, 0.16, 'bandpass', 500, 3000, 1.5);
        [523, 784, 1047].forEach((f, i) => this.osc('triangle', f, f, 0.25, 0.16, 0.05 + i * 0.06));
        break;
      case 'cofre-cae': this.osc('sine', 150, 45, 0.3, 0.55); this.ruido(0.25, 0.22, 'lowpass', 900, 150); this.osc('square', 300, 120, 0.06, 0.05); break;
      case 'cofre-carga':
        this.subida('sawtooth', 160, 720, 0.6, 0.07);
        this.subida('triangle', 320, 1440, 0.6, 0.1);
        [0, 0.15, 0.28, 0.39, 0.48, 0.55].forEach((d) => this.ruido(0.06, 0.12, 'lowpass', 1400, 300, 1, d));
        break;
      // cada golpe al cofre suena más agudo; si cambia de color, salta una quinta
      case 'cofre-golpe-1': case 'cofre-golpe-2': case 'cofre-golpe-3': {
        const n = +nombre.slice(-1), f = [0, 392, 494, 587][n];
        this.osc('sine', 170 + n * 25, 60, 0.18, 0.5); this.ruido(0.1, 0.24, 'lowpass', 1500 + n * 500, 300);
        this.osc('triangle', f, f, 0.32, 0.16, 0.02); this.osc('triangle', f * 1.5, f * 1.5, 0.3, 0.1, 0.05);
        break;
      }
      case 'cofre-sube':
        [659, 880, 1109, 1319, 1760].forEach((f, i) => { this.osc('triangle', f, f, 0.36, 0.15, i * 0.045); this.osc('square', f, f, 0.1, 0.025, i * 0.045); });
        this.ruido(0.5, 0.14, 'highpass', 3500, 9000); this.osc('sine', 90, 45, 0.4, 0.45);
        break;
      case 'latido': this.osc('sine', 78, 42, 0.16, 0.65); this.osc('sine', 70, 40, 0.18, 0.5, 0.2); break;
      case 'trueno': this.ruido(0.05, 0.3, 'highpass', 2500, 6000); this.ruido(0.9, 0.34, 'lowpass', 900, 70, 1, 0.03); this.osc('sine', 80, 30, 0.7, 0.45, 0.03); break;
      case 'barra': if (this.limite(nombre, 0.045)) { this.barraN = ((this.barraN || 0) + 1) % 12; const f = 620 * 2 ** (this.barraN / 12); this.osc('triangle', f, f, 0.05, 0.07); } break;
      case 'nueva': [784, 988, 1175, 1568, 1976].forEach((f, i) => this.osc('triangle', f, f, 0.3, 0.13, i * 0.06)); this.ruido(0.3, 0.08, 'highpass', 5000, 9000, 1, 0.2); break;
      case 'estallido': this.ruido(0.6, 0.3, 'lowpass', 3000, 200); this.osc('sine', 110, 40, 0.4, 0.4); break;
      case 'woosh': this.ruido(0.28, 0.14, 'bandpass', 600, 2400, 1.2); break;
      case 'suspenso': [587, 698].forEach((f, i) => this.osc('triangle', f, f * 1.01, 0.18, 0.12, i * 0.16)); break;
      case 'suspenso-largo':
        [392, 466, 554, 659, 784].forEach((f, i) => this.osc('triangle', f, f, 0.2, 0.12, i * 0.2));
        this.subida('sine', 200, 800, 1.1, 0.08);
        break;
      case 'revela-especial':
        [784, 988, 1175, 1568].forEach((f, i) => this.osc('triangle', f, f, 0.35, 0.16, i * 0.05));
        this.ruido(0.3, 0.12, 'highpass', 4000, 8000);
        break;
      case 'revela-epica':
        [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => this.osc('triangle', f, f, 0.5, 0.16, i * 0.055));
        this.osc('sawtooth', 131, 131, 0.8, 0.07, 0.05);
        this.ruido(0.6, 0.16, 'highpass', 3000, 9000);
        break;
      case 'resumen': [659, 784, 1047].forEach((f, i) => this.osc('triangle', f, f, 0.22, 0.14, i * 0.08)); break;
      case 'moneda': this.osc('square', 1318, 1318, 0.06, 0.08); this.osc('square', 1760, 1760, 0.12, 0.08, 0.06); break;
      case 'mejora': [523, 659, 784, 1047, 1319].forEach((f, i) => this.osc('triangle', f, f, 0.3, 0.2, i * 0.07)); break;
      case 'moto': this.motoFuerte(); break;
      case 'lamento': this.osc('sine', 700, 380, 1.4, 0.12); this.osc('triangle', 705, 385, 1.4, 0.06); this.ruido(1.2, 0.08, 'bandpass', 1800, 700, 2); break;
      case 'gruñido': if (this.limite(nombre, 0.25)) { this.osc('sawtooth', 90, 60, 0.45, 0.1); this.ruido(0.4, 0.12, 'lowpass', 500, 200, 2); } break;
      case 'sirena':
        // la sirena del patrullero: sube y baja tres veces, y el frenazo
        for (let i = 0; i < 3; i++) { this.osc('square', 680, 1050, 0.3, 0.07, i * 0.5); this.osc('square', 1050, 680, 0.2, 0.07, i * 0.5 + 0.3); }
        this.ruido(0.45, 0.18, 'bandpass', 2600, 1400, 3, 1.05);
        break;
      case 'puerta': this.ruido(0.07, 0.25, 'lowpass', 900, 300, 1); this.osc('sine', 140, 70, 0.1, 0.18); this.ruido(0.07, 0.22, 'lowpass', 900, 300, 1, 0.22); break;
      case 'helice':
        // aspas del helicóptero: golpes de aire rápidos que se van apagando
        for (let i = 0; i < 14; i++) this.ruido(0.05, 0.16 * (1 - i / 16), 'lowpass', 500, 160, 2, i * 0.075);
        this.osc('sawtooth', 70, 90, 1.0, 0.05);
        break;
      case 'tanque':
        this.ruido(1.2, 0.2, 'lowpass', 260, 120, 2);
        this.osc('sawtooth', 42, 55, 1.1, 0.09);
        for (let i = 0; i < 8; i++) this.ruido(0.04, 0.08, 'bandpass', 1800, 1200, 4, 0.1 + i * 0.12);
        break;
      case 'paso': if (this.limite(nombre, 0.12)) this.ruido(0.05, 0.07, 'lowpass', 420 + Math.random() * 160, 160); break;
      case 'acierto': if (this.limite(nombre, 0.05)) { this.osc('square', 1500, 1050, 0.04, 0.07); this.ruido(0.03, 0.09, 'highpass', 3500, 5000); } break;
      case 'acierto-mata': this.osc('triangle', 1175, 1175, 0.07, 0.16); this.osc('triangle', 1760, 1760, 0.14, 0.16, 0.06); break;
      case 'aire': if (this.limite(nombre, 0.08)) this.ruido(0.14, 0.12, 'bandpass', 900, 2600, 1.4); break;
      case 'motos': this.osc('sawtooth', 70, 160, 0.5, 0.08); this.osc('square', 72, 170, 0.5, 0.06, 0.05); this.osc('sawtooth', 160, 110, 0.4, 0.06, 0.5); break;
      case 'metralla': if (this.limite(nombre, 0.07)) { this.ruido(0.05, 0.16, 'bandpass', 1600, 700, 2); this.osc('square', 220, 90, 0.04, 0.05); } break;
      case 'obus':
        if (!this.limite(nombre, 0.1)) break;
        this.ruido(0.35, 0.45, 'lowpass', 1400, 120); this.osc('sine', 110, 38, 0.35, 0.4);
        break;
      case 'grito': this.ruido(0.5, 0.25, 'bandpass', 900, 600, 1.5); this.osc('sawtooth', 260, 180, 0.45, 0.08); break;
      case 'trueno':
        this.ruido(0.08, 0.5, 'highpass', 3000, 6000);
        this.osc('sawtooth', 1800, 120, 0.18, 0.12);
        this.ruido(1.1, 0.55, 'lowpass', 900, 60, 1, 0.05);
        break;
      case 'helada':
        [2093, 2637, 3136, 3951].forEach((f, i) => this.osc('sine', f, f * 1.05, 0.5, 0.07, i * 0.05));
        this.ruido(0.6, 0.18, 'highpass', 4000, 9000);
        this.osc('triangle', 300, 90, 0.4, 0.15);
        break;
      case 'mate':
        for (let i = 0; i < 6; i++) this.osc('sine', 500 + Math.random() * 500, 900 + Math.random() * 600, 0.07, 0.08, i * 0.06);
        [523, 659, 784].forEach((f, i) => this.osc('triangle', f, f, 0.22, 0.12, 0.3 + i * 0.07));
        break;
      case 'fardo': this.ruido(0.9, 0.25, 'lowpass', 500, 150, 1); this.osc('sine', 90, 60, 0.8, 0.25); break;
      case 'aplasta': if (this.limite(nombre, 0.06)) { this.osc('sine', 140, 60, 0.15, 0.3); this.ruido(0.12, 0.2, 'lowpass', 700, 200); } break;
      case 'petardo':
        if (!this.limite(nombre, 0.05)) break;
        this.ruido(0.05, 0.4, 'highpass', 1500, 3000);
        this.ruido(0.25, 0.25, 'bandpass', 900, 300, 1.2, 0.02);
        for (let i = 0; i < 3; i++) this.ruido(0.03, 0.15, 'highpass', 4000, 6000, 1, 0.06 + i * 0.05 + Math.random() * 0.03);
        break;
      // primera persona: especiales, cosas para agarrar, medallas
      case 'marulo': this.osc('square', 2100, 2100, 0.05, 0.09); this.osc('triangle', 3150, 3150, 0.16, 0.13, 0.03); this.ruido(0.05, 0.16, 'highpass', 5000, 8000); break;
      case 'critico': if (this.limite(nombre, 0.05)) { this.ruido(0.09, 0.4, 'bandpass', 1500, 500, 2); this.osc('sine', 170, 60, 0.16, 0.4); this.osc('square', 1300, 900, 0.05, 0.07); } break;
      case 'esp-listo': [784, 1175, 1568].forEach((f, i) => this.osc('triangle', f, f, 0.12, 0.09, i * 0.05)); break;
      case 'esp-aire': this.ruido(0.45, 0.4, 'bandpass', 500, 2600, 1.6); this.subida('sine', 140, 420, 0.3, 0.16); break;
      case 'esp-tiro': this.ruido(0.3, 0.45, 'lowpass', 1800, 160); this.osc('sine', 150, 42, 0.34, 0.45); this.osc('sawtooth', 420, 120, 0.2, 0.08); break;
      case 'esp-magia': [523, 659, 784, 1047, 1319].forEach((f, i) => this.osc('triangle', f, f * 1.02, 0.2, 0.1, i * 0.05)); this.ruido(0.4, 0.12, 'highpass', 3500, 8000); break;
      case 'esp-furia': this.osc('sawtooth', 90, 210, 0.4, 0.16); this.osc('square', 180, 420, 0.4, 0.07); this.ruido(0.4, 0.25, 'bandpass', 500, 1800, 2); break;
      case 'esp-gancho': this.ruido(0.22, 0.35, 'bandpass', 2600, 700, 4); this.osc('triangle', 900, 240, 0.24, 0.16); break;
      case 'trompo': if (this.limite(nombre, 0.1)) this.ruido(0.2, 0.3, 'bandpass', 700, 1900, 2); break;
      case 'planchazo': this.osc('sine', 120, 32, 0.45, 0.6); this.ruido(0.4, 0.5, 'lowpass', 1500, 90); this.ruido(0.25, 0.12, 'highpass', 2500, 5000, 1, 0.08); break;
      case 'cama': this.osc('sine', 130, 620, 0.32, 0.4); this.osc('triangle', 260, 900, 0.22, 0.12, 0.03); break;
      case 'cosa-sale': [1047, 1319].forEach((f, i) => this.osc('sine', f, f, 0.14, 0.07, i * 0.08)); break;
      case 'cosa': [660, 880, 1320].forEach((f, i) => this.osc('triangle', f, f * 1.01, 0.12, 0.16, i * 0.055)); this.ruido(0.08, 0.12, 'highpass', 4000, 7000); break;
      case 'racha': [392, 523, 659, 784].forEach((f, i) => { this.osc('sawtooth', f, f, 0.18, 0.08, i * 0.07); this.osc('triangle', f * 2, f * 2, 0.16, 0.08, i * 0.07); }); this.ruido(0.5, 0.2, 'highpass', 3000, 7000, 1, 0.26); break;
      case 'medalla': this.osc('triangle', 988, 988, 0.1, 0.13); this.osc('triangle', 1319, 1319, 0.22, 0.13, 0.08); break;
      case 'campeon': [147, 196, 220].forEach((f, i) => { this.osc('sawtooth', f, f, 0.3, 0.1, i * 0.14); this.osc('square', f / 2, f / 2, 0.32, 0.08, i * 0.14); }); break;
      case 'susurro': this.subida('sine', 300, 180, 0.9, 0.12); this.ruido(1.1, 0.14, 'bandpass', 2600, 600, 4, 0.1); this.osc('sawtooth', 58, 40, 1.1, 0.12); break;
      case 'crece': if (this.limite(nombre, 0.3)) { this.osc('sawtooth', 60, 140, 0.6, 0.12); this.osc('sine', 90, 45, 0.6, 0.35); this.ruido(0.5, 0.16, 'lowpass', 300, 1200, 3); } break;
      case 'caosfx': if (this.limite(nombre, 0.35)) { this.osc('triangle', 520, 1040, 0.12, 0.14); this.osc('sine', 1040, 1560, 0.1, 0.08, 0.07); } break;
      case 'ataja': if (this.limite(nombre, 0.1)) { this.ruido(0.07, 0.45, 'lowpass', 1600, 400); this.osc('sine', 220, 120, 0.12, 0.3); this.osc('square', 1400, 1700, 0.08, 0.06, 0.08); } break;
      case 'chatarra': if (this.limite(nombre, 0.1)) { this.ruido(0.07, 0.22, 'bandpass', 3000, 1700, 5); this.osc('triangle', 1100, 1050, 0.14, 0.1, 0.03); this.osc('square', 1760, 1760, 0.09, 0.05, 0.1); } break;
      case 'chancleta': if (this.limite(nombre, 0.08)) this.ruido(0.07, 0.5, 'bandpass', 1700, 600, 2); break;
      case 'mecha': if (this.limite(nombre, 0.08)) this.ruido(0.18, 0.08, 'highpass', 5000, 8000); break;
      case 'catapulta': if (this.limite(nombre, 0.1)) { this.osc('triangle', 180, 70, 0.25, 0.25); this.ruido(0.3, 0.15, 'bandpass', 700, 300, 2); } break;
      case 'roca': if (this.limite(nombre, 0.08)) { this.osc('sine', 100, 40, 0.4, 0.45); this.ruido(0.45, 0.4, 'lowpass', 1200, 100); } break;
      case 'bomba': if (this.limite(nombre, 0.08)) { this.osc('sine', 900, 300, 0.25, 0.05); this.ruido(0.7, 0.5, 'lowpass', 1800, 70, 1, 0.22); this.osc('sine', 80, 30, 0.5, 0.5, 0.22); } break;
      case 'galope':
        for (let i = 0; i < 6; i++) this.ruido(0.05, 0.22, 'lowpass', 900, 400, 1, i * 0.11 + (i % 2) * 0.04);
        [392, 523, 659, 784].forEach((f, i) => this.osc('square', f, f, 0.12, 0.05, 0.05 + i * 0.08));
        break;
      case 'lanzazo': if (this.limite(nombre, 0.05)) { this.ruido(0.15, 0.35, 'bandpass', 2500, 900, 3); this.osc('sine', 200, 60, 0.2, 0.35); } break;
      case 'rugido': if (this.limite(nombre, 0.1)) { this.ruido(0.2, 0.3, 'bandpass', 600, 300, 2); this.osc('sawtooth', 140, 90, 0.2, 0.1); } break;
      case 'pico': if (this.limite(nombre, 0.06)) { this.osc('square', 900, 500, 0.05, 0.08); this.ruido(0.05, 0.12, 'bandpass', 2500, 1500, 3); } break;
      case 'brote': if (this.limite(nombre, 0.15)) { this.osc('sine', 300, 700, 0.12, 0.15); this.ruido(0.15, 0.1, 'lowpass', 800, 300); } break;
    }
  }

  // Sonido según lo que pasó en la batalla
  evento(e) {
    switch (e.tipo) {
      case 'portal': this.play('portal'); break;
      case 'jugar': {
        // cada carta tiene su sonido y dice lo suyo
        const propia = e.team === 0, v = VOCES[e.carta];
        this.sonidoCarta(e.carta, propia);
        if (v && !e.muda) { const frase = fraseDe(e); this.luego(() => this.decir(frase, { pitch: v.p, rate: v.r, prio: propia ? 2 : 1, vol: propia ? 1 : 0.6 }), 180); }
        if (e.carta === 'pombero') { this.play('roca'); this.play('susurro'); break; }
        if (e.carta === 'bondi') { this.luego(() => this.play('aterriza'), 260); break; }
        if (e.carta === 'fisura') { this.play('moto'); break; }
        if (e.carta === 'patrullero') { this.play('sirena'); break; }
        if (CARTAS[e.carta]?.zombi) { this.play('gruñido'); if (CARTAS[e.carta].tipo === 'tropa') this.luego(() => this.play('aterriza'), 260); break; }
        if (e.carta === 'helicoptero') { this.play('helice'); break; }
        if (e.carta === 'tanque') { this.play('tanque'); this.luego(() => this.play('aterriza'), 300); break; }
        if (e.carta === 'motochorros') { this.play('motos'); break; }
        const hechizo = CARTAS[e.carta]?.tipo === 'hechizo';
        this.play(e.carta === 'meteorito' ? 'meteoro' : e.carta === 'fardo' ? 'fardo' : 'tirar');
        if (!hechizo) this.luego(() => this.play('aterriza'), 260);
        break;
      }
      case 'golpe':
        if (e.carta === 'ratas' || e.carta === 'pomberitos' || e.carta === 'hormiga') this.play('mordisco');
        else if (e.carta === 'abejas') this.play('zumbido');
        else if (e.carta === 'condor') this.play('pico');
        else if (e.carta === 'yaguarete') this.play('rugido');
        else if (e.carta === 'mole' || e.carta === 'carpincho' || e.carta === 'gliptodonte' || e.carta === 'trochita') this.play('golpe');
        else if (e.carta === 'lobizon' || e.carta === 'yacare') this.play('rugido');
        else if (e.carta === 'murcielagos' || e.carta === 'vizcachas' || e.carta === 'sapo' || e.carta === 'yarara') this.play('mordisco');
        else if (e.carta === 'nandu') this.play('pico');
        else if (e.carta === 'pombero') this.play('rugido');
        else if (e.carta === 'bondi' || e.carta === 'arquero') this.play('golpe');
        else this.play('espada');
        break;
      case 'disparo':
        if (e.visual === 'bala') this.play('canon');
        else if (e.visual === 'chancleta' || e.visual === 'brasa' || e.visual === 'chatarra') this.play('honda');
        else if (e.visual === 'metralla') this.play('metralla');
        else if (e.visual === 'acido' || e.visual === 'lagrima') this.play('honda');
        else if (e.visual === 'calavera') this.play('fuego');
        else if (e.visual === 'obus') this.play('obus');
        else if (e.visual === 'virote') this.play('virote');
        else if (e.visual === 'piedra') this.play('honda');
        else if (e.visual === 'petardo') this.play('mecha');
        else if (e.visual === 'roca') this.play('catapulta');
        else if (e.visual === 'flecha' || e.visual === 'dardo') this.play('virote');
        else if (e.visual === 'boleadora' || e.visual === 'escupida' || e.visual === 'semilla' || e.visual === 'hoja') this.play('honda');
        break;
      case 'impacto':
        if (e.visual === 'hielo') this.play('hielo');
        else if (e.visual === 'fuego') this.play('fuego');
        else if (e.visual === 'petardo') this.play('petardo');
        else if (e.visual === 'roca') this.play('roca');
        else if (e.visual === 'bomba' || e.visual === 'obus') this.play('bomba');
        else if (e.visual === 'chancleta') this.play('chancleta');
        else if (e.visual === 'brasa') this.play('fuego');
        else if (e.visual === 'chatarra') this.play('chatarra');
        else if (e.visual === 'metralla') { if (this.ctx && this.activo && this.limite('chasquido', 0.08)) this.ruido(0.03, 0.08, 'highpass', 3000, 5000); }
        else this.play('impacto');
        break;
      case 'aire': this.play('aire'); break;
      case 'esquiva': this.play('woosh'); break;
      case 'explosion': this.play(e.sub === 'bomba' ? 'bomba' : 'explosion'); break;
      case 'rayo': this.play('trueno'); break;
      case 'grito':
        if (e.carta === 'llorona') { this.play('lamento'); this.decir('¡Aaaay, mis hijos!', { pitch: 1.6, rate: 0.7, prio: 4 }); }
        else if (e.carta === 'pombero') this.aullido(0.6);
        else { this.play('grito'); this.decir('¡Muerte a la gorra!', { pitch: 0.7, prio: 4 }); }
        break;
      case 'tormenta': this.play('trueno'); this.play('meteoro'); break;
      case 'helada': this.play('helada'); break;
      case 'mate': this.play('mate'); break;
      case 'aplasta': this.play('aplasta'); break;
      case 'carga': this.play('galope'); break;
      case 'lanzazo': this.play('lanzazo'); break;
      case 'genera': this.play('brote'); break;
      case 'bajan': this.play('puerta'); this.decir('¡Alto, policía!', { pitch: 0.9, rate: 1.15, prio: 4 }); break;
      case 'baja1': this.play('puerta'); break;
      case 'aullido': {
        // cada 5 segundos: el aullido siempre, y una de cada dos veces además te pide algo a los gritos
        const k = (e.k || 0) / 100;
        this.aullido(k);
        if (e.n % 2 === 0) { const frase = fraseDe(e, 'pombero'); this.luego(() => this.decir(frase, { pitch: 0.1, rate: 0.72 - k * 0.12, prio: 3 }), 900); }
        break;
      }
      case 'crece': this.play('crece'); break;
      case 'ataja': this.play('ataja'); break;
      case 'caosOferta': this.play('cuerno'); break;
      case 'caosElegido': this.play('mejora'); break;
      case 'caosFx': this.play('caosfx'); break;
      case 'junta': this.play('chatarra'); break;
      case 'chispazo': this.play('chispas'); break;
      case 'cadena': this.play('chispas'); break;
      case 'aparece': this.play(e.visual === 'viento' ? 'meteoro' : 'aplasta'); break;
      case 'trampa': this.play('lanzazo'); break;
      case 'cura': case 'yuyos': this.play('mate'); break;
      case 'poncho': case 'espejismo': this.play('mejora'); break;
      case 'elixirGen': this.play('moneda'); break;
      case 'furia': this.play('rugido'); break;
      case 'llamarada': this.play('fuego'); break;
      case 'brota': this.play('brote'); break;
      case 'pulso':
        if (e.sub === 'sismo') this.play('roca');
        else if (e.sub === 'granizo') this.play('hielo');
        else if (e.sub === 'zonda' && e.n === 0) this.play('fardo');
        else if (e.sub === 'jejenes' && e.n % 3 === 0) this.play('zumbido');
        break;
      case 'muerte': this.play('muerte'); break;
      case 'especial': this.play({ torbellino: 'esp-aire', salto: 'esp-aire', embate: 'esp-aire', bomba: 'esp-tiro', curar: 'esp-magia', escudo: 'esp-magia', humo: 'esp-aire', refuerzo: 'cuerno', gancho: 'esp-gancho', iman: 'esp-gancho', furia: 'esp-furia' }[e.sub] || 'woosh'); break;
      case 'trompo': this.play('trompo'); break;
      case 'planchazo': this.play('planchazo'); break;
      case 'cama': this.play('cama'); break;
      case 'iman': this.play('esp-aire'); break;
      case 'cosaSale': this.play('cosa-sale'); break;
      case 'cosaVa': this.play('cosa'); break;
      case 'bajan1p': this.play('brote'); break;
      case 'campeon': this.play('campeon'); break;
      case 'torreCae': this.play('torre'); break;
      case 'corona': this.play('corona'); break;
      case 'reyActivo': this.play('rey'); break;
      case 'doble': case 'extra': this.play('doble'); break;
    }
  }

  // ---- instrumentos de la canción (tiempo absoluto del contexto de audio)
  tono(t, f, dur, vol, tipo, destino, { ataque = 0.01, vib = 0, filtro = 0, desliz = 0 } = {}) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = tipo;
    o.frequency.setValueAtTime(f * (desliz ? 1 - desliz : 1), t);
    if (desliz) o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
    if (vib) {
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = 5.3;
      lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(f * vib, t + Math.min(0.3, dur * 0.6));
      l.connect(lg); lg.connect(o.frequency);
      l.start(t); l.stop(t + dur + 0.05);
    }
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (filtro) {
      const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = filtro;
      o.connect(fl); fl.connect(g);
    } else o.connect(g);
    g.connect(destino);
    o.start(t); o.stop(t + dur + 0.05);
  }

  ruidoEn(t, dur, vol, tipo, f, q, destino) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.ruidoBuf;
    const fl = c.createBiquadFilter(); fl.type = tipo; fl.frequency.value = f; fl.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(destino);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  // rasguido de guitarra: las cuerdas suenan apenas una después de la otra
  rasguido(t, notas, fuerte, sube, destino) {
    const orden = sube ? [...notas].reverse() : notas;
    orden.forEach((m, i) => {
      const tt = t + i * (sube ? 0.008 : 0.013);
      this.tono(tt, hz(m), fuerte ? 0.55 : 0.28, fuerte ? 0.05 : 0.028, 'triangle', destino, { ataque: 0.004, filtro: 2600 });
      this.tono(tt, hz(m), fuerte ? 0.3 : 0.15, fuerte ? 0.018 : 0.01, 'sawtooth', destino, { ataque: 0.003, filtro: 1500 });
    });
  }

  iniciarMusicaMenu() {
    if (!this.ctx) return;
    if (this.musica && this.musicaTipo === 'menu') return;
    this.pararMusica();
    this.musicaTipo = 'menu';
    const c = this.ctx;
    const corchea = 0.2;
    const bus = c.createGain();
    let proximo = c.currentTime + 0.12;
    bus.gain.setValueAtTime(0.0001, proximo);
    bus.gain.exponentialRampToValueAtTime(1.7, proximo + 1.2);
    bus.connect(this.musicaGain);
    this.busMusica = bus;
    let paso = 0;
    const compas = (n) => {
      if (n < INTRO.length) return INTRO[n];
      return VUELTA[(n - INTRO.length) % VUELTA.length];
    };
    const tick = () => {
      if (proximo < c.currentTime - 0.1) proximo = c.currentTime + 0.05; // volvió de estar en segundo plano
      while (proximo < c.currentTime + 0.35) {
        const t = proximo;
        const n = Math.floor(paso / 6), e = paso % 6;
        const cp = compas(n);
        const ac = e >= 3 && cp.ac2 ? cp.ac2 : cp.ac;
        // bombo legüero: parche en 1 y 6, aro en el resto
        if (e === 0 || e === 5 || (e === 3 && n % 2 === 1)) {
          const k = e === 0 ? 1 : 0.6;
          this.tono(t, 95, 0.32, 0.45 * k, 'sine', bus, { ataque: 0.004, desliz: -0.45 });
          this.ruidoEn(t, 0.07, 0.12 * k, 'lowpass', 400, 1, bus);
        } else {
          this.ruidoEn(t, 0.035, e === 2 ? 0.1 : 0.06, 'bandpass', 2400, 4, bus);
        }
        // guitarra
        if (e === 0) this.rasguido(t, ACORDES[ac], true, false, bus);
        else if (e === 2) this.rasguido(t, ACORDES[ac].slice(1), false, true, bus);
        else if (e === 3) { this.rasguido(t, ACORDES[ac], true, false, bus); this.ruidoEn(t, 0.05, 0.06, 'bandpass', 1500, 2, bus); }
        else if (e === 5) this.rasguido(t, ACORDES[ac].slice(1), false, true, bus);
        // bajo
        if (e === 0 || e === 3) {
          const raiz = BAJO[ac];
          const m = e === 3 && !cp.ac2 ? raiz + 7 : raiz;
          this.tono(t, hz(m), 0.5, 0.2, 'triangle', bus, { ataque: 0.008, filtro: 700 });
          this.tono(t, hz(m), 0.45, 0.12, 'sine', bus, { ataque: 0.008 });
        }
        // charango: chispitas agudas en la parte B
        if (cp.brillo && (e === 1 || e === 4)) {
          const notas = ACORDES[ac];
          this.tono(t, hz(notas[(paso + n) % notas.length] + 24), 0.18, 0.018, 'square', bus, { ataque: 0.003, filtro: 5000 });
        }
        // melodía de quena
        const nota = cp.mel[e];
        if (typeof nota === 'number') {
          let largo = 1;
          for (let i = e + 1; i < 6 && cp.mel[i] === '-'; i++) largo++;
          const dur = largo * corchea * 0.95 + 0.05;
          const f = hz(nota);
          this.tono(t, f, dur, 0.075, 'sine', bus, { ataque: 0.035, vib: 0.011, desliz: 0.015 });
          this.tono(t, f, dur * 0.9, 0.02, 'triangle', bus, { ataque: 0.04 });
          this.ruidoEn(t, 0.07, 0.025, 'bandpass', f * 2, 3, bus);
          if (cp.segunda) this.tono(t, hz(nota + (TERCERA[nota % 12] ?? -3)), dur, 0.03, 'sine', bus, { ataque: 0.05, vib: 0.008 });
        }
        proximo += corchea;
        paso++;
      }
    };
    this.musica = setInterval(tick, 60);
    tick();
  }

  // Musiquita de batalla: bajo y melodía pentatónica en loop
  iniciarMusica(tempo = 128) {
    if (!this.ctx) return;
    this.pararMusica();
    this.musicaTipo = 'batalla';
    const c = this.ctx;
    const negra = 60 / tempo;
    const escala = [0, 2, 4, 7, 9, 12, 14, 16];
    const base = 220;
    const melodia = [0, 2, 4, 2, 5, 4, 2, 0, 3, 4, 5, 7, 5, 4, 2, 4];
    const bajo = [0, 0, 5, 5, 3, 3, 4, 4];
    let paso = 0;
    let proximo = c.currentTime + 0.1;
    const tick = () => {
      if (proximo < c.currentTime - 0.1) proximo = c.currentTime + 0.05;
      while (proximo < c.currentTime + 0.3) {
        const t = proximo - c.currentTime;
        if (paso % 2 === 0) {
          const nb = bajo[(paso / 2) % bajo.length];
          const f = (base / 2) * Math.pow(2, escala[nb] / 12);
          this.osc('triangle', f, f, negra * 0.9, 0.35, t, this.musicaGain);
        }
        const nm = melodia[paso % melodia.length];
        if (paso % 4 !== 3) {
          const f = base * 2 * Math.pow(2, escala[nm % escala.length] / 12);
          this.osc('square', f, f, negra * 0.4, 0.07, t, this.musicaGain);
        }
        if (paso % 2 === 1) {
          const s = c.createBufferSource(); s.buffer = this.ruidoBuf;
          const g = c.createGain(); const fl = c.createBiquadFilter(); fl.type = 'highpass'; fl.frequency.value = 7000;
          g.gain.setValueAtTime(0.12, c.currentTime + t); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t + 0.05);
          s.connect(fl); fl.connect(g); g.connect(this.musicaGain); s.start(c.currentTime + t); s.stop(c.currentTime + t + 0.06);
        }
        proximo += negra / 2;
        paso++;
      }
    };
    this.musica = setInterval(tick, 100);
    tick();
  }

  // Lluvia de fondo (mapa de la Villa): ruido filtrado en bucle que entra y sale despacio
  lluvia(prender) {
    if (!this.ctx || !this.ruidoBuf) return;
    const c = this.ctx, t = c.currentTime;
    if (prender) {
      if (this.nodoLluvia) return;
      const s = c.createBufferSource(); s.buffer = this.ruidoBuf; s.loop = true;
      const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 1500; fl.Q.value = 0.4;
      const fl2 = c.createBiquadFilter(); fl2.type = 'highpass'; fl2.frequency.value = 400;
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 1.2);
      s.connect(fl); fl.connect(fl2); fl2.connect(g); g.connect(this.master);
      s.start(t);
      this.nodoLluvia = { s, g };
    } else if (this.nodoLluvia) {
      const { s, g } = this.nodoLluvia;
      this.nodoLluvia = null;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      s.stop(t + 0.7);
    }
  }

  pararMusica() {
    this.lluvia(false);
    if (this.musica) clearInterval(this.musica);
    this.musica = null;
    this.musicaTipo = null;
    if (this.busMusica && this.ctx) {
      // la canción se apaga de a poco en vez de cortarse
      const b = this.busMusica, t = this.ctx.currentTime;
      b.gain.cancelScheduledValues(t);
      b.gain.setValueAtTime(Math.max(0.0001, b.gain.value), t);
      b.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      setTimeout(() => { try { b.disconnect(); } catch (e) { /* nada */ } }, 900);
      this.busMusica = null;
    }
  }

  acelerarMusica() {
    if (this.musica && this.musicaTipo === 'batalla') { const ll = !!this.nodoLluvia; this.iniciarMusica(150); if (ll) this.lluvia(true); }
  }
}

export const sonido = new Sonido();
