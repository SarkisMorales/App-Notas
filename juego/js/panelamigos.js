// Lo que se ve de los amigos: la lista, el código propio, los desafíos que llegan y los que se mandan.
// Las ventanas, los sonidos y las salas son de main.js: llegan en "j" (el juego).

import { Amigos, normalizarAmigo, mostrarCodigo } from './amigos.js';
import { ico } from './iconos.js';

const REPETIR = 12000; // si nadie acusó recibo del desafío, se manda de nuevo
const DURA_DESAFIO = 5 * 60000;

export class PanelAmigos {
  constructor(j) {
    this.j = j;
    this.reto = null; // el desafío que estoy mandando: { s: sala, m: modo, a quiénes: Map(código → cómo va), directo }
    this.llegado = null; // el desafío que me mandaron: { c, s, m, t }
    this.red = new Amigos({ tarjeta: j.tarjeta, avatarValido: j.avatarValido, avisar: (q, d) => this.paso(q, d) });
    this.cartel = document.getElementById('desafio');
    this.avisos = document.getElementById('amAvisos');
    this.cartel.addEventListener('click', (e) => {
      if (e.target.closest('.d-si')) this.aceptarDesafio();
      else if (e.target.closest('.d-no')) this.rechazarDesafio();
    });
    setInterval(() => this.repetirRetos(), REPETIR);
  }

  // ------------------------------------------------------------ lo que avisa la red

  paso(que, d) {
    const { sonido, vibrar } = this.j;
    switch (que) {
      case 'red': case 'codigo': case 'lista': this.repintar(); break;
      case 'pedido':
        if (this.j.ventanaAbierta() && document.getElementById('amCuerpo')) sonido.play('ventana'); // ya se ve en la lista
        else this.aviso(d, 'te quiere agregar de amigo', () => this.abrir());
        break;
      case 'amigo': document.getElementById('amError')?.replaceChildren(); this.aviso(d, '¡ya es tu amigo!', () => this.abrir()); sonido.play('nueva'); break;
      case 'rechazo': this.aviso(d, 'no aceptó tu solicitud'); break;
      case 'llego': this.aviso(d, 'se conectó', () => this.abrir()); break;
      case 'estado': {
        // el que estaba desconectado o jugando se liberó: le llega el desafío que quedó esperando
        const como = this.reto && this.reto.a.get(d.c);
        if (como && como !== 'no' && this.red.estado(d.c) !== 'jugando') this.mandarReto(d.c);
        break;
      }
      case 'ausente': if (this.reto && this.reto.a.has(d) && this.reto.a.get(d) !== 'no') this.como(d, 'ausente'); break;
      case 'inok': if (this.mio(d)) this.como(d.amigo.c, 'llego'); break;
      case 'inocu': if (this.mio(d)) this.como(d.amigo.c, 'ocupado'); break;
      case 'inno': if (this.mio(d)) this.noQuiso(d.amigo); break;
      case 'inv': this.llegoDesafio(d); vibrar('toque'); break;
      case 'inx': if (this.llegado && this.llegado.c === d.amigo.c && this.llegado.s === d.s) { this.sacarCartel(); this.aviso(d.amigo, 'canceló el desafío'); } break;
    }
  }

  // Cartelito que baja de arriba y se va solo
  aviso(a, txt, alTocar = null) {
    if (!this.j.enMenu()) return;
    const el = document.createElement('button');
    el.className = 'am-aviso';
    el.innerHTML = `${this.cara(a)}<span><b>${this.j.esc(a.n)}</b> ${txt}</span>`;
    el.onclick = () => { el.remove(); if (alTocar && this.j.libre() && !this.j.ventanaFija()) alTocar(); };
    while (this.avisos.children.length > 1) this.avisos.firstChild.remove();
    this.avisos.appendChild(el);
    this.j.sonido.play('ventana');
    setTimeout(() => { el.classList.add('chau'); setTimeout(() => el.remove(), 260); }, 3200);
  }

  cara(a) {
    const av = this.j.avatarValido(a.av) ? a.av : 'escudero';
    return `<span class="am-cara"><img src="${this.j.imgCarta(av)}" alt=""></span>`;
  }

  // ------------------------------------------------------------ la lista

