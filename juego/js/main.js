// Arranque del juego: pantallas, menú, mazo, cofres y el bucle de la batalla.

import { graficos, definicion, anotarTope, olvidarTopes, guardarEnElCelular, actualizar, cuidarDatos, estaGuardado, instalado } from './app.js';
import { prepararVentanas, menuInstalar, menuCuenta, traerCuenta, htmlAjustes } from './ventanaapp.js';
import { W, H, MEDIO, DUR_NORMAL, FACTOR_TORRE } from './config.js';
import { Sala, normalizarCodigo, textoError, VERSION_RED } from './red.js';
import { Vista, foto, fotoBinaria, leerFoto, espejarEvento, nivelesAmistosos, mazoValido, PASOS_POR_FOTO, NIVEL_AMISTOSO } from './online.js';
import { Amigo1p, TIPO_CONTROL } from './red1p.js';
import { CARTAS, RAREZAS, IDS, ZOMBIS, statsCarta, TEXTO_OBJETIVOS, textoVel, MAX_NIVEL } from './cartas.js';
import { Batalla } from './motor.js';
import { IA } from './ia.js';
import { Render } from './render.js';
import { vibrar, vibracionActiva, ponerVibracion, locutorActivo, ponerLocutor } from './sensacion.js';
import { sonido } from './audio.js';
import { retrato, animarRetrato, lienzoCofre, dibujarSprite, EQUIPOS, torreLateral, torreRey } from './dibujo.js';
import { escenaVS } from './escenas.js';
import { portadaViva } from './portada.js';
import { abrirPremios } from './apertura.js';
import { armarToques, Paginador, cortina, contarA, chispear, centroDe } from './interfaz.js';
import { pintarAfiche, idsZombi, arenaViva } from './afiches.js';
import { pintarArena, PALETAS } from './arena.js';
import { ICONOS, ponerIconos, ico, iconizar } from './iconos.js';
import {
  perfil, guardar, reiniciarPerfil, ARENAS, arenaActual, siguienteArena, paletaElegida, nivelesMazo, puedeMejorar, mejorar,
  CARTAS_POR_NIVEL, ORO_POR_NIVEL, TIPOS_COFRE, armarRival, registrarResultado, estadoCofre, empezarCofre,
  abrirCofre, abriendoAlguno, segundosRestantes, textoTiempo, elixirPromedio, desbloquearPorArena,
  registrarDefensa, ORO_POR_OLEADA, PREMIO_DEFENSA, cambiarMazo,
} from './perfil.js';
import {
  misionesHoy, textoMision, emojiMision, anotar, cobrarMision, bonusListo, cobrarBonus, LOGROS, estadoLogro, cobrarLogro,
  pendientesMisiones, REGALOS, estadoRegalo, cobrarRegalo, ofertasHoy, comprarOferta, comprarCofre, COFRES_TIENDA,
  hayRegaloTienda, anotarPartida, segundosAMañana, PREMIO_MISIONES,
} from './progreso.js';
import { Defensa, nivelEnemigo, OLA_FINAL, CURVA } from './defensa.js';
import { BatallaCaos, POTENCIADORES, MODS, RAREZA_MOD, TIEMPO_ELEGIR, estadoCaos, textoMod } from './caos.js';
import { Rival1p } from './rival1p.js';
import { MEDALLAS } from './medallas1p.js';
import { normalizarAmigo } from './amigos.js';
import { PanelAmigos } from './panelamigos.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const PASO = 1 / 60;

const lienzo = $('lienzo');
const R = new Render(lienzo);

let pantalla = 'inicio';
let B = null, rivalIA = null, rival = null;
let acumulado = 0, ultimo = 0, pausado = false;
let preview = null, drag = null, elegida = null;
let manoActual = [];
let ultimaCuenta = 99;
let introHasta = 0, cuentaIntro = 0; // cuenta 3-2-1 antes de que arranque la batalla contra la IA
let elixirEntero = -1, torreCayo = null;
let usadas = {}; // cuántas veces tiraste cada carta en esta partida
// sensación de golpe: freno de un instante en los golpes fuertes y cámara lenta al final
let frenoHasta = 0, ultimoFreno = 0, lentoHasta = 0;
// rachas para los anuncios (doble derribo, barrida, remontada, tres coronas)
let racha = null;
const nuevaRacha = () => ({ coronas: [0, 0], ultimaTorre: -1e9, estuvoAbajo: false, muertes: [], barrida: 0, barridaHasta: 0 });
let resTimers = [];
let finEn = 0;
let modoCambio = null;
let relojLobby = null;
let cartaHUDSig = null;
let iaDemo = null; // con ?demo la computadora juega por vos (para probar)
// modo Comandante: elegís tus tropas en el mapa y las mandás adonde quieras (pegan solas a lo que tengan a tiro)
let comandante = false;
let caos = false; // modo Caos: potenciadores al azar durante la batalla
let zombiTeam = -1; // en el modo Zombis: qué equipo son los zombis (-1: no es el modo Zombis)
let practicaZombi = false; // modo Zombis contra la compu
let primera = null; // modo Primera persona: la partida en 3D que se está jugando
let amigo1p = null; // anfitrión: el personaje que maneja el amigo
let listos1p = { yo: false, otro: false }; // los dos tienen que tener el 3D cargado para arrancar
let marcaPrimera = null; // tus números y medallas de la última partida en primera persona
let mandoSel = null; // grupos elegidos: Set de ids de grupo, 'todas' o null
let mandoToque = null; // dedo apoyado sobre una tropa (para arrastrar una orden)
let mandoAyuda = 0; // cuántas veces se mostró "tocá una tropa"

// ---- partidas con amigos
let modo = 'ia'; // ia | anfitrion (corre la batalla) | invitado (la ve y manda jugadas)
let amigos = null; // la lista de amigos y los desafíos (panelamigos.js)
let sala = null, amigo = null, vista = null;
let fotoK = 0, pasosRed = 0, salidaEventos = [], jugadaN = 0;
let caidaDesde = 0; // cuándo se cortó la conexión en plena batalla (0: conectados)
let esperandoRed = false; // anfitrión: la batalla queda frenada mientras no llegan noticias del amigo
let textoLag = ''; // cartel de conexión que se está mostrando
const ESPERA_VUELTA = 45; // segundos para recuperar la conexión antes de dar la partida por cortada
let revancha = { yo: false, otro: false };
let defensa = false; // la batalla en curso es del modo Defensa
let tipoSala = 'duelo'; // lo que se juega en la sala que creé: duelo | defensa
let soloDesde = false; // en la Defensa online, el anfitrión siguió solo porque se fue el amigo
let paletaBatalla = 'pampa';
let tormentaArmada = false; // Defensa: tocaste la Tormenta y falta elegir dónde cae
let tormentaEnviada = 0; // invitado: cuándo la mandó (hasta que la foto muestre que se usó)
let ultimoEmote = 0;
let statsInv = { jugadas: 0, elixirGastado: 0 }; // lo que tiró el invitado (él no corre la batalla)
const MAZO_BASE = ['escudero', 'honderos', 'ratas', 'gauchos', 'torreta', 'abejas', 'chispas', 'meteorito'];
const EMOTES = ['👍 ¡Buena!', '😱 ¡Uy!', '😂 Jajaja', '😤 ¡Vamos!', '🙏 ¡Perdón!', '👋 ¡Hola!'];

// ================================================================ utilidades de UI

const RETRATOS = {};
function imgCarta(id) {
  if (!RETRATOS[id]) RETRATOS[id] = retrato(id, CARTAS[id].rareza, 240, 300).toDataURL();
  return RETRATOS[id];
}

// Cambia el dibujo fijo de una carta por uno animado (la tropa respira, camina y ataca)
function cartaViva(cont, id, w = 240, h = 300) {
  const img = cont?.querySelector('.arte');
  if (!img) return;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  cv.className = 'arte';
  cv.getContext('2d').drawImage(img, 0, 0, w, h);
  img.replaceWith(cv);
  animarRetrato(cv, id, CARTAS[id].rareza);
}

// el marco de la carta: por rareza, o todo negro (el Pombero)
const marco = (id) => (CARTAS[id].negra ? 'negra' : CARTAS[id].rareza);

function crearCarta(id, { costo = true, clase = '' } = {}) {
  const c = CARTAS[id];
  const el = document.createElement('div');
  el.className = `carta r-${c.negra ? 'negra' : c.rareza} ${clase}`;
  el.innerHTML = `<img class="arte" src="${imgCarta(id)}" alt="${c.nombre}" draggable="false">` +
    (costo ? `<div class="costo">${ico('elixir')}<b>${c.costo}</b></div>` : '');
  el.dataset.id = id;
  return el;
}

function mostrar(id) {
  for (const s of ['inicio', 'lobby', 'buscando', 'batalla', 'fps', 'resultado']) $(s).classList.toggle('oculto', s !== id);
  pantalla = id;
  $('btnSumar').classList.add('oculto');
  lienzo.style.visibility = id === 'batalla' ? 'visible' : 'hidden';
  if (id === 'lobby') iniciarRelojLobby(); else detenerRelojLobby();
  // canción del menú: suena en el lobby y se apaga al ir a la batalla
  if (id === 'lobby') sonido.iniciarMusicaMenu();
  else if (id === 'buscando') sonido.pararMusica();
  if (amigos) {
    if (id !== 'lobby') amigos.ocupado();
    amigos.red.cambioEstado();
  }
}

function aviso(html, clase = '') {
  const a = $('aviso');
  a.className = 'aviso';
  a.innerHTML = html;
  void a.offsetWidth;
  a.className = `aviso ver ${clase}`;
}

let toastT = null;
function toast(txt) {
  const t = $('toast');
  t.textContent = txt;
  t.classList.add('ver');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('ver'), 1300);
}

let modalTurno = 0;
function modal(html, { cerrable = true, alCerrar = null } = {}) {
  const m = $('modal'), caja = $('modalCaja');
  modalTurno++;
  if (m.classList.contains('oculto')) sonido.play('ventana');
  caja.innerHTML = (cerrable ? '<button class="modal-cerrar" data-cerrar aria-label="Cerrar">✕</button>' : '') + html;
  [...caja.children].forEach((el, i) => el.style.setProperty('--n', Math.min(i, 9)));
  caja.scrollTop = 0;
  m.classList.remove('oculto', 'cerrando');
  const cerrar = () => { cerrarModal(); if (alCerrar) alCerrar(); };
  m.onclick = (e) => {
    if (e.target === m && cerrable) cerrar();
    if (e.target.closest('[data-cerrar]')) { sonido.play('boton'); cerrar(); }
  };
  return { caja, cerrar };
}

// Se achica y se va; si en el medio se abre otra ventana, esa queda
function cerrarModal() {
  const m = $('modal'), turno = ++modalTurno;
  if (m.classList.contains('oculto')) return;
  m.onclick = null;
  m.classList.add('cerrando');
  setTimeout(() => { if (turno === modalTurno) { m.classList.add('oculto'); m.classList.remove('cerrando'); } }, 160);
}
const modalAbierto = () => !$('modal').classList.contains('oculto') && !$('modal').classList.contains('cerrando');

function seguridad() {
  const cs = getComputedStyle($('medidor'));
  return { arriba: parseFloat(cs.paddingTop) || 0, abajo: parseFloat(cs.paddingBottom) || 0 };
}

// ================================================================ arte del menú

function pintarMiniArena(cv, paletaId, grande = false) {
  const ctx = cv.getContext('2d');
  const w = cv.width, h = cv.height;
  const T = grande ? Math.max(w / 23, h / 21) : w / 28.8;
  const L = { T, ox: (w - W * T) / 2, oy: h * (grande ? 0.41 : 0.5) - MEDIO * T, cw: w, ch: h };
  pintarArena(ctx, L, PALETAS[paletaId], 5);
  const X = (x) => L.ox + x * T, Y = (y) => L.oy + y * T;
  for (const [x, y, team] of [[3.5, 6.5, 1], [14.5, 6.5, 1], [3.5, 25.5, 0], [14.5, 25.5, 0]]) {
    ctx.save(); ctx.translate(X(x), Y(y)); ctx.scale(T / 32, T / 32);
    torreLateral(ctx, { eq: EQUIPOS[team], t: 0, golpe: 0, ang: team ? Math.PI / 2 : -Math.PI / 2 });
    ctx.restore();
  }
  return { T, X, Y };
}

// La arena del lobby, con tropas peleando. Se rearma si cambia el mapa o el tamaño de la pantalla
let arenaLobby = null, arenaFirma = '';
function pintarArenaLobby() {
  const cv = $('miniArena'), r = cv.parentElement.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const d = definicion(), w = Math.round(r.width * d), h = Math.round(r.height * d), pal = paletaElegida(), firma = `${pal}:${w}x${h}`;
  if (firma === arenaFirma) return;
  arenaFirma = firma;
  if (arenaLobby) arenaLobby.parar();
  const fondo = document.createElement('canvas');
  fondo.width = cv.width = w; fondo.height = cv.height = h;
  arenaLobby = arenaViva(cv, { fondo, ...pintarMiniArena(fondo, pal, true), sigue: () => pantalla === 'lobby' && cv.offsetParent !== null && !modalAbierto() });
}

let afichesListos = false;
function pintarAfiches() {
  if (afichesListos) return;
  afichesListos = true;
  idsZombi(['gigante', 'caminantes', 'corredor']);
  for (const b of $('modos').children) pintarAfiche(b.querySelector('canvas'), b.dataset.m);
}

let portada = null;
function pintarPortada() {
  portada = portadaViva($('portada'), { alLetra: () => sonido.play('letra') });
}

// ================================================================ lobby

function nivelRey() { return Math.min(13, 1 + Math.floor((perfil.stats.victorias + perfil.stats.tresCoronas) / 4)); }
function xpRey() { return nivelRey() >= 13 ? 1 : ((perfil.stats.victorias + perfil.stats.tresCoronas) % 4) / 4; }
const TITULOS = ['Recluta', 'Gaucho', 'Baqueano', 'Soldado', 'Cabo', 'Sargento', 'Teniente', 'Capitán', 'Mayor', 'Comandante', 'Coronel', 'General', 'Caudillo'];

// Barra de arriba (nivel, nombre, trofeos y oro): se ve en todas las páginas del menú
function actualizarBarra() {
  contarA($('lobbyTrofeos'), perfil.trofeos);
  $('lobbyNombre').textContent = perfil.nombre || 'Vos';
  contarA($('lobbyOro'), perfil.oro);
  $('lobbyNivel').textContent = nivelRey();
  $('lobbyXp').style.width = Math.max(4, xpRey() * 100) + '%';
}

// Globitos de la barra de abajo: regalo listo, cartas para mejorar, misiones para cobrar
function actualizarGlobos() {
  const mejorables = Object.keys(perfil.cartas).filter((id) => puedeMejorar(id)).length + (perfil.nuevas || []).length;
  const valores = { pagTienda: hayRegaloTienda() ? '!' : '', pagCartas: mejorables || '', pagMisiones: pendientesMisiones() || '' };
  for (const b of document.querySelectorAll('.nav-abajo button')) {
    const g = b.querySelector('.insignia');
    const v = valores[b.dataset.pag] || '';
    g.textContent = v;
    g.classList.toggle('oculto', !v);
  }
}

function actualizarLobby() {
  actualizarBarra();
  const a = arenaActual();
  const villa = perfil.mapa === 'villa';
  $('arenaNum').textContent = villa ? 'Mapa exclusivo' : `Arena ${a.id + 1}`;
  $('arenaNombre').textContent = villa ? 'La Villa' : a.nombre;
  $('mapaArena').classList.toggle('activo', !villa);
  $('mapaVilla').classList.toggle('activo', villa);
  const sig = siguienteArena();
  if (sig) {
    const k = (perfil.trofeos - a.desde) / (sig.desde - a.desde);
    $('ctRelleno').style.width = Math.max(3, k * 100) + '%';
    $('ctTexto').innerHTML = `<span>${ico('trofeo')} ${perfil.trofeos}</span><span class="ct-meta">${sig.nombre} · ${sig.desde}</span>`;
  } else {
    $('ctRelleno').style.width = '100%';
    $('ctTexto').innerHTML = `<span>${ico('trofeo')} ${perfil.trofeos}</span><span class="ct-meta">¡Última arena!</span>`;
  }
  $('defRecord').textContent = `Récord: ${Math.max(perfil.defensa.solo, perfil.defensa.duo)}`;
  pintarEventos();
  pintarCofres();
  pintarAfiches();
  pintarArenaLobby();
  actualizarGlobos();
}

function pintarEventos() {
  const r = estadoRegalo();
  $('evRegaloTxt').textContent = r.listo ? '¡Regalo!' : `${Math.max(1, Math.round(segundosAMañana() / 3600))} h`;
  $('evRegaloPunto').classList.toggle('oculto', !r.listo);
  $('evRegalo').classList.toggle('listo', r.listo);
  const ms = misionesHoy();
  const hechas = ms.lista.filter((m) => m.cobrada).length;
  const pend = pendientesMisiones();
  $('evMisTxt').textContent = pend ? '¡Cobrá!' : `${hechas}/3`;
  $('evMisPunto').classList.toggle('oculto', !pend);
  $('evMisiones').classList.toggle('listo', !!pend);
}

const CANVAS_COFRE = {};
function imgCofre(tipo) {
  if (!CANVAS_COFRE[tipo]) CANVAS_COFRE[tipo] = lienzoCofre(tipo, 300, 244).toDataURL();
  return CANVAS_COFRE[tipo];
}

let firmaCofres = '';
function textoCofre(c, est, otroAbriendo) {
  if (est === 'cerrado') return `${otroAbriendo ? 'En espera' : 'Tocá'}<br><b>${textoTiempo(TIPOS_COFRE[c.tipo].seg)}</b>`;
  if (est === 'abriendo') return `Abriendo<br><b>${textoTiempo(segundosRestantes(c))}</b>`;
  return '¡ABRIR!';
}

function pintarCofres() {
  const cont = $('cofres');
  const otroAbriendo = abriendoAlguno();
  const estados = perfil.cofres.map((c) => (c ? `${c.tipo}:${estadoCofre(c)}` : '-'));
  const firma = estados.join('|') + otroAbriendo;
  if (firma === firmaCofres && cont.children.length === 4) {
    // solo actualizar los relojes, sin rearmar (así no se pierden los toques)
    perfil.cofres.forEach((c, i) => {
      if (!c) return;
      const t = cont.children[i].querySelector('.cs-txt');
      const html = textoCofre(c, estadoCofre(c), otroAbriendo);
      if (t && t.innerHTML !== html) t.innerHTML = html;
    });
    return;
  }
  firmaCofres = firma;
  cont.innerHTML = '';
  perfil.cofres.forEach((c, i) => {
    const el = document.createElement('button');
    if (!c) {
      el.className = 'cofre-slot vacio';
      el.innerHTML = `${ico('cofre')}<span>Ganá para<br>llenarlo</span>`;
      el.onclick = () => avisito('Ganá una batalla y te llevás un cofre');
      cont.appendChild(el);
      return;
    }
    const est = estadoCofre(c);
    el.className = `cofre-slot ${est}`;
    el.innerHTML = `<img src="${imgCofre(c.tipo)}" alt=""><div class="cs-txt">${textoCofre(c, est, otroAbriendo)}</div>`;
    el.onclick = () => {
      sonido.play('boton');
      const e2 = estadoCofre(c);
      if (e2 === 'listo') abrirCofreUI(i);
      else if (e2 === 'cerrado') {
        if (empezarCofre(i)) pintarCofres();
        else modal(`<h2>${TIPOS_COFRE[c.tipo].nombre}</h2>${vitrinaCofre(c.tipo)}<p>Ya hay un cofre abriéndose. Se abren de a uno: esperá a que termine.</p>`);
      } else {
        modal(`<h2>${TIPOS_COFRE[c.tipo].nombre}</h2>${vitrinaCofre(c.tipo)}<p>Falta <b>${textoTiempo(segundosRestantes(c))}</b> para abrirlo.</p>`);
      }
    };
    cont.appendChild(el);
  });
}

function iniciarRelojLobby() {
  detenerRelojLobby();
  relojLobby = setInterval(() => {
    if (pantalla !== 'lobby') return;
    if (paginaActual === 'pagBatalla') { pintarCofres(); pintarEventos(); }
    else if (paginaActual === 'pagTienda') relojesTienda();
    else if (paginaActual === 'pagMisiones') $('misReloj').textContent = `Nuevas en ${textoTiempo(segundosAMañana())}`;
  }, 1000);
}
function detenerRelojLobby() { if (relojLobby) clearInterval(relojLobby); relojLobby = null; }

const PAGINAS = ['pagTienda', 'pagCartas', 'pagBatalla', 'pagMisiones', 'pagPerfil'];
let paginaActual = 'pagBatalla';
let paginador = null;
function armarPaginas() {
  paginador = new Paginador({
    cont: $('paginas'), nav: $('nav'), ids: PAGINAS,
    pintar: (id) => pintarPagina(id),
    alIr: (id) => { sonido.play('pestana'); vibrar('toque'); ponerPagina(id); actualizarBarra(); },
  });
}
function ponerPagina(id) {
  paginaActual = id;
  $('lobby').dataset.pag = id;
  salirModoCambio();
}
function irPagina(id) {
  const antes = paginaActual;
  ponerPagina(id);
  paginador.ir(PAGINAS.indexOf(id));
  repintar();
  if (antes === id) $(id).scrollTop = 0;
}
// Volver al menú desde una partida: se cierra el portón, se cambia de pantalla y se abre
function volverAlLobby(despues = null) {
  cortina(() => {
    mostrar('lobby');
    irPagina('pagBatalla');
    const p = $('pagBatalla');
    [...p.children].forEach((el, i) => el.style.setProperty('--n', i + 8));
    p.classList.remove('fresca'); void p.offsetWidth; p.classList.add('fresca');
    setTimeout(() => p.classList.remove('fresca'), 1300);
    if (despues) setTimeout(despues, 620);
  }, { sonido, alCerrar: () => vibrar('fuerte') });
}

function pintarPagina(id) {
  const f = { pagTienda: pintarTienda, pagCartas: pintarCartas, pagBatalla: actualizarLobby, pagMisiones: pintarMisiones, pagPerfil: pintarPerfil }[id];
  if (f) f();
}

// Volver a pintar la página que se está viendo (después de cobrar, comprar o abrir algo)
function repintar() {
  actualizarBarra();
  pintarPagina(paginaActual);
  actualizarGlobos();
}

// Monedas que vuelan desde un botón hasta el oro de arriba
function volarMonedas(desde, n = 8) {
  const a = desde.getBoundingClientRect(), b = $('chipOro').getBoundingClientRect();
  const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + 18, y1 = b.top + b.height / 2;
  for (let i = 0; i < n; i++) {
    const m = document.createElement('div');
    m.className = 'moneda-vuela';
    m.innerHTML = ICONOS.oro;
    document.body.appendChild(m);
    const dx = (Math.random() - 0.5) * 90, dy = -30 - Math.random() * 60;
    const anim = m.animate([
      { transform: `translate(${x0}px, ${y0}px) scale(0.4)`, opacity: 0 },
      { transform: `translate(${x0 + dx}px, ${y0 + dy}px) scale(1)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${x1}px, ${y1}px) scale(0.7)`, opacity: 1 },
    ], { duration: 650 + i * 45, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' });
    anim.onfinish = () => {
      m.remove();
      chispear(x1, y1, { n: 5, vel: 170, tam: 4, anillo: i === n - 1 ? 44 : 0 });
      if (i === n - 1) { const c = $('chipOro'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); actualizarBarra(); }
    };
  }
  sonido.play('moneda');
}

let avisoT = null;
function avisito(html) {
  let t = $('avisito');
  if (!t) { t = document.createElement('div'); t.id = 'avisito'; t.className = 'avisito'; $('juego').appendChild(t); }
  t.innerHTML = html;
  t.classList.remove('ver'); void t.offsetWidth; t.classList.add('ver');
  clearTimeout(avisoT);
  avisoT = setTimeout(() => t.classList.remove('ver'), 1800);
}

// ================================================================ cartas y mazo

function cartaColeccion(id) {
  const info = perfil.cartas[id];
  if (!info) {
    const el = crearCarta(id, { clase: 'bloqueada' });
    const a = ARENAS[CARTAS[id].arena];
    el.insertAdjacentHTML('beforeend', `<div class="candado">${ico('candado')}<span>Arena ${a.id + 1}</span><small>${ico('trofeo')}${a.desde}</small></div>`);
    return el;
  }
  const el = crearCarta(id);
  el.insertAdjacentHTML('beforeend', `<div class="nivel-txt">Nivel ${info.nivel}</div>`);
  if (info.nivel < MAX_NIVEL) {
    const nec = CARTAS_POR_NIVEL[info.nivel];
    const lista = info.cant >= nec;
    el.insertAdjacentHTML('beforeend', `<div class="prog ${lista ? 'lista' : ''}"><i style="width:${Math.min(100, (info.cant / nec) * 100)}%"></i><span>${info.cant}/${nec}</span></div>`);
  }
  if ((perfil.nuevas || []).includes(id)) el.insertAdjacentHTML('beforeend', '<div class="nueva">¡Nueva!</div>');
  return el;
}

let filtroCartas = 'todas', ordenCartas = 0;
const ORDENES = [
  { nombre: 'Elixir', f: (a, b) => CARTAS[a].costo - CARTAS[b].costo },
  { nombre: 'Rareza', f: (a, b) => ['comun', 'especial', 'epica'].indexOf(CARTAS[b].rareza) - ['comun', 'especial', 'epica'].indexOf(CARTAS[a].rareza) || CARTAS[a].costo - CARTAS[b].costo },
  { nombre: 'Nivel', f: (a, b) => (perfil.cartas[b]?.nivel || 0) - (perfil.cartas[a]?.nivel || 0) || CARTAS[a].costo - CARTAS[b].costo },
  { nombre: 'Arena', f: (a, b) => CARTAS[a].arena - CARTAS[b].arena || CARTAS[a].costo - CARTAS[b].costo },
];

function infoMazo() {
  const m = perfil.mazo.map((id) => CARTAS[id]);
  const ciclo = m.map((c) => c.costo).sort((a, b) => a - b).slice(0, 4).reduce((a, b) => a + b, 0);
  const n = (f) => m.filter(f).length;
  const aire = n((c) => c.tipo !== 'hechizo' && c.stats.objetivos && c.stats.objetivos !== 'tierra');
  return `<span title="Lo que cuesta tirar tus 4 cartas más baratas">🔄 Ciclo <b>${ciclo}</b></span>` +
    `<span>⚔️ <b>${n((c) => c.tipo === 'tropa')}</b> tropas</span><span>✨ <b>${n((c) => c.tipo === 'hechizo')}</b> hechizos</span>` +
    `<span>🏰 <b>${n((c) => c.tipo === 'edificio')}</b> edificios</span><span class="${aire ? '' : 'falta'}">🪽 <b>${aire}</b> contra aire</span>`;
}

function pintarCartas() {
  const gm = $('grillaMazo'), gc = $('grillaColeccion');
  gm.innerHTML = ''; gc.innerHTML = '';
  for (const b of $('mazoTabs').children) b.classList.toggle('si', +b.dataset.m === perfil.mazoActivo);
  for (const b of $('filtros').querySelectorAll('[data-f]')) b.classList.toggle('si', b.dataset.f === filtroCartas);
  $('ordenTxt').textContent = ORDENES[ordenCartas].nombre;
  $('mazoInfo').innerHTML = infoMazo();
  perfil.mazo.forEach((id, i) => {
    const el = cartaColeccion(id);
    el.dataset.slot = i;
    el.style.setProperty('--n', i);
    el.onclick = () => {
      sonido.play('boton');
      if (modoCambio) {
        perfil.mazo[i] = modoCambio;
        guardar();
        salirModoCambio();
        pintarCartas();
      } else detalleCarta(id);
    };
    gm.appendChild(el);
  });
  const gb = $('grillaBloq');
  gb.innerHTML = '';
  const orden = ORDENES[ordenCartas].f;
  const resto = IDS.filter((id) => !perfil.mazo.includes(id) && (filtroCartas === 'todas' || CARTAS[id].tipo === filtroCartas)).sort(orden);
  // Las nuevas primero, así se ven apenas entrás.
  const nuevas = perfil.nuevas || [];
  resto.sort((a, b) => nuevas.includes(b) - nuevas.includes(a));
  for (const id of resto) {
    const el = cartaColeccion(id);
    el.onclick = () => { sonido.play('boton'); if (!modoCambio) detalleCarta(id); };
    (perfil.cartas[id] ? gc : gb).appendChild(el);
  }
  $('tituloBloq').classList.toggle('oculto', !gb.children.length);
  $('pistaMazo').classList.toggle('oculto', !!perfil.sabeArrastrar);
  const tengo = IDS.filter((id) => perfil.cartas[id]).length;
  $('contColeccion').textContent = `${tengo}/${IDS.length} cartas`;
  $('elixirProm').textContent = elixirPromedio();
  if (!gc.children.length) gc.innerHTML = '<div class="vacio-txt">No tenés más cartas de este tipo</div>';
  actualizarGlobos();
}

// Mantener apretada una carta y arrastrarla: de la colección a un lugar del mazo, o entre lugares del mazo.
// Un toque corto sigue abriendo la carta, y deslizar sin esperar mueve la lista.
function editorMazo() {
  const pag = $('pagCartas');
  let ini = null, arr = null, timer = null, scrollAuto = 0;
  const destinoEn = (x, y) => {
    const el = document.elementFromPoint(x, y);
    return el && el.closest('#grillaMazo .carta');
  };
  const marcar = (d) => {
    for (const c of $('grillaMazo').children) c.classList.toggle('destino', c === d && c !== arr?.origen);
  };
  const mover = (x, y) => {
    arr.x = x; arr.y = y;
    arr.el.style.left = x + 'px';
    arr.el.style.top = y + 'px';
    marcar(destinoEn(x, y));
    const r = pag.getBoundingClientRect();
    scrollAuto = y < r.top + 70 ? -9 : y > r.bottom - 50 ? 9 : 0;
  };
  const bucle = () => {
    if (!arr) return;
    if (scrollAuto) { pag.scrollTop += scrollAuto; marcar(destinoEn(arr.x, arr.y)); }
    requestAnimationFrame(bucle);
  };
  const empezar = () => {
    timer = null;
    if (!ini || !ini.el.isConnected) { ini = null; return; }
    salirModoCambio();
    const w = ini.el.getBoundingClientRect().width;
    arr = { ...ini, el: crearCarta(ini.id, { clase: 'flotante' }), origen: ini.el };
    arr.el.style.width = Math.round(w * 1.05) + 'px';
    document.body.appendChild(arr.el);
    ini.el.classList.add('levantada');
    $('grillaMazo').classList.add('soltando');
    sonido.play('carta');
    try { navigator.vibrate?.(12); } catch (e) { /* nada */ }
    mover(ini.x, ini.y);
    requestAnimationFrame(bucle);
  };
  const limpiar = () => {
    clearTimeout(timer); timer = null; ini = null;
    if (!arr) return;
    arr.el.remove();
    arr.origen.classList.remove('levantada');
    $('grillaMazo').classList.remove('soltando');
    marcar(null);
    arr = null; scrollAuto = 0;
  };
  const soltar = (x, y) => {
    const d = destinoEn(x, y);
    const a = arr;
    limpiar();
    if (!d || d === a.origen) return;
    const j = +d.dataset.slot;
    if (a.slot >= 0) [perfil.mazo[a.slot], perfil.mazo[j]] = [perfil.mazo[j], perfil.mazo[a.slot]];
    else perfil.mazo[j] = a.id;
    perfil.sabeArrastrar = true;
    guardar();
    sonido.play('mejora');
    pintarCartas();
    const nueva = $('grillaMazo').children[j];
    if (nueva) nueva.classList.add('entra-mazo');
  };
  const agarrar = (target, x, y) => {
    const el = target.closest && target.closest('.carta');
    if (!el || el.classList.contains('bloqueada') || !el.dataset.id) return;
    ini = { el, id: el.dataset.id, slot: el.dataset.slot !== undefined ? +el.dataset.slot : -1, x, y };
    timer = setTimeout(empezar, 260);
  };
  pag.addEventListener('touchstart', (e) => {
    limpiar();
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    agarrar(e.target, t.clientX, t.clientY);
  }, { passive: true });
  pag.addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    if (arr) { e.preventDefault(); mover(t.clientX, t.clientY); return; }
    if (ini && Math.hypot(t.clientX - ini.x, t.clientY - ini.y) > 8) { clearTimeout(timer); timer = null; ini = null; }
  }, { passive: false });
  pag.addEventListener('touchend', (e) => {
    if (arr) { e.preventDefault(); const t = e.changedTouches[0]; soltar(t.clientX, t.clientY); return; }
    limpiar();
  }, { passive: false });
  pag.addEventListener('touchcancel', limpiar);
  pag.addEventListener('contextmenu', (e) => e.preventDefault());
  // con mouse (computadora)
  pag.addEventListener('mousedown', (e) => { if (e.button === 0 && !e.sourceCapabilities?.firesTouchEvents) agarrar(e.target, e.clientX, e.clientY); });
  window.addEventListener('mousemove', (e) => {
    if (arr) mover(e.clientX, e.clientY);
    else if (ini && Math.hypot(e.clientX - ini.x, e.clientY - ini.y) > 8) empezar();
  });
  window.addEventListener('mouseup', (e) => {
    if (arr) {
      soltar(e.clientX, e.clientY);
      // que el click que viene después no abra la carta
      const comer = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', comer, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', comer, { capture: true }), 60);
    } else limpiar();
  });
}

