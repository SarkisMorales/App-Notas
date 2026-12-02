// Sonidos sintetizados con Web Audio: no hace falta ningún archivo.

class Sonido {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicaGain = null;
    this.ultimo = {};
    this.activo = localStorage.getItem('fortines-sonido') !== 'no';
    this.musicaActiva = localStorage.getItem('fortines-musica') !== 'no';
    this.ruidoBuf = null;
    this.musica = null;
  }

  desbloquear() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.activo ? 0.55 : 0;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      this.master.connect(comp); comp.connect(this.ctx.destination);
      this.musicaGain = this.ctx.createGain();
      this.musicaGain.gain.value = this.musicaActiva ? 0.16 : 0;
      this.musicaGain.connect(this.master);
      const n = this.ctx.sampleRate;
      this.ruidoBuf = this.ctx.createBuffer(1, n, n);
      const d = this.ruidoBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  alternar() {
    this.activo = !this.activo;
    localStorage.setItem('fortines-sonido', this.activo ? 'si' : 'no');
    if (this.master) this.master.gain.value = this.activo ? 0.55 : 0;
    return this.activo;
  }

  alternarMusica() {
    this.musicaActiva = !this.musicaActiva;
    localStorage.setItem('fortines-musica', this.musicaActiva ? 'si' : 'no');
    if (this.musicaGain) this.musicaGain.gain.value = this.musicaActiva ? 0.16 : 0;
    return this.musicaActiva;
  }

  limite(nombre, seg) {
    const t = performance.now();
    if (this.ultimo[nombre] && t - this.ultimo[nombre] < seg * 1000) return false;
    this.ultimo[nombre] = t;
    return true;
  }

  osc(tipo, f0, f1, dur, vol, cuando = 0, destino = null) {
    const c = this.ctx, t = c.currentTime + cuando;
    const o = c.createOscillator(), g = c.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(destino || this.master);
    o.start(t); o.stop(t + dur + 0.02);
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
    s.connect(fl); fl.connect(g); g.connect(this.master);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  play(nombre) {
    if (!this.ctx || !this.activo) return;
    switch (nombre) {
      case 'boton': this.osc('triangle', 660, 990, 0.08, 0.25); break;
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
      case 'moneda': this.osc('square', 1318, 1318, 0.06, 0.08); this.osc('square', 1760, 1760, 0.12, 0.08, 0.06); break;
      case 'mejora': [523, 659, 784, 1047, 1319].forEach((f, i) => this.osc('triangle', f, f, 0.3, 0.2, i * 0.07)); break;
    }
  }

  // Sonido según lo que pasó en la batalla
  evento(e) {
    switch (e.tipo) {
      case 'jugar': this.play(e.carta === 'meteorito' ? 'meteoro' : 'tirar'); if (e.carta !== 'meteorito' && e.carta !== 'chispas') setTimeout(() => this.play('aterriza'), 260); break;
      case 'golpe':
        if (e.carta === 'ratas') this.play('mordisco');
        else if (e.carta === 'abejas') this.play('zumbido');
        else if (e.carta === 'mole' || e.carta === 'carpincho') this.play('golpe');
        else this.play('espada');
        break;
      case 'disparo':
        if (e.visual === 'bala') this.play('canon');
        else if (e.visual === 'virote') this.play('virote');
        else if (e.visual === 'piedra') this.play('honda');
        break;
      case 'impacto':
        if (e.visual === 'hielo') this.play('hielo');
        else if (e.visual === 'fuego') this.play('fuego');
        else this.play('impacto');
        break;
      case 'explosion': this.play('explosion'); break;
      case 'chispazo': this.play('chispas'); break;
      case 'muerte': this.play('muerte'); break;
      case 'torreCae': this.play('torre'); break;
      case 'corona': this.play('corona'); break;
      case 'reyActivo': this.play('rey'); break;
      case 'doble': case 'extra': this.play('doble'); break;
    }
  }

  // Musiquita de batalla: bajo y melodía pentatónica en loop
  iniciarMusica(tempo = 128) {
    if (!this.ctx) return;
    this.pararMusica();
    const c = this.ctx;
    const negra = 60 / tempo;
    const escala = [0, 2, 4, 7, 9, 12, 14, 16];
    const base = 220;
    const melodia = [0, 2, 4, 2, 5, 4, 2, 0, 3, 4, 5, 7, 5, 4, 2, 4];
    const bajo = [0, 0, 5, 5, 3, 3, 4, 4];
    let paso = 0;
    let proximo = c.currentTime + 0.1;
    const tick = () => {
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

  pararMusica() {
    if (this.musica) clearInterval(this.musica);
    this.musica = null;
  }

  acelerarMusica() {
    if (this.musica) this.iniciarMusica(150);
  }
}

export const sonido = new Sonido();