  abrir() {
    const { j } = this;
    j.pedirNombre(() => {
      this.red.arrancar(true);
      const { caja } = j.modal(`<h2 data-amigos>${ico('amigos')} Amigos</h2>
        <div id="amCuerpo"></div>
        <div class="aj-grupo am-sumar">
          <div class="aj-tit">Agregar un amigo</div>
          <div class="am-codigo"><small>Tu código</small><b id="amCodigo"></b></div>
          <div class="botonera"><button class="btn-verde btn-chico" id="amMandar">Mandar mi código</button><button class="btn-azul btn-chico" id="amCopiar">Copiar</button></div>
          <div class="am-poner"><input class="campo codigo" id="amCampo" maxlength="300" placeholder="Su código" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="characters" enterkeyhint="go" aria-label="Código de tu amigo"><button class="btn-amarillo" id="amAgregar">Agregar</button></div>
          <p class="error-sala" id="amError"></p>
        </div>
        <div class="am-otra"><span>¿Es solo por esta vez?</span><button class="btn-gris btn-chico" id="amSala">Crear sala</button><button class="btn-gris btn-chico" id="amTengo">Tengo un código</button></div>`);
      const q = (s) => caja.querySelector(s);
      q('#amMandar').onclick = () => this.compartir(q('#amError'));
      q('#amCopiar').onclick = () => this.compartir(q('#amError'), true);
      q('#amSala').onclick = () => j.menuSala();
      q('#amTengo').onclick = () => j.pedirCodigo();
      const campo = q('#amCampo');
      const sumar = () => {
        const c = normalizarAmigo(campo.value), e = q('#amError');
        e.classList.remove('bien');
        if (!c) { e.textContent = campo.value.trim() ? 'El código de amigo son 6 letras y números, por ejemplo K7P-3MQ.' : 'Escribí el código de tu amigo.'; j.sonido.play('error'); return; }
        const mal = this.red.pedir(c);
        if (mal) { e.textContent = mal; j.sonido.play('error'); return; }
        campo.value = '';
        campo.blur();
        j.sonido.play('mejora');
        e.classList.add('bien');
        e.textContent = this.red.es(c) ? `¡${this.red.de(c).n} ya es tu amigo!` : '¡Solicitud enviada! Le aparece cuando tenga el juego abierto.';
      };
      q('#amAgregar').onclick = sumar;
      campo.onkeydown = (e) => { if (e.key === 'Enter') sumar(); };
      q('#amCuerpo').onclick = (e) => this.tocar(e);
      this.repintar();
      this.red.saludar();
    });
  }

  tocar(e) {
    const b = e.target.closest('[data-que]');
    if (!b) return;
    const c = b.closest('[data-c]').dataset.c, { j } = this;
    j.sonido.play('boton');
    if (b.dataset.que === 'jugar') this.desafiar(c);
    else if (b.dataset.que === 'ver') this.ficha(c);
    else if (b.dataset.que === 'si') { if (!this.red.aceptar(c)) return; j.sonido.play('nueva'); } else if (b.dataset.que === 'no') this.red.rechazar(c);
    else if (b.dataset.que === 'cancelar') { this.red.sacar(c); this.repintar(); }
  }

  textoEstado(a) {
    if (a.falta) return ['falta', a.k ? 'Falta que abra el juego' : 'Esperando que acepte'];
    const e = this.red.estado(a.c);
    if (e === 'libre') return ['libre', 'Conectado'];
    if (e === 'jugando') return ['jugando', 'En una partida'];
    if (e === 'lejos') return ['lejos', 'En otra app'];
    return ['', a.visto ? `Estuvo ${this.j.hace(a.visto)}` : 'Desconectado'];
  }

  repintar() {
    this.j.alCambiar(this.red.enLinea, this.red.pedidos.length);
    this.pintarFilaSala();
    const caja = document.getElementById('amCuerpo');
    if (!caja || !this.j.ventanaAbierta()) return;
    const { esc } = this.j;
    document.getElementById('amCodigo').textContent = mostrarCodigo(this.red.codigo);
    const pedidos = this.red.pedidos.map((p) => `<div class="am-fila pedido" data-c="${p.c}">${this.cara(p)}<div class="am-txt"><b>${esc(p.n)}</b><small>Quiere ser tu amigo</small></div>
      <button class="btn-verde btn-chico" data-que="si">Aceptar</button><button class="am-x" data-que="no" aria-label="Rechazar a ${esc(p.n)}">✕</button></div>`).join('');
    const lista = this.red.lista.map((a) => {
      const [clase, txt] = this.textoEstado(a);
      const duelos = a.g + a.p + a.x;
      const der = a.falta ? `<button class="am-x" data-que="cancelar" aria-label="Cancelar la solicitud">✕</button>`
        : `<button class="${clase === 'libre' ? 'btn-amarillo' : 'btn-azul'} btn-chico" data-que="jugar">${clase === 'libre' ? 'Desafiar' : 'Invitar'}</button>`;
      return `<div class="am-fila ${clase}" data-c="${a.c}"><button class="am-ver" data-que="ver" ${a.falta ? 'disabled' : ''}>${this.cara(a)}<i class="am-luz"></i><span class="am-txt"><b>${esc(a.n)}</b><small>${txt}${duelos ? ` · ${a.g}-${a.p}` : ''}</small></span></button>${der}</div>`;
    }).join('');
    const red = this.red.red === 'conectando' ? `<div class="am-red"><span class="ruedita"></span> Conectando…</div>` : '';
    const html = red + pedidos + (lista || (pedidos ? '' : `<div class="am-vacio">${ico('amigos')}<b>Todavía no tenés amigos acá</b><span>Pasale tu código a un amigo, o poné el suyo. Se hace una sola vez: después lo desafiás con un toque.</span></div>`));
    if (caja.dataset.html !== html) { caja.dataset.html = html; caja.innerHTML = html; }
  }