function salirModoCambio() {
  modoCambio = null;
  $('avisoCambio').classList.add('oculto');
  $('grillaMazo').classList.remove('cambiando');
}

function filaStat(nombre, valor, sig) {
  return `<div><small>${nombre}</small><b>${valor}${sig !== undefined && sig !== valor ? ` <em>→ ${sig}</em>` : ''}</b></div>`;
}

function detalleCarta(id) {
  const c = CARTAS[id];
  const info = perfil.cartas[id];
  const nivel = info?.nivel || 1;
  const s = statsCarta(id, nivel);
  const mostrarSig = info && puedeMejorar(id);
  const s2 = mostrarSig ? statsCarta(id, nivel + 1) : null;
  const sg = (k) => (s2 ? s2[k] : undefined);
  const rar = RAREZAS[c.rareza];
  let filas = '';
  const pct = (k) => `${Math.round(k * 100)}%`;
  const seg = (x) => `${x} s`;
  if (c.tipo === 'hechizo') {
    if (s.pulsos) {
      filas += filaStat('Daño por golpe', s.dano, sg('dano'));
      filas += filaStat('Golpes', s.pulsos);
      filas += filaStat('Daño total', s.dano * s.pulsos, s2 ? s2.dano * s2.pulsos : undefined);
    } else if (s.dano) filas += filaStat('Daño', s.dano, sg('dano'));
    if (s.factorEdificio) filas += filaStat('A los edificios', `x${s.factorEdificio}`);
    if (s.empuje) filas += filaStat('Empuje', `${s.empuje} casillas`);
    if (s.aturde) filas += filaStat('Aturde', seg(s.aturde));
    if (s.congela) filas += filaStat('Congela', seg(s.congela));
    if (s.lento) filas += filaStat('Frena', `${pct(1 - s.lento.factor)} · ${seg(s.lento.dur)}`);
    if (s.atrae) filas += filaStat('Arrastra', `al centro durante ${seg(s.dur)}`);
    if (s.factor) filas += filaStat('Más rápido', `+${pct(s.factor - 1)} · ${s.dur} s`);
    if (s.cura) filas += filaStat('Cura', s.cura, sg('cura'));
    if (s.escudo) filas += filaStat('Escudo', s.escudo, sg('escudo'));
    if (id === 'espejismo') filas += filaStat('Copias', 'Con 1 de vida');
    if (s.invoca) {
      const h = statsCarta(s.invoca.carta, nivel);
      filas += filaStat('Invoca', `${s.invoca.cant} ${CARTAS[s.invoca.carta].plural || CARTAS[s.invoca.carta].nombre.toLowerCase()}${s.dur ? ` en ${seg(s.dur)}` : ''}`);
      filas += filaStat('Vida de cada uno', h.hp);
      filas += filaStat('Daño de cada uno', h.dano);
      if (h.alAparecer) filas += filaStat('Golpe al caer', h.alAparecer.dano);
    }
    if (s.dano) filas += filaStat('Daño a torres', pct(s.factorTorre ?? FACTOR_TORRE));
    if (s.recorrido) filas += filaStat('Recorrido', `${s.recorrido} casillas`);
    else filas += filaStat('Radio', `${s.area} casillas`);
    const amigas = ['mate', 'yuyos', 'poncho', 'espejismo'].includes(id);
    filas += filaStat('Objetivos', amigas ? 'Tus tropas' : id === 'fardo' || s.objetivos === 'tierra' || s.invoca ? 'Tierra' : 'Aire y tierra');
    if (c.mixta) filas += filaStat('Se tira', 'En cualquier lado');
  } else if (s.genera) {
    const h = statsCarta(s.genera.carta, nivel);
    filas += filaStat('Vida', s.hp, sg('hp'));
    filas += filaStat('Saca', `${s.genera.cant} ${CARTAS[s.genera.carta].plural} cada ${s.genera.cada} s`);
    filas += filaStat('Vida de cada una', h.hp);
    filas += filaStat('Daño de cada una', h.dano);
    filas += filaStat('Dura', `${s.vida} s`);
    filas += filaStat('Despliegue', `${s.despliegue ?? 1} s`);
  } else if (s.elixir) {
    filas += filaStat('Vida', s.hp, sg('hp'));
    filas += filaStat('Da elixir', `${s.elixir.cant} cada ${seg(s.elixir.cada)}`);
    filas += filaStat('En total', `${Math.floor(s.vida / s.elixir.cada) * s.elixir.cant} de elixir`);
    filas += filaStat('Dura', `${s.vida} s`);
    filas += filaStat('Despliegue', `${s.despliegue ?? 1} s`);
  } else if (s.trampa) {
    filas += filaStat('Vida', s.hp, sg('hp'));
    filas += filaStat('Daño', s.dano, sg('dano'));
    filas += filaStat('Aturde', seg(s.trampa.aturde));
    filas += filaStat('Radio', `${s.trampa.area} casillas`);
    filas += filaStat('Objetivos', 'Tierra');
    filas += filaStat('Se pone', 'En cualquier lado');
    filas += filaStat('Dura', `${s.vida} s`);
  } else {
    filas += filaStat('Vida', s.hp, sg('hp'));
    if (s.kamikaze) {
      filas += filaStat('Explosión', s.dano, sg('dano'));
      filas += filaStat('Explota', 'Contra el primer edificio');
      filas += filaStat('Radio', `${s.kamikaze.area} casillas`);
    } else {
      filas += filaStat('Daño', s.dano, sg('dano'));
      filas += filaStat('Daño por segundo', Math.round(s.dano / s.cadencia), s2 ? Math.round(s2.dano / s2.cadencia) : undefined);
      filas += filaStat('Vel. de ataque', `${s.cadencia} s`);
    }
    filas += filaStat('Objetivos', TEXTO_OBJETIVOS[s.objetivos]);
    if (!s.kamikaze) filas += filaStat('Alcance', s.quemaAlrededor ? 'A su alrededor' : s.alcance < 1.5 ? 'Cuerpo a cuerpo' : s.alcanceMin ? `${s.alcanceMin} a ${s.alcance} casillas` : `${s.alcance} casillas`);
    if (s.embestida) filas += filaStat('Al galope', `Daño x${s.embestida.mult}`);
    if (c.tipo === 'tropa') filas += filaStat('Velocidad', textoVel(s.vel));
    if (c.cantidad) filas += filaStat('Cantidad', `x${c.cantidad}`);
    if (s.area && !s.quemaAlrededor) filas += filaStat('Daño en área', `${s.area} casillas`);
    if (s.lento) filas += filaStat('Ralentiza', `${pct(1 - s.lento.factor)} · ${s.lento.dur} s`);
    if (s.aturde) filas += filaStat('Aturde', `${seg(s.aturde)} por golpe`);
    if (s.veneno) filas += filaStat('Veneno', `${s.veneno.dps} por segundo · ${seg(s.veneno.dur)}`, s2 ? `${s2.veneno.dps} por segundo · ${seg(s2.veneno.dur)}` : undefined);
    if (s.cadena) filas += filaStat('Rayo en cadena', `Salta a ${s.cadena.n} enemigos más`);
    if (s.aura) filas += filaStat('Apura a los suyos', `+${pct(s.aura.factor - 1)} · radio ${s.aura.area}`);
    if (s.cura) filas += filaStat('Cura', `${s.cura.cant} por segundo`, s2 ? `${s2.cura.cant} por segundo` : undefined);
    if (s.furia) filas += filaStat('Furia', `Con menos de ${pct(s.furia.umbral)} de vida: x${s.furia.factor}`);
    if (s.alAparecer) filas += filaStat('Golpe al caer', s.alAparecer.dano, s2 ? s2.alAparecer.dano : undefined);
    if (s.factorTorre !== undefined && s.factorTorre < 1) filas += filaStat('Daño a torres', pct(s.factorTorre));
    if (s.bajan) {
      const m = statsCarta(s.bajan.carta, nivel);
      filas += filaStat('Se bajan', `${s.bajan.cant} ${CARTAS[s.bajan.carta].plural}`);
      filas += filaStat('Vida de cada milico', m.hp);
      filas += filaStat('Daño de cada milico', `${m.dano} · ${m.alcance} casillas`);
    }
    if (s.muerteCrea) filas += filaStat('Al caer', `Salen ${s.muerteCrea.cant} ${CARTAS[s.muerteCrea.carta].plural}`);
    if (s.vida) filas += filaStat('Dura', `${s.vida} s`);
    if (s.dmgMuerte) filas += filaStat('Daño al caer', s.dmgMuerte.dano, s2 ? s2.dmgMuerte.dano : undefined);
    if (s.aereo) filas += filaStat('Tipo', 'Vuela');
    if (s.cruzaRio) filas += filaStat('Especial', 'Cruza el río nadando');
    if (c.dondeSea) filas += filaStat('Se tira', 'En cualquier lado');
    filas += filaStat('Despliegue', `${s.despliegue ?? 1} s`);
  }
  let pie = '';
  let botones = '';
  if (info) {
    const enMazo = perfil.mazo.includes(id);
    if (nivel < MAX_NIVEL) {
      const nec = CARTAS_POR_NIVEL[nivel], oro = ORO_POR_NIVEL[nivel];
      pie = `Nivel ${nivel}<div class="barra-nivel ${info.cant >= nec ? 'llena' : ''}"><i style="width:${Math.min(100, (info.cant / nec) * 100)}%"></i><span>${info.cant}/${nec}</span></div>`;
      const puede = puedeMejorar(id);
      const falta = info.cant < nec ? `Faltan ${nec - info.cant} cartas` : perfil.oro < oro ? `Falta oro` : '';
      botones += `<button class="btn-verde" id="btnMejorar" ${puede ? '' : 'disabled'}>Mejorar · ${ico('oro')} ${oro}${falta ? `<br><small style="font:800 12px var(--nun)">${falta}</small>` : ''}</button>`;
    } else pie = `Nivel máximo (${nivel})`;
    if (!enMazo) botones += '<button class="btn-azul" id="btnUsar">Usar</button>';
  } else {
    pie = `Se desbloquea en ${ARENAS[c.arena].nombre} (${ARENAS[c.arena].desde} trofeos)`;
  }
  const { caja, cerrar } = modal(`
    <div class="det-cab t-${marco(id)}"><div class="carta r-${c.negra ? 'negra' : c.rareza}"><img class="arte" src="${imgCarta(id)}" alt=""><div class="costo">${ico('elixir')}<b>${c.costo}</b></div></div>
      <div class="det-info"><div class="det-nombre">${c.nombre}</div><div class="det-rareza" style="color:${rar.color}">${rar.nombre} · ${c.mixta ? 'Mixta' : c.tipo === 'hechizo' ? 'Hechizo' : c.tipo === 'edificio' ? 'Edificio' : 'Tropa'}</div><div class="det-nivel">${pie}</div></div></div>
    <p class="det-desc">${c.desc}</p>
    <div class="tabla-stats">${filas}</div>
    <div class="botonera">${botones}</div>`);
  cartaViva(caja.querySelector('.det-cab .carta'), id, 288, 360);
  if (perfil.nuevas?.includes(id)) { perfil.nuevas = perfil.nuevas.filter((x) => x !== id); guardar(); }
  const bm = caja.querySelector('#btnMejorar');
  if (bm) bm.onclick = () => {
    if (mejorar(id)) {
      sonido.play('mejora');
      anotar('mejora');
      cerrar();
      repintar();
      detalleCarta(id);
      const cd = $('modalCaja').querySelector('.det-cab .carta');
      if (cd) { cd.classList.add('subio'); vibrar('fuerte'); requestAnimationFrame(() => chispear(...centroDe(cd), { n: 34, vel: 460, tam: 7, anillo: 170, vida: 0.8, colores: ['#e0ffd8', '#7fe07a', '#ffd23f', '#ffffff'] })); }
    }
  };
  const bu = caja.querySelector('#btnUsar');
  if (bu) bu.onclick = () => {
    sonido.play('boton');
    cerrar();
    modoCambio = id;
    $('avisoCambio').classList.remove('oculto');
    $('grillaMazo').classList.add('cambiando');
    $('pagCartas').scrollTop = 0;
  };
}

function hace(t) {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return 'recién';
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'ayer' : `hace ${d} días`;
}

function filaHistorial(h) {
  const def = h.modo === 'defensa' || h.modo === 'defensa-duo';
  const clase = def ? (h.g === 0 ? 'gano' : 'olas') : h.g === 0 ? 'gano' : h.g === 1 ? 'perdio' : 'empate';
  const ico1 = { ia: '⚔️', amigo: '🤝', defensa: '🛡️', 'defensa-duo': '🛡️', comandante: '🎯', zombi: '🧟', primera: '👁️', caos: '🌪️' }[h.modo] || '⚔️';
  const titulo = def ? (h.g === 0 ? '¡Defensa ganada!' : `${h.olas} oleadas`) : h.g === 0 ? 'Victoria' : h.g === 1 ? 'Derrota' : 'Empate';
  const sub = def ? (h.modo === 'defensa-duo' ? `Defensa con ${esc(h.rival || 'un amigo')}` : 'Defensa solo') : `${h.modo === 'amigo' ? 'Amistosa con' : h.modo === 'comandante' ? 'Comandante contra' : h.modo === 'zombi' ? 'Zombis contra' : h.modo === 'primera' ? 'Primera persona contra' : h.modo === 'caos' ? 'Caos contra' : 'contra'} ${esc(h.rival || 'Rival')}`;
  const der = def ? '' : `<div class="h-cor"><b class="azul">${h.cor?.[0] ?? 0}</b>-<b class="rojo">${h.cor?.[1] ?? 0}</b></div>`;
  const tro = h.tro ? `<div class="h-tro ${h.tro < 0 ? 'menos' : ''}">${ico('trofeo')}${h.tro > 0 ? '+' : ''}${h.tro}</div>` : '';
  return `<div class="h-fila ${clase}"><div class="h-ico">${ico1}</div><div class="h-txt"><b>${titulo}</b><small>${sub} · ${hace(h.t)}</small></div>${der}${tro}</div>`;
}

const miAvatar = () => perfil.mazo.find((id) => CARTAS[id].tipo === 'tropa') || perfil.mazo[0];

const MINIS = {}; // los dibujos de las arenas, que no cambian
function pintarPerfil() {
  $('perfilNombre').textContent = perfil.nombre && perfil.nombre !== 'Vos' ? perfil.nombre : 'Sin nombre';
  const nivel = nivelRey();
  $('perfilNivel').textContent = nivel;
  $('perfilXp').style.width = Math.max(4, xpRey() * 100) + '%';
  $('perfilXpTxt').textContent = nivel >= 13 ? 'Nivel máximo' : `${Math.round(xpRey() * 4)}/4 victorias`;
  $('perfilTitulo').innerHTML = `${TITULOS[nivel - 1]} de ${arenaActual().nombre}`;
  $('perfilAvatar').innerHTML = `<img src="${imgCarta(miAvatar())}" alt="">`;
  const st = perfil.stats;
  const total = st.victorias + st.derrotas + st.empates;
  const c = perfil.contadores;
  $('stats').innerHTML = [
    ['🏆', 'Trofeos', perfil.trofeos], ['🌟', 'Récord', perfil.record], ['⚔️', 'Victorias', st.victorias], ['💀', 'Derrotas', st.derrotas],
    ['👑', '3 coronas', st.tresCoronas], ['🎯', 'Coronas', st.coronas],
    ['🎮', 'Partidas', total], ['📈', '% victorias', total ? Math.round((st.victorias / total) * 100) + '%' : '—'],
    ['🛡️', 'Defensa solo', perfil.defensa.solo], ['🤝', 'Defensa a dúo', perfil.defensa.duo],
    ['🧰', 'Cofres abiertos', c.cofres || 0], ['🃏', 'Cartas tiradas', c.carta || 0],
  ].map(([e, n, v]) => `<div class="stat"><span class="st-ico">${e}</span><div><small>${n}</small><b>${v}</b></div></div>`).join('');
  $('historial').innerHTML = perfil.historial.length ? perfil.historial.slice(0, 10).map(filaHistorial).join('') : '<div class="vacio-txt">Todavía no jugaste partidas. ¡Andá a la batalla!</div>';
  const cont = $('listaArenas');
  cont.innerHTML = '';
  const actual = arenaActual();
  for (const a of ARENAS) {
    const fila = document.createElement('div');
    fila.className = `arena-fila p-${a.paleta} ${a.id > actual.id ? 'bloq' : ''} ${a.id === actual.id ? 'actual' : ''}`;
    const cv = document.createElement('canvas');
    cv.width = 172; cv.height = 120;
    if (!MINIS[a.paleta]) { const m = document.createElement('canvas'); m.width = 172; m.height = 120; pintarMiniArena(m, a.paleta); MINIS[a.paleta] = m; }
    cv.getContext('2d').drawImage(MINIS[a.paleta], 0, 0);
    fila.appendChild(cv);
    const cartas = IDS.filter((id) => CARTAS[id].arena === a.id && a.id > 0);
    const marca = a.id === actual.id ? '<em class="af-marca">Estás acá</em>' : a.id > actual.id ? `<em class="af-marca bloq">${ico('candado')}</em>` : '';
    fila.insertAdjacentHTML('beforeend', `<div class="af-txt"><small>Arena ${a.id + 1} · ${ico('trofeo')} ${a.desde}</small><span>${a.nombre}</span>` +
      (cartas.length ? `<div class="af-cartas">${cartas.map((id) => `<img class="r-${marco(id)}" src="${imgCarta(id)}" alt="">`).join('')}</div>` : '<div class="af-nota">Cartas iniciales</div>') + `</div>${marca}`);
    cont.appendChild(fila);
  }
}

// ================================================================ tienda

function iconoRegalo(r) {
  if (r.oro) return ico('oro');
  if (r.cofre) return `<img src="${imgCofre(r.cofre)}" alt="">`;
  return `<span class="mini-carta r-${r.cartas}">🃏</span>`;
}
const cofreCorto = (tipo) => TIPOS_COFRE[tipo].nombre.replace('Cofre de la ', '').replace('Cofre del ', '').replace('Cofre de ', '');
function textoRegalo(r) {
  if (r.oro) return `${r.oro}`;
  if (r.cofre) return cofreCorto(r.cofre).replace(/^./, (x) => x.toUpperCase());
  return `x${r.cant}`;
}

function relojesTienda() {
  const r = estadoRegalo();
  $('regaloReloj').textContent = r.listo ? `Racha: día ${r.dia} de 7` : `Nuevo en ${textoTiempo(segundosAMañana())}`;
  $('ofertasReloj').textContent = `Cambian en ${textoTiempo(segundosAMañana())}`;
}

function pintarTienda() {
  const e = estadoRegalo();
  $('racha').innerHTML = REGALOS.map((r, i) => {
    const d = i + 1;
    const hecho = e.cobradoHoy ? d <= e.dia : d < e.dia;
    const toca = d === e.dia && e.listo;
    return `<div class="dia ${hecho ? 'hecho' : ''} ${toca ? 'hoy' : ''} ${d === 7 ? 'grande' : ''}"><small>Día ${d}</small><div class="dia-ico">${iconoRegalo(r)}</div><b>${textoRegalo(r)}</b>${hecho ? '<i class="tilde">✓</i>' : ''}</div>`;
  }).join('');
  const br = $('btnRegalo');
  br.disabled = !e.listo;
  br.innerHTML = e.listo ? `¡Reclamar día ${e.dia}!` : 'Volvé mañana por más';
  relojesTienda();
  const lista = ofertasHoy();
  // la mejor del día va arriba de todo, en la vitrina
  const est = [...lista].reverse().find((o) => CARTAS[o.id].rareza === 'epica') || lista[lista.length - 1];
  const vit = $('destacada');
  vit.innerHTML = '';
  if (est) {
    const c = CARTAS[est.id], el = document.createElement('button');
    el.className = `destacada r-${marco(est.id)}`;
    el.appendChild(crearCarta(est.id)).insertAdjacentHTML('beforeend', `<div class="of-cant">x${est.cant}</div>${est.comprada ? '<div class="of-listo">✓</div>' : ''}`);
    el.insertAdjacentHTML('beforeend', `<div class="de-info"><span class="de-cinta">${c.rareza === 'epica' ? 'Épica del día' : 'Destacada del día'}</span><b class="de-nombre">${c.nombre}</b><span class="de-sub">${perfil.cartas[est.id] ? `La tenés en nivel ${perfil.cartas[est.id].nivel}` : '¡Todavía no la tenés!'}</span>${botonPrecio(est)}</div>`);
    el.onclick = () => { sonido.play('boton'); if (!est.comprada) confirmarOferta(est); };
    vit.appendChild(el);
  }
  const cont = $('ofertas');
  cont.innerHTML = '';
  const resto = lista.filter((o) => o !== est).sort((a, b) => (CARTAS[b.id].rareza !== 'comun') - (CARTAS[a.id].rareza !== 'comun'));
  for (const o of resto) {
    const el = document.createElement('button');
    el.className = `oferta r-${marco(o.id)} ${CARTAS[o.id].rareza !== 'comun' ? 'ancha' : ''} ${o.comprada ? 'comprada' : ''}`;
    const carta = crearCarta(o.id);
    carta.insertAdjacentHTML('beforeend', `<div class="of-cant">x${o.cant}</div>${o.comprada ? '<div class="of-listo">✓</div>' : perfil.cartas[o.id] ? '' : '<div class="of-falta">¡Te falta!</div>'}`);
    el.appendChild(carta);
    el.insertAdjacentHTML('beforeend', `<div class="of-nombre">${CARTAS[o.id].nombre}</div>${botonPrecio(o)}`);
    el.onclick = () => { sonido.play('boton'); if (!o.comprada) confirmarOferta(o); };
    cont.appendChild(el);
  }
  const ct = $('cofresTienda'), cl = $('cofresLujo');
  ct.innerHTML = ''; cl.innerHTML = '';
  for (const c of [...COFRES_TIENDA].reverse()) {
    const t = TIPOS_COFRE[c.tipo], el = document.createElement('button');
    if (t.asegura) {
      el.className = `cofre-lujo ct-${c.tipo}`;
      el.innerHTML = `<img src="${imgCofre(c.tipo)}" alt=""><div class="de-info"><b class="de-nombre">${t.nombre}</b><span class="de-sub">${cartasDeCofre(t)} cartas · ${textoAsegura(t)}</span>${botonPrecio(c)}</div>`;
      cl.prepend(el);
    } else {
      el.className = `cofre-tienda ct-${c.tipo}`;
      el.innerHTML = `<img src="${imgCofre(c.tipo)}" alt=""><b>${cofreCorto(c.tipo).replace(/^./, (x) => x.toUpperCase())}</b><small>${cartasDeCofre(t)} cartas</small>${botonPrecio(c)}`;
      ct.prepend(el);
    }
    el.onclick = () => { sonido.play('boton'); confirmarCofre(c); };
  }
}

