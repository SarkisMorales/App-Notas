// Amigos: cada jugador tiene un código fijo. Mientras el juego está abierto queda anotado con ese código en el mismo
// servidor gratuito que presenta a los dos celulares (PeerJS), y por ahí viajan avisos cortitos: "estoy", "te agrego", "te desafío".
// La partida sigue yendo directo de un celular al otro (red.js). La lista de amigos se guarda en el celular.
//
// Los avisos van como un pedido de conexión común de PeerJS, en su campo "metadata" (el servidor corta los que tengan otro formato).
// Si el destinatario no está anotado, el servidor contesta EXPIRE: así se sabe quién está desconectado.

const CLAVE = 'fortines-amigos-v1';
const PREFIJO = 'fortines-am-';
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin las que se confunden (I, L, O, 0, 1)
const LARGO = 6;
const TICK = 4000, PREGUNTAR = 25000, CALLADO = 9000, REPETIR_PEDIDO = 45000;
export const MAX_AMIGOS = 50;
const MAX_PEDIDOS = 20;

function azar(n, letras = 'abcdefghijkmnpqrstuvwxyz23456789') {
  const b = crypto.getRandomValues(new Uint32Array(n));
  return [...b].map((x) => letras[x % letras.length]).join('');
}

// "k7p-3mq", "K7P 3MQ", el link o el mensaje entero de la invitación → "K7P3MQ"
export function normalizarAmigo(txt) {
  const s = String(txt || '');
  const link = s.match(/[?&]amigo=([a-z0-9-]+)/i) || s.match(/\b([a-z0-9]{3}-[a-z0-9]{3})\b/i);
  const c = (link ? link[1] : s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === LARGO && [...c].every((x) => LETRAS.includes(x)) ? c : null;
}
export const mostrarCodigo = (c) => `${c.slice(0, 3)}-${c.slice(3)}`;

function direccion() {
  const o = { host: '0.peerjs.com', port: 443, path: '/', secure: true, key: 'peerjs', ...(window.__redConfig || {}) };
  return `${o.secure ? 'wss' : 'ws'}://${o.host}:${o.port}${o.path}peerjs?key=${o.key || 'peerjs'}`;
}

const nombreLimpio = (n) => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 12) || 'Sin nombre';
const entero = (n) => Math.max(0, Math.min(999999, Math.floor(+n) || 0));

export class Amigos {
  // tarjeta(): lo que ven de mí { n: nombre, tr: trofeos, av: carta, e: 'libre' | 'jugando' | 'lejos' }
  // avisar(que, datos): lo que tiene que saber la pantalla
  constructor({ tarjeta, avisar, avatarValido }) {
    this.tarjeta = tarjeta;
    this.avisar = avisar;
    this.avatarValido = avatarValido;
    this.vivos = new Map(); // código → { e: estado, visto, pregunte }
    this.pedidoEn = new Map(); // solicitudes que mandé: cuándo fue la última vez
    this.ws = null;
    this.red = 'apagada'; // apagada | conectando | lista
    this.fallos = 0;
    this.cargar();
  }