  // Todo de un amigo: cómo vienen, trofeos y eliminarlo
  ficha(c) {
    const a = this.red.de(c), { j } = this;
    if (!a) return;
    const [clase, txt] = this.textoEstado(a);
    const { caja } = j.modal(`<div class="am-ficha ${clase}">${this.cara(a)}<h2>${j.esc(a.n)}</h2><small class="am-est"><i class="am-luz"></i>${txt}</small></div>
      <div class="stats"><div class="stat"><span class="st-ico">${ico('trofeo')}</span><div><small>Trofeos</small><b>${a.tr}</b></div></div>
        <div class="stat"><span class="st-ico">${ico('espadas')}</span><div><small>Le ganaste</small><b>${a.g}</b></div></div>
        <div class="stat"><span class="st-ico">${ico('calavera')}</span><div><small>Te ganó</small><b>${a.p}</b></div></div></div>
      <div class="botonera"><button class="btn-amarillo" id="afJugar">Desafiar</button></div>
      <div class="botonera"><button class="btn-gris btn-chico" id="afVolver">Volver</button><button class="btn-rojo btn-chico" id="afQuitar">Eliminar</button></div>`);
    caja.querySelector('#afJugar').onclick = () => { j.sonido.play('boton'); this.desafiar(c); };
    caja.querySelector('#afVolver').onclick = () => { j.sonido.play('boton'); this.abrir(); };
    const b = caja.querySelector('#afQuitar');
    b.onclick = () => {
      j.sonido.play('boton');
      if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = '¿Seguro? Tocá otra vez'; setTimeout(() => { if (b.isConnected) { delete b.dataset.seguro; b.textContent = 'Eliminar'; } }, 3500); return; }
      this.red.quitar(c);
      this.abrir();
    };
  }

  // ------------------------------------------------------------ pasar mi código

  async compartir(nota, copiar = false) {
    const { j } = this;
    j.sonido.play('boton');
    const u = new URL(location.href);
    u.hash = '';
    u.search = `?amigo=${this.red.codigo}&k=${this.red.d.llave}&de=${encodeURIComponent(j.tarjeta().n)}`;
    const codigo = mostrarCodigo(this.red.codigo);
    const texto = `Agregame de amigo en Fortines y nos desafiamos cuando queramos. Tocá el link, o poné mi código ${codigo} en Amigos:`;
    if (navigator.share && !copiar) {
      try { await navigator.share({ title: 'Fortines: Duelo de Torres', text: texto, url: u.href }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    nota.classList.add('bien');
    try {
      await navigator.clipboard.writeText(copiar ? codigo : `${texto} ${u.href}`);
      nota.textContent = copiar ? '¡Código copiado!' : '¡Copiado! Pegalo en WhatsApp.';
    } catch (e) { nota.textContent = `Pasale este código: ${codigo}`; }
  }

  // Vino con el link de un amigo (?amigo=...): se agregan los dos, sin que el otro tenga que aceptar
  porLink({ c, llave, nombre }) {
    const { j } = this;
    const n = String(nombre || '').replace(/\s+/g, ' ').trim().slice(0, 12) || 'tu amigo';
    if (c === this.red.codigo || this.red.es(c)) { this.abrir(); return; }
    // en el iPhone, el juego instalado y Safari guardan cosas distintas: si lo usa instalado, tiene que agregarlo desde ahí
    const instalado = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
    const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const { caja } = j.modal(`<div class="am-ficha">${this.cara({})}<h2>¿Agregar a ${j.esc(n)}?</h2></div>
      <p>Quedan como amigos los dos y se pueden desafiar cuando quieran.</p>
      ${iphone && !instalado ? `<p class="def-nota">Si tenés el juego con ícono en la pantalla de inicio, abrilo desde ahí y poné el código <b>${mostrarCodigo(c)}</b> en Amigos.</p>` : ''}
      <div class="botonera"><button class="btn-gris" data-cerrar>Ahora no</button><button class="btn-amarillo" id="alSi">Agregar</button></div>`);
    caja.querySelector('#alSi').onclick = () => {
      this.red.pedir(c, { nombre: n, llave });
      j.sonido.play('nueva');
      this.abrir();
    };
  }

  // ------------------------------------------------------------ desafiar

  // Elegir a qué juegan; la sala se arma sola y al amigo le aparece el desafío
  desafiar(c) {
    const a = this.red.de(c), { j } = this;
    if (!a) return;
    j.elegirModo({ titulo: `Desafiar a ${j.esc(a.n)}`, boton: '¡Desafiar!', para: c });
  }

  // Lo que se ve mientras se espera al amigo
  htmlReto(c) {
    const a = this.red.de(c), yo = this.j.tarjeta();
    return `<div class="am-reto"><div>${this.cara(yo)}<b>${this.j.esc(yo.n)}</b></div><span class="am-vs">VS</span><div class="el">${this.cara(a)}<b>${this.j.esc(a.n)}</b></div></div>`;
  }

  // La sala ya está lista (la llama crearSala). Si es para un amigo, le llega ya mismo; si no, se muestran para invitarlos
  salaLista(s, m, invitado = null) {
    this.reto = { s, m, a: new Map(), directo: invitado };
    if (invitado) { this.red.arrancar(); this.mandarReto(invitado); } else this.pintarFilaSala();
  }

  mandarReto(c) {
    if (!this.reto) return;
    const antes = this.reto.a.get(c);
    const salio = this.red.mandar(c, { t: 'inv', s: this.reto.s, m: this.reto.m, z: this.j.miRol() });
    if (!antes || !salio) this.como(c, salio ? 'mandado' : 'ausente');
  }
  repetirRetos() {
    if (!this.reto) return;
    for (const [c, como] of this.reto.a) if (como === 'mandado' || (como === 'ausente' && this.red.estado(c))) this.mandarReto(c);
  }
  mio(d) { return !!this.reto && d.s === this.reto.s && this.reto.a.has(d.amigo.c); }

  como(c, como) {
    if (!this.reto) return;
    this.reto.a.set(c, como);
    if (this.reto.directo !== c) { this.pintarFilaSala(); return; }
    const n = this.j.esc(this.red.de(c)?.n || 'Tu amigo');
    const t = document.getElementById('salaEstado'), b = document.getElementById('btnCompartir');
    if (!t) return;
    t.innerHTML = {
      mandado: `Avisándole a <b>${n}</b>…`,
      llego: `A <b>${n}</b> ya le apareció tu desafío.`,
      ocupado: `<b>${n}</b> está en una partida. Apenas termina, le aparece tu desafío.`,
      ausente: `<b>${n}</b> no tiene el juego abierto. Apenas lo abra, le aparece tu desafío.`,
    }[como];
    const e = document.getElementById('salaEspera');
    if (e) e.textContent = como === 'llego' ? 'Esperando que acepte…' : `Esperando a ${this.red.de(c)?.n || 'tu amigo'}…`;
    if (b) b.closest('.botonera').classList.toggle('oculto', como !== 'ausente');
  }

  noQuiso(a) {
    if (this.reto.directo === a.c) {
      this.reto.a.clear();
      this.j.cerrarSala(true);
      this.j.modal(`<div class="am-ficha">${this.cara(a)}<h2>${this.j.esc(a.n)} ahora no puede</h2></div><p>Probá más tarde, o desafiá a otro.</p><div class="botonera"><button class="btn-amarillo" data-cerrar>Bueno</button></div>`);
      this.j.sonido.play('error');
    } else this.como(a.c, 'no');
  }

  // En una sala común: tus amigos conectados, para invitarlos con un toque
  pintarFilaSala() {
    const cont = document.getElementById('salaAmigos');
    if (!cont || !this.reto || this.reto.directo) return;
    const l = this.red.lista.filter((a) => !a.falta && (this.red.estado(a.c) || this.reto.a.has(a.c))).slice(0, 8);
    const txt = { mandado: 'Avisándole…', llego: 'Le llegó', ocupado: 'Jugando', ausente: 'Se fue', no: 'No puede' };
    cont.classList.toggle('oculto', !l.length);
    cont.innerHTML = l.length ? `<small>O invitá a un amigo conectado</small><div>${l.map((a) => {
      const como = this.reto.a.get(a.c);
      return `<button data-c="${a.c}" class="${como || ''}" ${como && como !== 'ausente' ? 'disabled' : ''}>${this.cara(a)}<b>${this.j.esc(a.n)}</b><em>${como ? txt[como] : 'Invitar'}</em></button>`;
    }).join('')}</div>` : '';
    cont.onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) { this.j.sonido.play('boton'); this.mandarReto(b.dataset.c); } };
  }

  // Entró alguien a la sala (o se cerró): a los demás invitados se les va el cartel
  terminarReto(entro = null) {
    const r = this.reto;
    this.reto = null;
    if (r) for (const c of r.a.keys()) if (c !== entro && r.a.get(c) !== 'no') this.red.mandar(c, { t: 'inx', s: r.s });
  }

  // ------------------------------------------------------------ me desafían

  llegoDesafio(d) {
    const { j } = this, c = d.amigo.c;
    if (typeof d.s !== 'string' || !j.MODOS[d.m] || !j.codigoSala(d.s)) return;
    // los dos se desafiaron a la vez: vale la sala del que tiene el código más chico y el otro entra solo
    if (this.reto && this.reto.a.has(c) && !j.salaConectada()) {
      if (this.red.codigo > c) { this.sacarCartel(); j.unirseSala(d.s); }
      return;
    }
    if (!j.libre()) { this.red.mandar(c, { t: 'inocu', s: d.s }); return; }
    this.red.mandar(c, { t: 'inok', s: d.s });
    if (this.llegado && this.llegado.c === c && this.llegado.s === d.s) return;
    this.llegado = { c, s: d.s, m: d.m, t: Date.now() };
    const [, nombre] = j.MODOS[d.m];
    const rol = d.m === 'zombi' ? (d.z === 'zombi' ? ' · te toca humano' : ' · te toca zombi') : '';
    this.cartel.innerHTML = `<div class="d-arriba">${this.cara(d.amigo)}<div class="d-txt"><b>${j.esc(d.amigo.n)}</b><span>${d.m === 'defensa' ? 'te pide ayuda' : 'te desafía'}</span><em>${nombre}${rol}</em></div></div>
      <div class="d-bot"><button class="btn-gris d-no">Ahora no</button><button class="btn-amarillo d-si">¡Dale!</button></div>`;
    this.cartel.classList.remove('oculto', 'chau');
    void this.cartel.offsetWidth;
    j.sonido.play('cuerno');
    j.vibrar('fuerte');
    clearTimeout(this.vence);
    this.vence = setTimeout(() => this.sacarCartel(), DURA_DESAFIO);
  }

  sacarCartel() {
    this.llegado = null;
    clearTimeout(this.vence);
    this.cartel.classList.add('oculto');
  }

  aceptarDesafio() {
    const d = this.llegado;
    if (!d) return;
    this.sacarCartel();
    if (!this.j.libre()) return;
    this.j.unirseSala(d.s);
  }
  rechazarDesafio() {
    const d = this.llegado;
    if (!d) return;
    this.j.sonido.play('boton');
    this.red.mandar(d.c, { t: 'inno', s: d.s });
    this.sacarCartel();
  }

  // empezó otra partida: el desafío que estaba en pantalla le vuelve a llegar al terminar
  ocupado() {
    const d = this.llegado;
    if (!d) return;
    this.red.mandar(d.c, { t: 'inocu', s: d.s });
    this.sacarCartel();
  }

  // ------------------------------------------------------------ después de jugar

  // Al terminar una partida online: cómo vienen, o el botón para agregarlo si todavía no es tu amigo
  resultado(cod, nombre, g) {
    const b = document.getElementById('btnSumar');
    b.classList.add('oculto');
    if (!cod || cod === this.red.codigo) return null;
    if (this.red.es(cod)) return g === null ? this.red.de(cod) : this.red.anotar(cod, g);
    b.classList.remove('oculto');
    b.disabled = false;
    const p = this.red.pedidos.some((x) => x.c === cod);
    b.textContent = p ? `Aceptar a ${nombre} de amigo` : `Agregar a ${nombre} de amigo`;
    b.onclick = () => {
      this.j.sonido.play('nueva');
      this.red.arrancar(true);
      this.red.pedir(cod, { nombre });
      b.disabled = true;
      b.textContent = this.red.es(cod) ? '¡Ya son amigos!' : 'Solicitud enviada';
    };
    return null;
  }
}