const botonPrecio = (o) => (o.comprada ? '<div class="of-boton hecho">Comprada</div>' : `<div class="of-boton ${perfil.oro < o.oro ? 'caro' : ''}">${ico('oro')}${o.oro}</div>`);
const cartasDeCofre = (t) => Math.round(t.cartas * (1 + arenaActual().id * 0.3));
const textoAsegura = (t) => `${t.asegura.epica} épica${t.asegura.epica > 1 ? 's' : ''} segura${t.asegura.epica > 1 ? 's' : ''}`;

// El cofre girando en su luz y lo que trae
function vitrinaCofre(tipo) {
  const t = TIPOS_COFRE[tipo], k = 1 + arenaActual().id * 0.25;
  return `<div class="compra-escena t-${tipo === 'plata' ? 'comun' : tipo}"><img class="cofre-grande" src="${imgCofre(tipo)}" alt=""></div>
    <div class="compra-trae"><span>${ico('cartas')}${cartasDeCofre(t)} cartas de ${t.tipos} tipos</span><span>${ico('oro')}${Math.round(t.oro[0] * k)} a ${Math.round(t.oro[1] * k)}</span>
    ${t.asegura ? `<span class="seguro">${ico('estrella')}${t.asegura.epica} épica${t.asegura.epica > 1 ? 's' : ''} asegurada${t.asegura.epica > 1 ? 's' : ''}</span><span class="seguro t-especial">${ico('estrella')}${t.asegura.especial} especiales aseguradas</span>` : ''}
    ${t.adelanta ? `<span>${ico('mapa')}Puede traer cartas de la próxima arena</span>` : ''}</div>`;
}

