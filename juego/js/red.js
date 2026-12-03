// Conexión directa entre dos celulares (WebRTC con PeerJS) para jugar con amigos.
// El servidor público de PeerJS solo presenta a los dos celulares; la partida va directo de uno al otro.

export const VERSION_RED = 2;
const PREFIJO = 'fortines-v1-'; // se mantiene para que dos versiones distintas se encuentren y avisen
const PALABRAS = ['PUMA', 'TORO', 'MATE', 'OMBU', 'LORO', 'GATO', 'LOBO', 'TERO', 'PATO', 'SAPO', 'BUHO', 'RANA', 'PAVA', 'TANGO', 'ASADO', 'CHAJA', 'ZORRO', 'CONDOR', 'YACARE', 'FORTIN'];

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
  return { debug: 0, ...(window.__redConfig || {}) };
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
  'sin-respuesta': 'Encontré la sala pero no pude conectarme con tu amigo. Probá los dos con wifi.',
};
export const textoError = (tipo) => MENSAJES_ERROR[tipo] || 'No se pudo conectar. Probá de nuevo.';

// Una sala: el que la crea es el anfitrión (corre la batalla); el que entra es el invitado.
export class Sala {
  constructor() {
    this.peer = null;
    this.con = null;
    this.codigo = null;
    this.anfitrion = false;
    this.cerrada = false;
    this.ultimoMensaje = 0;
    this.ping = 0;
    this.alMensaje = () => {};
    this.alConectar = () => {};
    this.alCortar = () => {};
    this.alError = () => {};
    this.latido = null;
    this.uniendose = false;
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
      if (this.con || this.cerrada) {
        con.on('open', () => { con.send({ t: 'llena' }); setTimeout(() => con.close(), 300); });
        return;
      }
      this.usar(con);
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
      await new Promise((ok, mal) => {
        const con = this.peer.connect(idDe(codigo), { reliable: true, serialization: 'json' });
        const plazo = setTimeout(() => mal({ type: 'sin-respuesta' }), 20000);
        this.peer.once('error', (e) => { clearTimeout(plazo); mal(e); });
        con.on('open', () => { clearTimeout(plazo); ok(); });
        this.usar(con);
      });
    } finally {
      this.uniendose = false;
    }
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
          if (!this.uniendose && (!this.con || !this.con.open)) this.alError(e);
        });
        // si se pierde el servidor mientras se espera al amigo, volver a anotarse
        peer.on('disconnected', () => { if (!this.cerrada && !(this.con && this.con.open)) try { peer.reconnect(); } catch (e) { /* nada */ } });
        ok();
      });
      peer.once('error', fallo);
    });
  }

  usar(con) {
    this.con = con;
    con.on('open', () => {
      this.ultimoMensaje = performance.now();
      this.latido = setInterval(() => this.enviar({ t: 'ping', ts: performance.now() }), 1000);
      this.alConectar();
    });
    con.on('data', (m) => {
      // solo para pruebas: simular una conexión lenta (window.__redSimular = { retraso, variacion } en ms)
      const sim = window.__redSimular;
      if (sim) {
        const t = Math.max(this.simT || 0, performance.now() + sim.retraso + Math.random() * sim.variacion);
        this.simT = t;
        setTimeout(() => this.recibir(m), t - performance.now());
      } else this.recibir(m);
    });
    const cortar = () => {
      if (this.cerrada) return;
      this.cerrar();
      this.alCortar();
    };
    con.on('close', cortar);
    con.on('error', cortar);
  }

  recibir(m) {
    if (!m || typeof m !== 'object' || this.cerrada) return;
    this.ultimoMensaje = performance.now();
    if (m.t === 'ping') { this.enviar({ t: 'pong', ts: m.ts }); return; }
    if (m.t === 'pong') { this.ping = Math.round(performance.now() - m.ts); return; }
    this.alMensaje(m);
  }

  get conectada() { return !!(this.con && this.con.open && !this.cerrada); }

  // segundos sin noticias del otro celular
  get silencio() { return this.conectada ? (performance.now() - this.ultimoMensaje) / 1000 : Infinity; }

  enviar(m) {
    if (!this.conectada) return;
    try { this.con.send(m); } catch (e) { /* se está cerrando */ }
  }

  cerrar() {
    this.cerrada = true;
    clearInterval(this.latido);
    try { if (this.con) this.con.close(); } catch (e) { /* nada */ }
    setTimeout(() => { try { if (this.peer) this.peer.destroy(); } catch (e) { /* nada */ } }, 200);
  }
}
