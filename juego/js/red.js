// Conexión directa entre dos celulares (WebRTC con PeerJS) para jugar con amigos.
// El servidor público de PeerJS solo presenta a los dos celulares; la partida va directo de uno al otro.
//
// Hay dos canales sobre la misma conexión:
//  - el seguro (el de PeerJS): ordenado y sin pérdidas, para jugadas, eventos y mensajes;
//  - el rápido (propio): sin orden y sin reenvíos, para las fotos de la batalla y el latido.
//    Si un paquete se pierde no se frena todo esperando el reenvío: la foto siguiente ya trae el estado.
// Si la conexión se corta en plena batalla, el invitado se vuelve a conectar solo a la misma sala.

export const VERSION_RED = 13;
const ID_RAPIDO = 50; // número fijo del canal rápido (los dos lados lo crean igual, sin negociarlo)
const COLA_MAX_RAPIDO = 16 * 1024; // si el canal tiene más que esto sin salir, la red está saturada: se saltea la foto
const COLA_MAX_SEGURO = 64 * 1024;
const LATIDO_MS = 500;
const PREFIJO = 'fortines-v1-'; // se mantiene para que dos versiones distintas se encuentren y avisen
const PALABRAS = ['PUMA', 'TORO', 'MATE', 'OMBU', 'LORO', 'GATO', 'LOBO', 'TERO', 'PATO', 'SAPO', 'BUHO', 'RANA', 'PAVA', 'TANGO', 'ASADO', 'CHAJA', 'ZORRO', 'CONDOR', 'YACARE', 'FORTIN'];

// Con esto cada celular averigua por dónde se lo puede encontrar. Si las dos redes no dejan una conexión directa
// (pasa seguido con datos móviles), la partida pasa por un servidor intermedio (los "turn").
const SERVIDORES = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
  { urls: ['turn:us-0.turn.peerjs.com:3478', 'turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478?transport=tcp'], username: 'peerjs', credential: 'peerjsp' },
];
const ESPERA_SALA = 180; // segundos que el invitado espera a que el amigo vuelva al juego

let cargando = null;
function cargarPeer() {
  if (window.Peer) return Promise.resolve(window.Peer);
  if (!cargando) {
    cargando = new Promise((ok, mal) => {
      const s = document.createElement('script');
      s.src = new URL('./vendor/peerjs.min.js', import.meta.url).href;
      s.onload = () => (window.Peer ? ok(window.Peer) : mal(new Error('sin-peer')));
      s.onerror = () => { cargando = null; mal(new Error('sin-internet')); };
      document.head.appendChild(s);
    });
  }
  return cargando;
}

// Opciones de PeerJS. Para pruebas se puede apuntar a otro servidor con window.__redConfig.
function opciones() {
  return { debug: 0, config: { iceServers: SERVIDORES }, ...(window.__redConfig || {}) };
}

export function nuevoCodigo() {
  const p = PALABRAS[Math.floor(Math.random() * PALABRAS.length)];
  return `${p}-${100 + Math.floor(Math.random() * 900)}`;
}

// "puma 482", "Puma482" o "PUMA-482" → "PUMA-482"
export function normalizarCodigo(txt) {
  const s = String(txt || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9]/g, '');
  const m = s.match(/^([A-Z]{2,8})(\d{3})$/);
  return m ? `${m[1]}-${m[2]}` : null;
}

const idDe = (codigo) => PREFIJO + codigo.toLowerCase();

const MENSAJES_ERROR = {
  'peer-unavailable': 'No encontré esa sala. Fijate el código o pedile a tu amigo que la cree de nuevo.',
  'unavailable-id': 'Ese código ya está en uso.',
  network: 'No hay conexión con el servidor. Revisá tu internet.',
  'server-error': 'El servidor para encontrarse no responde. Probá de nuevo en un rato.',
  'socket-error': 'No hay conexión con el servidor. Revisá tu internet.',
  'socket-closed': 'Se cortó la conexión con el servidor.',
  'browser-incompatible': 'Este navegador no permite jugar online. Probá con Safari o Chrome actualizados.',
  'sin-internet': 'No se pudo cargar el modo online. Revisá tu internet.',
  version: 'Tu amigo tiene otra versión del juego. Cierren el juego y vuelvan a abrirlo los dos para que se actualice.',
  llena: 'Esa sala ya está en plena batalla.',
  'sin-respuesta': 'Encontré la sala pero no pude conectarme con tu amigo. Prueben los dos con wifi, o que la sala la cree el otro.',
};

const TIPO_LATIDO = 2, TIPO_RESPUESTA = 3;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const ficha = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