// Cuando no alcanza el oro: el botón se niega y dice cuánto falta
function sinOro(boton, precio) {
  sonido.play('error'); vibrar('golpe');
  boton.animate([{ transform: 'none' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(-4px)' }, { transform: 'none' }], { duration: 260 });
  avisito(`Te faltan ${ico('oro')} ${precio - perfil.oro}`);
}

function confirmarOferta(o) {
  const c = CARTAS[o.id], info = perfil.cartas[o.id], nec = info && CARTAS_POR_NIVEL[info.nivel];
  const barra = info && info.nivel < MAX_NIVEL ? `<div class="barra-nivel ${info.cant + o.cant >= nec ? 'llena' : ''}"><i class="mas" style="width:${Math.min(100, ((info.cant + o.cant) / nec) * 100)}%"></i><i style="width:${Math.min(100, (info.cant / nec) * 100)}%"></i><span>${info.cant} + ${o.cant} de ${nec}</span></div>` : '';
  const { caja, cerrar } = modal(`<h2>${c.nombre}</h2>
    <div class="compra"><div class="compra-escena t-${marco(o.id)}"></div>
    <div class="det-rareza" style="color:${RAREZAS[c.rareza].color}">${RAREZAS[c.rareza].nombre} · ${info ? `Nivel ${info.nivel}` : '¡No la tenés!'}</div>${barra}</div>
    <div class="botonera"><button class="${perfil.oro >= o.oro ? 'btn-verde' : 'btn-gris'}" id="btnComprar">Comprar · ${ico('oro')} ${o.oro}</button></div>`);
  const carta = crearCarta(o.id);
  carta.insertAdjacentHTML('beforeend', `<div class="of-cant">x${o.cant}</div>`);
  caja.querySelector('.compra-escena').appendChild(carta);
  cartaViva(carta, o.id, 300, 375);
  caja.querySelector('#btnComprar').onclick = (ev) => {
    const r = comprarOferta(o.id);
    if (r === 'oro') { sinOro(ev.currentTarget, o.oro); return; }
    if (!r || r === 'no') return;
    sonido.play('compra');
    cerrar();
    mostrarCarta(r, '¡Compra lista!');
  };
}

function confirmarCofre(c) {
  const { caja, cerrar } = modal(`<h2>${TIPOS_COFRE[c.tipo].nombre}</h2>${vitrinaCofre(c.tipo)}
    <div class="botonera"><button class="${perfil.oro >= c.oro ? 'btn-verde' : 'btn-gris'}" id="btnComprar">Abrir ahora · ${ico('oro')} ${c.oro}</button></div>`);
  caja.querySelector('#btnComprar').onclick = (ev) => {
    const r = comprarCofre(c.tipo);
    if (r === 'oro') { sinOro(ev.currentTarget, c.oro); return; }
    if (!r || r === 'no') return;
    sonido.play('compra');
    cerrar();
    actualizarBarra();
    mostrarCofre(r);
  };
}

function reclamarRegalo() {
  const r = cobrarRegalo();
  if (!r) return;
  if (r.tipo === 'cofre') { mostrarCofre(r.cofre); return; }
  if (r.tipo === 'oro') { volarMonedas($('btnRegalo'), 12); repintar(); avisito(`¡Día ${r.dia}! +${r.oro} de oro`); return; }
  mostrarCarta(r, `¡Regalo del día ${r.dia}!`);
}

// ================================================================ misiones y logros

function pintarMisiones() {
  const ms = misionesHoy();
  $('misReloj').textContent = `Nuevas en ${textoTiempo(segundosAMañana())}`;
  $('listaMisiones').innerHTML = ms.lista.map((m, i) => {
    const lista = m.prog >= m.meta;
    return `<div class="mision ${m.cobrada ? 'cobrada' : lista ? 'lista' : ''}"><div class="m-ico">${emojiMision(m)}</div>
      <div class="m-cuerpo"><div class="m-txt">${textoMision(m)}</div><div class="barrita"><i style="width:${(m.prog / m.meta) * 100}%"></i><span>${m.prog}/${m.meta}</span></div></div>
      <button class="m-premio" data-mision="${i}" ${lista && !m.cobrada ? '' : 'disabled'}>${m.cobrada ? '✓' : `${ico('oro')}<b>${m.oro}</b>`}</button></div>`;
  }).join('');
  const hechas = ms.lista.filter((m) => m.cobrada).length;
  $('bonusMis').innerHTML = `<img src="${imgCofre(PREMIO_MISIONES)}" alt=""><div class="bm-txt"><b>${ms.bonus ? '¡Cofre cobrado!' : TIPOS_COFRE[PREMIO_MISIONES].nombre}</b><small>${ms.bonus ? 'Volvé mañana por más misiones' : 'Cobrá las 3 misiones del día'}</small><div class="bm-puntos">${[0, 1, 2].map((i) => `<i class="${i < hechas ? 'si' : ''}"></i>`).join('')}</div></div>` +
    (ms.bonus ? '' : `<button class="btn-amarillo btn-chico" id="btnBonus" ${bonusListo() ? '' : 'disabled'}>Abrir</button>`);
  $('bonusMis').classList.toggle('listo', bonusListo());
  let estrellas = 0;
  $('listaLogros').innerHTML = LOGROS.map((l) => {
    const e = estadoLogro(l);
    estrellas += e.paso;
    const k = e.completo ? 1 : Math.min(1, e.valor / e.meta);
    return `<div class="logro ${e.completo ? 'completo' : e.listo ? 'lista' : ''}"><div class="m-ico">${l.emoji}</div>
      <div class="m-cuerpo"><div class="m-txt">${l.nombre} <span class="estrellas">${[0, 1, 2].map((i) => `<i class="${i < e.paso ? 'si' : ''}">★</i>`).join('')}</span></div>
      <small>${e.completo ? '¡Completo!' : l.txt(e.meta)}</small><div class="barrita"><i style="width:${k * 100}%"></i><span>${Math.min(e.valor, e.meta)}/${e.meta}</span></div></div>
      ${e.completo ? '<div class="m-premio hecho">🏅</div>' : `<button class="m-premio" data-logro="${l.id}" ${e.listo ? '' : 'disabled'}>${ico('oro')}<b>${e.oro}</b></button>`}</div>`;
  }).join('');
  $('logrosCont').textContent = `${estrellas}/${LOGROS.length * 3} ★`;
}

function tocarMisiones(e) {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.mision !== undefined) {
    if (cobrarMision(+b.dataset.mision)) { volarMonedas(b); repintar(); }
  } else if (b.dataset.logro) {
    if (cobrarLogro(b.dataset.logro)) { volarMonedas(b, 12); sonido.play('mejora'); repintar(); }
  } else if (b.id === 'btnBonus') {
    const r = cobrarBonus();
    if (r) mostrarCofre(r);
  }
}

// ================================================================ cofres

function abrirCofreUI(slot) {
  const res = abrirCofre(slot);
  if (res) mostrarCofre(res);
}

// Lo que compraste, ganaste o te regalaron, con toda la pompa
function mostrarCofre(res) {
  if (!res) return;
  anotar('cofre');
  const venta = COFRES_TIENDA.find((c) => c.tipo === res.tipo);
  abrirPremios(res, {
    imgCarta, cartaViva, abajo: seguridad().abajo, alCerrar: repintar,
    otro: venta && paginaActual === 'pagTienda' && perfil.oro >= venta.oro ? {
      texto: `Otro · ${ico('oro')} ${venta.oro}`,
      abrir: () => { const r = comprarCofre(res.tipo); if (!r || typeof r === 'string') return; sonido.play('compra'); actualizarBarra(); mostrarCofre(r); },
    } : null,
  });
}
function mostrarCarta({ id, cant, nueva, antes, nivel }, titulo) {
  abrirPremios({ carta: { id, cant, nueva, antes, nivel }, titulo }, { imgCarta, cartaViva, abajo: seguridad().abajo, alCerrar: repintar });
}

function sacudir(el, fuerza) {
  el.classList.remove('sacude-chica', 'sacude-grande'); void el.offsetWidth;
  el.classList.add('sacude-' + fuerza);
}

// ================================================================ batalla

// ---------------------------------------------------------------- pantalla VS

const CONSEJOS = [
  'Esperá a tener <b>elixir</b> de sobra antes de atacar con todo.',
  'Las tropas que vuelan solo las frenan las que atacan <b>al aire</b>.',
  'Un <b>hechizo</b> a tiempo arruina el ataque del rival.',
  'Con el <b>elixir x2</b> del último minuto, apurá el ataque.',
  'Defendé cerca de tu torre: la torre también pega.',
  'Tirá las tropas lentas <b>atrás de todo</b> para juntar un ataque grande.',
  'Los <b>edificios</b> distraen a las tropas que van a las torres.',
  'Si te tiran una torre, atacá por el otro lado.',
];
const RANGO_RAREZA_VS = { comun: 0, especial: 1, epica: 2 };
let vsFx = null, vsRuletaT = 0;

// La carta que representa a un mazo en el VS: la tropa más rara y más cara
function campeon(mazo) {
  const ok = (mazo || []).filter((id) => CARTAS[id]);
  const tropas = ok.filter((id) => CARTAS[id].tipo !== 'hechizo');
  const lista = tropas.length ? tropas : ok;
  return lista.slice().sort((a, b) => (RANGO_RAREZA_VS[CARTAS[b].rareza] - RANGO_RAREZA_VS[CARTAS[a].rareza]) || (CARTAS[b].costo - CARTAS[a].costo))[0] || 'escudero';
}

// Arma la pantalla VS. Arranca buscando (radar con cartas que pasan) y listo() la hace chocar.
function armarVS({ nombre, trofeos, mazoRival, miMazo = perfil.mazo, buscar = 'Buscando rival', juntos = false, texto = 'VS' }) {
  const cap = $('buscando');
  cap.classList.remove('listo', 'sale');
  cap.classList.toggle('juntos', juntos);
  mostrar('buscando');
  $('vsBuscarTxt').innerHTML = `${buscar}<span>.</span><span>.</span><span>.</span>`;
  $('vsTexto').textContent = texto;
  $('vsRival').textContent = nombre;
  $('vsRivalTrofeos').textContent = trofeos;
  $('vsYoNombre').textContent = perfil.nombre || 'Vos';
  $('vsYoTrofeos').textContent = perfil.trofeos;
  const a = arenaActual();
  $('vsArena').textContent = `Arena ${a.id + 1} · ${a.nombre}`;
  $('vsConsejo').innerHTML = '💡 ' + CONSEJOS[(Math.random() * CONSEJOS.length) | 0];
  if (vsFx) vsFx.parar();
  vsFx = escenaVS($('vsChispas'));
  // la ruleta del radar pasa cartas al azar hasta que aparece el rival
  const img = $('vsRuleta');
  const pool = IDS.filter((id) => CARTAS[id].arena <= a.id);
  clearInterval(vsRuletaT);
  const girar = () => {
    img.src = imgCarta(pool[(Math.random() * pool.length) | 0]);
    img.classList.remove('salta'); void img.offsetWidth; img.classList.add('salta');
    sonido.play('carta');
  };
  girar();
  vsRuletaT = setInterval(girar, 130);
  const miCampeon = campeon(miMazo), suCampeon = campeon(mazoRival);
  return {
    texto(t) { $('vsConsejo').textContent = t; },
    listo() {
      clearInterval(vsRuletaT);
      if (pantalla !== 'buscando') return;
      cap.classList.add('listo');
      animarRetrato($('vsHeroe1'), suCampeon, CARTAS[suCampeon].rareza, juntos ? 0 : 1);
      animarRetrato($('vsHeroe0'), miCampeon, CARTAS[miCampeon].rareza, 0);
      sonido.play('vs-entra');
      setTimeout(() => {
        if (pantalla !== 'buscando' || !vsFx) return;
        const r = $('buscando').getBoundingClientRect();
        vsFx.estela(0, r.height * 0.25, juntos ? '#7fe07a' : '#ff8a8a', 1);
        vsFx.estela(r.width, r.height * 0.75, '#8fc0ff', -1);
      }, 260);
      setTimeout(() => {
        if (pantalla !== 'buscando' || !vsFx) return;
        const r = $('buscando').getBoundingClientRect();
        vsFx.choque(r.width / 2, r.height / 2);
        sonido.play('vs-choque');
      }, 450);
    },
  };
}

// Después de empezar la batalla: los carteles se abren (arriba y abajo) y dejan ver la arena
function salirVS() {
  clearInterval(vsRuletaT);
  const cap = $('buscando');
  cap.classList.remove('oculto');
  void cap.offsetWidth; // sin esto no hay transición: venía de estar oculta
  cap.classList.add('sale');
  sonido.play('woosh');
  setTimeout(() => {
    cap.classList.remove('sale', 'listo');
    if (pantalla !== 'buscando') cap.classList.add('oculto');
  }, 560);
}

function buscarRival() {
  if (pantalla !== 'lobby') return; // un doble toque no arma dos partidas
  sonido.play('boton');
  modo = 'ia';
  rival = armarRival();
  const vs = armarVS({ nombre: rival.nombre, trofeos: rival.trofeos, mazoRival: rival.mazo });
  setTimeout(() => vs.listo(), 1250);
  setTimeout(() => {
    if (pantalla !== 'buscando' || modo !== 'ia') return;
    empezarBatalla();
    salirVS();
  }, 3600);
}

function medirBatalla() {
  const sa = seguridad();
  const panelH = $('panel').offsetHeight || 170;
  R.medir(paletaBatalla, sa.arriba + 6, panelH);
  const L = R.L;
  document.querySelector('.coronas-lado').style.top = (L.oy + MEDIO * L.T) + 'px';
  $('toast').style.bottom = panelH + 14 + 'px';
  $('modsYo').style.bottom = panelH + 16 + 'px';
  $('tutorial').style.bottom = panelH + 14 + 'px';
  $('btnEmote').style.bottom = panelH + 12 + 'px';
  $('elixirAmigo').style.bottom = panelH + 14 + 'px';
  $('btnTormenta').style.bottom = panelH + 50 + 'px';
  $('mando').style.bottom = panelH + 12 + 'px';
  $('fuerza').style.bottom = panelH + 116 + 'px';
  $('emotes').style.bottom = panelH + 64 + 'px';
}

function empezarBatalla(cfg = null) {
  if (!cfg || cfg.solo) modo = 'ia';
  defensa = !!(cfg && cfg.modo === 'defensa');
  comandante = !!(cfg && cfg.modo === 'comandante');
  caos = !!(cfg && cfg.modo === 'caos');
  zombiTeam = cfg && cfg.modo === 'zombi' ? (cfg.zombi | 0) : -1;
  practicaZombi = zombiTeam >= 0 && modo === 'ia';
  mandoSel = null; mandoToque = null; mandoAyuda = 0;
  soloDesde = false;
  caidaDesde = 0; esperandoRed = false; textoLag = '';
  paletaBatalla = (cfg && cfg.paleta) || paletaElegida();
  vista = null; rivalIA = null; iaDemo = null;
  statsInv = { jugadas: 0, elixirGastado: 0 };
  R.conVolumen = graficos() !== 'ligera';
  if (modo === 'invitado') {
    vista = new Vista({ mazos: cfg.mazos, niveles: cfg.mazos.map(nivelesAmistosos), defensa, caos });
    B = vista.b;
  } else if (modo === 'anfitrion') {
    const opts = { mazos: cfg.mazos, niveles: cfg.mazos.map(nivelesAmistosos), semilla: cfg.semilla };
    B = defensa ? new Defensa({ ...opts, jugadores: 2 }) : caos ? new BatallaCaos(opts) : new Batalla(opts);
    fotoK = 0; pasosRed = 0; salidaEventos = [];
  } else if (defensa) {
    B = new Defensa({ mazos: [perfil.mazo], niveles: [nivelesDefensa()], jugadores: 1 });
    rival = { nombre: 'Oleadas', trofeos: 0 };
    iaDemo = new URLSearchParams(location.search).has('demo') ? new IA(B, 0, { habilidad: 0.8, semilla: 5 }) : null;
  } else if (practicaZombi) {
    const mazos = [zombiTeam === 0 ? perfil.mazoZombi : perfil.mazo, rival.mazo];
    B = new Batalla({ mazos, niveles: mazos.map(nivelesAmistosos) });
    rivalIA = new IA(B, 1, { habilidad: 0.7, semilla: (Math.random() * 1e9) | 0 });
  } else {
    const op = { mazos: [perfil.mazo, rival.mazo], niveles: [nivelesMazo(), rival.niveles] };
    B = caos ? new BatallaCaos({ ...op, auto: [new URLSearchParams(location.search).has('demo'), true] }) : new Batalla(op);
    if (comandante) B.mando[0] = true;
    rivalIA = new IA(B, 1, { habilidad: rival.habilidad, semilla: (Math.random() * 1e9) | 0 });
    iaDemo = new URLSearchParams(location.search).has('demo') ? new IA(B, 0, { habilidad: 0.8, semilla: 5 }) : null;
  }
  const online = modo !== 'ia';
  for (const id of ['senal', 'btnEmote']) $(id).classList.toggle('oculto', !online);
  $('batalla').classList.toggle('defensa', defensa);
  $('elixirAmigo').classList.toggle('oculto', !(defensa && online));
  $('btnTormenta').classList.toggle('oculto', !defensa);
  $('batalla').classList.toggle('comandante', comandante);
  cerrarCaos();
  $('mando').classList.toggle('oculto', !comandante);
  $('fuerza').classList.add('oculto');
  tormentaArmada = false; tormentaEnviada = 0;
  if (defensa && online && amigo) $('eaNombre').textContent = amigo.nombre;
  $('emotes').classList.add('oculto');
  $('lag').classList.add('oculto');
  $('globos').innerHTML = '';
  R.reiniciar();
  $('nombreRival').textContent = rival.nombre;
  $('trofeosRival').textContent = rival.trofeos;
  for (const t of [0, 1]) for (const i of document.querySelectorAll(`#coronas${t} i`)) i.classList.remove('si');
  $('reloj').parentElement.className = 'reloj';
  $('relojEtiqueta').textContent = 'Tiempo restante';
  $('multi').classList.add('oculto');
  $('cuenta').className = 'cuenta';
  manoActual = [];
  elegida = null; preview = null; drag = null;
  pausado = false; finEn = 0; ultimaCuenta = 99;
  introHasta = 0; elixirEntero = -1; torreCayo = null; usadas = {};
  frenoHasta = 0; ultimoFreno = 0; lentoHasta = 0; racha = nuevaRacha();
  R.numeros = numerosActivos();
  $('anuncio').className = 'anuncio';
  $('panel').querySelector('.elixir').classList.remove('lleno');
  mostrar('batalla');
  armarMano();
  medirBatalla();
  $('tutorial').textContent = comandante ? 'Tirá una tropa y tocá adónde querés que vaya' : 'Arrastrá una carta a tu lado de la arena';
  $('tutorial').classList.toggle('oculto', comandante ? false : !perfil.tutorial || online || defensa);
  acumulado = 0;
  ultimo = performance.now();
  if (defensa) aviso(`¡A DEFENDER!<small>${online ? 'Cada uno con su elixir · ' : ''}Aguanten ${OLA_FINAL} oleadas y ganan</small>`);
  else if (modo === 'ia') { introHasta = performance.now() + 2350; cuentaIntro = 0; }
  else aviso(zombiTeam >= 0 ? (zombiTeam === 0 ? '🧟 ¡A COMER CEREBROS!' : '🧟 ¡LLEGAN LOS ZOMBIS!') : '¡A PELEAR!');
  sonido.iniciarMusica();
  sonido.lluvia(paletaBatalla === 'villa');
  R.amb.alTrueno = () => sonido.play('trueno');
  const id = ++bucleId;
  requestAnimationFrame((t) => bucle(t, id));
}

function armarMano() {
  const j = B.jug[0];
  const cont = $('mano');
  if (cont.children.length !== 4) {
    cont.innerHTML = '';
    for (let i = 0; i < 4; i++) { const d = document.createElement('div'); d.className = 'hueco'; cont.appendChild(d); }
  }
  for (let i = 0; i < 4; i++) {
    if (manoActual[i] === j.mano[i]) continue;
    const el = crearCarta(j.mano[i], { clase: manoActual.length ? 'entra' : '' });
    if (caos) ponerMods(el, j.mano[i]);
    el.dataset.slot = i;
    cont.replaceChild(el, cont.children[i]);
  }
  manoActual = [...j.mano];
  const sig = j.cola[0];
  if (cartaHUDSig !== sig) {
    const s = $('siguiente');
    s.className = `carta mini r-${marco(sig)}`;
    s.innerHTML = `<img class="arte" src="${imgCarta(sig)}" alt=""><div class="costo">${ico('elixir')}<b>${B.costoDe(0, sig)}</b></div>`;
    if (caos) ponerMods(s, sig);
    cartaHUDSig = sig;
  }
  if (elegida !== null) for (const el of cont.children) el.classList.toggle('elegida', +el.dataset.slot === elegida);
}

function formatoTiempo(seg) {
  const s = Math.max(0, Math.ceil(seg));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function hud() {
  const j = B.jug[0];
  $('elixirRelleno').style.width = (j.elixir / 10) * 100 + '%';
  const ent = Math.floor(j.elixir);
  if (ent !== elixirEntero) {
    // la gota salta cada vez que se suma un punto entero; llena, la barra brilla
    if (ent > elixirEntero && elixirEntero >= 0) { const g = $('elixirNum').parentElement; g.classList.remove('sube'); void g.offsetWidth; g.classList.add('sube'); }
    elixirEntero = ent;
    $('elixirNum').textContent = ent;
    $('panel').querySelector('.elixir').classList.toggle('lleno', ent >= 10);
  }
  if (manoActual.join() !== j.mano.join()) armarMano();
  const hijos = $('mano').children;
  for (let i = 0; i < 4; i++) {
    const el = hijos[i];
    if (!el) continue;
    const cara = B.costoDe(0, j.mano[i]) > j.elixir;
    if (!cara && el.classList.contains('cara')) { el.classList.remove('lista'); void el.offsetWidth; el.classList.add('lista'); }
    el.classList.toggle('cara', cara);
    el.classList.toggle('espera', defensa && B.faseOla === 'pausa' && B.fase !== 'fin');
    el.classList.toggle('pendiente', !!vista && (!vista.ultima || vista.slotsPendientes.has(i)));
  }
  if (modo !== 'ia') hudRed();
  if (caos) hudCaos();
  if (defensa) { hudDefensa(); return; }
  $('reloj').textContent = formatoTiempo(B.restante);
  const rel = $('reloj').parentElement;
  rel.classList.toggle('urgente', B.restante <= 30 && B.fase !== 'fin');
  const m = B.multElixir;
  const multi = $('multi');
  if (m > 1 && B.fase !== 'fin') { multi.classList.remove('oculto'); multi.textContent = 'x' + m; } else multi.classList.add('oculto');
  if (B.fase !== 'fin' && B.restante <= 10) {
    const c = Math.ceil(B.restante);
    if (c !== ultimaCuenta && c > 0) {
      ultimaCuenta = c;
      const el = $('cuenta');
      el.textContent = c;
      el.className = 'cuenta';
      void el.offsetWidth;
      el.className = 'cuenta ver';
      sonido.play('tic');
    }
  }
}

// La parte de arriba de la pantalla en la Defensa: oleada, récord, enemigos o cuenta para la próxima
function hudDefensa() {
  const duo = modo !== 'ia' || soloDesde;
  $('nombreRival').textContent = `Oleada ${Math.min(OLA_FINAL, Math.max(1, B.oleada + (B.faseOla === 'pausa' ? 1 : 0)))}/${OLA_FINAL}`;
  $('trofeosRival').textContent = `Récord ${perfil.defensa[duo ? 'duo' : 'solo']}`;
  const rel = $('reloj').parentElement;
  if (B.fase === 'fin') {
    rel.classList.remove('urgente');
  } else if (B.faseOla === 'pausa') {
    $('relojEtiqueta').textContent = B.oleada ? 'Próxima oleada' : 'Primera oleada';
    $('reloj').textContent = formatoTiempo(B.pausa);
    rel.classList.remove('urgente');
    const c = Math.ceil(B.pausa);
    if (c <= 3 && c > 0 && c !== ultimaCuenta) {
      ultimaCuenta = c;
      const el = $('cuenta');
      el.textContent = c;
      el.className = 'cuenta';
      void el.offsetWidth;
      el.className = 'cuenta ver';
      sonido.play('tic');
    }
  } else {
    ultimaCuenta = 99;
    $('relojEtiqueta').textContent = B.jefeVivo ? '¡Jefe en la arena!' : 'Enemigos';
    $('reloj').textContent = B.enemigos;
    rel.classList.toggle('urgente', B.jefeVivo);
  }
  const m = B.multElixir;
  const multi = $('multi');
  if (m > 1 && B.fase !== 'fin') { multi.classList.remove('oculto'); multi.textContent = 'x' + m; } else multi.classList.add('oculto');
  hudTormenta();
  if (modo !== 'ia') {
    const otro = B.jug[1].elixir;
    $('eaRelleno').style.width = (otro / 10) * 100 + '%';
    $('eaNum').textContent = Math.floor(otro);
  }
}

// La Tormenta: el botón se va llenando con los enemigos derrotados
function cargaTormenta() {
  if (!B || !B.carga) return 0;
  if (vista) return tormentaEnviada && performance.now() - tormentaEnviada < 2500 ? 0 : B.carga[0];
  return B.carga[miJugador()];
}

function hudTormenta() {
  const bt = $('btnTormenta');
  const c = cargaTormenta();
  const lista = c >= 1 && B.fase !== 'fin';
  if (!lista && tormentaArmada) tormentaArmada = false;
  bt.style.setProperty('--carga', Math.min(1, c).toFixed(3));
  bt.classList.toggle('lista', lista && !tormentaArmada);
  bt.classList.toggle('armada', tormentaArmada);
  bt.classList.toggle('apagada', B.faseOla === 'pausa' && !lista);
  const txt = tormentaArmada ? '¡Tocá!' : lista ? '¡Lista!' : Math.floor(c * 100) + '%';
  if ($('btTexto').textContent !== txt) $('btTexto').textContent = txt;
  const f = Math.round((B.fuerza || 0) * 100);
  const fz = $('fuerza');
  fz.classList.toggle('oculto', !f || B.fase === 'fin');
  if (f && $('fuerzaNum').textContent !== `+${f}%`) $('fuerzaNum').textContent = `+${f}%`;
}

function tocarTormenta() {
  if (pantalla !== 'batalla' || !B || !defensa || B.fase === 'fin' || pausado) return;
  if (B.faseOla === 'pausa') { toast('Esperá a que salga la oleada'); sonido.play('error'); return; }
  const c = cargaTormenta();
  if (c < 1) { toast(`La Tormenta se carga derrotando enemigos (${Math.floor(c * 100)}%)`); sonido.play('error'); return; }
  sonido.play('boton');
  tormentaArmada = !tormentaArmada;
  if (tormentaArmada) {
    elegida = null;
    for (const el of $('mano').children) el.classList.remove('elegida');
    toast('Tocá la arena donde querés que caiga la Tormenta');
  }
}

function lanzarTormenta(cx, cy) {
  tormentaArmada = false;
  const [x, y] = R.aArena(cx, cy);
  if (x < 0 || x > W || y < 0 || y > H) return;
  if (modo === 'invitado') {
    if (!sala || !sala.conectada || vista.pausa) { toast('Esperá: se está recuperando la conexión'); sonido.play('error'); return; }
    sala.enviar({ t: 'tor', x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 });
    tormentaEnviada = performance.now();
    R.fx.anillo(x, y, 3.5, 'rgba(255,250,160,', 0.4, 0.1);
    return;
  }
  if (modo === 'anfitrion' && esperandoRed) { toast('Esperá: se está recuperando la conexión'); sonido.play('error'); return; }
  const r = B.tormenta(miJugador(), x, y);
  if (r === 'espera') { toast('Esperá a que salga la oleada'); sonido.play('error'); }
}

// mi número de jugador: en la Defensa online el anfitrión es el 0 y el invitado el 1
const miJugador = () => (modo === 'invitado' ? 1 : 0);

// La corona sale de la torre que cayó, salta y vuela al marcador del costado
function coronaVuela(team, total, torre) {
  const is = document.querySelectorAll(`#coronas${team} i`);
  const llenar = () => { for (let i = 0; i < total && i < 3; i++) is[i].classList.add('si'); };
  const destino = is[Math.min(3, total) - 1];
  if (!torre || !destino || !R.L) { llenar(); return; }
  const cont = $('globos');
  const rc = $('batalla').getBoundingClientRect(), rd = destino.getBoundingClientRect();
  const x0 = R.X(torre.x), y0 = R.Y(torre.y) - 20;
  const el = document.createElement('div');
  el.className = `corona-vuela t${team}`;
  el.innerHTML = ICONOS.corona;
  el.style.left = x0 + 'px';
  el.style.top = y0 + 'px';
  el.style.setProperty('--dx', (rd.left + rd.width / 2 - rc.left - x0) + 'px');
  el.style.setProperty('--dy', (rd.top + rd.height / 2 - rc.top - y0) + 'px');
  cont.appendChild(el);
  setTimeout(() => {
    el.remove();
    llenar();
    destino.parentElement.classList.remove('festeja'); void destino.offsetWidth; destino.parentElement.classList.add('festeja');
    sonido.play('golpe-corona');
  }, 1150);
}

// ---------------------------------------------------------------- anuncios y cámara lenta

// Cartel grande de racha, con voz de locutor (si está activada)
function anunciar(txt, chico = '', voz = '') {
  const el = $('anuncio');
  el.innerHTML = txt + (chico ? `<small>${chico}</small>` : '');
  el.className = 'anuncio';
  void el.offsetWidth;
  el.className = 'anuncio ver';
  sonido.play('anuncio');
  vibrar('fuerte');
  if (voz && locutorActivo()) setTimeout(() => sonido.decir(voz, { pitch: 1.05, rate: 1.12, prio: 4 }), 120);
}

function anotarCorona(e) {
  const r = racha;
  r.coronas[e.team] = e.total;
  if (r.coronas[1] > r.coronas[0]) r.estuvoAbajo = true;
  if (e.total >= 3) return;
  if (e.team === 1) { aviso('¡PERDISTE UNA TORRE!', 'naranja'); return; }
  const ahora = performance.now();
  if (ahora - r.ultimaTorre < 12000) anunciar('¡DOBLE DERRIBO!', 'Dos torres seguidas', '¡Doble derribo!');
  else if (e.total === 1 && r.coronas[1] === 0) aviso('¡PRIMERA TORRE!<small>Vas ganando 1 a 0</small>');
  else aviso('¡TORRE DESTRUIDA!');
  r.ultimaTorre = ahora;
}

// Muchas tropas enemigas caídas de golpe: ¡barrida!
function anotarBarrida() {
  const r = racha;
  if (!r || B.fase === 'fin') return;
  const ahora = performance.now();
  r.muertes.push(ahora);
  while (r.muertes.length && ahora - r.muertes[0] > 900) r.muertes.shift();
  const n = r.muertes.length, min = defensa ? 6 : 4;
  if (n < min) return;
  if (ahora < r.barridaHasta) {
    // la misma barrida sigue sumando: solo se actualiza el número
    if (n > r.barrida) { r.barrida = n; const s = $('anuncio').querySelector('small'); if (s) s.textContent = `${n} tropas de un saque`; }
    r.barridaHasta = ahora + 1200;
    return;
  }
  r.barrida = n; r.barridaHasta = ahora + 1200;
  anunciar('¡BARRIDA!', `${n} tropas de un saque`, '¡Barrida!');
}

// Cuando cae el rey, la cámara se acerca y todo va en cámara lenta un momento
function camaraLentaFinal(e) {
  const t = R.ultimaTorre;
  const ahora = performance.now();
  if (t && t.torre === 'rey') {
    lentoHasta = ahora + 1500;
    R.enfocar(t.x, t.y, 1.3, 1.05, 0.12);
  }
  vibrar(e.ganador === 0 ? 'victoria' : e.ganador === 1 ? 'derrota' : 'golpe');
}

function velocidadDibujo(ahora) {
  if (ahora < frenoHasta) return 0.06;
  if (ahora < lentoHasta) return 0.3;
  return 1;
}

function numerosActivos() { return localStorage.getItem('fortines-numeros') !== 'no'; }

function procesarEventos() {
  if (modo === 'anfitrion') for (const e of B.eventos) salidaEventos.push(defensa ? e : espejarEvento(e));
  for (const e of B.eventos) {
    R.evento(e, B);
    sonido.evento(e);
    if (e.tipo === 'muerte' && e.team === 1 && e.clase === 'tropa') anotarBarrida();
    if (e.tipo === 'fin') camaraLentaFinal(e);
    if (defensa && eventoDefensa(e)) continue;
    switch (e.tipo) {
      case 'torreCae': torreCayo = e; break;
      case 'jugar': if (e.team === 0 && (!defensa || e.p === miJugador())) usadas[e.carta] = (usadas[e.carta] || 0) + 1; break;
      case 'corona': {
        coronaVuela(e.team, e.total, torreCayo);
        torreCayo = null;
        vibrar(e.team === 0 ? 'torre' : 'fuerte');
        anotarCorona(e);
        break;
      }
      case 'doble': aviso('¡ELIXIR x2!<small>Último minuto</small>', 'morado'); sonido.acelerarMusica(); break;
      case 'extra':
        aviso('¡MUERTE SÚBITA!<small>La próxima torre gana · Elixir x3</small>', 'naranja');
        $('relojEtiqueta').textContent = 'Muerte súbita';
        $('reloj').parentElement.classList.add('extra');
        ultimaCuenta = 99;
        break;
      case 'caosOferta': case 'caosListo': case 'caosElegido': case 'caosSigue': salidaCaos = true; break;
      case 'fin': finalizar(); break;
    }
  }
  B.eventos.length = 0;
}

// Cada partida tiene su propio bucle: si por algo arrancara otra, el bucle viejo se corta solo.
let bucleId = 0;
// Si el teléfono no llega a dibujar fluido, se apaga el sombreado de las tropas (es lo más caro)
const fluidez = { cuadros: 0, lentos: 0 };
function vigilarFluidez(dtReal) {
  if (!R.conVolumen || graficos() === 'alta') return;
  fluidez.cuadros++;
  if (dtReal > 0.022) fluidez.lentos++;
  if (fluidez.cuadros >= 150) {
    if (fluidez.lentos > 60) {
      // primero se baja la definición (si está por arriba de la común); si no alcanza, el sombreado
      if (R.L.dpr > 2) { anotarTope(R.L.dpr - 0.5); medirBatalla(); } else R.conVolumen = false;
    }
    fluidez.cuadros = 0; fluidez.lentos = 0;
  }
}

// 3, 2, 1 y ¡A PELEAR!: mientras tanto la arena se ve pero nadie juega
function cuentaInicial(ahora) {
  const resta = introHasta - ahora;
  if (resta <= 0) {
    introHasta = 0;
    $('cuenta').className = 'cuenta';
    aviso('¡A PELEAR!', 'pelear');
    sonido.play('pelear');
    vibrar('fuerte');
    return;
  }
  const c = Math.ceil(resta / 600);
  if (c <= 3 && c !== cuentaIntro) {
    cuentaIntro = c;
    const el = $('cuenta');
    el.textContent = c;
    el.className = 'cuenta';
    void el.offsetWidth;
    el.className = 'cuenta ver inicio';
    sonido.play('cuenta');
    vibrar('toque');
  }
}

function bucle(ahora, id) {
  if (pantalla !== 'batalla' || id !== bucleId) return;
  requestAnimationFrame((t) => bucle(t, id));
  const dtReal = (ahora - ultimo) / 1000;
  const dt = Math.min(0.05, Math.max(0, dtReal));
  ultimo = ahora;
  if (B.t > 2 && !pausado && !document.hidden) vigilarFluidez(dtReal);
  if (introHasta && pausado) introHasta += dtReal * 1000; // la cuenta espera mientras está en pausa
  if (modo === 'invitado') {
    // el invitado no simula: dibuja lo que manda el anfitrión
    const k = vista.actualizar(ahora);
    procesarEventos();
    if (R.tomarFreno()) vibrar('golpe');
    R.tick(dt * velocidadDibujo(ahora));
    R.dibujar(B, k, { preview, fantasmas: vista.fantasmas() });
    hud();
    vigilarConexion();
    if (finEn && ahora >= finEn) { finEn = 0; mostrarResultado(); }
    return;
  }
  if (modo === 'anfitrion' && esperandoRed) {
    // batalla frenada esperando al amigo: se le sigue mandando la foto para que vea que está en pausa
    acumulado = 0;
    if (++pasosRed % 8 === 0) enviarFoto();
  } else if (!pausado) {
    if (introHasta) cuentaInicial(ahora);
    // golpe fuerte: la batalla se frena un instante (solo sin red: con un amigo el anfitrión no puede frenar)
    const freno = R.tomarFreno();
    if (freno && ahora - ultimoFreno > 280) {
      ultimoFreno = ahora;
      vibrar('golpe');
      if (modo === 'ia') frenoHasta = ahora + freno;
    }
    if (!introHasta && ahora >= frenoHasta) acumulado += dt;
    let n = 0;
    while (acumulado >= PASO && n < 5) {
      if (rivalIA) rivalIA.paso(PASO);
      if (iaDemo) iaDemo.paso(PASO);
      B.paso(PASO);
      procesarEventos();
      if (modo === 'anfitrion' && ++pasosRed % PASOS_POR_FOTO === 0) enviarFoto();
      acumulado -= PASO;
      n++;
    }
    if (n === 5) acumulado = 0;
    R.tick(dt * velocidadDibujo(ahora));
  }
  R.dibujar(B, Math.min(1, acumulado / PASO), { preview, mando: extraMando() });
  if (comandante) hudMando();
  hud();
  vigilarConexion();
  if (finEn && ahora >= finEn) { finEn = 0; mostrarResultado(); }
}

function eventoDefensa(e) {
  switch (e.tipo) {
    case 'olaInicio':
      if (e.jefe) aviso(`¡OLEADA ${e.n}!<small>¡Se viene un jefe!</small>`, 'naranja');
      else aviso(`¡OLEADA ${e.n}!<small>${e.enemigos} enemigos</small>`, 'morado');
      sonido.play('cuerno');
      if (e.n === OLA_FINAL) setTimeout(() => aviso('¡OLEADA FINAL!<small>Aguanten esta y ganan</small>', 'naranja'), 1700);
      else {
        const m = CURVA.elixir.find(([desde]) => desde === e.n);
        if (m) setTimeout(() => toast(`¡Ahora el elixir carga x${m[1]}!`), 1600);
      }
      return true;
    case 'olaFin': {
      const extra = e.fuerza ? `Tus cartas: +${e.fuerza}% de fuerza` : e.cura ? 'Las torres se curan' : 'Las tropas vuelven al fuerte';
      aviso(`¡OLEADA ${e.n} SUPERADA!<small>${extra}</small>`);
      sonido.play(e.cura || e.fuerza ? 'mejora' : 'corona');
      for (const t of B.ents) if (t.clase === 'torre' && t.viva && (e.cura || t.hp < t.hpMax)) R.fx.texto(t.x, t.y, 3, '+vida', '#8dff8a', e.cura ? 1.2 : 0.9, e.cura ? 0.7 : 0.5);
      return true;
    }
    case 'devuelto':
      if (e.p === miJugador()) R.fx.texto(9, 26.4, 2.4, `+${e.cant} elixir`, '#f6b6ff', 1.3, 0.6);
      return true;
    case 'tormenta':
      R.fx.texto(e.x, e.y, 3, '¡TORMENTA!', '#fff27a', 1.2, 0.85);
      if (amigo && modo !== 'ia' && e.p !== miJugador()) R.fx.texto(e.x, e.y, 1.6, amigo.nombre, '#bfe3ff', 1.3, 0.5);
      return true;
    case 'jugar':
      // las cartas del compañero llevan su nombre, para saber quién tiró qué
      if (amigo && modo !== 'ia' && e.p !== miJugador()) R.fx.texto(e.x, e.y, 1.6, amigo.nombre, '#bfe3ff', 1.3, 0.5);
      return true;
    case 'corona':
      vibrar('fuerte');
      if (e.total < 3) aviso('¡CAYÓ UNA TORRE!<small>Defiendan al rey</small>', 'naranja');
      return true;
    case 'fin': finalizar(); return true;
  }
  return false;
}

function finalizar() {
  cancelarArrastre();
  elegida = null;
  sonido.pararMusica();
  const g = B.ganador;
  $('emotes').classList.add('oculto');
  $('lag').classList.add('oculto');
  tormentaArmada = false;
  if (defensa) {
    const n = B.superadas;
    if (B.ganador === 0 && B.motivo === 'victoria') {
      setTimeout(() => {
        sonido.play('victoria');
        aviso(`¡VICTORIA!<small>¡Superaron las ${OLA_FINAL} oleadas!</small>`);
      }, 600);
      finEn = performance.now() + 3600;
      return;
    }
    setTimeout(() => {
      sonido.play('derrota');
      aviso((B.motivo === 'desconexion' ? 'SE CORTÓ' : B.motivo === 'rendicion' ? 'FIN DE LA DEFENSA' : '¡CAYÓ EL REY!') + `<small>${n === 1 ? 'Superaron 1 oleada' : `Superaron ${n} oleadas`}</small>`, 'naranja');
    }, 600);
    finEn = performance.now() + 3000;
    return;
  }
  const extra = textoMotivo(B.motivo, g);
  const lento = lentoHasta > performance.now();
  setTimeout(() => {
    sonido.play(g === 0 ? 'victoria' : g === 1 ? 'derrota' : 'empate');
    aviso((g === 0 ? '¡VICTORIA!' : g === 1 ? 'DERROTA' : 'EMPATE') + (extra ? `<small>${extra}</small>` : ''), g === 1 ? 'naranja' : '');
  }, lento ? 900 : 600);
  if (g === 0 && racha && B.motivo !== 'rendicion' && B.motivo !== 'desconexion') {
    if (racha.estuvoAbajo) setTimeout(() => anunciar('¡REMONTADA!', 'Ibas perdiendo y lo diste vuelta', '¡Qué remontada!'), 1700);
    else if (racha.coronas[0] >= 3) setTimeout(() => anunciar('¡TRES CORONAS!', 'Victoria perfecta', '¡Tres coronas!'), 1700);
  }
  finEn = performance.now() + (lento ? 3600 : 3000);
}

// Misiones y totales al terminar una partida; devuelve las misiones que se cumplieron recién
function anotarFin(cosas) {
  const antes = misionesHoy().lista.map((m) => m.prog >= m.meta);
  for (const [k, n] of Object.entries(cosas)) anotar(k, n);
  const s = modo === 'invitado' ? statsInv : B.stats?.[0];
  if (s) { anotar('carta', s.jugadas); anotar('elixir', s.elixirGastado); }
  const ms = misionesHoy().lista;
  const nuevas = ms.filter((m, i) => !antes[i] && m.prog >= m.meta);
  $('resMisiones').innerHTML = nuevas.map((m, i) => `<div class="res-mision" style="animation-delay:${1.1 + i * 0.2}s">📜 ¡Misión cumplida! <b>${textoMision(m)}</b></div>`).join('');
}

function confeti(si) {
  const c = $('confeti');
  $('resultado').classList.toggle('gano', !!si);
  $('resultado').classList.toggle('perdio', !si);
  if (!si) { c.innerHTML = ''; return; }
  const colores = ['#ffd23f', '#ff5a5f', '#3f92ff', '#7fe07a', '#f39bff', '#fff'];
  c.innerHTML = Array.from({ length: 46 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${colores[i % colores.length]};animation-delay:${(Math.random() * 1.4).toFixed(2)}s;animation-duration:${(2.4 + Math.random() * 1.8).toFixed(2)}s;--giro:${Math.round(Math.random() * 720 - 360)}deg;--x:${Math.round(Math.random() * 120 - 60)}px"></i>`).join('');
}

function textoMotivo(motivo, g) {
  if (motivo === 'desconexion') return 'Se cortó la conexión con tu amigo';
  if (motivo === 'rendicion') return g === 0 ? (modo === 'ia' ? 'Tu rival se rindió' : 'Tu amigo se rindió') : 'Te rendiste';
  return '';
}

// ---------------------------------------------------------------- resultado animado

function resLuego(ms, fn) { resTimers.push(setTimeout(() => { if (pantalla === 'resultado') fn(); }, ms)); }
function limpiarRes() { for (const t of resTimers) clearTimeout(t); resTimers = []; }

// Las coronas caen de a una: primero las del rival, después las tuyas con un golpe cada una.
// Devuelve en qué momento (ms) terminan de caer.
function coronasResultado(coronas) {
  for (const team of [1, 0]) {
    const cont = $(`resCoronas${team}`);
    cont.innerHTML = [0, 1, 2].map(() => `<i>${ICONOS.corona}</i>`).join('');
    const is = cont.children;
    for (let i = 0; i < Math.min(3, coronas[team]); i++) {
      resLuego(team === 1 ? 500 + i * 170 : 1000 + i * 340, () => {
        is[i].classList.add('si');
        if (team === 0) { sonido.play('golpe-corona'); sacudir($('resultado'), 'chica'); }
        else sonido.play('impacto');
      });
    }
  }
  return 1000 + Math.min(3, coronas[0]) * 340;
}

// Un número que sube contando (con tiquitos de sonido)
function contar(el, hasta, ms = 700) {
  const t0 = performance.now();
  const signo = (v) => (v > 0 ? '+' : '') + v;
  const paso = (t) => {
    if (!el.isConnected || pantalla !== 'resultado') { el.textContent = signo(hasta); return; }
    const k = Math.min(1, (t - t0) / ms);
    el.textContent = signo(Math.round(hasta * (1 - Math.pow(1 - k, 3))));
    if (k < 1) { sonido.play('contador'); requestAnimationFrame(paso); }
  };
  requestAnimationFrame(paso);
}

// Premios que entran de a uno; los números cuentan y el cofre cae rebotando
function premiosResultado(lista, desde) {
  $('resPremios').innerHTML = lista.map((p, i) => `<div class="premio ${p.clase || ''}" style="animation-delay:${((desde + i * 230) / 1000).toFixed(2)}s">${p.html}</div>`).join('');
  [...$('resPremios').children].forEach((el, i) => {
    const p = lista[i];
    resLuego(desde + i * 230, () => {
      if (p.cuenta != null) contar(el.querySelector('b'), p.cuenta);
      if (p.cofre) sonido.play('cofre-llega'); else sonido.play('carta-sale');
    });
  });
  return desde + lista.length * 230;
}

// Tus números de la partida y la carta que más tiraste
function statsResultado(s, desde, m = null) {
  const cont = $('resStats');
  const ids = Object.keys(usadas).filter((id) => CARTAS[id]);
  const top = ids.sort((a, b) => usadas[b] - usadas[a] || CARTAS[b].costo - CARTAS[a].costo)[0];
  const filas = [];
  if (m) {
    filas.push(['espadas', 'Bajaste con tus manos', m.bajas]);
    if (m.campeones) filas.push(['corona', 'Campeones que bajaste', m.campeones]);
    filas.push(['💀', 'Te bajaron', m.muertes]);
    filas.push(['🎯', 'Golpes críticos', m.criticos]);
    filas.push(['🔥', 'Mejor racha', m.rachaMax]);
  } else if (s) {
    filas.push(['cartas', 'Cartas tiradas', s.jugadas]);
    filas.push(['elixir', 'Elixir gastado', Math.round(s.elixirGastado)]);
    if (s.danoTorres != null) filas.push(['espadas', 'Daño a torres', Math.round(s.danoTorres)]);
  }
  if (!filas.length && !top) { cont.innerHTML = ''; cont.classList.add('oculto'); return; }
  cont.classList.remove('oculto');
  cont.style.animationDelay = (desde / 1000).toFixed(2) + 's';
  const e = m && m.estrella, id = e ? e.id : top;
  cont.innerHTML = (id ? `<div class="rs-carta"><div class="carta r-${marco(id)}"><img class="arte" src="${imgCarta(id)}" alt=""><span class="rs-veces">x${e ? e.n : usadas[id]}</span></div><small>${e ? 'Con la que<br>más bajaste' : 'La que más<br>tiraste'}</small></div>` : '') +
    `<div class="rs-filas${m ? ' muchas' : ''}">${filas.map(([ic, t, n], i) => `<div class="rs-fila" style="animation-delay:${((desde + 120 + i * 110) / 1000).toFixed(2)}s">${ICONOS[ic] ? ico(ic) : `<i class="rs-emo">${ic}</i>`}<span>${t}</span><b>${n}</b></div>`).join('')}</div>`;
}

// Primera persona: las medallas que ganaste y si batiste tu récord de bajas
function medallasResultado(m, desde) {
  const antes = +(localStorage.getItem('fortines-fps-record') || 0), record = m.bajas > antes && m.bajas >= 5;
  if (m.bajas > antes) localStorage.setItem('fortines-fps-record', m.bajas);
  const l = Object.entries(m.medallas).filter(([k]) => MEDALLAS[k]).sort((a, b) => b[1] - a[1]).slice(0, 7);
  $('resMisiones').innerHTML = l.length || record ? `<div class="res-medallas">${record ? `<span class="record" style="animation-delay:${(desde / 1000).toFixed(2)}s">🏆 ¡Récord! ${m.bajas} bajas</span>` : ''}${l.map(([k, n], i) => `<span style="animation-delay:${((desde + 120 + i * 90) / 1000).toFixed(2)}s">${MEDALLAS[k][0]} ${MEDALLAS[k][2]}${n > 1 ? `<b>x${n}</b>` : ''}</span>`).join('')}</div>` : '';
}

function mostrarResultado() {
  $('resultado').classList.toggle('defensa', defensa);
  if (defensa) { mostrarResultadoDefensa(); return; }
  if (modo !== 'ia') { mostrarResultadoAmistoso(); return; }
  if (comandante || practicaZombi || caos) { mostrarResultadoComandante(); return; }
  $('btnRevancha').classList.add('oculto');
  $('resEstado').textContent = '';
  $('btnAceptar').textContent = 'Aceptar';
  const g = B.ganador;
  const r = registrarResultado(g, B.coronas);
  if (perfil.tutorial) { perfil.tutorial = false; guardar(); }
  anotarFin({ partida: 1, victoria: g === 0 ? 1 : 0, corona: B.coronas[0], tres: g === 0 && B.coronas[0] === 3 ? 1 : 0 });
  anotarPartida({ modo: 'ia', g, rival: rival.nombre, cor: [B.coronas[0], B.coronas[1]], tro: r.trofeos });
  mostrar('resultado');
  confeti(g === 0);
  const t = $('resTitulo');
  t.textContent = g === 0 ? '¡GANASTE!' : g === 1 ? 'PERDISTE' : 'EMPATE';
  t.className = `res-titulo ${g === 1 ? 'perdiste' : g === -1 ? 'empate' : ''}`;
  $('resRival').textContent = rival.nombre;
  limpiarRes();
  let ms = coronasResultado(B.coronas) + 150;
  const prem = [];
  prem.push({ html: `${ico('trofeo')} <b>0</b>`, cuenta: r.trofeos, clase: r.trofeos < 0 ? 'menos' : '' });
  if (r.oro) prem.push({ html: `${ico('oro')} <b>0</b>`, cuenta: r.oro });
  if (r.cofre) prem.push({ html: `<img src="${imgCofre(r.cofre.tipo)}" alt=""> ${TIPOS_COFRE[r.cofre.tipo].nombre}`, cofre: true, clase: 'cofre' });
  else if (g === 0) prem.push({ html: 'Cofres llenos: abrí alguno para ganar más', clase: 'chico' });
  ms = premiosResultado(prem, ms);
  statsResultado(B.stats?.[0], ms + 100);
  $('btnAceptar').onclick = () => {
    $('btnAceptar').onclick = null;
    sonido.play('boton');
    volverAlLobby(r.arenaNueva && (() => {
      modal(`<h2>¡Arena nueva!</h2><canvas id="cvArenaNueva" width="360" height="250" style="width:100%;border-radius:14px;border:3px solid #1b1030"></canvas>
        <p>Llegaste a <b>${r.arenaNueva.nombre}</b>.</p>${r.cartasNuevas.length ? `<p>Cartas nuevas desbloqueadas:</p><div class="botonera">${r.cartasNuevas.map((id) => `<div class="carta r-${marco(id)}" style="width:80px"><img class="arte" src="${imgCarta(id)}" alt=""></div>`).join('')}</div><p>Ya las podés poner en tu mazo y te pueden salir en los cofres.</p>` : ''}
        <div class="botonera fija"><button class="btn-amarillo" data-cerrar>¡Vamos!</button></div>`);
      pintarMiniArena($('cvArenaNueva'), r.arenaNueva.paleta, true);
      sonido.play('mejora');
    }));
    limpiarRes();
  };
}

function pausar() {
  if (modo !== 'ia') { menuRendirse(); return; }
  const txtRendirse = defensa ? 'Abandonar' : 'Rendirse';
  if (pantalla !== 'batalla' || B.fase === 'fin' || pausado) return;
  pausado = true;
  cancelarArrastre();
  sonido.pararMusica();
  const { caja } = modal(`<h2>Pausa</h2><p>La batalla está detenida.</p>
    <div class="botonera"><button class="btn-amarillo" id="btnSeguir">Continuar</button></div>
    <div class="botonera"><button class="btn-rojo" id="btnRendirse">${txtRendirse}</button></div>`, { cerrable: false });
  caja.querySelector('#btnSeguir').onclick = () => {
    sonido.play('boton');
    cerrarModal();
    pausado = false;
    ultimo = performance.now();
    sonido.iniciarMusica(B.multElixir > 1 ? 150 : 128);
    sonido.lluvia(paletaBatalla === 'villa');
  };
  caja.querySelector('#btnRendirse').onclick = () => {
    cerrarModal();
    pausado = false;
    ultimo = performance.now();
    B.terminar(1, 'rendicion');
  };
}

// ---------------------------------------------------------------- tirar cartas

function intentar(slot, cx, cy) {
  const [ax, ay] = R.aArena(cx, cy);
  const [x, y] = B.ajustarCasilla(ax, ay);
  if (modo === 'invitado') return intentarInvitado(slot, x, y);
  if (modo === 'anfitrion' && esperandoRed) { toast('Esperá: se está recuperando la conexión'); sonido.play('error'); return false; }
  if (introHasta) { toast('¡Esperá que termine la cuenta!'); sonido.play('error'); return false; }
  const r = B.jugar(0, slot, x, y);
  if (r === 'ok') {
    vibrar('toque');
    elegida = null;
    // Comandante: las tropas que acabás de tirar quedan elegidas, así el próximo toque les dice adónde ir
    if (comandante && B.ultimoGrupo && B.tropasMando(0, new Set([B.ultimoGrupo])).length) mandoSel = new Set([B.ultimoGrupo]);
    if (perfil.tutorial && !comandante) $('tutorial').classList.add('oculto');
    armarMano();
    return true;
  }
  if (r === 'elixir') { toast('¡Te falta elixir!'); sonido.play('error'); }
  else if (r === 'zona') { toast('No podés tirarla ahí'); sonido.play('error'); }
  else if (r === 'lleno') { toast('Ya tenés demasiadas tropas en el campo'); sonido.play('error'); }
  else if (r === 'espera') { toast('Esperá a que salga la oleada'); sonido.play('error'); }
  return false;
}

// ---------------------------------------------------------------- modo Comandante

// La tropa tuya (que obedece) más cerca del dedo. Las que vuelan se dibujan más arriba: se las busca ahí.
function tropaCerca(ax, ay) {
  let mejor = null, md = Infinity;
  for (const u of B.ents) {
    if (!u.viva || !u.mando || u.team !== 0) continue;
    const d = Math.min(Math.hypot(u.x - ax, u.y - ay), u.aereo ? Math.hypot(u.x - ax, u.y - 1.3 - ay) : Infinity) - u.r;
    if (d < md) { md = d; mejor = u; }
  }
  return md < 0.9 ? mejor : null;
}

function elegidaMando(u) { return !!mandoSel && (mandoSel === 'todas' || mandoSel.has(u.grupo)); }

function tocarMando(e) {
  if (introHasta) return;
  const [ax, ay] = R.aArena(e.clientX, e.clientY);
  const u = tropaCerca(ax, ay);
  if (u) {
    // tocar una tropa la elige (con todo su grupo); tocar de nuevo una ya elegida la suelta
    const ya = mandoSel instanceof Set && mandoSel.size === 1 && mandoSel.has(u.grupo);
    mandoSel = new Set([u.grupo]);
    mandoToque = { pid: e.pointerId, x0: e.clientX, y0: e.clientY, cx: e.clientX, cy: e.clientY, moviendo: false, yaElegida: ya };
    if (!ya) { sonido.play('carta'); vibrar('toque'); }
    return;
  }
  if (mandoSel) { ordenarA(e.clientX, e.clientY); return; }
  if (B.tropasMando(0, 'todas').length && mandoAyuda++ < 3) toast('Tocá una de tus tropas para elegirla');
}

function ordenarA(cx, cy) {
  const [ax, ay] = R.aArena(cx, cy);
  if (ax < 0 || ax > W || ay < 0 || ay > H) return;
  const blanco = B.enemigoEn(0, ax, ay);
  const n = B.ordenar(0, mandoSel, ax, ay);
  if (!n) { mandoSel = null; return; }
  if (blanco) { R.fx.anillo(blanco.x, blanco.y, blanco.clase === 'torre' ? 2 : 1.1, 'rgba(255,90,70,', 0.5, 0.14); sonido.play('carta'); vibrar('golpe'); }
  else { R.fx.anillo(ax, ay, 0.9, 'rgba(150,255,120,', 0.5, 0.12); sonido.play('boton'); vibrar('toque'); }
  $('tutorial').classList.add('oculto');
}

// Lo que se dibuja del modo: tropas elegidas, rutas y la flecha que estás arrastrando
function extraMando() {
  if (!comandante) return null;
  let linea = null;
  if (mandoToque && mandoToque.moviendo && mandoSel) {
    let x0 = 0, y0 = 0, n = 0;
    for (const u of B.ents) if (u.viva && u.mando && u.team === 0 && elegidaMando(u)) { x0 += u.x; y0 += u.y; n++; }
    if (n) {
      const [x1, y1] = R.aArena(mandoToque.cx, mandoToque.cy);
      linea = { x0: x0 / n, y0: y0 / n, x1, y1 };
    }
  }
  return { sel: mandoSel, linea };
}

function hudMando() {
  // si se murieron todas las elegidas, no queda nada elegido
  if (mandoSel && !B.ents.some((u) => u.viva && u.mando && u.team === 0 && elegidaMando(u))) {
    mandoSel = mandoSel === 'todas' && mandoToque ? mandoSel : null;
  }
  $('btnTodas').classList.toggle('activo', mandoSel === 'todas');
  $('btnAlAtaque').classList.toggle('oculto', !mandoSel);
}

function menuComandante() {
  if (pantalla !== 'lobby') return;
  sonido.play('boton');
  const { caja } = modal(`<h2>🎯 Comandante</h2>
    <p class="def-nota">Modo experimental: no suma ni resta trofeos.</p>
    <p>Vos manejás a tus tropas. <b>Tocá una tropa tuya</b> para elegirla y después <b>tocá adónde querés que vaya</b> (o arrastrá desde la tropa hasta ahí).</p>
    <p>Pegan <b>solas</b> a todo lo que les quede a tiro, según su alcance: las de distancia desde lejos y las de cuerpo a cuerpo de cerca. Si tocás <b>un enemigo o una torre</b>, van derecho a atacarlo.</p>
    <p class="def-nota">Las que tirás quedan quietas donde caen y ya elegidas: tocá adónde van. Cada orden nueva las hace correr un segundo sin pelear (sirve para escapar). 👥 Todas las elige a todas y ⚔️ ¡Al ataque! las larga solas a la torre, como en una batalla común.</p>
    <div class="botonera"><button class="btn-amarillo" id="btnComJugar">¡A jugar!</button></div>`);
  caja.querySelector('#btnComJugar').onclick = () => { cerrarModal(); jugarComandante(); };
}

function jugarComandante() {
  if (pantalla !== 'lobby') return;
  sonido.play('boton');
  cerrarSala();
  modo = 'ia';
  rival = armarRival();
  const vs = armarVS({ nombre: rival.nombre, trofeos: rival.trofeos, mazoRival: rival.mazo, buscar: 'Preparando el campo' });
  setTimeout(() => vs.listo(), 1250);
  setTimeout(() => {
    if (pantalla !== 'buscando' || modo !== 'ia') return;
    empezarBatalla({ modo: 'comandante', solo: true, paleta: paletaElegida() });
    salirVS();
  }, 3600);
}

// ---------------------------------------------------------------- modo Primera persona

// nombre, qué tan bien juega el rival, cuánto más rápido junta elixir (manejar un personaje a mano es una ventaja grande)
const DIFICULTAD = {
  facil: ['Fácil', 0.3, 1, 'Para agarrarle la mano. El rival también maneja personajes, pero le erra bastante.'],
  normal: ['Normal', 0.6, 1.2, 'El rival juega bien, esquiva y junta elixir un 20% más rápido.'],
  dificil: ['Difícil', 0.92, 1.4, 'El rival no perdona: esquiva, te apunta a la cabeza y junta elixir un 40% más rápido.'],
};
function dificultadPrimera() { const d = localStorage.getItem('fortines-fps-dif'); return DIFICULTAD[d] ? d : 'facil'; }

const caosEnPrimera = () => localStorage.getItem('fortines-fps-caos') === 'si';
const SEG_CAOS = () => `<div class="segmentado seg-ancho fps-que" id="segQue"><button data-q="no" class="${caosEnPrimera() ? '' : 'si'}">⚔️ Duelo</button><button data-q="si" class="${caosEnPrimera() ? 'si' : ''}">🌪️ Con Modo Caos</button></div>
    <p class="def-nota" id="notaQue">${NOTA_CAOS()}</p>`;
const NOTA_CAOS = () => (caosEnPrimera() ? '5 veces se frena la batalla y elegís un potenciador para una de tus cartas. Hay 7 que solo salen acá.' : 'Tus cartas como son, sin potenciadores.');
function armarSegCaos(caja) {
  caja.querySelector('#segQue').onclick = (e) => {
    const b = e.target.closest('[data-q]');
    if (!b) return;
    sonido.play('boton');
    localStorage.setItem('fortines-fps-caos', b.dataset.q);
    for (const x of caja.querySelectorAll('#segQue button')) x.classList.toggle('si', x === b);
    caja.querySelector('#notaQue').textContent = NOTA_CAOS();
  };
}

function menuPrimera() {
  if (pantalla !== 'lobby') return;
  sonido.play('boton');
  const tactil = matchMedia('(pointer: coarse)').matches;
  const { caja } = modal(`<h2>Primera persona</h2>
    <p>Tirás una tropa y <b>pasás a ser ese personaje</b>: caminás, apuntás y peleás vos, en 3D.</p>
    ${SEG_CAOS()}
    <div class="segmentado seg-ancho" id="segDif">${Object.entries(DIFICULTAD).map(([k, [n]]) => `<button data-d="${k}" class="${k === dificultadPrimera() ? 'si' : ''}">${n}</button>`).join('')}</div>
    <p class="def-nota" id="notaDif">${DIFICULTAD[dificultadPrimera()][3]}</p>
    <ul class="reglas fps-reglas">${tactil ? `
      <li>🕹️ <b>Pulgar izquierdo:</b> caminás.</li>
      <li>👆 <b>Pulgar derecho:</b> mirás para todos lados.</li>
      <li>⚔️ <b>Mantené apretado</b> para pegar o disparar.</li>
      <li>⭐ <b>Especial:</b> cada personaje tiene el suyo. Cuando brilla, usalo.</li>
      <li>💨 <b>Esquivar:</b> un salto en el que no te hacen daño.</li>
      <li>🔄 <b>Cambiar:</b> vas a otra tropa tuya o a la torre.</li>
      <li>🃏 <b>Cartas:</b> tocá una y cae donde estás mirando.</li>` : `
      <li>🖱️ <b>Mouse:</b> tocá la pantalla para apuntar, clic para pegar.</li>
      <li>⌨️ <b>W A S D</b> caminar · <b>Espacio</b> esquivar · <b>E</b> cambiar de personaje.</li>
      <li>⭐ <b>F</b> o clic derecho: tu especial.</li>
      <li>🃏 <b>1 a 4</b> tirar carta donde estás mirando.</li>`}
      <li>🎯 Pegan más fuerte: los tiros <b>a la cabeza</b>, los golpes <b>por la espalda</b> y el <b>tercero seguido</b>.</li>
      <li>🧉 Pasá por arriba de las <b>cosas</b> que aparecen y saltá en las <b>camas elásticas</b>.</li>
      <li>👑 El rival también <b>se mete en un personaje</b>: bajalo y te llevás elixir.</li>
    </ul>
    <p class="def-nota">No suma ni resta trofeos. También podés jugar con el teléfono acostado.</p>
    <div class="botonera fija"><button class="btn-amarillo" id="btnPriJugar">Contra la compu</button><button class="btn-azul" id="btnPriAmigo">Con un amigo</button></div>`);
  caja.querySelector('#segDif').onclick = (e) => {
    const b = e.target.closest('[data-d]');
    if (!b) return;
    sonido.play('boton');
    localStorage.setItem('fortines-fps-dif', b.dataset.d);
    for (const x of caja.querySelectorAll('#segDif button')) x.classList.toggle('si', x === b);
    caja.querySelector('#notaDif').textContent = DIFICULTAD[b.dataset.d][3];
  };
  armarSegCaos(caja);
  caja.querySelector('#btnPriJugar').onclick = () => { cerrarModal(); jugarPrimera(); };
  caja.querySelector('#btnPriAmigo').onclick = () => { sonido.play('boton'); pedirNombre(menuPrimeraAmigo); };
}

function menuPrimeraAmigo() {
  const { caja } = modal(`<h2>👁️ Primera persona con un amigo</h2>
    <p>Uno contra uno en 3D: cada uno tira sus cartas, se mete en sus personajes y van a buscarse. Gana el que voltea más torres. Todas las cartas juegan a nivel ${NIVEL_AMISTOSO}.</p>
    ${SEG_CAOS()}
    ${PASOS_SALA}
    <div class="botonera fija"><button class="btn-amarillo" id="btnCrearSala">Crear sala</button><button class="btn-azul" id="btnTengoCodigo">Tengo un código</button></div>`);
  armarSegCaos(caja);
  caja.querySelector('#btnCrearSala').onclick = () => { tipoSala = caosEnPrimera() ? 'caos1p' : 'primera'; crearSala(); };
  caja.querySelector('#btnTengoCodigo').onclick = () => pedirCodigo();
}

function cerrarPrimera() { if (primera) { primera.soltar(); primera = null; } }

// La pantalla de elegir potenciadores es la misma que desde arriba: acá se la presto a la primera persona
const caosPrimera = () => (caos ? { hud: hudCaos, elegir: elegirCaos, poner: ponerMods, texto: textoChapa } : null);

// El 3D se baja recién al entrar a este modo: mientras tanto se ve la pantalla del VS
async function jugarPrimera({ rapido = false, conCaos = caosEnPrimera() } = {}) {
  if (pantalla !== 'lobby') return;
  sonido.play('boton');
  cerrarSala();
  cerrarPrimera(); cerrarCaos();
  modo = 'ia'; defensa = false; comandante = false; practicaZombi = false; zombiTeam = -1; vista = null; amigo = null; caos = conCaos; pausado = false;
  rival = armarRival();
  const vs = armarVS({ nombre: rival.nombre, trofeos: rival.trofeos, mazoRival: rival.mazo, buscar: caos ? 'Desatando el caos' : 'Armando el mundo' });
  const espera = (ms) => new Promise((r) => setTimeout(r, rapido ? 0 : ms));
  espera(1250).then(() => vs.listo());
  const turno = ++bucleId;
  const sigue = () => pantalla === 'buscando' && turno === bucleId;
  try {
    const [{ PrimeraPersona }] = await Promise.all([import('./fps.js'), espera(1900)]);
    if (!sigue()) return;
    paletaBatalla = paletaElegida();
    const dif = dificultadPrimera();
    B = new (caos ? BatallaCaos : Batalla)({ mazos: [perfil.mazo, rival.mazo], niveles: [nivelesMazo(), rival.niveles], auto: [false, true] }); // auto: en el Caos la compu elige sola
    B.jug[1].ritmo = DIFICULTAD[dif][2];
    const ia = new IA(B, 1, { habilidad: DIFICULTAD[dificultadPrimera()][1], semilla: (Math.random() * 1e9) | 0 });
    const cont = $('fps');
    cont.classList.remove('oculto'); // tiene que tener tamaño para medir; queda atrás del VS
    primera = new PrimeraPersona(cont, { B, ia, rival: new Rival1p(B, { nivel: dif }), nombreRival: rival.nombre.replace(/[<>&"]/g, ''), caos: caosPrimera(), paleta: paletaBatalla, liviano: graficos() === 'ligera', numeros: numerosActivos(), locutor: locutorActivo(), crearCarta, imgCarta, alTerminar: terminarPrimera });
    await Promise.all([primera.preparar(), espera(1700)]);
    if (!sigue()) { cerrarPrimera(); return; }
  } catch (e) {
    console.error(e);
    cerrarPrimera();
    $('fps').classList.add('oculto');
    if (turno === bucleId && pantalla === 'buscando') {
      mostrar('lobby'); irPagina('pagBatalla');
      modal('<h2>No se pudo abrir el 3D</h2><p>Este modo necesita una versión más nueva del navegador (en iPhone, iOS 15 o más) y conexión la primera vez. Probá de nuevo.</p><div class="botonera"><button class="btn-amarillo" data-cerrar>Bueno</button></div>');
    }
    return;
  }
  mostrar('fps');
  salirVS();
  primera.empezar();
  sonido.iniciarMusica();
  sonido.lluvia(paletaBatalla === 'villa');
}

function terminarPrimera(d) {
  if (pantalla !== 'fps') return;
  usadas = d.usadas; marcaPrimera = d.marca;
  if (modo === 'ia') mostrarResultadoComandante(true); else mostrarResultadoAmistoso(true);
  cerrarPrimera(); cerrarCaos();
}

// ---------------------------------------------------------------- modo Caos

let salidaCaos = false; // hay novedades del Caos para mandarle al amigo
let caosVisto = ''; // lo último que se pintó en la pantalla de elegir
let modsVistos = '';

const caosDe1p = () => localStorage.getItem('fortines-caos-1p') === 'si'; // el Caos, ¿desde arriba o en primera persona?

function menuCaos() {
  if (pantalla !== 'lobby') return;
  sonido.play('boton');
  const { caja } = modal(`<h2>🌪️ Modo Caos</h2>
    <p>Una batalla normal… hasta que se frena todo y te dan a elegir entre <b>dos potenciadores</b> al azar para una carta de tu mazo.</p>
    <ul class="reglas">
      <li>⏱️ Pasa <b>5 veces</b>: al empezar, dos en el medio, una cerca del final y otra en la muerte súbita.</li>
      <li>🎁 El potenciador le queda a esa carta <b>hasta que termina</b> la partida.</li>
      <li>🟣 Cada ronda tocan más raros. En la cuarta podés <b>combinar dos</b> en la misma carta.</li>
      <li>👀 Tu rival también elige, y ves lo que le tocó.</li>
    </ul>
    <div class="segmentado seg-ancho fps-que" id="segVista"><button data-v="no" class="${caosDe1p() ? '' : 'si'}">🗺️ Desde arriba</button><button data-v="si" class="${caosDe1p() ? 'si' : ''}">👁️ En primera persona</button></div>
    <div class="botonera"><button class="btn-gris btn-chico" id="btnVerMods">Ver los ${MODS.length} potenciadores</button></div>
    <p class="def-nota">No suma ni resta trofeos.</p>
    <div class="botonera fija"><button class="btn-amarillo" id="btnCaosJugar">Contra la compu</button><button class="btn-azul" id="btnCaosAmigo">Con un amigo</button></div>`);
  caja.querySelector('#segVista').onclick = (e) => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    sonido.play('boton');
    localStorage.setItem('fortines-caos-1p', b.dataset.v);
    for (const x of caja.querySelectorAll('#segVista button')) x.classList.toggle('si', x === b);
  };
  caja.querySelector('#btnCaosJugar').onclick = () => { cerrarModal(); if (caosDe1p()) jugarPrimera({ conCaos: true }); else jugarCaos(); };
  caja.querySelector('#btnCaosAmigo').onclick = () => { sonido.play('boton'); pedirNombre(menuCaosAmigo); };
  caja.querySelector('#btnVerMods').onclick = () => { sonido.play('boton'); listaMods(); };
}

function listaMods() {
  const l = MODS.map((m) => ({ ...POTENCIADORES[m], d: textoMod(m, POTENCIADORES[m].p1) })).sort((a, b) => a.r - b.r);
  const { caja } = modal(`<h2>Potenciadores</h2><div class="lista-mods">${l.map((p) => `<div class="lm r${p.r}"><span>${p.i}</span><div><b>${p.n}${p.p1 ? '<em>👁️ 1ª persona</em>' : ''}</b><small>${p.d}</small></div></div>`).join('')}</div>
    <div class="botonera fija"><button class="btn-amarillo" id="btnVolverCaos">Volver</button></div>`);
  caja.querySelector('#btnVolverCaos').onclick = menuCaos;
}

function menuCaosAmigo() {
  const { caja } = modal(`<h2>🌪️ Caos con un amigo</h2>
    <p>${caosDe1p() ? '<b>En primera persona:</b> cada uno es su personaje, en 3D. ' : ''}Cada uno desde su celular. Cuando se frena la batalla, <b>los dos eligen a la vez</b> y después se ve qué agarró cada uno. Todas las cartas juegan a nivel ${NIVEL_AMISTOSO}.</p>
    ${PASOS_SALA}
    <div class="botonera fija"><button class="btn-amarillo" id="btnCrearSala">Crear sala</button><button class="btn-azul" id="btnTengoCodigo">Tengo un código</button></div>`);
  caja.querySelector('#btnCrearSala').onclick = () => { tipoSala = caosDe1p() ? 'caos1p' : 'caos'; crearSala(); };
  caja.querySelector('#btnTengoCodigo').onclick = () => pedirCodigo();
}

function jugarCaos() {
  if (pantalla !== 'lobby') return;
  sonido.play('boton');
  cerrarSala();
  modo = 'ia';
  rival = armarRival();
  const vs = armarVS({ nombre: rival.nombre, trofeos: rival.trofeos, mazoRival: rival.mazo, buscar: 'Desatando el caos' });
  setTimeout(() => vs.listo(), 1250);
  setTimeout(() => {
    if (pantalla !== 'buscando' || modo !== 'ia') return;
    empezarBatalla({ modo: 'caos', solo: true, paleta: paletaElegida() });
    salirVS();
  }, 3600);
}

// Dónde se dibuja: la batalla de siempre o la primera persona
const elCaos = () => (primera ? primera.dom.caos : $('caos'));

function cerrarCaos() { caosVisto = ''; modsVistos = ''; salidaCaos = false; $('caos').className = 'caos oculto'; $('caos').innerHTML = ''; $('modsRival').innerHTML = ''; $('modsYo').innerHTML = ''; }

// El anfitrión avisó algo del Caos (ofertas, elecciones, potenciadores de cada uno)
function caosDelAnfitrion(m) {
  const mods = (l) => (Array.isArray(l) && l.length === 2 ? l.map((x) => Object.fromEntries(Object.entries(x || {}).filter(([c, v]) => CARTAS[c] && Array.isArray(v)).map(([c, v]) => [c, v.filter((k) => POTENCIADORES[k])]))) : [{}, {}]);
  B.mods = mods(m.mods);
  B.ronda = m.n | 0;
  const E = m.E;
  if (E && Array.isArray(E.ofertas) && E.ofertas.length === 2 && E.ofertas.every((o) => Array.isArray(o) && o.length && o.every((x) => CARTAS[x.carta] && POTENCIADORES[x.mod] && (!x.ya || (Array.isArray(x.ya) && x.ya.every((k) => POTENCIADORES[k])))))) {
    const mio = B.eligiendo && B.eligiendo.ronda === E.ronda && B.eligiendo.eligio[0] >= 0 && E.eligio[0] < 0 ? B.eligiendo.eligio[0] : E.eligio[0];
    B.eligiendo = { ronda: E.ronda | 0, queda: +E.queda || 0, ofertas: E.ofertas, eligio: [mio, E.eligio[1]], mostrar: +E.mostrar || 0, llego: performance.now() };
  } else B.eligiendo = null;
}

function elegirCaos(i) {
  const E = B && B.eligiendo;
  if (!E || E.eligio[0] >= 0 || E.mostrar > 0 || !E.ofertas[0][i] || pausado || (primera && primera.menuAbierto)) return;
  if (modo === 'invitado') {
    if (!sala || !sala.conectada) { (primera ? primera.pista.bind(primera) : toast)('Esperá: se está recuperando la conexión'); return; }
    E.eligio[0] = i;
    sala.enviar({ t: 'elige', r: E.ronda, i });
  } else B.elegir(0, i);
  sonido.play('boton'); vibrar('fuerte');
}

const fichaMod = (o, extra = '') => { const p = POTENCIADORES[o.mod]; return `<div class="cm-carta"><div class="carta r-${marco(o.carta)}"><img class="arte" src="${imgCarta(o.carta)}" alt=""></div><span class="cm-ico">${p.i}</span></div><div class="cm-txt"><em>${o.combo ? '¡COMBO!' : RAREZA_MOD[p.r]}</em><b>${p.n}</b><small>${extra || textoMod(o.mod, !!primera)}</small><i>${CARTAS[o.carta].nombre}${o.ya ? ` (ya tiene ${o.ya.map((m) => POTENCIADORES[m].i).join('')})` : ''}</i></div>`; };

// La pantalla de elegir: aparece sola cuando la batalla se frena
function hudCaos() {
  const E = B.eligiendo, el = elCaos();
  const mv = JSON.stringify(B.mods);
  if (mv !== modsVistos && !(E && E.mostrar > 0)) { modsVistos = mv; pintarMods(); }
  const est = !E || B.fase === 'fin' ? '' : E.mostrar > 0 ? 'm' + E.ronda : `e${E.ronda}:${E.eligio[0]}:${E.eligio[1] >= 0}`;
  if (est !== caosVisto) {
    const antes = caosVisto;
    caosVisto = est;
    if (!est) { el.className = 'caos sale'; setTimeout(() => { if (!caosVisto) { el.className = 'caos oculto'; el.innerHTML = ''; } }, 260); if (B.fase !== 'fin' && antes) { if (primera) primera.aviso('¡SIGUE!', 'pelear'); else aviso('¡SIGUE!', 'pelear'); } return; }
    const otro = esc(rival.nombre);
    if (est[0] === 'm') {
      const f = (p) => { const o = E.ofertas[p][E.eligio[p]] || E.ofertas[p][0]; return `<div class="cm-op r${POTENCIADORES[o.mod].r} ${p ? 'rojo' : 'azul'}${o.combo ? ' combo' : ''}">${fichaMod(o)}</div>`; };
      el.className = 'caos muestra';
      el.innerHTML = `<div class="cm-quien rojo">${otro}</div>${f(1)}<div class="cm-vs">VS</div>${f(0)}<div class="cm-quien azul">Vos</div>`;
    } else if (antes.startsWith('e' + E.ronda + ':')) {
      for (const b of el.querySelectorAll('[data-i]')) { b.classList.toggle('si', +b.dataset.i === E.eligio[0]); b.classList.toggle('no', E.eligio[0] >= 0 && +b.dataset.i !== E.eligio[0]); }
      pieCaos(E, otro);
    } else {
      if (!primera) { cancelarArrastre(); elegida = null; for (const x of $('mano').children) x.classList.remove('elegida'); }
      el.className = 'caos elige';
      el.innerHTML = `<div class="cm-tit">CAOS<small>Ronda ${E.ronda + 1} de 5 · elegí un potenciador</small></div><div class="cm-reloj"><i></i><b></b></div>
        <div class="cm-ops">${E.ofertas[0].map((o, i) => `<button data-i="${i}" class="cm-op r${POTENCIADORES[o.mod].r}${o.combo ? ' combo' : ''}${E.eligio[0] === i ? ' si' : ''}">${fichaMod(o)}</button>`).join('')}</div><div class="cm-pie"></div>`;
      pieCaos(E, otro);
      vibrar('fuerte');
      if (locutorActivo()) setTimeout(() => sonido.decir('¡Caos!', { pitch: 0.8, rate: 1, prio: 4 }), 150);
    }
  }
  if (est[0] === 'e') {
    const queda = Math.max(0, E.queda - (E.llego ? (performance.now() - E.llego) / 1000 : 0)), i = el.querySelector('.cm-reloj i'), b = el.querySelector('.cm-reloj b');
    if (i) { i.style.width = (queda / TIEMPO_ELEGIR) * 100 + '%'; const t = String(Math.ceil(queda)); if (b.textContent !== t) { b.textContent = t; if (queda <= 3 && E.eligio[0] < 0) sonido.play('tic'); } }
  }
}

function pieCaos(E, otro) {
  const p = elCaos().querySelector('.cm-pie');
  if (p) p.innerHTML = E.eligio[0] >= 0 ? `<span class="ruedita"></span> Esperando a ${otro}…` : E.eligio[1] >= 0 ? `✅ ${otro} ya eligió` : `${otro} está eligiendo…`;
}

// Los potenciadores que tiene cada uno: chapitas a los costados, y en las cartas de la mano
function pintarMods() {
  const en = primera ? primera.dom : { modsRival: $('modsRival'), modsYo: $('modsYo') };
  for (const [id, p] of [['modsRival', 1], ['modsYo', 0]]) en[id].innerHTML = Object.entries(B.mods[p]).map(([c, l]) => `<button data-c="${c}" data-p="${p}"><img src="${imgCarta(c)}" alt=""><span>${l.map((m) => POTENCIADORES[m].i).join('')}</span></button>`).join('');
  if (primera) { primera.modsNuevos(); return; }
  manoActual = []; cartaHUDSig = null;
  armarMano();
}

function ponerMods(el, id) {
  const l = B.mods[0][id];
  if (!l || !l.length) return;
  el.classList.add('con-mod');
  const s = document.createElement('span'); s.className = 'mod-ico'; s.textContent = l.map((m) => POTENCIADORES[m].i).join(''); el.appendChild(s);
  const b = el.querySelector('.costo b'), c = B.costoDe(0, id);
  if (b && c !== CARTAS[id].costo) { b.textContent = c; el.classList.add('barata'); }
}

function tocarMod(e) {
  const b = e.target.closest('[data-c]');
  if (!b || !B || !B.mods) return;
  toast(textoChapa(b));
}
const textoChapa = (b) => `${CARTAS[b.dataset.c].nombre}: ${(B.mods[+b.dataset.p][b.dataset.c] || []).map((m) => `${POTENCIADORES[m].i} ${textoMod(m, !!primera)}`).join(' + ')}`;

// ---- con un amigo: los dos cargan el mundo 3D detrás del VS y arrancan juntos

async function primeraAmigo(cfg, vs) {
  const s = sala, turno = ++bucleId;
  const sigue = () => sala === s && turno === bucleId && pantalla === 'buscando';
  cerrarCaos();
  defensa = false; comandante = false; practicaZombi = false; zombiTeam = -1; rivalIA = null; iaDemo = null; vista = null; amigo1p = null; caos = cfg.modo === 'caos1p'; pausado = false;
  caidaDesde = 0; esperandoRed = false; textoLag = '';
  statsInv = { jugadas: 0, elixirGastado: 0 };
  listos1p = { yo: false, otro: false };
  cerrarPrimera();
  try {
    const [{ PrimeraPersona }] = await Promise.all([import('./fps.js'), new Promise((r) => setTimeout(r, 900))]);
    if (!sigue()) return;
    paletaBatalla = cfg.paleta;
    const op = { mazos: cfg.mazos, niveles: cfg.mazos.map(nivelesAmistosos), semilla: cfg.semilla };
    if (modo === 'invitado') { vista = new Vista({ ...op, caos }); B = vista.b; } else { B = new (caos ? BatallaCaos : Batalla)(op); amigo1p = new Amigo1p(B); fotoK = 0; pasosRed = 0; salidaEventos = []; }
    const cont = $('fps');
    cont.classList.remove('oculto');
    primera = new PrimeraPersona(cont, { B, caos: caosPrimera(), locutor: locutorActivo(), paleta: paletaBatalla, liviano: graficos() === 'ligera', numeros: numerosActivos(), crearCarta, imgCarta, alTerminar: terminarPrimera, red: redPrimera() });
    primera.armarRed(EMOTES);
    await primera.preparar();
    if (!sigue()) { cerrarPrimera(); return; }
  } catch (e) {
    console.error(e);
    cerrarPrimera();
    $('fps').classList.add('oculto');
    if (sala === s) { s.enviar({ t: 'no3d' }); sin3D(true); }
    return;
  }
  listos1p.yo = true;
  s.enviar({ t: 'listo' });
  if (!listos1p.otro) vs.texto(`⏳ Esperando a que ${amigo.nombre} termine de cargar…`);
  setTimeout(() => { if (sigue()) { cerrarPrimera(); errorSala({ type: 'sin-respuesta' }); } }, 45000);
  arrancarJuntos();
}

// Los dos listos: a jugar
function arrancarJuntos() {
  if (!listos1p.yo || !listos1p.otro || !primera || pantalla !== 'buscando') return;
  mostrar('fps');
  salirVS();
  if (modo === 'anfitrion') amigo1p.tomar(0);
  primera.empezar();
  sonido.iniciarMusica();
  sonido.lluvia(paletaBatalla === 'villa');
}

function sin3D(mio) {
  cerrarSala(true);
  if (pantalla !== 'lobby') { mostrar('lobby'); irPagina('pagBatalla'); }
  modal(`<h2>No se pudo abrir el 3D</h2><p>${mio ? 'Este modo necesita una versión más nueva del navegador (en iPhone, iOS 15 o más). Cerrá otras apps y probá de nuevo.' : 'El celular de tu amigo no pudo abrir el mundo 3D. Que cierre otras apps y prueben de nuevo.'}</p><div class="botonera"><button class="btn-amarillo" data-cerrar>Bueno</button></div>`);
}

// Lo que la primera persona necesita de la red
function redPrimera() {
  return {
    rol: modo, vista, nombre: amigo.nombre.replace(/[<>&"]/g, '') || 'Tu amigo',
    cuadro() {
      vigilarConexion();
      // batalla frenada esperando al amigo: se le sigue mandando la foto para que vea que está en pausa
      if (modo === 'anfitrion' && esperandoRed && ++pasosRed % 8 === 0) enviarFoto();
    },
    esperando: () => modo === 'anfitrion' && esperandoRed,
    get ping() { return sala ? sala.ping : 0; },
    get silencio() { return sala ? sala.silencio : Infinity; },
    antes(dt) { amigo1p.paso(dt); },
    despues() { if (++pasosRed % PASOS_POR_FOTO === 0) enviarFoto(); },
    eventos(l) {
      if (modo !== 'anfitrion') return;
      for (const e of l) {
        if (/^caos(Oferta|Listo|Elegido|Sigue)$/.test(e.tipo)) salidaCaos = true;
        if (e.tipo !== 'acierto' || e.team === 1 || (e.mata && e.clase === 'tropa')) salidaEventos.push(espejarEvento(e));
      }
    },
    control(buf) { if (sala) sala.enviarFoto(buf); },
    soy(id) { if (sala) sala.enviar({ t: 'soy', id }); },
    jugar(slot, id, x, y) {
      if (vista.slotsPendientes.has(slot) || !vista.ultima || !sala || !sala.conectada || vista.pausa) return false;
      jugadaN++;
      const costo = B.costoDe(0, id);
      statsInv.jugadas++; statsInv.elixirGastado += costo;
      vista.anotarJugada(jugadaN, slot, costo, id, x, y);
      sala.enviar({ t: 'j', n: jugadaN, s: slot, c: id, x, y });
      return true;
    },
    rendirse() {
      if (!B || B.fase === 'fin') return;
      if (modo === 'anfitrion') { B.terminar(1, 'rendicion'); primera.eventos(); enviarFoto(); } else if (sala && sala.conectada) sala.enviar({ t: 'rendirse' }); else cortarPartida();
    },
    emote(i) {
      const ahora = performance.now();
      if (ahora - ultimoEmote < 1500 || !sala) return false;
      ultimoEmote = ahora;
      sala.enviar({ t: 'emo', i });
      return true;
    },
  };
}

function mostrarResultadoComandante(enPrimera = false) {
  $('btnRevancha').classList.remove('oculto');
  $('btnRevancha').disabled = false;
  $('btnRevancha').textContent = 'Otra vez';
  $('resEstado').textContent = enPrimera ? `${caos ? 'Caos en 1ª persona' : 'Primera persona'} · ${DIFICULTAD[dificultadPrimera()][0]}` : practicaZombi ? 'Práctica de Zombis · no suma trofeos' : caos ? 'Modo Caos · no suma trofeos' : 'Modo Comandante · no suma trofeos';
  $('btnAceptar').textContent = 'Aceptar';
  const g = B.ganador;
  const oro = (g === 0 ? 8 + B.coronas[0] * 3 : 0) + (enPrimera && marcaPrimera ? marcaPrimera.oro : 0);
  if (oro) { perfil.oro += oro; guardar(); }
  anotarPartida({ modo: enPrimera ? 'primera' : practicaZombi ? 'zombi' : caos ? 'caos' : 'comandante', g, rival: rival.nombre, cor: [B.coronas[0], B.coronas[1]] });
  mostrar('resultado');
  confeti(g === 0);
  const t = $('resTitulo');
  t.textContent = g === 0 ? '¡GANASTE!' : g === 1 ? 'PERDISTE' : 'EMPATE';
  t.className = `res-titulo ${g === 1 ? 'perdiste' : g === -1 ? 'empate' : ''}`;
  $('resRival').textContent = rival.nombre;
  limpiarRes();
  let ms = coronasResultado(B.coronas) + 150;
  ms = premiosResultado(oro ? [{ html: `${ico('oro')} <b>0</b>`, cuenta: oro }] : [{ html: 'Sin trofeos en este modo', clase: 'chico' }], ms);
  statsResultado(B.stats?.[0], ms + 100, enPrimera ? marcaPrimera : null);
  if (enPrimera && marcaPrimera) medallasResultado(marcaPrimera, ms + 700);
  const eraCaos = caos;
  const salir = () => { limpiarRes(); $('resMisiones').innerHTML = ''; $('btnRevancha').onclick = null; };
  $('btnAceptar').onclick = () => { $('btnAceptar').onclick = null; sonido.play('boton'); volverAlLobby(); salir(); };
  const otra = enPrimera ? () => jugarPrimera({ conCaos: eraCaos }) : practicaZombi ? practicarZombis : caos ? jugarCaos : jugarComandante;
  $('btnRevancha').onclick = () => { salir(); mostrar('lobby'); irPagina('pagBatalla'); otra(); };
}

function calcularPreview(slot, cx, cy) {
  const id = B.jug[0].mano[slot];
  const [ax, ay] = R.aArena(cx, cy);
  if (ax < -0.5 || ax > W + 0.5 || ay < -0.5 || ay > H + 0.5) return null;
  const [x, y] = B.ajustarCasilla(ax, ay);
  return { carta: id, x, y, valida: B.zonaValida(0, id, x, y) && !(defensa && B.faseOla === 'pausa') };
}

function sobreArena(cy) {
  return cy < $('panel').getBoundingClientRect().top - 6;
}

function cancelarArrastre() {
  if (drag) drag.el.classList.remove('arrastrando');
  drag = null;
  preview = null;
  $('arrastre').classList.add('oculto');
}

function configurarControles() {
  const mano = $('mano'), flot = $('arrastre');
  mano.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.carta');
    if (!el || pantalla !== 'batalla' || !B || B.fase === 'fin' || pausado) return;
    e.preventDefault();
    const slot = +el.dataset.slot;
    if (vista && vista.slotsPendientes.has(slot)) return;
    drag = { slot, id: B.jug[0].mano[slot], x0: e.clientX, y0: e.clientY, moviendo: false, el, pid: e.pointerId };
    tormentaArmada = false;
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
    sonido.play('carta');
  });
  window.addEventListener('pointermove', (e) => {
    if (drag && e.pointerId === drag.pid) {
      if (!drag.moviendo && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 9) {
        drag.moviendo = true;
        drag.el.classList.add('arrastrando');
        flot.className = drag.el.className.replace('arrastrando', '').replace('cara', '').replace('elegida', '') + ' flotante';
        flot.innerHTML = drag.el.innerHTML;
        elegida = null;
        for (const c of mano.children) c.classList.remove('elegida');
      }
      if (drag.moviendo) {
        if (sobreArena(e.clientY)) {
          flot.classList.add('oculto');
          preview = calcularPreview(drag.slot, e.clientX, e.clientY);
        } else {
          preview = null;
          flot.classList.remove('oculto');
          flot.style.left = e.clientX + 'px';
          flot.style.top = e.clientY + 'px';
        }
      }
      return;
    }
    if (elegida !== null && e.pointerType === 'mouse' && pantalla === 'batalla' && sobreArena(e.clientY)) {
      preview = calcularPreview(elegida, e.clientX, e.clientY);
    }
  });
  const soltar = (e) => {
    if (!drag || e.pointerId !== drag.pid) return;
    const d = drag;
    if (d.moviendo) {
      if (e.type === 'pointerup' && sobreArena(e.clientY)) intentar(d.slot, e.clientX, e.clientY);
    } else if (e.type === 'pointerup') {
      elegida = elegida === d.slot ? null : d.slot;
      for (const c of mano.children) c.classList.toggle('elegida', +c.dataset.slot === elegida);
    }
    cancelarArrastre();
  };
  window.addEventListener('pointerup', soltar);
  window.addEventListener('pointercancel', soltar);
  lienzo.addEventListener('pointerdown', (e) => {
    if (pantalla !== 'batalla' || !B || B.fase === 'fin' || pausado) return;
    if (tormentaArmada) { lanzarTormenta(e.clientX, e.clientY); return; }
    if (elegida !== null) {
      intentar(elegida, e.clientX, e.clientY);
      preview = null;
      for (const c of mano.children) c.classList.toggle('elegida', +c.dataset.slot === elegida);
      return;
    }
    if (comandante) tocarMando(e);
  });
  window.addEventListener('pointermove', (e) => {
    const m = mandoToque;
    if (!m || e.pointerId !== m.pid) return;
    if (!m.moviendo && Math.hypot(e.clientX - m.x0, e.clientY - m.y0) > 14) m.moviendo = true;
    if (m.moviendo) { m.cx = e.clientX; m.cy = e.clientY; }
  });
  const soltarMando = (e) => {
    const m = mandoToque;
    if (!m || e.pointerId !== m.pid) return;
    mandoToque = null;
    if (pantalla !== 'batalla' || !B || B.fase === 'fin') return;
    if (m.moviendo) { if (e.type === 'pointerup' && sobreArena(e.clientY)) ordenarA(e.clientX, e.clientY); }
    else if (m.yaElegida && e.type === 'pointerup') { mandoSel = null; sonido.play('boton'); }
  };
  window.addEventListener('pointerup', soltarMando);
  window.addEventListener('pointercancel', soltarMando);
  $('btnTodas').addEventListener('click', () => {
    if (pantalla !== 'batalla' || !B || pausado) return;
    sonido.play('boton');
    if (mandoSel === 'todas') { mandoSel = null; return; }
    if (!B.tropasMando(0, 'todas').length) { toast('No tenés tropas en el campo'); return; }
    mandoSel = 'todas';
    vibrar('toque');
  });
  $('btnAlAtaque').addEventListener('click', () => {
    if (pantalla !== 'batalla' || !B || pausado || !mandoSel) return;
    const n = B.soltar(0, mandoSel);
    mandoSel = null;
    if (!n) return;
    sonido.play('cuerno');
    vibrar('fuerte');
    toast(n > 1 ? '¡Van solas a la torre!' : '¡Va sola a la torre!');
  });
  $('btnPausa').addEventListener('click', () => { sonido.play('boton'); pausar(); });
  $('btnTormenta').addEventListener('click', tocarTormenta);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && modo === 'ia') pausar();
    // la música no sigue sonando con el juego cerrado
    if (sala && !document.hidden) { sala.despertar(); pantallaDespierta(true); }
    if (document.hidden) amigos.red.cambioEstado(); else amigos.red.despertar();
    if (sonido.ctx) { if (document.hidden) sonido.ctx.suspend(); else if (pantalla !== 'inicio') sonido.ctx.resume(); }
  });
  // Safari a veces deja el audio en pausa: cualquier toque lo despierta
  document.addEventListener('pointerdown', () => { if (sonido.ctx && sonido.ctx.state !== 'running') sonido.ctx.resume(); sonido.despertarVoz(); });
  $('btnEmote').addEventListener('click', () => { sonido.play('boton'); $('emotes').classList.toggle('oculto'); });
  window.addEventListener('online', () => { if (sala) sala.despertar(); amigos.red.despertar(); });
  // si cierra el juego, el amigo se entera en el momento (y no se queda esperando que vuelva)
  window.addEventListener('pagehide', (e) => { if (sala && !e.persisted) sala.enviar({ t: 'chau' }); amigos.terminarReto(); amigos.red.despedirse(); });
  window.addEventListener('resize', () => { if (pantalla === 'batalla') medirBatalla(); });
}

// ================================================================ jugar con amigos

function pedirNombre(seguir, forzar = false) {
  if (!forzar && perfil.nombre && perfil.nombre !== 'Vos') { seguir(); return; }
  const { caja } = modal(`<h2>¿Cómo te llamás?</h2><p>Es el nombre que va a ver tu amigo.</p>
    <input class="campo" id="campoNombre" maxlength="12" placeholder="Tu nombre" autocomplete="off" enterkeyhint="done">
    <p class="error-sala" id="nombreError"></p>
    <div class="botonera"><button class="btn-amarillo" id="btnNombreOk">Listo</button></div>`);
  const campo = caja.querySelector('#campoNombre');
  if (perfil.nombre && perfil.nombre !== 'Vos') campo.value = perfil.nombre;
  setTimeout(() => campo.focus(), 80);
  const ok = () => {
    const n = campo.value.replace(/\s+/g, ' ').trim().slice(0, 12);
    if (!n || n.toLowerCase() === 'vos') { caja.querySelector('#nombreError').textContent = 'Poné un nombre para que tu amigo te reconozca.'; campo.focus(); return; }
    sonido.play('boton');
    perfil.nombre = n;
    guardar();
    actualizarLobby();
    seguir();
  };
  caja.querySelector('#btnNombreOk').onclick = ok;
  campo.onkeydown = (e) => { if (e.key === 'Enter') ok(); };
}

// Lo que se puede jugar de a dos
const DE_A_DOS = {
  caos: ['🌪️', 'Modo Caos', 'Potenciadores locos al azar durante la batalla'],
  primera: ['👁️', 'Primera persona', 'Uno contra uno en 3D: cada uno es su personaje'],
  caos1p: ['🤯', 'Caos en 1ª persona', 'Los dos locos juntos: 3D y potenciadores'],
  duelo: ['⚔️', 'Duelo clásico', 'Cartas y torres, visto desde arriba'],
  zombi: ['🧟', 'Zombis', 'Uno es zombi y el otro humano'],
  defensa: ['🛡️', 'Defensa', 'Juntos contra las oleadas'],
};
const PASOS_SALA = '<ol class="pasos-sala"><li><b>Creá la sala</b>.</li><li><b>Tocá a un amigo</b> de tu lista que esté conectado, o mandale el link.</li><li>Cuando entra, <b>arranca solo</b> para los dos.</li></ol>';

// Elegir a qué juegan. Los Zombis tienen su propia ventana, porque hay que elegir quién es qué
function elegirModo({ titulo, boton, para = null, extra = '', alArmar = null }) {
  let elegido = localStorage.getItem('fortines-a-dos');
  if (!DE_A_DOS[elegido]) elegido = 'caos';
  const { caja } = modal(`<h2>${titulo}</h2>
    <p>En vivo, cada uno desde su celular. ¿A qué juegan?</p>
    <div class="a-dos">${Object.entries(DE_A_DOS).map(([k, [i, n, d]]) => `<button data-k="${k}"><span>${i}</span><b>${n}</b><small>${d}</small></button>`).join('')}</div>
    <div class="botonera fija"><button class="btn-amarillo" id="btnCrearSala">${boton}</button>${extra}</div>`);
  const pintar = () => { for (const b of caja.querySelectorAll('.a-dos button')) b.classList.toggle('si', b.dataset.k === elegido); };
  pintar();
  caja.querySelector('.a-dos').onclick = (e) => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    sonido.play('boton');
    elegido = b.dataset.k; localStorage.setItem('fortines-a-dos', elegido);
    pintar();
  };
  caja.querySelector('#btnCrearSala').onclick = () => { if (elegido === 'zombi') { menuZombis(para); return; } tipoSala = elegido; crearSala(para); };
  if (alArmar) alArmar(caja);
}

// Sala con código, para jugar con alguien que no está en la lista
function menuSala() {
  sonido.play('boton');
  pedirNombre(() => elegirModo({
    titulo: 'Jugar con código', boton: 'Crear sala', extra: '<button class="btn-azul" id="btnTengoCodigo">Tengo un código</button>',
    alArmar: (caja) => { caja.querySelector('#btnTengoCodigo').onclick = () => pedirCodigo(); },
  }));
}

function menuAmigos() {
  if (pantalla !== 'lobby') return;
  sonido.play('boton');
  amigos.abrir();
}

// Lo que la lista de amigos necesita del juego
function armarAmigos() {
  amigos = new PanelAmigos({
    modal, cerrarSala, crearSala, unirseSala, pedirCodigo, menuSala, elegirModo, imgCarta, esc, hace, sonido, vibrar,
    MODOS: DE_A_DOS, codigoSala: normalizarCodigo,
    pedirNombre, avatarValido: (id) => Object.hasOwn(CARTAS, id),
    tarjeta: () => ({
      n: perfil.nombre || 'Vos', tr: perfil.trofeos, av: miAvatar(),
      e: document.hidden ? 'lejos' : pantalla === 'lobby' && !(sala && sala.conectada) ? 'libre' : 'jugando',
    }),
    miRol: () => perfil.rolZombi,
    enMenu: () => pantalla === 'lobby' && $('cofreAbrir').classList.contains('oculto'),
    libre: () => pantalla === 'lobby' && !sala && $('cofreAbrir').classList.contains('oculto'),
    salaConectada: () => !!(sala && sala.conectada),
    ventanaAbierta: modalAbierto,
    ventanaFija: () => modalAbierto() && !!$('modalCaja').querySelector('[data-sala]'),
    alCambiar: (n, pedidos) => {
      $('evAmigosTxt').textContent = pedidos ? '¡Solicitud!' : n ? `${n} en línea` : 'Amigos';
      $('evAmigos').classList.toggle('en-linea', n > 0);
      $('evAmigosPunto').classList.toggle('oculto', !pedidos);
      $('evAmigosPunto').textContent = pedidos;
      $('modoAmigoTxt').textContent = n ? `${n} en línea` : 'Desafialos';
    },
  });
  amigos.repintar();
}

// ================================================================ modo Zombis

const fichaCarta = (id) => `<div class="carta r-${marco(id)}"><img class="arte" src="${imgCarta(id)}" alt=""><div class="costo">${ico('elixir')}<b>${CARTAS[id].costo}</b></div></div>`;

// para: el amigo al que se desafía (si no, se elige después o se practica)
function menuZombis(para = null) {
  if (pantalla !== 'lobby') return;
  sonido.play('boton');
  const { caja } = modal(`<h2>🧟 Modo Zombis</h2>
    <p>Uno juega con <b>zombis</b> y el otro con sus <b>cartas de siempre</b>. Elegí qué sos antes de invitar a tu amigo: a él le toca lo otro. Todas las cartas juegan a nivel ${NIVEL_AMISTOSO} y no se juegan trofeos.</p>
    <div class="zom-roles">
      <button class="zom-rol humano" data-rol="humano"><span>🧍</span><b>Humano</b><small>Tu mazo de siempre</small></button>
      <button class="zom-rol zombi" data-rol="zombi"><span>🧟</span><b>Zombi</b><small>Tu mazo zombi</small></button>
    </div>
    <p class="zom-titulo">Tu mazo zombi (también lo usás si tu amigo te hace zombi):</p>
    <div class="zom-mazo" id="zomMazo"></div>
    <div class="botonera"><button class="btn-gris btn-chico" id="btnArmarZombi">Cambiar mazo zombi</button></div>
    <div class="botonera"><button class="btn-amarillo" id="btnZomSala">${para ? '¡Desafiar!' : 'Crear sala e invitar'}</button></div>
    ${para ? '' : `<div class="botonera"><button class="btn-azul" id="btnZomCodigo">Tengo un código</button></div>
    <div class="botonera"><button class="btn-verde btn-chico" id="btnZomPractica">Practicar contra la compu</button></div>`}`);
  const pintar = () => {
    for (const b of caja.querySelectorAll('.zom-rol')) b.classList.toggle('activo', b.dataset.rol === perfil.rolZombi);
    caja.querySelector('#zomMazo').innerHTML = perfil.mazoZombi.map(fichaCarta).join('');
  };
  pintar();
  for (const b of caja.querySelectorAll('.zom-rol')) b.onclick = () => { sonido.play('boton'); perfil.rolZombi = b.dataset.rol; guardar(); pintar(); };
  caja.querySelector('#btnArmarZombi').onclick = () => armarMazoZombi(para);
  caja.querySelector('#btnZomSala').onclick = () => { sonido.play('boton'); pedirNombre(() => { tipoSala = 'zombi'; crearSala(para); }); };
  if (para) return;
  caja.querySelector('#btnZomCodigo').onclick = () => { sonido.play('boton'); pedirNombre(() => pedirCodigo()); };
  caja.querySelector('#btnZomPractica').onclick = () => { cerrarModal(); practicarZombis(); };
}

// Elegir 8 de los 15 zombis
function armarMazoZombi(para = null) {
  sonido.play('boton');
  const sel = new Set(perfil.mazoZombi);
  const { caja } = modal(`<h2>Mazo zombi</h2>
    <p>Tocá para elegir <b>8 zombis</b>. <span id="zomCuenta"></span></p>
    <div class="zom-grilla">${ZOMBIS.map((id) => `<button class="zom-celda" data-id="${id}">${fichaCarta(id)}<small>${CARTAS[id].nombre}</small></button>`).join('')}</div>
    <div class="zom-info" id="zomInfo">Tocá un zombi para ver qué hace.</div>
    <div class="botonera"><button class="btn-amarillo" id="btnZomListo">Listo</button></div>`);
  const pintar = () => {
    for (const b of caja.querySelectorAll('.zom-celda')) b.classList.toggle('si', sel.has(b.dataset.id));
    caja.querySelector('#zomCuenta').textContent = `(${sel.size}/8)`;
    caja.querySelector('#btnZomListo').disabled = sel.size !== 8;
  };
  pintar();
  for (const b of caja.querySelectorAll('.zom-celda')) b.onclick = () => {
    const id = b.dataset.id, c = CARTAS[id];
    if (sel.has(id)) sel.delete(id);
    else if (sel.size < 8) sel.add(id);
    else { toast('Ya tenés 8: sacá uno primero'); sonido.play('error'); }
    sonido.play('carta');
    caja.querySelector('#zomInfo').innerHTML = `<b>${c.nombre}</b> · ${c.costo} de elixir<br>${c.desc}`;
    pintar();
  };
  caja.querySelector('#btnZomListo').onclick = () => {
    if (sel.size !== 8) return;
    perfil.mazoZombi = ZOMBIS.filter((id) => sel.has(id));
    guardar();
    menuZombis(para);
  };
}

// Mazo zombi de la compu: siempre con algo que le pegue al aire
function mazoZombiAzar() {
  const aire = ZOMBIS.filter((id) => CARTAS[id].stats.objetivos === 'ambos');
  const m = new Set([aire[(Math.random() * aire.length) | 0]]);
  while (m.size < 8) m.add(ZOMBIS[(Math.random() * ZOMBIS.length) | 0]);
  return [...m];
}

function practicarZombis() {
  if (pantalla !== 'lobby') return;
  sonido.play('boton');
  cerrarSala();
  modo = 'ia';
  const yoZombi = perfil.rolZombi === 'zombi';
  const r = armarRival();
  rival = yoZombi ? { nombre: r.nombre, trofeos: r.trofeos, mazo: r.mazo } : { nombre: 'La Horda', trofeos: 0, mazo: mazoZombiAzar() };
  const vs = armarVS({ nombre: rival.nombre, trofeos: rival.trofeos, mazoRival: rival.mazo, miMazo: yoZombi ? perfil.mazoZombi : perfil.mazo, buscar: 'Zombis' });
  setTimeout(() => vs.listo(), 1250);
  setTimeout(() => {
    if (pantalla !== 'buscando' || modo !== 'ia') return;
    empezarBatalla({ modo: 'zombi', solo: true, zombi: yoZombi ? 0 : 1, paleta: paletaElegida() });
    salirVS();
  }, 3600);
}

// ================================================================ modo Defensa

// En la Defensa solo las cartas juegan por lo menos a nivel 3 (como en las amistosas), o más si ya las subiste
function nivelesDefensa() {
  const n = nivelesMazo();
  for (const id of perfil.mazo) n[id] = Math.max(NIVEL_AMISTOSO, n[id] || 1);
  return n;
}

function menuDefensa() {
  if (pantalla !== 'lobby') return;
  sonido.play('boton');
  const d = perfil.defensa;
  const { caja } = modal(`<h2>Defensa del fortín</h2>
    <p>Salen oleadas de enemigos de los portales. Defendé tus torres con tus cartas: si cae el rey, se termina. Aguantá las <b>${OLA_FINAL} oleadas</b> y ganás <b>${PREMIO_DEFENSA.trofeos} trofeos, ${PREMIO_DEFENSA.oro} de oro y todas las cartas que te falten</b>.</p>
    <p class="def-nota">Entre oleadas tus tropas vuelven al fuerte y te devuelven elixir. Cada 5 viene un jefe: si lo vencés, tus cartas se hacen más fuertes. Derrotando enemigos cargás la ⚡ Tormenta: tocala y elegí dónde cae.</p>
    <div class="def-records"><span>Solo <b>${d.solo}</b></span><span>Con amigo <b>${d.duo}</b></span>${d.ganadas ? `<span>Ganadas <b>${d.ganadas}</b></span>` : ''}</div>
    <div class="botonera"><button class="btn-amarillo" id="btnDefSolo">Jugar solo</button></div>
    <div class="botonera"><button class="btn-azul" id="btnDefAmigo">Con un amigo</button></div>
    <p class="def-nota">Con un amigo cada uno juega desde su celular, con su propio elixir y sus cartas, y los dos defienden el mismo lado. Ganás ${ORO_POR_OLEADA} de oro por oleada.</p>`);
  caja.querySelector('#btnDefSolo').onclick = () => { cerrarModal(); empezarDefensaSolo(); };
  caja.querySelector('#btnDefAmigo').onclick = () => {
    sonido.play('boton');
    pedirNombre(() => {
      const { caja: c2 } = modal(`<h2>Defensa con un amigo</h2>
        <p>Uno crea la sala y le pasa el código al otro. Las cartas juegan a nivel ${NIVEL_AMISTOSO} para los dos.</p>
        <div class="botonera"><button class="btn-amarillo" id="btnCrearSala">Crear sala</button></div>
        <div class="botonera"><button class="btn-azul" id="btnTengoCodigo">Tengo un código</button></div>`);
      c2.querySelector('#btnCrearSala').onclick = () => { tipoSala = 'defensa'; crearSala(); };
      c2.querySelector('#btnTengoCodigo').onclick = () => pedirCodigo();
    });
  };
}

function empezarDefensaSolo() {
  sonido.play('boton');
  cerrarSala();
  modo = 'ia';
  rival = { nombre: 'Oleadas', trofeos: 0 };
  empezarBatalla({ modo: 'defensa', solo: true, paleta: paletaElegida() });
}

// El amigo se fue en plena Defensa: el anfitrión sigue jugando solo (las oleadas se ajustan a uno)
function seguirSolo() {
  const nombre = amigo ? amigo.nombre : 'Tu amigo';
  cerrarSala();
  modo = 'ia';
  soloDesde = true;
  B.jugadores = 1;
  for (const id of ['senal', 'btnEmote', 'elixirAmigo', 'emotes', 'lag']) $(id).classList.add('oculto');
  toast(`${nombre} se fue. ¡Seguís defendiendo solo!`);
}

function mostrarResultadoDefensa() {
  limpiarRes();
  $('resStats').classList.add('oculto');
  const duo = modo !== 'ia' || soloDesde;
  const gano = B.ganador === 0 && B.motivo === 'victoria'; // (un corte también deja ganador 0)
  const n = gano ? OLA_FINAL : B.superadas;
  const r = registrarDefensa(n, duo, gano);
  anotarFin({ partida: 1, oleada: n, amigo: modo !== 'ia' ? 1 : 0 });
  anotarPartida({ modo: duo ? 'defensa-duo' : 'defensa', g: gano ? 0 : 1, olas: n, rival: duo && amigo ? amigo.nombre : '', tro: r.trofeos || 0 });
  mostrar('resultado');
  confeti(gano || r.record);
  const t = $('resTitulo');
  t.innerHTML = gano ? `¡GANARON!<small>Superaron las ${OLA_FINAL} oleadas</small>` : `${n}<small>${n === 1 ? 'oleada superada' : 'oleadas superadas'}</small>`;
  t.className = `res-titulo res-defensa${gano ? ' res-gano' : ''}`;
  $('resCoronas0').innerHTML = '';
  $('resCoronas1').innerHTML = '';
  const prem = [];
  if (gano) {
    prem.push(`<div class="premio record" style="animation-delay:.5s">${ico('trofeo')} +${r.trofeos}</div>`);
    prem.push(`<div class="premio record" style="animation-delay:.65s">${ico('oro')} +${r.oro}</div>`);
    prem.push(`<div class="premio" style="animation-delay:.8s;font-size:17px">${r.cartasNuevas.length ? `🔓 ¡${r.cartasNuevas.length === 1 ? 'Se desbloqueó 1 carta' : `Se desbloquearon ${r.cartasNuevas.length} cartas`}!` : '🔓 Ya tenías todas las cartas'}</div>`);
  } else {
    prem.push(`<div class="premio ${r.record ? 'record' : ''}" style="animation-delay:.5s">${r.record ? '🏆 ¡Nuevo récord!' : `Récord ${duo ? 'con amigo' : 'solo'}: ${r.mejor}`}</div>`);
    if (r.oro) prem.push(`<div class="premio" style="animation-delay:.7s">${ico('oro')} +${r.oro}</div>`);
  }
  if (duo && amigo) amigos.resultado(amigo.cod, amigo.nombre, null);
  if (duo && amigo) prem.push(`<div class="premio" style="animation-delay:.85s;font-size:17px">${ico('amigos')} Con ${esc(amigo.nombre)}</div>`);
  if (B.motivo === 'desconexion') prem.push('<div class="premio" style="animation-delay:.95s;font-size:17px">Se cortó la conexión con tu amigo</div>');
  $('resPremios').innerHTML = prem.join('');
  if (r.record || gano) sonido.play('mejora');
  if (gano) setTimeout(() => { if (pantalla === 'resultado') mostrarPremioDefensa(r); }, 1600);
  $('btnAceptar').textContent = 'Salir';
  $('btnAceptar').onclick = () => {
    sonido.play('boton');
    cerrarSala(true);
    modo = 'ia';
    defensa = false;
    $('btnRevancha').classList.add('oculto');
    $('btnAceptar').onclick = null;
    volverAlLobby(() => { $('btnAceptar').textContent = 'Aceptar'; });
  };
  const online = !!sala;
  $('btnRevancha').onclick = () => {
    if (!online) { empezarDefensaSolo(); return; }
    if (!sala || !sala.conectada || revancha.yo) return;
    sonido.play('boton');
    revancha.yo = true;
    sala.enviar({ t: 'rev' });
    pintarRevancha();
    if (sala.anfitrion && revancha.otro) empezarAmistosa();
  };
  if (online) pintarRevancha();
  else {
    $('btnRevancha').classList.remove('oculto');
    $('btnRevancha').disabled = false;
    $('btnRevancha').textContent = 'Otra vez';
    $('resEstado').textContent = '';
  }
}

// Ganaron la Defensa: cartel con todo lo que se llevan (y las cartas que se desbloquearon)
function mostrarPremioDefensa(r) {
  const cartas = r.cartasNuevas.map((id) => `<div class="carta r-${marco(id)}" style="width:64px"><img class="arte" src="${imgCarta(id)}" alt=""></div>`).join('');
  modal(`<h2>¡Ganaron la Defensa!</h2>
    <p>Aguantaron las ${OLA_FINAL} oleadas. Se llevan <b>${r.trofeos} trofeos</b> y <b>${r.oro} de oro</b>.</p>
    ${r.cartasNuevas.length ? `<p>Cartas desbloqueadas:</p><div class="botonera premio-cartas">${cartas}</div><p>Ya están en tu colección: ponelas en tu mazo cuando quieras.</p>` : '<p>Ya tenías todas las cartas desbloqueadas.</p>'}
    ${r.arenaNueva ? `<p>¡Y llegaste a la arena <b>${r.arenaNueva.nombre}</b>!</p>` : ''}
    <div class="botonera"><button class="btn-amarillo" data-cerrar>¡Vamos!</button></div>`);
  sonido.play('cofre');
}

function nuevaSala() {
  cerrarSala();
  const s = new Sala();
  sala = s;
  amigo = null;
  revancha = { yo: false, otro: false };
  s.alConectar = () => {
    if (sala !== s) return;
    s.enviar({ t: 'hola', v: VERSION_RED, nombre: perfil.nombre, trofeos: perfil.trofeos, mazo: perfil.mazo, mazoZombi: perfil.mazoZombi, cod: amigos.red.codigo });
    const espera = document.getElementById('salaEspera');
    if (espera) espera.textContent = '¡Tu amigo entró! Preparando la batalla…';
  };
  s.alMensaje = (m) => { if (sala === s) mensajeRed(m); };
  s.alFoto = (buf) => { if (sala === s) fotoRed(buf); };
  s.alVolver = () => { if (sala === s) volvioAmigo(); };
  s.alCortar = () => { if (sala === s) seCorto(); };
  s.alError = (e) => { if (sala === s) errorSala(e); };
  s.alEsperar = (que) => {
    const t = document.getElementById('salaEspera'), n = document.getElementById('salaNota');
    if (sala !== s || !t) return;
    t.textContent = que === 'sala' ? 'Esperando a que tu amigo vuelva al juego…' : 'Conectando con tu amigo…';
    if (n) n.innerHTML = que === 'sala' ? `Debe estar en otra app. Decile que <b>vuelva a abrir el juego</b>: apenas entre, se conectan solos.<br><small>Si no pasa nada, fijate que el código sea ${s.codigo}.</small>` : 'Está tardando un poco más de lo normal…';
  };
  pantallaDespierta(true);
  return s;
}

// Que la pantalla no se apague mientras esperan o juegan
let candado = null;
async function pantallaDespierta(si) {
  if (!si) { const c = candado; candado = null; if (c) c.release?.().catch(() => {}); return; }
  if (candado || !navigator.wakeLock || document.hidden) return;
  try { const c = await navigator.wakeLock.request('screen'); c.addEventListener('release', () => { if (candado === c) candado = null; }); if (sala) candado = c; else c.release().catch(() => {}); } catch (e) { /* no se puede: nada */ }
}

function cerrarSala(avisar = false) {
  const s = sala;
  sala = null;
  if (!s) return;
  amigos.terminarReto();
  pantallaDespierta(false);
  if (avisar) { s.enviar({ t: 'chau' }); setTimeout(() => s.cerrar(), 400); } else s.cerrar();
}

// para: código del amigo al que se desafía. Si no, la sala muestra a los que están conectados, el link y el código
async function crearSala(para = null) {
  sonido.play('boton');
  const s = nuevaSala();
  const [ic, nombre] = DE_A_DOS[tipoSala];
  const { caja } = modal(`<h2 data-sala>${ic} ${nombre}</h2>
    ${para ? `${amigos.htmlReto(para)}<p id="salaEstado">Armando la batalla…</p>
    <p class="esperando"><span class="ruedita"></span> <span id="salaEspera">Conectando…</span></p>
    <div class="botonera oculto"><button class="btn-verde btn-chico" id="btnCompartir" disabled>Avisarle por WhatsApp</button></div>
    <p class="def-nota" id="salaNota">Dejá el juego abierto acá: cuando acepta, arranca solo.</p>`
    : `<p id="salaEstado">Creando la sala…</p>
    <div class="codigo-sala" id="salaCodigo">· · ·</div>
    <div class="botonera"><button class="btn-verde" id="btnCompartir" disabled>Mandar invitación</button><button class="btn-azul btn-chico" id="btnCopiar" disabled>Copiar link</button></div>
    <div class="sala-amigos oculto" id="salaAmigos"></div>
    <p class="esperando"><span class="ruedita"></span> <span id="salaEspera">Conectando…</span></p>
    <p class="def-nota" id="salaNota">Si le mandás el link, <b>volvé acá</b> y dejá el juego abierto: cuando tu amigo lo toca, arranca solo.</p>`}
    <div class="botonera"><button class="btn-gris btn-chico" id="btnCancelarSala">Cancelar</button></div>`, { cerrable: false });
  caja.querySelector('#btnCancelarSala').onclick = () => { sonido.play('boton'); cerrarSala(true); cerrarModal(); };
  try {
    const codigo = await s.crear();
    if (sala !== s) { s.cerrar(); return; }
    const b = caja.querySelector('#btnCompartir'), c = caja.querySelector('#btnCopiar');
    b.disabled = false;
    b.onclick = () => compartirSala(codigo, caja);
    amigos.salaLista(codigo, tipoSala, para);
    if (para) return;
    caja.querySelector('#salaCodigo').textContent = codigo;
    caja.querySelector('#salaEstado').textContent = 'Mandale la invitación a tu amigo (o pasale este código):';
    if (!s.conectada) caja.querySelector('#salaEspera').textContent = 'Esperando a tu amigo…';
    c.disabled = false;
    c.onclick = () => compartirSala(codigo, caja, true);
  } catch (e) {
    if (sala === s) errorSala(e);
  }
}

function linkSala(codigo) {
  const u = new URL(location.href);
  u.search = `?sala=${codigo}`;
  u.hash = '';
  return u.href;
}

async function compartirSala(codigo, caja, copiar = false) {
  sonido.play('boton');
  const url = linkSala(codigo);
  const texto = tipoSala === 'caos1p'
    ? `🤯 Te desafío al CAOS EN PRIMERA PERSONA en Fortines: vos sos el personaje y hay potenciadores locos. Entrá con este link (código ${codigo}):`
    : tipoSala === 'primera'
    ? `👁️ Te desafío en primera persona en Fortines: vos sos el personaje. Entrá con este link (código ${codigo}):`
    : tipoSala === 'caos'
    ? `🌪️ Te desafío al MODO CAOS en Fortines: potenciadores locos al azar en plena batalla. Entrá con este link (código ${codigo}):`
    : tipoSala === 'defensa'
    ? `¡Vení a defender el fortín conmigo en Fortines! Entrá con este link (código ${codigo}):`
    : tipoSala === 'zombi'
    ? (perfil.rolZombi === 'zombi' ? `🧟 Vas a ser humano y yo te ataco con zombis en Fortines. A ver si aguantás (código ${codigo}):` : `🧟 Te toca ser zombi y yo defiendo en Fortines. Vení si te animás (código ${codigo}):`)
    : `¡Te desafío a un duelo en Fortines! Entrá con este link (código ${codigo}):`;
  if (navigator.share && !copiar) {
    try { await navigator.share({ title: 'Fortines: Duelo de Torres', text: texto, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const estado = caja.querySelector('#salaEstado');
  try {
    await navigator.clipboard.writeText(copiar ? url : `${texto} ${url}`);
    estado.textContent = '¡Copiado! Pegalo en WhatsApp y volvé acá.';
  } catch (e) {
    estado.innerHTML = 'Mandale este link a tu amigo:<br><small style="user-select:text;-webkit-user-select:text;word-break:break-all"></small>';
    estado.querySelector('small').textContent = url;
  }
}

function pedirCodigo(pre = '') {
  sonido.play('boton');
  const { caja } = modal(`<h2>Entrar a una sala</h2><p>Escribí el código que te pasó tu amigo.</p>
    <input class="campo codigo" id="campoCodigo" maxlength="12" placeholder="PUMA-482" autocomplete="off" autocapitalize="characters" enterkeyhint="go">
    <p class="error-sala" id="codigoError"></p>
    <div class="botonera"><button class="btn-amarillo" id="btnEntrar">Entrar</button></div>`);
  const campo = caja.querySelector('#campoCodigo');
  campo.value = pre;
  setTimeout(() => campo.focus(), 80);
  const ok = () => {
    const c = normalizarCodigo(campo.value);
    if (!c) { caja.querySelector('#codigoError').textContent = 'El código es una palabra y tres números, por ejemplo PUMA-482.'; campo.focus(); return; }
    unirseSala(c);
  };
  caja.querySelector('#btnEntrar').onclick = ok;
  campo.onkeydown = (e) => { if (e.key === 'Enter') ok(); };
}

async function unirseSala(codigo) {
  sonido.play('boton');
  const s = nuevaSala();
  const { caja } = modal(`<h2 data-sala>Sala ${codigo}</h2>
    <p class="esperando"><span class="ruedita"></span> <span id="salaEspera">Conectando con tu amigo…</span></p>
    <p class="def-nota" id="salaNota"></p>
    <div class="botonera"><button class="btn-gris btn-chico" id="btnCancelarSala">Cancelar</button></div>`, { cerrable: false });
  caja.querySelector('#btnCancelarSala').onclick = () => { sonido.play('boton'); cerrarSala(true); cerrarModal(); };
  try {
    await s.unirse(codigo);
  } catch (e) {
    if (sala === s) errorSala(e, codigo);
  }
}

function errorSala(e, codigo = null) {
  cerrarSala();
  if (pantalla !== 'lobby') { mostrar('lobby'); irPagina('pagBatalla'); }
  const { caja } = modal(`<h2>No se pudo conectar</h2><p>${textoError(e && e.type)}</p>
    <div class="botonera"><button class="btn-amarillo" id="btnReintentar">Probar de nuevo</button></div>`);
  caja.querySelector('#btnReintentar').onclick = () => (codigo ? unirseSala(codigo) : menuSala());
}

// en plena partida, con el mapa de siempre o en primera persona
const enPelea = () => pantalla === 'batalla' || pantalla === 'fps';

function mensajeRed(m) {
  switch (m.t) {
    case 'hola':
      if (m.v !== VERSION_RED) { errorSala({ type: 'version' }); return; }
      amigo = {
        nombre: String(m.nombre || 'Tu amigo').slice(0, 12),
        trofeos: Math.max(0, Math.floor(+m.trofeos) || 0),
        mazo: mazoValido(m.mazo) ? [...m.mazo] : [...MAZO_BASE],
        mazoZombi: mazoValido(m.mazoZombi) && m.mazoZombi.every((id) => ZOMBIS.includes(id)) ? [...m.mazoZombi] : ZOMBIS.slice(0, 8),
        cod: normalizarAmigo(m.cod),
      };
      amigos.terminarReto(amigo.cod);
      amigos.red.cambioEstado();
      if (sala.anfitrion) empezarAmistosa();
      break;
    case 'inicio':
      if (!sala.anfitrion && amigo && Array.isArray(m.mazos) && m.mazos.every(mazoValido)) prepararVS(m);
      break;
    case 'listo':
      listos1p.otro = true;
      arrancarJuntos();
      break;
    case 'no3d':
      sin3D(false);
      break;
    case 'soy':
      if (modo === 'anfitrion' && amigo1p && pantalla === 'fps') amigo1p.tomar(m.id | 0);
      break;
    case 'ev':
      if (modo === 'invitado' && vista && enPelea()) vista.recibirEventos(m.tt, m.ev);
      break;
    case 'r':
      if (modo === 'invitado' && vista) {
        vista.respuesta(m);
        if (primera && m.u) primera.espero = { id: m.u, t: primera.t };
        if (m.res === 'elixir') { toast('¡Te falta elixir!'); sonido.play('error'); }
        else if (m.res === 'zona') { toast('No podés tirarla ahí'); sonido.play('error'); }
        else if (m.res === 'lleno') { toast('Ya tenés demasiadas tropas en el campo'); sonido.play('error'); }
        else if (m.res === 'espera') { toast('Esperá a que salga la oleada'); sonido.play('error'); }
      }
      break;
    case 'tor':
      // el invitado tiró su Tormenta
      if (modo === 'anfitrion' && defensa && pantalla === 'batalla' && B && B.fase !== 'fin' && B.tormenta) B.tormenta(1, +m.x, +m.y);
      break;
    case 'j':
      if (modo === 'anfitrion') jugadaAmigo(m);
      break;
    case 'caos':
      if (modo === 'invitado' && caos && vista) caosDelAnfitrion(m);
      break;
    case 'elige':
      if (modo === 'anfitrion' && caos && B && B.eligiendo && B.eligiendo.ronda === m.r) { B.elegir(1, m.i | 0); }
      break;
    case 'rendirse':
      if (modo === 'anfitrion' && enPelea() && B && B.fase !== 'fin') {
        if (defensa) seguirSolo();
        else { B.terminar(0, 'rendicion'); if (primera) { primera.eventos(); enviarFoto(); } }
      }
      break;
    case 'rev':
      revancha.otro = true;
      pintarRevancha();
      if (sala.anfitrion && revancha.yo) empezarAmistosa();
      break;
    case 'emo':
      if (pantalla === 'batalla') mostrarGlobo(1, m.i);
      else if (pantalla === 'fps' && primera && EMOTES[m.i | 0]) primera.globo(EMOTES[m.i | 0]);
      break;
    case 'chau':
      seCorto(true);
      break;
    case 'llena':
      errorSala({ type: 'llena' });
      break;
  }
}

// el anfitrión arma la batalla y le avisa al amigo
function empezarAmistosa() {
  const cfg = { t: 'inicio', modo: tipoSala, semilla: (Math.random() * 1e9) | 0, paleta: paletaElegida(), mazos: [perfil.mazo, amigo.mazo] };
  if (tipoSala === 'zombi') {
    // el que creó la sala eligió quién es zombi: ese juega con su mazo zombi
    const yoZombi = perfil.rolZombi === 'zombi';
    cfg.mazos = yoZombi ? [perfil.mazoZombi, amigo.mazo] : [perfil.mazo, amigo.mazoZombi];
    cfg.zombi = yoZombi ? 0 : 1;
  }
  sala.enviar({ ...cfg, mazos: [cfg.mazos[1], cfg.mazos[0]], zombi: cfg.zombi === undefined ? undefined : 1 - cfg.zombi });
  prepararVS(cfg);
}

function prepararVS(cfg) {
  if (!sala || !amigo) return;
  cerrarModal();
  revancha = { yo: false, otro: false };
  modo = sala.anfitrion ? 'anfitrion' : 'invitado';
  rival = { nombre: amigo.nombre, trofeos: amigo.trofeos };
  const def = cfg.modo === 'defensa', zom = cfg.modo === 'zombi', pri = cfg.modo === 'primera' || cfg.modo === 'caos1p';
  amigo1p = null;
  if (zom && !sala.anfitrion) toast(cfg.zombi === 0 ? '🧟 Te toca ser ZOMBI: jugás con tu mazo zombi' : '🧍 Te toca ser HUMANO: defendete de los zombis');
  const vs = armarVS({ nombre: amigo.nombre, trofeos: amigo.trofeos, mazoRival: cfg.mazos[1], miMazo: cfg.mazos[0], buscar: def ? 'Defensa' : zom ? 'Zombis' : cfg.modo === 'caos1p' ? 'Caos en 1ª persona' : pri ? 'Primera persona' : cfg.modo === 'caos' ? 'Modo Caos' : 'Amistosa', juntos: def, texto: def ? 'JUNTOS' : 'VS' });
  setTimeout(() => vs.listo(), 400);
  if (pri) { primeraAmigo(cfg, vs); return; }
  const s = sala;
  setTimeout(() => {
    if (sala !== s || !s.conectada || pantalla !== 'buscando') return;
    empezarBatalla(cfg);
    salirVS();
  }, 2700);
}

function enviarFoto() {
  if (!sala) return;
  fotoK++;
  const f = foto(B, fotoK, [], !defensa);
  if (amigo1p) f.ack = amigo1p.visto;
  // los eventos van por el canal seguro (no se pueden perder); la foto, por el rápido
  if (salidaCaos) { salidaCaos = false; sala.enviar(estadoCaos(B)); }
  if (salidaEventos.length) { sala.enviar({ t: 'ev', tt: f.tt, ev: salidaEventos }); salidaEventos = []; }
  sala.enviarFoto(fotoBinaria(f, esperandoRed));
}

// foto de la batalla que manda el anfitrión
function fotoRed(buf) {
  if (modo === 'anfitrion' && amigo1p && new Uint8Array(buf, 0, 1)[0] === TIPO_CONTROL) { try { amigo1p.recibir(buf); } catch (e) { /* paquete roto */ } return; }
  if (modo !== 'invitado' || !vista || !enPelea()) return;
  let f = null;
  try { f = leerFoto(buf); } catch (e) { return; } // paquete roto: la próxima foto trae todo
  if (f) vista.recibir(f, performance.now());
}

// se recuperó la conexión después de un corte
function volvioAmigo() {
  const estaba = caidaDesde;
  caidaDesde = 0;
  if (!enPelea() || !B || B.fase === 'fin') return;
  if (vista) vista.olvidarJugadas();
  if (caos && modo === 'anfitrion') { salidaCaos = true; }
  if (primera && primera.yo && modo === 'invitado') sala.enviar({ t: 'soy', id: primera.yo.clase === 'torre' ? 0 : primera.yo.id });
  if (estaba) { toast('¡Volvió la conexión!'); sonido.play('boton'); }
}

// jugada que manda el invitado (viene con la arena dada vuelta)
function jugadaAmigo(m) {
  let res = 'fin';
  const antes = B ? B.sigId : 0;
  const x = +m.x, y = +m.y, slot = m.s | 0;
  if (!Number.isFinite(x) || !Number.isFinite(y) || slot < 0 || slot > 3) res = 'carta';
  else if (enPelea() && B && B.fase !== 'fin') {
    if (B.jug[1].mano[slot] !== m.c) res = 'carta';
    else res = defensa ? B.jugar(0, slot, x, y, 1) : B.jugar(1, slot, x, H - y);
  }
  // en primera persona el amigo se mete en la tropa que le salió
  const u = amigo1p && res === 'ok' && CARTAS[m.c].tipo === 'tropa' ? B.ents.find((e) => e.id >= antes && e.team === 1 && e.carta === m.c) : null;
  sala.enviar({ t: 'r', n: m.n, res, k: fotoK + 1, u: u ? u.id : undefined });
}

function intentarInvitado(slot, x, y) {
  if (B.fase === 'fin' || vista.slotsPendientes.has(slot) || !vista.ultima) return false;
  if (!sala || !sala.conectada || vista.pausa) { toast('Esperá: se está recuperando la conexión'); sonido.play('error'); return false; }
  const id = B.jug[0].mano[slot];
  const c = CARTAS[id];
  if (!c || B.eligiendo) return false;
  if (defensa && B.faseOla === 'pausa') { toast('Esperá a que salga la oleada'); sonido.play('error'); return false; }
  const costo = B.costoDe(0, id);
  if (B.jug[0].elixir < costo) { toast('¡Te falta elixir!'); sonido.play('error'); return false; }
  if (!B.zonaValida(0, id, x, y)) { toast('No podés tirarla ahí'); sonido.play('error'); return false; }
  jugadaN++;
  statsInv.jugadas++; statsInv.elixirGastado += costo;
  vista.anotarJugada(jugadaN, slot, costo, id, x, y);
  sala.enviar({ t: 'j', n: jugadaN, s: slot, c: id, x, y });
  vibrar('toque');
  R.fx.anillo(x, y, c.tipo === 'hechizo' ? c.stats.area : 1, 'rgba(150,200,255,', 0.35, 0.1);
  elegida = null;
  if (perfil.tutorial) $('tutorial').classList.add('oculto');
  for (const el of $('mano').children) el.classList.remove('elegida');
  return true;
}

function hudRed() {
  const el = $('senal');
  if (!sala) { el.className = 'senal b1'; $('senalTxt').textContent = ''; return; }
  const p = sala.ping, sil = sala.silencio;
  const barras = sil > 2.5 ? 1 : p < 130 ? 3 : p < 280 ? 2 : 1;
  el.className = `senal b${barras}`;
  $('senalTxt').textContent = sil > 2.5 ? '…' : p ? `${p} ms` : '';
}

// Si se corta la señal: el anfitrión frena la batalla (nadie pierde por un corte) y el invitado
// se vuelve a conectar solo. Si en ESPERA_VUELTA segundos no vuelve, se da por cortada.
function vigilarConexion() {
  if (modo === 'ia' || !B || B.fase === 'fin' || !enPelea()) {
    esperandoRed = false;
    if (textoLag) { textoLag = ''; $('lag').classList.add('oculto'); if (primera) primera.cartelRed(''); }
    return;
  }
  const ahora = performance.now();
  // abierta pero muda hace rato (cambio de wifi a datos, app en segundo plano): reconectar de cero
  if (sala && sala.conectada && sala.silencio > 6) sala.cortarPorSilencio();
  const caida = !sala || !sala.conectada;
  if (caida && !caidaDesde) caidaDesde = ahora;
  const sil = caida ? Infinity : sala.silencio;
  const pausaOtro = modo === 'invitado' && vista && vista.pausa;
  esperandoRed = modo === 'anfitrion' && (caida || sil > 2);
  const mal = caida || sil > 2 || pausaOtro;
  const nombre = amigo ? esc(amigo.nombre) : 'tu amigo';
  const quedan = Math.max(0, Math.ceil(ESPERA_VUELTA - (ahora - caidaDesde) / 1000));
  const txt = !mal ? '' : caida ? `Se cortó la conexión. Reconectando… ${quedan}` : `Esperando a ${nombre}…`;
  if (txt !== textoLag) {
    textoLag = txt;
    const html = txt ? `<span class="ruedita"></span> ${txt}` : '';
    if (primera) primera.cartelRed(html);
    else { $('lag').classList.toggle('oculto', !txt); if (txt) $('lag').innerHTML = html; }
  }
  if (caida && ahora - caidaDesde > ESPERA_VUELTA * 1000) cortarPartida();
}

// se perdió el amigo en plena batalla: gana el que queda
function cortarPartida() {
  if (!B || B.fase === 'fin') return;
  if (defensa && modo === 'anfitrion') { seguirSolo(); return; }
  cerrarSala();
  if (modo === 'anfitrion') B.terminar(0, 'desconexion');
  else {
    B.fase = 'fin'; B.ganador = 0; B.motivo = 'desconexion';
    B.eventos.push({ tipo: 'fin', ganador: 0, motivo: 'desconexion' });
  }
  if (primera) primera.eventos();
}

// definitivo: el amigo se fue a propósito (si no, en plena batalla se intenta recuperar la conexión)
function seCorto(definitivo = false) {
  if (enPelea() && modo !== 'ia' && B && B.fase !== 'fin') {
    if (definitivo || !sala) { cortarPartida(); return; }
    if (!caidaDesde) caidaDesde = performance.now();
    if (!sala.anfitrion) sala.reconectar();
    return;
  }
  cerrarSala();
  if (pantalla === 'resultado' && (modo !== 'ia' || defensa)) { pintarRevancha(); return; }
  if (pantalla === 'buscando') {
    cerrarPrimera();
    mostrar('lobby'); irPagina('pagBatalla');
    modal('<h2>Se cortó</h2><p>Se perdió la conexión con tu amigo antes de empezar.</p>');
    return;
  }
  if (pantalla === 'lobby' && modalAbierto() && $('modalCaja').querySelector('[data-sala]')) {
    modal('<h2>Se cortó</h2><p>Tu amigo se fue de la sala.</p><div class="botonera"><button class="btn-amarillo" data-cerrar>Bueno</button></div>');
  }
}

function menuRendirse() {
  if (pantalla !== 'batalla' || !B || B.fase === 'fin') return;
  if (defensa) { menuAbandonarDefensa(); return; }
  const { caja } = modal(`<h2>Batalla amistosa</h2><p>La batalla sigue mientras tanto.</p>
    <div class="botonera"><button class="btn-amarillo" data-cerrar>Volver</button></div>
    <div class="botonera"><button class="btn-rojo" id="btnRendirse">Rendirse</button></div>`);
  caja.querySelector('#btnRendirse').onclick = () => {
    cerrarModal();
    if (!B || B.fase === 'fin') return;
    if (modo === 'anfitrion') B.terminar(1, 'rendicion');
    else if (sala && sala.conectada) sala.enviar({ t: 'rendirse' });
    else cortarPartida();
  };
}

function menuAbandonarDefensa() {
  const { caja } = modal(`<h2>Defensa con amigo</h2><p>Las oleadas siguen mientras tanto.</p>
    <div class="botonera"><button class="btn-amarillo" data-cerrar>Volver</button></div>
    <div class="botonera"><button class="btn-rojo" id="btnRendirse">Abandonar</button></div>
    <p class="def-nota">${modo === 'anfitrion' ? 'Si abandonás se termina para los dos.' : 'Si abandonás, tu amigo sigue defendiendo solo.'}</p>`);
  caja.querySelector('#btnRendirse').onclick = () => {
    cerrarModal();
    if (!B || B.fase === 'fin') return;
    if (modo === 'anfitrion') { B.terminar(1, 'rendicion'); return; }
    if (sala && sala.conectada) sala.enviar({ t: 'rendirse' });
    B.fase = 'fin'; B.ganador = 1; B.motivo = 'rendicion';
    B.eventos.push({ tipo: 'fin', ganador: 1, motivo: 'rendicion' });
  };
}

function armarEmotes() {
  const cont = $('emotes');
  cont.innerHTML = '';
  EMOTES.forEach((txt, i) => {
    const b = document.createElement('button');
    b.textContent = txt;
    b.onclick = () => {
      cont.classList.add('oculto');
      const ahora = performance.now();
      if (ahora - ultimoEmote < 1500) return;
      ultimoEmote = ahora;
      if (sala) sala.enviar({ t: 'emo', i });
      mostrarGlobo(0, i);
    };
    cont.appendChild(b);
  });
}

function mostrarGlobo(team, i) {
  const txt = EMOTES[i | 0];
  if (!txt || !R.L) return;
  const cont = $('globos');
  for (const g of cont.querySelectorAll(`.globo.t${team}`)) g.remove();
  const g = document.createElement('div');
  g.className = `globo t${team} ${team ? 'rival' : ''}`;
  g.textContent = txt;
  // arriba de la torre del rey propia, o abajo de la del rival (en la Defensa, los dos abajo)
  g.style.left = R.X(defensa && team === 1 ? 5 : 9) + 'px';
  g.style.top = (team === 0 ? R.Y(26.6) : defensa ? R.Y(22.5) : R.Y(5.6) + 46) + 'px';
  cont.appendChild(g);
  if (team === 1) sonido.play('carta');
  setTimeout(() => g.remove(), 2500);
}

function mostrarResultadoAmistoso(enPrimera = false) {
  const g = B.ganador;
  anotarFin({ partida: 1, victoria: g === 0 ? 1 : 0, corona: B.coronas[0], tres: g === 0 && B.coronas[0] === 3 ? 1 : 0, amigo: 1 });
  anotarPartida({ modo: zombiTeam >= 0 ? 'zombi' : enPrimera ? 'primera' : 'amigo', g, rival: amigo ? amigo.nombre : 'Tu amigo', cor: [B.coronas[0], B.coronas[1]] });
  mostrar('resultado');
  confeti(g === 0);
  const t = $('resTitulo');
  t.textContent = g === 0 ? '¡GANASTE!' : g === 1 ? 'PERDISTE' : 'EMPATE';
  t.className = `res-titulo ${g === 1 ? 'perdiste' : g === -1 ? 'empate' : ''}`;
  $('resRival').textContent = amigo ? amigo.nombre : 'Tu amigo';
  limpiarRes();
  let ms = coronasResultado(B.coronas) + 150;
  const motivo = textoMotivo(B.motivo, g);
  const prem = [{ html: `${ico('amigos')} ${enPrimera ? (caos ? 'Caos en primera persona' : 'Primera persona') : 'Batalla amistosa'}` }];
  if (motivo) prem.push({ html: motivo, clase: 'chico' });
  const cuenta = amigo && amigos.resultado(amigo.cod, amigo.nombre, g);
  if (cuenta && cuenta.g + cuenta.p > 1) prem.push({ html: `${ico('espadas')} Vienen ${cuenta.g} a ${cuenta.p}`, clase: 'chico' });
  ms = premiosResultado(prem, ms);
  statsResultado(modo === 'invitado' ? statsInv : B.stats?.[0], ms + 100, enPrimera ? marcaPrimera : null);
  if (enPrimera && marcaPrimera) medallasResultado(marcaPrimera, ms + 700); else $('resMisiones').innerHTML = '';
  $('btnAceptar').textContent = 'Salir';
  $('btnAceptar').onclick = () => {
    limpiarRes();
    sonido.play('boton');
    cerrarSala(true);
    modo = 'ia';
    $('btnRevancha').classList.add('oculto');
    $('btnAceptar').onclick = null;
    volverAlLobby(() => { $('btnAceptar').textContent = 'Aceptar'; });
  };
  $('btnRevancha').onclick = () => {
    if (!sala || !sala.conectada || revancha.yo) return;
    sonido.play('boton');
    revancha.yo = true;
    sala.enviar({ t: 'rev' });
    pintarRevancha();
    if (sala.anfitrion && revancha.otro) empezarAmistosa();
  };
  pintarRevancha();
}

function pintarRevancha() {
  if (pantalla !== 'resultado' || modo === 'ia') return;
  const b = $('btnRevancha'), t = $('resEstado');
  const conectada = !!(sala && sala.conectada);
  const otraVez = defensa ? 'Otra vez' : 'Revancha';
  b.classList.toggle('oculto', !conectada);
  b.disabled = revancha.yo;
  if (!conectada) t.textContent = 'Tu amigo se fue de la sala.';
  else if (revancha.yo) { t.textContent = 'Esperando a tu amigo…'; b.textContent = otraVez; }
  else if (revancha.otro) { t.textContent = defensa ? '¡Tu amigo quiere jugar otra vez!' : '¡Tu amigo quiere la revancha!'; b.textContent = defensa ? '¡Dale, otra vez!' : '¡Aceptar revancha!'; }
  else { t.textContent = ''; b.textContent = otraVez; }
}

// ================================================================ ajustes

function ajustes() {
  sonido.play('boton');
  const g = graficos();
  const { caja } = modal(`<h2>Ajustes</h2>
    <div class="aj-grupo"><div class="aj-tit">Sonido</div>
      <div class="ajuste"><span>🔊 Efectos</span><button class="interruptor ${sonido.activo ? 'si' : ''}" id="swSonido"></button></div>
      <input type="range" class="deslizador" id="volFx" min="0" max="100" value="${Math.round(sonido.vol * 100)}" aria-label="Volumen de efectos">
      <div class="ajuste"><span>🎵 Música</span><button class="interruptor ${sonido.musicaActiva ? 'si' : ''}" id="swMusica"></button></div>
      <input type="range" class="deslizador" id="volMus" min="0" max="100" value="${Math.round(sonido.volMusica * 100)}" aria-label="Volumen de la música">
    </div>
    <div class="aj-grupo"><div class="aj-tit">Juego</div>
      <div class="ajuste"><span>✨ Gráficos</span><div class="segmentado" id="segGraficos">${['auto', 'alta', 'ligera'].map((x) => `<button data-g="${x}" class="${x === g ? 'si' : ''}">${{ auto: 'Auto', alta: 'Ultra', ligera: 'Ligera' }[x]}</button>`).join('')}</div></div>
      <div class="aj-nota" id="notaGraficos"></div>
      <div class="ajuste"><span>📳 Vibración</span><button class="interruptor ${vibracionActiva() ? 'si' : ''}" id="swVibrar"></button></div>
      <div class="ajuste"><span>🎙️ Locutor</span><button class="interruptor ${locutorActivo() ? 'si' : ''}" id="swLocutor"></button></div>
      <div class="ajuste"><span>🗣️ Voces de las cartas</span><button class="interruptor ${sonido.vocesActivas ? 'si' : ''}" id="swVoces"></button></div>
      <div class="ajuste"><span>💥 Números de daño</span><button class="interruptor ${numerosActivos() ? 'si' : ''}" id="swNumeros"></button></div>
      <div class="ajuste"><span>✏️ Tu nombre: <b>${esc(perfil.nombre && perfil.nombre !== 'Vos' ? perfil.nombre : 'sin nombre')}</b></span><button class="btn-azul btn-chico" id="btnAjNombre">Cambiar</button></div>
    </div>
    ${htmlAjustes()}
    <details class="aj-grupo aj-reglas"><summary class="aj-tit">📖 Cómo se juega</summary>
    <ul class="reglas">
      <li><b>Arrastrá cartas</b> a tu lado de la arena. Cada una gasta elixir, que se recarga solo.</li>
      <li>Las tropas avanzan por su carril, <b>cruzan los puentes</b> y atacan lo que encuentran.</li>
      <li>Cada torre lateral que tirás es <b>una corona</b>. Si tirás la del rey, ganás al instante.</li>
      <li>Al terminar el tiempo gana el que tiene más coronas. Si hay empate, <b>muerte súbita</b>.</li>
      <li>En <b>Cartas</b>, mantené apretada una carta y arrastrala para armar tu mazo. Tenés <b>3 mazos</b> para guardar.</li>
      <li>Todos los días hay <b>misiones</b>, un <b>regalo</b> y <b>ofertas</b> nuevas en la tienda.</li>
      <li>Si no te gusta la <b>vibración</b>, el <b>locutor</b>, las <b>voces de las cartas</b> o los <b>números de daño</b>, los apagás acá arriba.</li>
    </ul></details>
    <div class="ajuste-version">Fortines v3.7.1</div>
    <div class="botonera"><button class="btn-rojo btn-chico" id="btnReiniciar">Borrar progreso</button></div>`);
  const notas = { auto: 'Usa lo que tu celular aguante: si va lento, baja el detalle.', alta: 'Todo al máximo: definición, sombras y detalle. Gasta más batería.', ligera: 'Menos detalle, más fluido en celulares viejos.' };
  const nota = () => { caja.querySelector('#notaGraficos').textContent = notas[graficos()]; };
  nota();
  caja.querySelector('#swSonido').onclick = (e) => { e.currentTarget.classList.toggle('si', sonido.alternar()); sonido.play('boton'); };
  caja.querySelector('#swVibrar').onclick = (e) => { const si = !vibracionActiva(); ponerVibracion(si); e.currentTarget.classList.toggle('si', si); sonido.play('boton'); vibrar('fuerte'); };
  caja.querySelector('#swLocutor').onclick = (e) => { const si = !locutorActivo(); ponerLocutor(si); e.currentTarget.classList.toggle('si', si); sonido.play('boton'); if (si) sonido.hablar('¡Barrida!', { pitch: 1.05, rate: 1.12 }); };
  caja.querySelector('#swVoces').onclick = (e) => { const si = sonido.alternarVoces(); e.currentTarget.classList.toggle('si', si); sonido.play('boton'); if (si) sonido.decir('¡Sale choripán!', { pitch: 0.8, prio: 4 }); };
  caja.querySelector('#swNumeros').onclick = (e) => { const si = !numerosActivos(); localStorage.setItem('fortines-numeros', si ? 'si' : 'no'); R.numeros = si; e.currentTarget.classList.toggle('si', si); sonido.play('boton'); };
  caja.querySelector('#swMusica').onclick = (e) => { e.currentTarget.classList.toggle('si', sonido.alternarMusica()); sonido.play('boton'); };
  const fx = caja.querySelector('#volFx'), mus = caja.querySelector('#volMus');
  const pintarRango = (el) => el.style.setProperty('--v', el.value + '%');
  pintarRango(fx); pintarRango(mus);
  fx.oninput = () => { sonido.ponerVolumen(fx.value / 100); pintarRango(fx); };
  fx.onchange = () => sonido.play('moneda');
  mus.oninput = () => { sonido.ponerVolMusica(mus.value / 100); pintarRango(mus); };
  caja.querySelector('#segGraficos').onclick = (e) => {
    const b = e.target.closest('[data-g]');
    if (!b) return;
    sonido.play('boton');
    localStorage.setItem('fortines-graficos', b.dataset.g);
    olvidarTopes();
    for (const x of caja.querySelectorAll('#segGraficos button')) x.classList.toggle('si', x === b);
    nota();
  };
  const bi = caja.querySelector('#btnInstalar'), ok = caja.querySelector('#apGuardado');
  if (bi) bi.onclick = menuInstalar;
  if (ok) estaGuardado().then((si) => { ok.textContent = si ? '✓ Anda sin internet' : ''; });
  caja.querySelector('#btnCuenta').onclick = menuCuenta;
  caja.querySelector('#btnAjNombre').onclick = () => { sonido.play('boton'); pedirNombre(() => { cerrarModal(); repintar(); }, true); };
  caja.querySelector('#btnReiniciar').onclick = () => {
    const { caja: c2 } = modal(`<h2>¿Borrar todo?</h2><p>Se pierden los trofeos, el oro, las cartas y los cofres. No se puede deshacer.</p>
      <div class="botonera"><button class="btn-gris" data-cerrar>Cancelar</button><button class="btn-rojo" id="btnBorrarSi">Borrar</button></div>`);
    c2.querySelector('#btnBorrarSi').onclick = () => { reiniciarPerfil(); cerrarModal(); irPagina('pagBatalla'); };
  };
}

// Lucecitas que suben despacio por el fondo del menú
function fondoLobby() {
  const f = $('lobbyFondo');
  f.innerHTML = Array.from({ length: 16 }, () => `<i style="left:${(Math.random() * 100).toFixed(1)}%;--t:${(9 + Math.random() * 10).toFixed(1)}s;--d:-${(Math.random() * 18).toFixed(1)}s;--s:${(3 + Math.random() * 5).toFixed(1)}px;--x:${Math.round(Math.random() * 60 - 30)}px"></i>`).join('');
}

function bienvenida() {
  modal(`<h2>¡Bienvenido a Fortines!</h2>
    <p>Destruí las torres del rival con tus cartas y defendé las tuyas.</p>
    <div class="tabla-stats" style="grid-template-columns:1fr">
      <div><small>1 · Elixir</small><b style="font-size:16px">Cada carta cuesta elixir. Se recarga solo hasta 10.</b></div>
      <div><small>2 · Cartas</small><b style="font-size:16px">Arrastralas a tu lado de la arena. Tenés 4 en la mano y van rotando.</b></div>
      <div><small>3 · Coronas</small><b style="font-size:16px">Cada torre lateral es una corona. La del rey son tres y gana la partida.</b></div>
      <div><small>4 · Progreso</small><b style="font-size:16px">Ganá trofeos, abrí cofres, mejorá cartas y desbloqueá arenas nuevas.</b></div>
    </div>
    <div class="botonera"><button class="btn-gris btn-chico" id="btnTengo">Ya tengo cuenta</button><button class="btn-amarillo" data-cerrar>¡A jugar!</button></div>`).caja.querySelector('#btnTengo').onclick = () => { sonido.play('boton'); traerCuenta(); };
}

// Un celular donde ya se jugó algo: ahí vale la pena ofrecer llevarse la cuenta
const tieneProgreso = () => perfil.stats.victorias + perfil.stats.derrotas + perfil.stats.empates > 0 || perfil.trofeos > 0 || amigos.red.d.lista.length > 0;

// Hay una versión nueva ya bajada: en la portada entra sola; en el menú se ofrece y no se interrumpe nada
function hayVersionNueva() {
  if (pantalla === 'inicio' && !entrando) { actualizar(); return; }
  $('btnNueva').classList.remove('oculto');
}

// El botón "atrás" de la app de Android. Devuelve si el juego hizo algo con él.
function atras() {
  if (modalAbierto()) { const b = $('modalCaja').querySelector('[data-cerrar]'); if (b) b.click(); return true; }
  if (pantalla === 'lobby' && paginaActual !== 'pagBatalla') { irPagina('pagBatalla'); return true; }
  return ['batalla', 'fps', 'buscando'].includes(pantalla); // en plena partida no se sale por un toque sin querer
}

// ================================================================ arranque

// Safari en iPhone ignora "user-scalable=no": hay que frenar a mano el zoom con dos dedos y con doble toque.
// Si igual se llega a agrandar, se vuelve al tamaño normal solo.
function bloquearZoom() {
  const frenar = (e) => e.preventDefault();
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, frenar, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault(); }, { passive: false });
  // Doble toque = zoom en Safari. Solo cuenta como doble toque si fueron dos toques cortos, quietos y cerca
  // (no un deslizamiento): ahí se frena el zoom y el segundo toque se convierte en click a mano.
  let inicio = null, ultimo = null;
  document.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    inicio = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, ts: e.timeStamp } : null;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0];
    const toque = inicio && e.touches.length === 0 && e.timeStamp - inicio.ts < 300 && Math.hypot(t.clientX - inicio.x, t.clientY - inicio.y) < 12
      ? { x: t.clientX, y: t.clientY, ts: e.timeStamp } : null;
    inicio = null;
    const enCampo = e.target.closest && e.target.closest('input, textarea');
    if (toque && ultimo && !enCampo && toque.ts - ultimo.ts < 350 && Math.hypot(toque.x - ultimo.x, toque.y - ultimo.y) < 45) {
      e.preventDefault();
      if (e.target.click) e.target.click();
      ultimo = null;
      return;
    }
    ultimo = toque;
  }, { passive: false });
  document.addEventListener('dblclick', frenar, { passive: false });
  // red de seguridad: si la pantalla quedó agrandada, volver a escala 1
  const meta = document.querySelector('meta[name=viewport]');
  const base = meta.content;
  const vv = window.visualViewport;
  if (vv) {
    let arreglando = false;
    vv.addEventListener('resize', () => {
      if (vv.scale <= 1.01 || arreglando) return;
      arreglando = true;
      meta.content = base.replace('initial-scale=1', 'initial-scale=0.99');
      requestAnimationFrame(() => { meta.content = base; window.scrollTo(0, 0); arreglando = false; });
    });
  }
}
bloquearZoom();

// Mientras se ve la portada se dejan pintadas todas las cartas: después los menús abren sin tirones
const FRASES_CARGA = ['Afilando los facones…', 'Calentando el agua para el mate…', 'Ensillando los caballos…', 'Cargando el meteorito…', 'Despertando a los zombis…', 'Prendiendo el fuego…'];
async function precargar() {
  const faltan = [...new Set([...perfil.mazo, ...IDS])], total = faltan.length, t0 = performance.now(), minimo = 1500;
  $('cargaTxt').textContent = FRASES_CARGA[(Math.random() * FRASES_CARGA.length) | 0];
  await new Promise((r) => setTimeout(r, 250));
  let k = 0;
  while (pantalla === 'inicio') {
    const fin = performance.now() + 7;
    while (k < total && performance.now() < fin) imgCarta(faltan[k++]);
    const p = Math.min(k / total, (performance.now() - t0) / minimo);
    $('cargaRelleno').style.width = `${Math.min(100, p * 100)}%`;
    if (p >= 1) break;
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  }
  for (const t of Object.keys(TIPOS_COFRE)) imgCofre(t);
  $('arranque').classList.add('lista');
}

let entrando = false; // ya tocó la portada
async function iniciar() {
  ponerIconos();
  armarPaginas();
  ponerPagina(paginaActual);
  paginador.ir(PAGINAS.indexOf(paginaActual));
  armarToques({ vibrar, enMenu: () => !['batalla', 'fps', 'buscando'].includes(pantalla) });
  // los emojis que aparezcan en los menús se cambian solos por los íconos del juego
  const ojo = new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) { if (n.nodeType === 1) iconizar(n); else if (n.nodeType === 3 && n.isConnected) iconizar(n.parentElement); } });
  for (const id of ['modalCaja', 'lobby', 'resultado', 'toast']) ojo.observe($(id), { childList: true, subtree: true });
  addEventListener('resize', () => { if (pantalla === 'lobby') pintarArenaLobby(); });
  for (const id of document.querySelectorAll('.coronas i')) id.innerHTML = ICONOS.corona;
  try { await Promise.race([Promise.all([document.fonts.load('20px Lilita'), document.fonts.load('800 14px Nunito')]), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* sin fuente */ }
  desbloquearPorArena();
  misionesHoy();
  pintarPortada();
  armarAmigos();
  prepararVentanas({ modal, sonido, esc, tieneProgreso });
  $('evInstalar').classList.toggle('oculto', instalado());
  $('evInstalar').addEventListener('click', menuInstalar);
  $('btnNueva').addEventListener('click', () => { sonido.play('boton'); $('btnNueva').disabled = true; actualizar(); });
  configurarControles();
  // ?sala=PUMA-482: vino de una invitación de un amigo
  const q = new URLSearchParams(location.search);
  let salaLink = normalizarCodigo(q.get('sala'));
  if (salaLink) {
    $('tocaTxt').textContent = 'Entrar a la sala';
    history.replaceState(null, '', location.pathname);
  }
  // ?amigo=K7P3MQ: el link para agregarse de amigos
  let amigoLink = normalizarAmigo(q.get('amigo')) && { c: normalizarAmigo(q.get('amigo')), llave: (q.get('k') || '').slice(0, 20), nombre: q.get('de') };
  if (amigoLink) history.replaceState(null, '', location.pathname);
  $('inicio').addEventListener('click', (e) => {
    if (entrando) return;
    entrando = true;
    cuidarDatos();
    sonido.desbloquear();
    sonido.play('entrar');
    vibrar('golpe');
    chispear(e.clientX || innerWidth / 2, e.clientY || innerHeight * 0.85, { n: 24, vel: 420, tam: 7, anillo: 130, colores: ['#fff6c8', '#ffb43a', '#ffffff'] });
    $('inicio').classList.add('saliendo');
    if (portada) portada.salir();
    setTimeout(() => volverAlLobby(() => {
      amigos.red.arrancar();
      if (portada) portada.parar();
      if (salaLink) {
        const c = salaLink;
        salaLink = null;
        pedirNombre(() => unirseSala(c));
      } else if (amigoLink) {
        const l = amigoLink;
        amigoLink = null;
        pedirNombre(() => amigos.porLink(l));
      } else if (perfil.tutorial && !perfil.stats.victorias && !perfil.stats.derrotas) bienvenida();
    }), 160);
  });
  precargar();
  for (const b of document.querySelectorAll('.nav-abajo button')) b.addEventListener('click', () => { if (b.dataset.pag === paginaActual) { $(paginaActual).scrollTo({ top: 0, behavior: 'smooth' }); return; } sonido.play('pestana'); irPagina(b.dataset.pag); });
  $('btnBatalla').addEventListener('click', buscarRival);
  $('btnAmigo').addEventListener('click', menuAmigos);
  $('evAmigos').addEventListener('click', menuAmigos);
  $('btnDefensa').addEventListener('click', menuDefensa);
  $('btnComandante').addEventListener('click', menuComandante);
  $('btnCaos').addEventListener('click', menuCaos);
  $('caos').addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) elegirCaos(+b.dataset.i); });
  $('modsRival').addEventListener('click', tocarMod);
  $('modsYo').addEventListener('click', tocarMod);
  $('btnPrimera').addEventListener('click', menuPrimera);
  $('btnZombis').addEventListener('click', () => menuZombis());
  for (const [id, m] of [['mapaArena', 'arena'], ['mapaVilla', 'villa']]) {
    $(id).addEventListener('click', (e) => {
      e.stopPropagation();
      if (perfil.mapa === m) return;
      sonido.play('boton');
      perfil.mapa = m;
      guardar();
      actualizarLobby();
      if (m === 'villa') toast('🌧️ Mapa exclusivo: la Villa, con barro y lluvia');
    });
  }
  $('btnCambiarNombre').addEventListener('click', () => { sonido.play('boton'); pedirNombre(() => { cerrarModal(); repintar(); }, true); });
  $('chipPerfil').addEventListener('click', () => { sonido.play('boton'); irPagina('pagPerfil'); });
  $('chipOro').addEventListener('click', () => { sonido.play('boton'); irPagina('pagTienda'); });
  $('evRegalo').addEventListener('click', () => { sonido.play('boton'); irPagina('pagTienda'); });
  $('evMisiones').addEventListener('click', () => { sonido.play('boton'); irPagina('pagMisiones'); });
  $('btnRegalo').addEventListener('click', () => { sonido.play('boton'); reclamarRegalo(); });
  $('pagMisiones').addEventListener('click', tocarMisiones);
  $('mazoTabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]');
    if (!b || +b.dataset.m === perfil.mazoActivo) return;
    sonido.play('carta');
    salirModoCambio();
    cambiarMazo(+b.dataset.m);
    pintarCartas();
    $('grillaMazo').classList.remove('cambia-mazo'); void $('grillaMazo').offsetWidth; $('grillaMazo').classList.add('cambia-mazo');
  });
  $('filtros').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    sonido.play('boton');
    if (b.dataset.f) filtroCartas = b.dataset.f;
    else ordenCartas = (ordenCartas + 1) % ORDENES.length;
    pintarCartas();
  });
  fondoLobby();
  armarEmotes();
  editorMazo();
  $('btnAjustes').addEventListener('click', ajustes);
  $('cancelarCambio').addEventListener('click', () => { sonido.play('boton'); salirModoCambio(); });
  // para probar: ?batalla abre directo una partida
  if (q.has('primera')) { mostrar('lobby'); jugarPrimera({ rapido: true, conCaos: q.has('caos') }); }
  else if (q.has('batalla')) { mostrar('lobby'); rival = armarRival(); empezarBatalla(); }
  else if (q.has('defensa')) { mostrar('lobby'); empezarDefensaSolo(); }
  else if (q.has('caos')) { mostrar('lobby'); rival = armarRival(); empezarBatalla({ modo: 'caos', solo: true, paleta: paletaElegida() }); }
  else if (q.has('comandante')) { mostrar('lobby'); rival = armarRival(); empezarBatalla({ modo: 'comandante', solo: true, paleta: paletaElegida() }); }
  else if (q.has('lobby')) { mostrar('lobby'); irPagina(q.get('lobby') || 'pagBatalla'); }
  guardarEnElCelular(hayVersionNueva);
  window.__atras = atras;
  window.__juego = { get B() { return B; }, R, get primera() { return primera; }, jugarPrimera, menuPrimera, perfil: () => perfil, intentar, empezarBatalla, armarRival, get sala() { return sala; }, get modo() { return modo; }, get vista() { return vista; }, get pantalla() { return pantalla; }, get defensa() { return defensa; }, get mandoSel() { return mandoSel; }, set mandoSel(v) { mandoSel = v; }, ordenarA, tocarMando, detalleCarta, irPagina, repintar, mostrarCofre, amigos };
}

iniciar();