  cargar() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(CLAVE)); } catch (e) { /* roto: se empieza de cero */ }
    d = d && typeof d === 'object' ? d : {};
    const codigo = (x) => typeof x === 'string' && normalizarAmigo(x) === x;
    this.d = {
      codigo: codigo(d.codigo) ? d.codigo : azar(LARGO, LETRAS),
      ficha: typeof d.ficha === 'string' && d.ficha ? d.ficha : azar(20), // con esto el servidor sabe que el código es mío
      llave: typeof d.llave === 'string' && d.llave ? d.llave : azar(8), // va en mi link: el que lo toca queda agregado sin que yo acepte
      usado: !!d.usado,
      lista: (Array.isArray(d.lista) ? d.lista : []).filter((a) => a && codigo(a.c)).slice(0, MAX_AMIGOS)
        .map((a) => ({ c: a.c, n: nombreLimpio(a.n), tr: entero(a.tr), av: a.av, visto: +a.visto || 0, desde: +a.desde || 0, g: entero(a.g), p: entero(a.p), x: entero(a.x), falta: !!a.falta, k: a.k || undefined })),
      pedidos: (Array.isArray(d.pedidos) ? d.pedidos : []).filter((a) => a && codigo(a.c)).slice(0, MAX_PEDIDOS).map((a) => ({ c: a.c, n: nombreLimpio(a.n), tr: entero(a.tr), av: a.av })),
      quitados: (Array.isArray(d.quitados) ? d.quitados : []).filter(codigo).slice(-100),
    };
    if (!codigo(d.codigo)) this.guardar();
  }
  guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(this.d)); } catch (e) { /* sin espacio */ } }

  get codigo() { return this.d.codigo; }
  get pedidos() { return this.d.pedidos; }
  de(c) { return this.d.lista.find((a) => a.c === c) || null; }
  es(c) { const a = this.de(c); return !!a && !a.falta; }
  estado(c) { const v = this.vivos.get(c); return v ? v.e : null; } // null: desconectado
  get enLinea() { return this.d.lista.filter((a) => !a.falta && this.vivos.has(a.c)).length; }
  // primero los que pueden jugar ahora, después los que están en otra cosa, los desconectados y las solicitudes sin contestar
  get lista() {
    const orden = (a) => (a.falta ? 4 : { libre: 0, jugando: 1, lejos: 2 }[this.estado(a.c)] ?? 3);
    return [...this.d.lista].sort((a, b) => orden(a) - orden(b) || b.visto - a.visto || a.n.localeCompare(b.n));
  }

  // -------------------------------------------------------------- conexión

  // Solo se conecta el que usa amigos: tiene alguno, o alguna vez abrió su código para pasarlo
  arrancar(forzar = false) {
    if (forzar && !this.d.usado) { this.d.usado = true; this.guardar(); }
    if (!this.d.usado && !this.d.lista.length) return;
    this.prendido = true;
    if (!this.tic) this.tic = setInterval(() => this.tick(), TICK);
    if (!this.ws) this.conectar();
  }

  conectar() {
    clearTimeout(this.otraVez);
    this.soltar();
    if (!this.prendido) return;
    let ws;
    try { ws = new WebSocket(`${direccion()}&id=${PREFIJO}${this.codigo.toLowerCase()}&token=${this.d.ficha}&version=1.5.4`); } catch (e) { this.reintentar(); return; }
    this.ws = ws;
    this.ponerRed('conectando');
    const plazo = setTimeout(() => { if (this.ws === ws && this.red !== 'lista') this.reintentar(); }, 12000);
    ws.onmessage = (ev) => {
      if (this.ws !== ws) return;
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.type === 'OPEN') { clearTimeout(plazo); this.abrio(); } else if (m.type === 'EXPIRE') this.ausente(this.codigoDe(m.src)); else if (m.type === 'OFFER') this.recibir(this.codigoDe(m.src), m.payload && m.payload.metadata && m.payload.metadata.fort);
      else if (m.type === 'ID-TAKEN') {
        // el código lo tiene otro. Si todavía no lo usé con nadie, me toca uno nuevo
        if (!this.d.lista.length) { this.d.codigo = azar(LARGO, LETRAS); this.guardar(); this.avisar('codigo'); this.reintentar(); } else this.reintentar(30000);
      } else if (m.type === 'ID-TAKEOVER') { this.soltar(); this.ponerRed('apagada'); } // el juego se abrió en otra pestaña: esa es la que vale
    };
    ws.onclose = ws.onerror = () => { clearTimeout(plazo); if (this.ws === ws) this.reintentar(); };
  }

  soltar() {
    const ws = this.ws;
    this.ws = null;
    if (ws) { ws.onmessage = ws.onclose = ws.onerror = null; try { ws.close(); } catch (e) { /* nada */ } }
  }

  reintentar(ms = 0) {
    this.soltar();
    this.ponerRed('conectando');
    clearTimeout(this.otraVez);
    this.otraVez = setTimeout(() => this.conectar(), ms || Math.min(60000, 1500 * 2 ** this.fallos++) * (0.8 + Math.random() * 0.4));
    if (this.fallos >= 2 && this.vivos.size) { this.vivos.clear(); this.avisar('lista'); }
  }

  ponerRed(r) { if (this.red !== r) { this.red = r; this.avisar('red'); } }

  abrio() {
    this.fallos = 0;
    this.ponerRed('lista');
    this.miEstado = this.tarjeta().e;
    this.saludar();
  }

  // Preguntar por todos (al conectarse y al abrir la lista)
  saludar() {
    if (this.red !== 'lista') return;
    const ahora = performance.now();
    for (const a of this.d.lista) {
      if (a.falta) this.repetirPedido(a);
      else { const v = this.vivos.get(a.c); if (v) v.pregunte = v.pregunte || ahora; this.mandar(a.c, { t: 'hola' }); }
    }
  }

  // Al volver de otra app el enchufe suele estar muerto sin avisar: se abre uno nuevo
  despertar() { if (this.prendido) { this.fallos = 0; this.conectar(); } }

  // cambió lo que estoy haciendo (jugando, en otra app...): se enteran los que están
  cambioEstado() {
    const e = this.tarjeta().e;
    if (e === this.miEstado) return;
    this.miEstado = e;
    for (const c of this.vivos.keys()) if (this.es(c)) this.mandar(c, { t: 'est' });
  }

  despedirse() { for (const c of this.vivos.keys()) this.mandar(c, { t: 'chau' }); }

  tick() {
    if (this.red !== 'lista') return;
    if ((this.nTick = (this.nTick || 0) + 1) % 5 === 0) this.crudo({ type: 'HEARTBEAT' });
    const yo = this.tarjeta().e;
    if (yo !== 'libre') return; // en plena partida no se molesta a la red
    const ahora = performance.now();
    for (const [c, v] of this.vivos) {
      if (v.pregunte) { if (ahora - v.pregunte > CALLADO) this.ausente(c); } else if (ahora - v.visto > PREGUNTAR) { v.pregunte = ahora; this.mandar(c, { t: 'hola' }); }
    }
    for (const a of this.d.lista) if (a.falta && ahora - (this.pedidoEn.get(a.c) || 0) > REPETIR_PEDIDO) this.repetirPedido(a);
  }

  codigoDe(id) { return typeof id === 'string' && id.startsWith(PREFIJO) ? normalizarAmigo(id.slice(PREFIJO.length)) : null; }
  crudo(m) { if (this.ws && this.ws.readyState === 1) try { this.ws.send(JSON.stringify(m)); return true; } catch (e) { /* se está cerrando */ } return false; }

  mandar(c, m) {
    if (this.red !== 'lista') return false;
    const connectionId = `dc_${azar(12)}`;
    return this.crudo({ type: 'OFFER', dst: PREFIJO + c.toLowerCase(), payload: { sdp: { type: 'offer', sdp: 'v=0\r\n' }, type: 'data', connectionId, metadata: { fort: { ...m, yo: this.tarjeta() } }, label: connectionId, reliable: true, serialization: 'json' } });
  }

  ausente(c) {
    if (!c) return;
    const v = this.vivos.get(c), a = this.de(c);
    if (v) { this.vivos.delete(c); if (a) { a.visto = Date.now(); this.guardar(); } this.avisar('lista'); }
    this.avisar('ausente', c);
  }

  // -------------------------------------------------------------- mensajes

  recibir(c, m) {
    if (!c || c === this.codigo || !m || typeof m !== 'object') return;
    const y = m.yo && typeof m.yo === 'object' ? m.yo : {};
    const quien = { c, n: nombreLimpio(y.n), tr: entero(y.tr), av: this.avatarValido(y.av) ? y.av : null };
    let a = this.de(c);
    if (m.t === 'pedir') { this.llegoPedido(quien, m); return; }
    if (!a) {
      // alguien que saqué de la lista todavía me tiene en la suya: que me saque
      if (m.t === 'hola' && this.d.quitados.includes(c)) this.mandar(c, { t: 'fuera' });
      return;
    }
    if (m.t === 'fuera' || m.t === 'no') {
      if (m.t === 'no' && !a.falta) return;
      const eraPedido = a.falta;
      this.sacar(c);
      if (eraPedido) this.avisar('rechazo', a);
      this.avisar('lista');
      return;
    }
    // si me saluda como amigo (o me acepta), la solicitud que le mandé quedó aceptada
    const recien = a.falta;
    if (recien) { a.falta = false; delete a.k; a.desde = Date.now(); }
    Object.assign(a, { n: quien.n, tr: quien.tr, av: quien.av || a.av, visto: Date.now() });
    this.guardar();
    if (m.t === 'chau') { this.ausente(c); return; }
    const estaba = this.vivos.get(c);
    const e = ['libre', 'jugando', 'lejos'].includes(y.e) ? y.e : 'libre';
    this.vivos.set(c, { e, visto: performance.now(), pregunte: 0 });
    if (m.t === 'hola') this.mandar(c, { t: 'aca' });
    if (recien) this.avisar('amigo', a);
    this.avisar('lista');
    // "se conectó": solo si vino él (los que ya estaban cuando llegué contestan 'aca')
    if (!estaba && !recien && m.t === 'hola') this.avisar('llego', a);
    if (!estaba || estaba.e !== e) this.avisar('estado', a);
    if (m.t === 'inv' || m.t === 'inx' || m.t === 'inok' || m.t === 'inocu' || m.t === 'inno') this.avisar(m.t, { ...m, amigo: a });
  }

  llegoPedido(q, m) {
    const a = this.de(q.c);
    if (a || (m.k && m.k === this.d.llave)) { // ya lo tengo, yo también se lo pedí, o vino con mi link
      if (!a && this.d.lista.length >= MAX_AMIGOS) return;
      const nuevo = !a || a.falta;
      this.agregar(q, false);
      this.vivos.set(q.c, { e: ['jugando', 'lejos'].includes(m.yo && m.yo.e) ? m.yo.e : 'libre', visto: performance.now(), pregunte: 0 });
      this.mandar(q.c, { t: 'acepto' });
      if (nuevo) this.avisar('amigo', this.de(q.c));
      this.avisar('lista');
      return;
    }
    const ya = this.d.pedidos.find((p) => p.c === q.c);
    if (ya) { Object.assign(ya, q); this.guardar(); return; }
    if (this.d.pedidos.length >= MAX_PEDIDOS) return;
    this.d.pedidos.push(q);
    this.guardar();
    this.avisar('pedido', q);
    this.avisar('lista');
  }

  // -------------------------------------------------------------- lo que hago yo

  agregar(q, falta, k) {
    let a = this.de(q.c);
    if (!a) { a = { c: q.c, n: q.n, tr: 0, av: null, visto: 0, desde: 0, g: 0, p: 0, x: 0, falta: true }; this.d.lista.push(a); }
    Object.assign(a, { n: q.n || a.n, tr: q.tr || a.tr, av: q.av || a.av });
    if (!falta) { if (a.falta) a.desde = Date.now(); a.falta = false; delete a.k; } else if (k) a.k = k;
    this.d.pedidos = this.d.pedidos.filter((p) => p.c !== q.c);
    this.d.quitados = this.d.quitados.filter((c) => c !== q.c);
    this.guardar();
    return a;
  }

  // Agregar por código (o por link, con la llave): '' si salió bien, o por qué no
  pedir(c, { nombre = '', llave = '' } = {}) {
    if (c === this.codigo) return 'Ese es tu código: pasáselo a tu amigo.';
    if (this.es(c)) return `${this.de(c).n} ya está en tu lista.`;
    if (!this.de(c) && this.d.lista.length >= MAX_AMIGOS) return `Llegaste al máximo de ${MAX_AMIGOS} amigos.`;
    const p = this.d.pedidos.find((x) => x.c === c);
    if (p) { this.aceptar(c); return ''; }
    const a = this.agregar({ c, n: nombre ? nombreLimpio(nombre) : mostrarCodigo(c) }, true, llave);
    this.arrancar(true);
    this.repetirPedido(a);
    this.avisar('lista');
    return '';
  }
  repetirPedido(a) {
    if (this.mandar(a.c, { t: 'pedir', ...(a.k ? { k: a.k } : {}) })) this.pedidoEn.set(a.c, performance.now());
  }

  aceptar(c) {
    const p = this.d.pedidos.find((x) => x.c === c);
    if (!p || this.d.lista.length >= MAX_AMIGOS) return false;
    this.agregar(p, false);
    this.mandar(c, { t: 'acepto' }); // si justo se fue, se entera cuando lo salude
    this.mandar(c, { t: 'hola' });
    this.avisar('lista');
    return true;
  }
  rechazar(c) {
    this.d.pedidos = this.d.pedidos.filter((p) => p.c !== c);
    this.guardar();
    this.mandar(c, { t: 'no' });
    this.avisar('lista');
  }
  quitar(c) {
    this.mandar(c, { t: 'fuera' });
    this.sacar(c);
    this.d.quitados.push(c);
    this.guardar();
    this.avisar('lista');
  }
  sacar(c) {
    this.d.lista = this.d.lista.filter((a) => a.c !== c);
    this.vivos.delete(c);
    this.guardar();
  }

  // resultado de una amistosa: gané (0), perdí (1) o empate (-1)
  anotar(c, g) {
    const a = this.de(c);
    if (!a) return null;
    a[g === 0 ? 'g' : g === 1 ? 'p' : 'x']++;
    this.guardar();
    return a;
  }
}