function aBase64(buf) {
  const b = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
function deBase64(txt) {
  const s = atob(txt);
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b.buffer;
}
export const textoError = (tipo) => MENSAJES_ERROR[tipo] || 'No se pudo conectar. Probá de nuevo.';

// Una sala: el que la crea es el anfitrión (corre la batalla); el que entra es el invitado.
export class Sala {
  constructor() {
    this.peer = null;
    this.con = null;
    this.rapido = null; // canal rápido de la conexión actual
    this.rapidoOtro = false; // el otro ya tiene su canal rápido abierto
    this.codigo = null;
    this.anfitrion = false;
    this.cerrada = false;
    this.ultimoMensaje = 0;
    this.ping = 0;
    this.ficha = ficha(); // el invitado la manda al entrar; con ella puede volver a la misma sala
    this.fichaAmigo = null;
    this.alMensaje = () => {};
    this.alFoto = () => {};
    this.alConectar = () => {};
    this.alVolver = () => {}; // se recuperó la conexión después de un corte
    this.alCortar = () => {};
    this.alError = () => {};
    this.alEsperar = () => {}; // invitado: la sala todavía no aparece (el amigo está en otra app)
    this.latido = null;
    this.vigia = null;
    this.uniendose = false;
    this.reconectando = false;
    this.fotosSalteadas = 0;
    this.bytesFotos = 0;
    this.vueltas = 0; // veces que se recuperó la conexión
  }

  // Crea la sala y espera que entre el amigo. Devuelve el código.
  async crear() {
    const Peer = await cargarPeer();
    this.anfitrion = true;
    for (let intento = 0; intento < 4; intento++) {
      const codigo = nuevoCodigo();
      try {
        await this.abrirPeer(Peer, idDe(codigo));
        this.codigo = codigo;
        break;
      } catch (e) {
        if (e.type !== 'unavailable-id' || intento === 3) throw e;
      }
    }
    this.peer.on('connection', (con) => {
      const suFicha = con.metadata && con.metadata.ficha;
      const vuelve = !!this.fichaAmigo && suFicha === this.fichaAmigo;
      // una vez que entró el amigo, solo él puede volver a entrar (con su ficha)
      if (this.cerrada || (this.fichaAmigo ? !vuelve : !!this.con)) {
        con.on('open', () => { con.send({ t: 'llena' }); setTimeout(() => con.close(), 300); });
        return;
      }
      if (!this.con) this.fichaAmigo = suFicha || null;
      if (this.con) this.soltar(); // el amigo volvió por otro lado: la conexión vieja ya no sirve
      this.usar(con, vuelve);
    });
    return this.codigo;
  }

  async unirse(codigo) {
    const Peer = await cargarPeer();
    this.anfitrion = false;
    this.codigo = codigo;
    this.uniendose = true;
    try {
      await this.abrirPeer(Peer);
      // Lo más común: el que creó la sala está en WhatsApp mandando el link y su celular la "durmió".
      // Por eso no se da por perdida: se la busca hasta que vuelva.
      const hasta = performance.now() + ESPERA_SALA * 1000;
      for (let fallos = 0; ;) {
        try { await this.conectarAlAnfitrion(false, 15000); break; } catch (e) {
          if (this.cerrada) return;
          const falta = e && e.type === 'peer-unavailable';
          if (!falta && ++fallos >= 3) throw e;
          if (performance.now() > hasta) throw e;
          this.alEsperar(falta ? 'sala' : 'conexion');
          await espera(falta ? 2200 : 800);
          if (this.cerrada) return;
          await this.reanotado();
        }
      }
    } finally {
      this.uniendose = false;
    }
  }

  // espera a estar anotado de nuevo en el servidor que presenta a los dos celulares
  async reanotado() {
    if (!this.peer || this.peer.destroyed || !this.peer.disconnected) return;
    try { this.peer.reconnect(); } catch (e) { /* nada */ }
    for (let i = 0; i < 25 && this.peer.disconnected && !this.cerrada; i++) await espera(200);
  }

  // Al volver de otra app el celular suele haber cortado el enchufe con el servidor sin avisar: se abre uno nuevo.
  // (la partida no se toca: va directo entre los dos)
  despertar() {
    if (this.cerrada || !this.peer || this.peer.destroyed) return;
    if (this.conectada) { this.latir(); return; }
    if (this.anfitrion) { try { if (!this.peer.disconnected) this.peer.disconnect(); else this.peer.reconnect(); } catch (e) { /* nada */ } }
  }

  conectarAlAnfitrion(vuelve, plazoMs) {
    return new Promise((ok, mal) => {
      const con = this.peer.connect(idDe(this.codigo), { reliable: true, serialization: 'json', metadata: { ficha: this.ficha } });
      let listo = false;
      const fallo = (e) => {
        if (listo) return;
        listo = true;
        clearTimeout(plazo);
        this.peer.off('error', fallo);
        if (this.con === con) this.soltar();
        else try { con.close(); } catch (e2) { /* nada */ }
        mal(e);
      };
      const plazo = setTimeout(() => fallo({ type: 'sin-respuesta' }), plazoMs);
      this.peer.on('error', fallo);
      con.on('open', () => {
        if (listo) return;
        listo = true;
        clearTimeout(plazo);
        this.peer.off('error', fallo);
        ok();
      });
      this.usar(con, vuelve);
    });
  }

  abrirPeer(Peer, id) {
    return new Promise((ok, mal) => {
      const peer = id ? new Peer(id, opciones()) : new Peer(opciones());
      const fallo = (e) => { peer.destroy(); mal(e); };
      peer.once('open', () => {
        peer.off('error', fallo);
        this.peer = peer;
        peer.on('error', (e) => {
          // perder el servidor después de conectados no importa: la partida va directo
          if (this.con && this.con.open && ['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) return;
          if (!this.uniendose && !this.reconectando && !this.fichaAmigo && (!this.con || !this.con.open)) this.alError(e);
        });
        // seguir anotado en el servidor toda la sala: si se corta la partida, por ahí se vuelve a encontrar
        const reanotar = () => { if (!this.cerrada && peer.disconnected && !peer.destroyed) try { peer.reconnect(); } catch (e) { /* nada */ } };
        peer.on('disconnected', reanotar);
        clearInterval(this.vigia);
        this.vigia = setInterval(reanotar, 4000);
        ok();
      });
      peer.once('error', fallo);
    });
  }

  usar(con, vuelve = false) {
    this.con = con;
    this.rapido = null;
    this.rapidoOtro = false;
    con.on('open', () => {
      if (this.con !== con) return;
      this.ultimoMensaje = performance.now();
      clearInterval(this.latido);
      this.latido = setInterval(() => this.latir(), LATIDO_MS);
      this.abrirRapido(con);
      if (vuelve) { this.vueltas++; this.alVolver(); } else this.alConectar();
    });
    con.on('data', (m) => { if (this.con === con) this.demorar(() => this.recibir(m)); });
    const cortar = () => {
      if (this.cerrada || this.con !== con) return;
      this.soltar();
      this.alCortar();
    };
    con.on('close', cortar);
    con.on('error', cortar);
  }

  // Canal rápido: mismo número de los dos lados, así se conectan solos sobre la conexión que ya existe.
  abrirRapido(con) {
    const pc = con.peerConnection;
    if (!pc || typeof pc.createDataChannel !== 'function') return;
    let ch;
    try {
      ch = pc.createDataChannel('fotos', { negotiated: true, id: ID_RAPIDO, ordered: false, maxRetransmits: 0 });
    } catch (e) { return; } // sin canal rápido: todo va por el seguro
    ch.binaryType = 'arraybuffer';
    ch.onopen = () => { if (this.con === con) { this.rapido = ch; this.enviar({ t: 'rap' }); } };
    ch.onmessage = (ev) => {
      if (this.con !== con || !(ev.data instanceof ArrayBuffer)) return;
      const sim = window.__redSimular;
      if (sim && sim.perdida && Math.random() < sim.perdida) return;
      this.demorar(() => this.recibirBinario(ev.data), true);
    };
    ch.onclose = () => { if (this.rapido === ch) this.rapido = null; };
  }

  // solo para pruebas: simular una conexión lenta (window.__redSimular = { retraso, variacion, perdida } en ms)
  demorar(fn, desordenado = false) {
    const sim = window.__redSimular;
    if (!sim) { fn(); return; }
    let t = performance.now() + sim.retraso + Math.random() * sim.variacion;
    if (!desordenado) { t = Math.max(this.simT || 0, t); this.simT = t; }
    setTimeout(fn, t - performance.now());
  }

  recibir(m) {
    if (!m || typeof m !== 'object' || this.cerrada) return;
    this.ultimoMensaje = performance.now();
    if (m.t === 'ping') { this.enviar({ t: 'pong', ts: m.ts }); return; }
    if (m.t === 'pong') { this.medirPing(m.ts); return; }
    if (m.t === 'rap') { this.rapidoOtro = true; return; }
    if (m.t === 'sb') { try { this.recibirBinario(deBase64(m.d)); } catch (e) { /* paquete roto */ } return; }
    this.alMensaje(m);
  }

  recibirBinario(buf) {
    if (this.cerrada || buf.byteLength < 1) return;
    this.ultimoMensaje = performance.now();
    const v = new DataView(buf);
    const tipo = v.getUint8(0);
    if (tipo === TIPO_LATIDO && buf.byteLength >= 9) {
      const r = new DataView(new ArrayBuffer(9));
      r.setUint8(0, TIPO_RESPUESTA); r.setFloat64(1, v.getFloat64(1));
      this.enviarRapido(r.buffer);
      return;
    }
    if (tipo === TIPO_RESPUESTA && buf.byteLength >= 9) { this.medirPing(v.getFloat64(1)); return; }
    this.alFoto(buf);
  }

  medirPing(ts) {
    const p = performance.now() - ts;
    if (!(p >= 0 && p < 60000)) return;
    this.ping = Math.round(this.ping ? this.ping * 0.7 + p * 0.3 : p);
  }

  // el latido mide el ping y le avisa al otro que seguimos acá
  latir() {
    const ts = performance.now();
    if (this.canalRapido) {
      const v = new DataView(new ArrayBuffer(9));
      v.setUint8(0, TIPO_LATIDO); v.setFloat64(1, ts);
      this.enviarRapido(v.buffer);
      // de vez en cuando también por el seguro, por si el rápido dejara de andar
      if ((this.nLatido = (this.nLatido || 0) + 1) % 4 === 0) this.enviar({ t: 'ping', ts });
    } else this.enviar({ t: 'ping', ts });
  }

  get canalRapido() { return !!(this.rapido && this.rapido.readyState === 'open' && this.rapidoOtro); }

  get conectada() { return !!(this.con && this.con.open && !this.cerrada); }

  // segundos sin noticias del otro celular
  get silencio() { return this.conectada ? (performance.now() - this.ultimoMensaje) / 1000 : Infinity; }

  enviar(m) {
    if (!this.conectada) return;
    try { this.con.send(m); } catch (e) { /* se está cerrando */ }
  }

  enviarRapido(buf) {
    if (!this.canalRapido) return false;
    if (this.rapido.bufferedAmount > COLA_MAX_RAPIDO) return false;
    try { this.rapido.send(buf); return true; } catch (e) { return false; }
  }

  // Manda una foto de la batalla. Si la red está saturada la saltea: la próxima trae todo igual.
  enviarFoto(buf) {
    if (!this.conectada) return false;
    this.bytesFotos += buf.byteLength;
    if (this.canalRapido) {
      if (this.enviarRapido(buf)) return true;
      this.fotosSalteadas++;
      return false;
    }
    const dc = this.con.dataChannel;
    if ((dc && dc.bufferedAmount > COLA_MAX_SEGURO) || this.con.bufferSize > 0) { this.fotosSalteadas++; return false; }
    this.enviar({ t: 'sb', d: aBase64(buf) });
    return true;
  }

  // Deja la conexión actual (por un corte) pero sigue en la sala para que el amigo pueda volver.
  soltar() {
    const con = this.con;
    this.con = null;
    clearInterval(this.latido);
    if (this.rapido) try { this.rapido.close(); } catch (e) { /* nada */ }
    this.rapido = null;
    this.rapidoOtro = false;
    if (con) try { con.close(); } catch (e) { /* nada */ }
  }

  // No llega nada hace rato aunque la conexión figure abierta: darla por cortada.
  cortarPorSilencio() {
    if (this.cerrada || !this.con) return;
    this.soltar();
    this.alCortar();
  }

  // El invitado vuelve a buscar al anfitrión hasta que pueda o hasta que se cierre la sala.
  async reconectar() {
    if (this.anfitrion || this.reconectando || this.cerrada || !this.peer) return;
    this.reconectando = true;
    try {
      while (!this.cerrada && !this.conectada) {
        if (this.peer.destroyed) break;
        if (this.peer.disconnected) {
          try { this.peer.reconnect(); } catch (e) { /* nada */ }
          for (let i = 0; i < 20 && this.peer.disconnected && !this.cerrada; i++) await espera(200);
          if (this.peer.disconnected) { await espera(1000); continue; }
        }
        try {
          await this.conectarAlAnfitrion(true, 8000);
        } catch (e) {
          await espera(1200);
        }
      }
    } finally {
      this.reconectando = false;
    }
  }

  cerrar() {
    this.cerrada = true;
    clearInterval(this.latido);
    clearInterval(this.vigia);
    if (this.rapido) try { this.rapido.close(); } catch (e) { /* nada */ }
    try { if (this.con) this.con.close(); } catch (e) { /* nada */ }
    setTimeout(() => { try { if (this.peer) this.peer.destroy(); } catch (e) { /* nada */ } }, 200);
  }
}
