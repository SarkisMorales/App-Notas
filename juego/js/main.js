// Arranque del juego: pantallas, menú, mazo, cofres y el bucle de la batalla.

import { W, H, MEDIO, DUR_NORMAL, FACTOR_TORRE } from './config.js';
import { Sala, normalizarCodigo, textoError, VERSION_RED } from './red.js';
import { Vista, foto, fotoBinaria, leerFoto, espejarEvento, nivelesAmistosos, mazoValido, PASOS_POR_FOTO, NIVEL_AMISTOSO } from './online.js';
import { CARTAS, RAREZAS, IDS, statsCarta, TEXTO_OBJETIVOS, textoVel, MAX_NIVEL } from './cartas.js';
import { Batalla } from './motor.js';
import { IA } from './ia.js';
import { Render } from './render.js';
import { sonido } from './audio.js';
import { retrato, animarRetrato, lienzoCofre, dibujarSprite, EQUIPOS, torreLateral, torreRey } from './dibujo.js';
import { pintarArena, PALETAS } from './arena.js';
import { ICONOS, ponerIconos, ico } from './iconos.js';
import {
  perfil, guardar, reiniciarPerfil, ARENAS, arenaActual, siguienteArena, nivelesMazo, puedeMejorar, mejorar,
  CARTAS_POR_NIVEL, ORO_POR_NIVEL, TIPOS_COFRE, armarRival, registrarResultado, estadoCofre, empezarCofre,
  abrirCofre, abriendoAlguno, segundosRestantes, textoTiempo, elixirPromedio, desbloquearPorArena,
  registrarDefensa, ORO_POR_OLEADA, PREMIO_DEFENSA,
} from './perfil.js';
import { Defensa, nivelEnemigo, OLA_FINAL, CURVA } from './defensa.js';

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
let finEn = 0;
let modoCambio = null;
let relojLobby = null;
let cartaHUDSig = null;
let iaDemo = null; // con ?demo la computadora juega por vos (para probar)

// ---- partidas con amigos
let modo = 'ia'; // ia | anfitrion (corre la batalla) | invitado (la ve y manda jugadas)
let sala = null, amigo = null, vista = null;
let fotoK = 0, pasosRed = 0, salidaEventos = [], jugadaN = 0;
let caidaDesde = 0; // cuándo se cortó la conexión en plena batalla (0: conectados)
let esperandoRed = false; // anfitrión: la batalla queda frenada mientras no llegan noticias del amigo
let textoLag = ''; // cartel de conexión que se está mostrando
const ESPERA_VUELTA = 30; // segundos para recuperar la conexión antes de dar la partida por cortada
let revancha = { yo: false, otro: false };
let defensa = false; // la batalla en curso es del modo Defensa
let tipoSala = 'duelo'; // lo que se juega en la sala que creé: duelo | defensa
let soloDesde = false; // en la Defensa online, el anfitrión siguió solo porque se fue el amigo
let paletaBatalla = 'pampa';
let tormentaArmada = false; // Defensa: tocaste la Tormenta y falta elegir dónde cae
let tormentaEnviada = 0; // invitado: cuándo la mandó (hasta que la foto muestre que se usó)
let ultimoEmote = 0;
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

function crearCarta(id, { costo = true, clase = '' } = {}) {
  const c = CARTAS[id];
  const el = document.createElement('div');
  el.className = `carta r-${c.rareza} ${clase}`;
  el.innerHTML = `<img class="arte" src="${imgCarta(id)}" alt="${c.nombre}" draggable="false">` +
    (costo ? `<div class="costo">${ico('elixir')}<b>${c.costo}</b></div>` : '');
  el.dataset.id = id;
  return el;
}

function mostrar(id) {
  for (const s of ['inicio', 'lobby', 'buscando', 'batalla', 'resultado']) $(s).classList.toggle('oculto', s !== id);
  pantalla = id;
  lienzo.style.visibility = id === 'batalla' ? 'visible' : 'hidden';
  if (id === 'lobby') iniciarRelojLobby(); else detenerRelojLobby();
  // canción del menú: suena en el lobby y se apaga al ir a la batalla
  if (id === 'lobby') sonido.iniciarMusicaMenu();
  else if (id === 'buscando') sonido.pararMusica();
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

function modal(html, { cerrable = true, alCerrar = null } = {}) {
  const m = $('modal'), caja = $('modalCaja');
  caja.innerHTML = (cerrable ? '<button class="modal-cerrar" data-cerrar>✕</button>' : '') + html;
  m.classList.remove('oculto');
  const cerrar = () => { m.classList.add('oculto'); if (alCerrar) alCerrar(); };
  m.onclick = (e) => {
    if (e.target === m && cerrable) cerrar();
    if (e.target.closest('[data-cerrar]')) { sonido.play('boton'); cerrar(); }
  };
  return { caja, cerrar };
}

function cerrarModal() { $('modal').classList.add('oculto'); }

function seguridad() {
  const cs = getComputedStyle($('medidor'));
  return { arriba: parseFloat(cs.paddingTop) || 0, abajo: parseFloat(cs.paddingBottom) || 0 };
}

// ================================================================ arte del menú

function pintarMiniArena(cv, paletaId, conTropas = true) {
  const ctx = cv.getContext('2d');
  const w = cv.width, h = cv.height;
  const T = w / (conTropas ? 24 : 28.8);
  const L = { T, ox: (w - W * T) / 2, oy: h / 2 - MEDIO * T, cw: w, ch: h };
  pintarArena(ctx, L, PALETAS[paletaId], 5);
  const X = (x) => L.ox + x * T, Y = (y) => L.oy + y * T;
  const torre = (x, y, team) => {
    ctx.save(); ctx.translate(X(x), Y(y)); ctx.scale(T / 32, T / 32);
    torreLateral(ctx, { eq: EQUIPOS[team], t: 0, golpe: 0, ang: team ? Math.PI / 2 : -Math.PI / 2 });
    ctx.restore();
  };
  torre(3.5, 6.5, 1); torre(14.5, 6.5, 1);
  if (conTropas) {
    const tropa = (id, x, y, team, esp, flip = 1) => {
      const k = (T / 32) * 1.7;
      ctx.save(); ctx.translate(X(x), Y(y)); ctx.scale(k * flip, k);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 6, 0, 0, 7); ctx.fill();
      dibujarSprite(ctx, id, { eq: EQUIPOS[team], anda: 1, mov: true, alza: 0, golpe: 0, espalda: esp, t: 1, semilla: x, ang: 0 });
      ctx.restore();
    };
    tropa('gauchos', 13.8, 11.5, 1, false, -1);
    tropa('ratas', 15.2, 12.2, 1, false, -1);
    tropa('escudero', 3.5, 18.4, 0, true);
    tropa('honderos', 2.4, 19.6, 0, true);
    tropa('honderos', 4.6, 19.9, 0, true);
    tropa('abejas', 9, 15.2, 0, false);
  }
  torre(3.5, 25.5, 0); torre(14.5, 25.5, 0);
}

function pintarPortada() {
  const cont = $('inicioArte');
  const cv = document.createElement('canvas');
  const r = cont.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.max(300, r.width) * dpr; cv.height = Math.max(200, r.height) * dpr;
  const ctx = cv.getContext('2d');
  const s = Math.min(cv.width / 330, cv.height / 190);
  ctx.translate(cv.width / 2, cv.height * 0.86);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 4, 160, 22, 0, 0, 7); ctx.fill();
  const lista = [
    ['hechicera', -120, -14, 1.5, -1, 0], ['carpincho', 112, -10, 1.45, -1, 1], ['buho', -64, -96, 1.55, 1, 1],
    ['mole', 0, -16, 1.9, 1, 0], ['gauchos', -60, 6, 1.6, 1, 1], ['escudero', 62, 8, 1.7, -1, 0], ['abejas', 82, -110, 1.6, -1, 1], ['ratas', -150, 12, 1.5, 1, 1],
  ];
  for (const [id, x, y, k, flip, team] of lista) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k * flip, k);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    if (id !== 'buho' && id !== 'abejas') { ctx.beginPath(); ctx.ellipse(0, 0, 16, 6, 0, 0, 7); ctx.fill(); }
    dibujarSprite(ctx, id, { eq: EQUIPOS[team], anda: 0.8, mov: false, alza: id === 'escudero' ? 0.7 : 0, golpe: 0, espalda: false, t: 0.7, semilla: x, ang: 0 });
    ctx.restore();
  }
  cont.innerHTML = '';
  cont.appendChild(cv);
}

// ================================================================ lobby

function nivelRey() { return Math.min(13, 1 + Math.floor((perfil.stats.victorias + perfil.stats.tresCoronas) / 4)); }

let miniArenaPintada = null;
function actualizarLobby() {
  $('lobbyTrofeos').textContent = perfil.trofeos;
  $('lobbyNombre').textContent = perfil.nombre || 'Vos';
  $('lobbyOro').textContent = perfil.oro;
  $('lobbyNivel').textContent = nivelRey();
  const a = arenaActual();
  $('arenaNum').textContent = `Arena ${a.id + 1}`;
  $('arenaNombre').textContent = a.nombre;
  if (miniArenaPintada !== a.paleta) { pintarMiniArena($('miniArena'), a.paleta); miniArenaPintada = a.paleta; }
  const sig = siguienteArena();
  if (sig) {
    const k = (perfil.trofeos - a.desde) / (sig.desde - a.desde);
    $('ctRelleno').style.width = Math.max(3, k * 100) + '%';
    $('ctTexto').innerHTML = `${ico('trofeo')} ${perfil.trofeos} / ${sig.desde} para ${sig.nombre}`;
  } else {
    $('ctRelleno').style.width = '100%';
    $('ctTexto').innerHTML = `${ico('trofeo')} ${perfil.trofeos} · ¡Llegaste a la última arena!`;
  }
  pintarCofres();
}

const CANVAS_COFRE = {};
function imgCofre(tipo) {
  if (!CANVAS_COFRE[tipo]) CANVAS_COFRE[tipo] = lienzoCofre(tipo, 160, 130).toDataURL();
  return CANVAS_COFRE[tipo];
}

let firmaCofres = '';
function textoCofre(c, est, otroAbriendo) {
  if (est === 'cerrado') return `${otroAbriendo ? 'Bloqueado' : 'Tocá para abrir'}<br>${textoTiempo(TIPOS_COFRE[c.tipo].seg)}`;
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
      el.textContent = 'Espacio para cofre';
      cont.appendChild(el);
      return;
    }
    const est = estadoCofre(c);
    el.className = `cofre-slot ${est}`;
    el.innerHTML = `<img src="${imgCofre(c.tipo)}" style="width:92%;position:absolute;top:6%" alt=""><div class="cs-txt">${textoCofre(c, est, otroAbriendo)}</div>`;
    el.onclick = () => {
      sonido.play('boton');
      const e2 = estadoCofre(c);
      if (e2 === 'listo') abrirCofreUI(i);
      else if (e2 === 'cerrado') {
        if (empezarCofre(i)) pintarCofres();
        else modal(`<h2>${TIPOS_COFRE[c.tipo].nombre}</h2><p>Ya hay un cofre abriéndose. Se abren de a uno: esperá a que termine.</p>`);
      } else {
        modal(`<h2>${TIPOS_COFRE[c.tipo].nombre}</h2><p>Falta <b>${textoTiempo(segundosRestantes(c))}</b> para abrirlo.</p><p>Trae oro y unas ${TIPOS_COFRE[c.tipo].cartas} cartas.</p>`);
      }
    };
    cont.appendChild(el);
  });
}

function iniciarRelojLobby() {
  detenerRelojLobby();
  relojLobby = setInterval(() => { if (pantalla === 'lobby' && !$('pagBatalla').classList.contains('oculto')) pintarCofres(); }, 1000);
}
function detenerRelojLobby() { if (relojLobby) clearInterval(relojLobby); relojLobby = null; }

function irPagina(id) {
  for (const p of ['pagBatalla', 'pagCartas', 'pagPerfil']) $(p).classList.toggle('oculto', p !== id);
  for (const b of document.querySelectorAll('.nav-abajo button')) b.classList.toggle('activo', b.dataset.pag === id);
  if (id === 'pagCartas') pintarCartas();
  if (id === 'pagPerfil') pintarPerfil();
  if (id === 'pagBatalla') actualizarLobby();
  salirModoCambio();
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

function pintarCartas() {
  const gm = $('grillaMazo'), gc = $('grillaColeccion');
  gm.innerHTML = ''; gc.innerHTML = '';
  perfil.mazo.forEach((id, i) => {
    const el = cartaColeccion(id);
    el.dataset.slot = i;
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
  const orden = (a, b) => CARTAS[a].arena - CARTAS[b].arena || CARTAS[a].costo - CARTAS[b].costo;
  const resto = IDS.filter((id) => !perfil.mazo.includes(id)).sort(orden);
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
      pie = `Nivel ${nivel} · ${info.cant}/${nec} cartas`;
      const puede = puedeMejorar(id);
      const falta = info.cant < nec ? `Faltan ${nec - info.cant} cartas` : perfil.oro < oro ? `Falta oro` : '';
      botones += `<button class="btn-verde" id="btnMejorar" ${puede ? '' : 'disabled'}>Mejorar · ${ico('oro')} ${oro}${falta ? `<br><small style="font-size:12px">${falta}</small>` : ''}</button>`;
    } else pie = `Nivel máximo (${nivel})`;
    if (!enMazo) botones += '<button class="btn-azul" id="btnUsar">Usar</button>';
  } else {
    pie = `Se desbloquea en ${ARENAS[c.arena].nombre} (${ARENAS[c.arena].desde} trofeos)`;
  }
  const { caja, cerrar } = modal(`
    <div class="det-cab"><div class="carta r-${c.rareza}"><img class="arte" src="${imgCarta(id)}" alt=""><div class="costo">${ico('elixir')}<b>${c.costo}</b></div></div>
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
      cerrar();
      pintarCartas();
      detalleCarta(id);
      $('lobbyOro').textContent = perfil.oro;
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

function pintarPerfil() {
  $('perfilNombre').textContent = perfil.nombre && perfil.nombre !== 'Vos' ? perfil.nombre : 'Sin nombre';
  const st = perfil.stats;
  const total = st.victorias + st.derrotas + st.empates;
  $('stats').innerHTML = [
    ['Trofeos', perfil.trofeos], ['Récord', perfil.record], ['Victorias', st.victorias], ['Derrotas', st.derrotas],
    ['Victorias de 3 coronas', st.tresCoronas], ['Coronas ganadas', st.coronas],
    ['Partidas', total], ['% de victorias', total ? Math.round((st.victorias / total) * 100) + '%' : '—'],
  ].map(([n, v]) => `<div class="stat"><small>${n}</small><b>${v}</b></div>`).join('');
  const cont = $('listaArenas');
  cont.innerHTML = '';
  const actual = arenaActual();
  for (const a of ARENAS) {
    const fila = document.createElement('div');
    fila.className = `arena-fila p-${a.paleta} ${a.id > actual.id ? 'bloq' : ''} ${a.id === actual.id ? 'actual' : ''}`;
    const cv = document.createElement('canvas');
    cv.width = 172; cv.height = 120;
    pintarMiniArena(cv, a.paleta, false);
    fila.appendChild(cv);
    const cartas = IDS.filter((id) => CARTAS[id].arena === a.id && a.id > 0);
    const marca = a.id === actual.id ? '<em class="af-marca">Estás acá</em>' : a.id > actual.id ? `<em class="af-marca bloq">${ico('candado')}</em>` : '';
    fila.insertAdjacentHTML('beforeend', `<div class="af-txt"><small>Arena ${a.id + 1} · ${ico('trofeo')} ${a.desde}</small><span>${a.nombre}</span>` +
      (cartas.length ? `<div class="af-cartas">${cartas.map((id) => `<img class="r-${CARTAS[id].rareza}" src="${imgCarta(id)}" alt="">`).join('')}</div>` : '<div class="af-nota">Cartas iniciales</div>') + `</div>${marca}`);
    cont.appendChild(fila);
  }
}

// ================================================================ cofres

function abrirCofreUI(slot) {
  const res = abrirCofre(slot);
  if (!res) return;
  const capa = $('cofreAbrir'), escena = $('cofreEscena'), pie = $('cofrePie');
  capa.classList.remove('oculto');
  $('cofreTitulo').textContent = TIPOS_COFRE[res.tipo].nombre;
  const cv = lienzoCofre(res.tipo, 300, 250);
  cv.className = 'tiembla';
  escena.innerHTML = '';
  escena.appendChild(cv);
  pie.textContent = 'Tocá para abrir';
  const items = [{ oro: res.oro }, ...res.premios];
  let i = -1, esperando = false;
  capa.onclick = () => {
    if (esperando) return; // mientras se abre la tapa, un segundo toque no saltea el primer premio
    if (i === -1) {
      sonido.play('cofre');
      escena.innerHTML = '';
      escena.appendChild(lienzoCofre(res.tipo, 300, 250, { abierto: 1 }));
      i = 0;
      esperando = true;
      setTimeout(() => { esperando = false; mostrarItem(); }, 380);
      pie.textContent = '';
      return;
    }
    if (i < items.length) { mostrarItem(); return; }
    if (i === items.length) {
      i++;
      escena.innerHTML = `<div class="resumen-cofre">${res.premios.map((p) => `<div class="rc"><div class="carta r-${CARTAS[p.id].rareza}"><img class="arte" src="${imgCarta(p.id)}" alt=""></div>x${p.cant}</div>`).join('')}<div class="rc rc-oro">${ico('oro')}${res.oro}</div></div>`;
      pie.textContent = 'Tocá para seguir';
      return;
    }
    capa.classList.add('oculto');
    capa.onclick = null;
    actualizarLobby();
  };
  function mostrarItem() {
    const it = items[i];
    i++;
    if (it.oro !== undefined) {
      sonido.play('moneda');
      escena.innerHTML = `<div class="premio-grande">${ico('oro')}<div class="pg-cant">+${it.oro}</div><div class="pg-nombre">Oro</div></div>`;
    } else {
      sonido.play('carta-sale');
      const c = CARTAS[it.id];
      escena.innerHTML = `<div class="premio-grande"><div class="carta r-${c.rareza}"><img class="arte" src="${imgCarta(it.id)}" alt=""><div class="costo">${ico('elixir')}<b>${c.costo}</b></div>${it.nueva ? '<div class="nueva">¡Nueva!</div>' : ''}</div><div class="pg-cant">x${it.cant}</div><div class="pg-nombre">${c.nombre}</div></div>`;
      cartaViva(escena.querySelector('.premio-grande .carta'), it.id, 300, 375);
    }
    pie.textContent = i < items.length ? `Quedan ${items.length - i}` : 'Tocá para ver todo';
  }
}

// ================================================================ batalla

function buscarRival() {
  if (pantalla !== 'lobby') return; // un doble toque no arma dos partidas
  sonido.play('boton');
  modo = 'ia';
  rival = armarRival();
  mostrar('buscando');
  const cap = $('buscando');
  cap.classList.remove('listo');
  $('vsTexto').textContent = 'Buscando rival…';
  $('vsRival').textContent = rival.nombre;
  $('vsRivalTrofeos').textContent = rival.trofeos;
  $('vsYoTrofeos').textContent = perfil.trofeos;
  $('vsYoNombre').textContent = 'Vos';
  setTimeout(() => {
    cap.classList.add('listo');
    $('vsTexto').textContent = 'VS';
    sonido.play('doble');
  }, 1100);
  setTimeout(() => { if (pantalla === 'buscando' && modo === 'ia') empezarBatalla(); }, 2700);
}

function medirBatalla() {
  const sa = seguridad();
  const panelH = $('panel').offsetHeight || 170;
  R.medir(paletaBatalla, sa.arriba + 6, panelH);
  const L = R.L;
  document.querySelector('.coronas-lado').style.top = (L.oy + MEDIO * L.T) + 'px';
  $('toast').style.bottom = panelH + 14 + 'px';
  $('tutorial').style.bottom = panelH + 14 + 'px';
  $('btnEmote').style.bottom = panelH + 12 + 'px';
  $('elixirAmigo').style.bottom = panelH + 14 + 'px';
  $('btnTormenta').style.bottom = panelH + 50 + 'px';
  $('fuerza').style.bottom = panelH + 116 + 'px';
  $('emotes').style.bottom = panelH + 64 + 'px';
}

function empezarBatalla(cfg = null) {
  if (!cfg || cfg.solo) modo = 'ia';
  defensa = !!(cfg && cfg.modo === 'defensa');
  soloDesde = false;
  caidaDesde = 0; esperandoRed = false; textoLag = '';
  paletaBatalla = cfg ? cfg.paleta : arenaActual().paleta;
  vista = null; rivalIA = null; iaDemo = null;
  if (modo === 'invitado') {
    vista = new Vista({ mazos: cfg.mazos, niveles: cfg.mazos.map(nivelesAmistosos), defensa });
    B = vista.b;
  } else if (modo === 'anfitrion') {
    const opts = { mazos: cfg.mazos, niveles: cfg.mazos.map(nivelesAmistosos), semilla: cfg.semilla };
    B = defensa ? new Defensa({ ...opts, jugadores: 2 }) : new Batalla(opts);
    fotoK = 0; pasosRed = 0; salidaEventos = [];
  } else if (defensa) {
    B = new Defensa({ mazos: [perfil.mazo], niveles: [nivelesDefensa()], jugadores: 1 });
    rival = { nombre: 'Oleadas', trofeos: 0 };
    iaDemo = new URLSearchParams(location.search).has('demo') ? new IA(B, 0, { habilidad: 0.8, semilla: 5 }) : null;
  } else {
    B = new Batalla({ mazos: [perfil.mazo, rival.mazo], niveles: [nivelesMazo(), rival.niveles] });
    rivalIA = new IA(B, 1, { habilidad: rival.habilidad, semilla: (Math.random() * 1e9) | 0 });
    iaDemo = new URLSearchParams(location.search).has('demo') ? new IA(B, 0, { habilidad: 0.8, semilla: 5 }) : null;
  }
  const online = modo !== 'ia';
  for (const id of ['senal', 'btnEmote']) $(id).classList.toggle('oculto', !online);
  $('batalla').classList.toggle('defensa', defensa);
  $('elixirAmigo').classList.toggle('oculto', !(defensa && online));
  $('btnTormenta').classList.toggle('oculto', !defensa);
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
  mostrar('batalla');
  armarMano();
  medirBatalla();
  $('tutorial').classList.toggle('oculto', !perfil.tutorial || online || defensa);
  acumulado = 0;
  ultimo = performance.now();
  if (defensa) aviso(`¡A DEFENDER!<small>${online ? 'Cada uno con su elixir · ' : ''}Aguanten ${OLA_FINAL} oleadas y ganan</small>`);
  else aviso('¡A PELEAR!');
  sonido.iniciarMusica();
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
    el.dataset.slot = i;
    cont.replaceChild(el, cont.children[i]);
  }
  manoActual = [...j.mano];
  const sig = j.cola[0];
  if (cartaHUDSig !== sig) {
    const s = $('siguiente');
    s.className = `carta mini r-${CARTAS[sig].rareza}`;
    s.innerHTML = `<img class="arte" src="${imgCarta(sig)}" alt=""><div class="costo">${ico('elixir')}<b>${CARTAS[sig].costo}</b></div>`;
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
  $('elixirNum').textContent = Math.floor(j.elixir);
  if (manoActual.join() !== j.mano.join()) armarMano();
  const hijos = $('mano').children;
  for (let i = 0; i < 4; i++) {
    const el = hijos[i];
    if (!el) continue;
    const cara = CARTAS[j.mano[i]].costo > j.elixir;
    if (!cara && el.classList.contains('cara')) { el.classList.remove('lista'); void el.offsetWidth; el.classList.add('lista'); }
    el.classList.toggle('cara', cara);
    el.classList.toggle('espera', defensa && B.faseOla === 'pausa' && B.fase !== 'fin');
    el.classList.toggle('pendiente', !!vista && (!vista.ultima || vista.slotsPendientes.has(i)));
  }
  if (modo !== 'ia') hudRed();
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

function procesarEventos() {
  if (modo === 'anfitrion') for (const e of B.eventos) salidaEventos.push(defensa ? e : espejarEvento(e));
  for (const e of B.eventos) {
    R.evento(e, B);
    sonido.evento(e);
    if (defensa && eventoDefensa(e)) continue;
    switch (e.tipo) {
      case 'corona': {
        const is = document.querySelectorAll(`#coronas${e.team} i`);
        for (let i = 0; i < e.total && i < 3; i++) is[i].classList.add('si');
        if (e.total < 3) aviso(e.team === 0 ? '¡TORRE DESTRUIDA!' : '¡PERDISTE UNA TORRE!', e.team === 0 ? '' : 'naranja');
        break;
      }
      case 'doble': aviso('¡ELIXIR x2!<small>Último minuto</small>', 'morado'); sonido.acelerarMusica(); break;
      case 'extra':
        aviso('¡MUERTE SÚBITA!<small>La próxima torre gana · Elixir x3</small>', 'naranja');
        $('relojEtiqueta').textContent = 'Muerte súbita';
        $('reloj').parentElement.classList.add('extra');
        ultimaCuenta = 99;
        break;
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
  if (!R.conVolumen) return;
  fluidez.cuadros++;
  if (dtReal > 0.022) fluidez.lentos++;
  if (fluidez.cuadros >= 150) {
    if (fluidez.lentos > 60) R.conVolumen = false;
    fluidez.cuadros = 0; fluidez.lentos = 0;
  }
}

function bucle(ahora, id) {
  if (pantalla !== 'batalla' || id !== bucleId) return;
  requestAnimationFrame((t) => bucle(t, id));
  const dtReal = (ahora - ultimo) / 1000;
  const dt = Math.min(0.05, Math.max(0, dtReal));
  ultimo = ahora;
  if (B.t > 2 && !pausado && !document.hidden) vigilarFluidez(dtReal);
  if (modo === 'invitado') {
    // el invitado no simula: dibuja lo que manda el anfitrión
    const k = vista.actualizar(ahora);
    procesarEventos();
    R.tick(dt);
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
    acumulado += dt;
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
    R.tick(dt);
  }
  R.dibujar(B, Math.min(1, acumulado / PASO), { preview });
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
  setTimeout(() => {
    sonido.play(g === 0 ? 'victoria' : g === 1 ? 'derrota' : 'empate');
    aviso((g === 0 ? '¡VICTORIA!' : g === 1 ? 'DERROTA' : 'EMPATE') + (extra ? `<small>${extra}</small>` : ''), g === 1 ? 'naranja' : '');
  }, 600);
  finEn = performance.now() + 3000;
}

function textoMotivo(motivo, g) {
  if (motivo === 'desconexion') return 'Se cortó la conexión con tu amigo';
  if (motivo === 'rendicion') return g === 0 ? (modo === 'ia' ? 'Tu rival se rindió' : 'Tu amigo se rindió') : 'Te rendiste';
  return '';
}

function mostrarResultado() {
  $('resultado').classList.toggle('defensa', defensa);
  if (defensa) { mostrarResultadoDefensa(); return; }
  if (modo !== 'ia') { mostrarResultadoAmistoso(); return; }
  $('btnRevancha').classList.add('oculto');
  $('resEstado').textContent = '';
  $('btnAceptar').textContent = 'Aceptar';
  const g = B.ganador;
  const r = registrarResultado(g, B.coronas);
  if (perfil.tutorial) { perfil.tutorial = false; guardar(); }
  mostrar('resultado');
  const t = $('resTitulo');
  t.textContent = g === 0 ? '¡GANASTE!' : g === 1 ? 'PERDISTE' : 'EMPATE';
  t.className = `res-titulo ${g === 1 ? 'perdiste' : g === -1 ? 'empate' : ''}`;
  $('resRival').textContent = rival.nombre;
  for (const team of [0, 1]) {
    const cont = $(`resCoronas${team}`);
    cont.innerHTML = [0, 1, 2].map((i) => `<i class="${i < B.coronas[team] ? 'si' : ''}" style="animation-delay:${0.3 + i * 0.25}s">${ICONOS.corona}</i>`).join('');
  }
  const prem = [];
  prem.push(`<div class="premio ${r.trofeos < 0 ? 'menos' : ''}" style="animation-delay:.6s">${ico('trofeo')} ${r.trofeos >= 0 ? '+' : ''}${r.trofeos}</div>`);
  if (r.oro) prem.push(`<div class="premio" style="animation-delay:.75s">${ico('oro')} +${r.oro}</div>`);
  if (r.cofre) prem.push(`<div class="premio" style="animation-delay:.9s"><img src="${imgCofre(r.cofre.tipo)}" style="width:52px" alt=""> ${TIPOS_COFRE[r.cofre.tipo].nombre}</div>`);
  else if (g === 0) prem.push('<div class="premio" style="animation-delay:.9s;font-size:16px">Cofres llenos: abrí alguno para ganar más</div>');
  $('resPremios').innerHTML = prem.join('');
  $('btnAceptar').onclick = () => {
    sonido.play('boton');
    mostrar('lobby');
    irPagina('pagBatalla');
    if (r.arenaNueva) {
      modal(`<h2>¡Arena nueva!</h2><canvas id="cvArenaNueva" width="360" height="250" style="width:100%;border-radius:14px;border:3px solid #1b1030"></canvas>
        <p>Llegaste a <b>${r.arenaNueva.nombre}</b>.</p>${r.cartasNuevas.length ? `<p>Cartas nuevas desbloqueadas:</p><div class="botonera">${r.cartasNuevas.map((id) => `<div class="carta r-${CARTAS[id].rareza}" style="width:80px"><img class="arte" src="${imgCarta(id)}" alt=""></div>`).join('')}</div><p>Ya las podés poner en tu mazo y te pueden salir en los cofres.</p>` : ''}
        <div class="botonera"><button class="btn-amarillo" data-cerrar>¡Vamos!</button></div>`);
      pintarMiniArena($('cvArenaNueva'), r.arenaNueva.paleta);
      sonido.play('mejora');
    }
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
  const r = B.jugar(0, slot, x, y);
  if (r === 'ok') {
    elegida = null;
    if (perfil.tutorial) $('tutorial').classList.add('oculto');
    armarMano();
    return true;
  }
  if (r === 'elixir') { toast('¡Te falta elixir!'); sonido.play('error'); }
  else if (r === 'zona') { toast('No podés tirarla ahí'); sonido.play('error'); }
  else if (r === 'lleno') { toast('Ya tenés demasiadas tropas en el campo'); sonido.play('error'); }
  else if (r === 'espera') { toast('Esperá a que salga la oleada'); sonido.play('error'); }
  return false;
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
    }
  });
  $('btnPausa').addEventListener('click', () => { sonido.play('boton'); pausar(); });
  $('btnTormenta').addEventListener('click', tocarTormenta);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && modo === 'ia') pausar();
    // la música no sigue sonando con el juego cerrado
    if (sonido.ctx) { if (document.hidden) sonido.ctx.suspend(); else if (pantalla !== 'inicio') sonido.ctx.resume(); }
  });
  // Safari a veces deja el audio en pausa: cualquier toque lo despierta
  document.addEventListener('pointerdown', () => { if (sonido.ctx && sonido.ctx.state !== 'running') sonido.ctx.resume(); sonido.despertarVoz(); });
  $('btnEmote').addEventListener('click', () => { sonido.play('boton'); $('emotes').classList.toggle('oculto'); });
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

function menuAmigo() {
  sonido.play('boton');
  pedirNombre(() => {
    const { caja } = modal(`<h2>Jugar con un amigo</h2>
      <p>Batalla amistosa en vivo, cada uno desde su celular. No se ganan ni se pierden trofeos, y para que sea parejo todas las cartas juegan a nivel ${NIVEL_AMISTOSO}.</p>
      <div class="botonera"><button class="btn-amarillo" id="btnCrearSala">Crear sala</button></div>
      <div class="botonera"><button class="btn-azul" id="btnTengoCodigo">Tengo un código</button></div>`);
    caja.querySelector('#btnCrearSala').onclick = () => { tipoSala = 'duelo'; crearSala(); };
    caja.querySelector('#btnTengoCodigo').onclick = () => pedirCodigo();
  });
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
  empezarBatalla({ modo: 'defensa', solo: true, paleta: arenaActual().paleta });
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
  const duo = modo !== 'ia' || soloDesde;
  const gano = B.ganador === 0 && B.motivo === 'victoria'; // (un corte también deja ganador 0)
  const n = gano ? OLA_FINAL : B.superadas;
  const r = registrarDefensa(n, duo, gano);
  mostrar('resultado');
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
    $('btnAceptar').textContent = 'Aceptar';
    mostrar('lobby');
    irPagina('pagBatalla');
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
  const cartas = r.cartasNuevas.map((id) => `<div class="carta r-${CARTAS[id].rareza}" style="width:64px"><img class="arte" src="${imgCarta(id)}" alt=""></div>`).join('');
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
    s.enviar({ t: 'hola', v: VERSION_RED, nombre: perfil.nombre, trofeos: perfil.trofeos, mazo: perfil.mazo });
    const espera = document.getElementById('salaEspera');
    if (espera) espera.textContent = '¡Tu amigo entró! Preparando la batalla…';
  };
  s.alMensaje = (m) => { if (sala === s) mensajeRed(m); };
  s.alFoto = (buf) => { if (sala === s) fotoRed(buf); };
  s.alVolver = () => { if (sala === s) volvioAmigo(); };
  s.alCortar = () => { if (sala === s) seCorto(); };
  s.alError = (e) => { if (sala === s) errorSala(e); };
  return s;
}

function cerrarSala(avisar = false) {
  const s = sala;
  sala = null;
  if (!s) return;
  if (avisar) { s.enviar({ t: 'chau' }); setTimeout(() => s.cerrar(), 400); } else s.cerrar();
}

async function crearSala() {
  sonido.play('boton');
  const s = nuevaSala();
  const { caja } = modal(`<h2 data-sala>${tipoSala === 'defensa' ? 'Sala de defensa' : 'Tu sala'}</h2><p id="salaEstado">Creando la sala…</p>
    <div class="codigo-sala" id="salaCodigo">· · ·</div>
    <div class="botonera"><button class="btn-verde" id="btnCompartir" disabled>Mandar invitación</button></div>
    <p class="esperando"><span class="ruedita"></span> <span id="salaEspera">Conectando…</span></p>
    <div class="botonera"><button class="btn-gris btn-chico" id="btnCancelarSala">Cancelar</button></div>`, { cerrable: false });
  caja.querySelector('#btnCancelarSala').onclick = () => { sonido.play('boton'); cerrarSala(true); cerrarModal(); };
  try {
    const codigo = await s.crear();
    if (sala !== s) { s.cerrar(); return; }
    caja.querySelector('#salaCodigo').textContent = codigo;
    caja.querySelector('#salaEstado').textContent = 'Pasale este código a tu amigo o mandale la invitación:';
    if (!s.conectada) caja.querySelector('#salaEspera').textContent = 'Esperando a tu amigo…';
    const b = caja.querySelector('#btnCompartir');
    b.disabled = false;
    b.onclick = () => compartirSala(codigo, caja);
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

async function compartirSala(codigo, caja) {
  sonido.play('boton');
  const url = linkSala(codigo);
  const texto = tipoSala === 'defensa'
    ? `¡Vení a defender el fortín conmigo en Fortines! Entrá con este link (código ${codigo}):`
    : `¡Te desafío a un duelo en Fortines! Entrá con este link (código ${codigo}):`;
  if (navigator.share) {
    try { await navigator.share({ title: 'Fortines: Duelo de Torres', text: texto, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const estado = caja.querySelector('#salaEstado');
  try {
    await navigator.clipboard.writeText(`${texto} ${url}`);
    estado.textContent = '¡Invitación copiada! Pegala en WhatsApp.';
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
  caja.querySelector('#btnReintentar').onclick = () => (codigo ? unirseSala(codigo) : menuAmigo());
}

function mensajeRed(m) {
  switch (m.t) {
    case 'hola':
      if (m.v !== VERSION_RED) { errorSala({ type: 'version' }); return; }
      amigo = {
        nombre: String(m.nombre || 'Tu amigo').slice(0, 12),
        trofeos: Math.max(0, Math.floor(+m.trofeos) || 0),
        mazo: mazoValido(m.mazo) ? [...m.mazo] : [...MAZO_BASE],
      };
      if (sala.anfitrion) empezarAmistosa();
      break;
    case 'inicio':
      if (!sala.anfitrion && amigo && Array.isArray(m.mazos) && m.mazos.every(mazoValido)) prepararVS(m);
      break;
    case 'ev':
      if (modo === 'invitado' && vista && pantalla === 'batalla') vista.recibirEventos(m.tt, m.ev);
      break;
    case 'r':
      if (modo === 'invitado' && vista) {
        vista.respuesta(m);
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
    case 'rendirse':
      if (modo === 'anfitrion' && pantalla === 'batalla' && B && B.fase !== 'fin') {
        if (defensa) seguirSolo();
        else B.terminar(0, 'rendicion');
      }
      break;
    case 'rev':
      revancha.otro = true;
      pintarRevancha();
      if (sala.anfitrion && revancha.yo) empezarAmistosa();
      break;
    case 'emo':
      if (pantalla === 'batalla') mostrarGlobo(1, m.i);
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
  const cfg = { t: 'inicio', modo: tipoSala, semilla: (Math.random() * 1e9) | 0, paleta: arenaActual().paleta, mazos: [perfil.mazo, amigo.mazo] };
  sala.enviar({ ...cfg, mazos: [amigo.mazo, perfil.mazo] });
  prepararVS(cfg);
}

function prepararVS(cfg) {
  if (!sala || !amigo) return;
  cerrarModal();
  revancha = { yo: false, otro: false };
  modo = sala.anfitrion ? 'anfitrion' : 'invitado';
  rival = { nombre: amigo.nombre, trofeos: amigo.trofeos };
  mostrar('buscando');
  const cap = $('buscando');
  cap.classList.remove('listo');
  const def = cfg.modo === 'defensa';
  $('vsTexto').textContent = def ? 'Defensa' : 'Amistosa';
  $('buscando').classList.toggle('juntos', def);
  $('vsRival').textContent = amigo.nombre;
  $('vsRivalTrofeos').textContent = amigo.trofeos;
  $('vsYoNombre').textContent = perfil.nombre;
  $('vsYoTrofeos').textContent = perfil.trofeos;
  setTimeout(() => { cap.classList.add('listo'); $('vsTexto').textContent = def ? 'JUNTOS' : 'VS'; sonido.play('doble'); }, 400);
  const s = sala;
  setTimeout(() => {
    if (sala !== s || !s.conectada || pantalla !== 'buscando') return;
    empezarBatalla(cfg);
  }, 2400);
}

function enviarFoto() {
  if (!sala) return;
  fotoK++;
  const f = foto(B, fotoK, [], !defensa);
  // los eventos van por el canal seguro (no se pueden perder); la foto, por el rápido
  if (salidaEventos.length) { sala.enviar({ t: 'ev', tt: f.tt, ev: salidaEventos }); salidaEventos = []; }
  sala.enviarFoto(fotoBinaria(f, esperandoRed));
}

// foto de la batalla que manda el anfitrión
function fotoRed(buf) {
  if (modo !== 'invitado' || !vista || pantalla !== 'batalla') return;
  let f = null;
  try { f = leerFoto(buf); } catch (e) { return; } // paquete roto: la próxima foto trae todo
  if (f) vista.recibir(f, performance.now());
}

// se recuperó la conexión después de un corte
function volvioAmigo() {
  const estaba = caidaDesde;
  caidaDesde = 0;
  if (pantalla !== 'batalla' || !B || B.fase === 'fin') return;
  if (vista) vista.olvidarJugadas();
  if (estaba) { toast('¡Volvió la conexión!'); sonido.play('boton'); }
}

// jugada que manda el invitado (viene con la arena dada vuelta)
function jugadaAmigo(m) {
  let res = 'fin';
  const x = +m.x, y = +m.y, slot = m.s | 0;
  if (!Number.isFinite(x) || !Number.isFinite(y) || slot < 0 || slot > 3) res = 'carta';
  else if (pantalla === 'batalla' && B && B.fase !== 'fin') {
    if (B.jug[1].mano[slot] !== m.c) res = 'carta';
    else res = defensa ? B.jugar(0, slot, x, y, 1) : B.jugar(1, slot, x, H - y);
  }
  sala.enviar({ t: 'r', n: m.n, res, k: fotoK + 1 });
}

function intentarInvitado(slot, x, y) {
  if (B.fase === 'fin' || vista.slotsPendientes.has(slot) || !vista.ultima) return false;
  if (!sala || !sala.conectada || vista.pausa) { toast('Esperá: se está recuperando la conexión'); sonido.play('error'); return false; }
  const id = B.jug[0].mano[slot];
  const c = CARTAS[id];
  if (!c) return false;
  if (defensa && B.faseOla === 'pausa') { toast('Esperá a que salga la oleada'); sonido.play('error'); return false; }
  if (B.jug[0].elixir < c.costo) { toast('¡Te falta elixir!'); sonido.play('error'); return false; }
  if (!B.zonaValida(0, id, x, y)) { toast('No podés tirarla ahí'); sonido.play('error'); return false; }
  jugadaN++;
  vista.anotarJugada(jugadaN, slot, c.costo, id, x, y);
  sala.enviar({ t: 'j', n: jugadaN, s: slot, c: id, x, y });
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
  if (modo === 'ia' || !B || B.fase === 'fin' || pantalla !== 'batalla') {
    esperandoRed = false;
    if (textoLag) { textoLag = ''; $('lag').classList.add('oculto'); }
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
    $('lag').classList.toggle('oculto', !txt);
    if (txt) $('lag').innerHTML = `<span class="ruedita"></span> ${txt}`;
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
}

// definitivo: el amigo se fue a propósito (si no, en plena batalla se intenta recuperar la conexión)
function seCorto(definitivo = false) {
  if (pantalla === 'batalla' && modo !== 'ia' && B && B.fase !== 'fin') {
    if (definitivo || !sala) { cortarPartida(); return; }
    if (!caidaDesde) caidaDesde = performance.now();
    if (!sala.anfitrion) sala.reconectar();
    return;
  }
  cerrarSala();
  if (pantalla === 'resultado' && (modo !== 'ia' || defensa)) { pintarRevancha(); return; }
  if (pantalla === 'buscando') {
    mostrar('lobby'); irPagina('pagBatalla');
    modal('<h2>Se cortó</h2><p>Se perdió la conexión con tu amigo antes de empezar.</p>');
    return;
  }
  if (pantalla === 'lobby' && !$('modal').classList.contains('oculto') && $('modalCaja').querySelector('[data-sala]')) {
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

function mostrarResultadoAmistoso() {
  const g = B.ganador;
  mostrar('resultado');
  const t = $('resTitulo');
  t.textContent = g === 0 ? '¡GANASTE!' : g === 1 ? 'PERDISTE' : 'EMPATE';
  t.className = `res-titulo ${g === 1 ? 'perdiste' : g === -1 ? 'empate' : ''}`;
  $('resRival').textContent = amigo ? amigo.nombre : 'Tu amigo';
  for (const team of [0, 1]) {
    const cont = $(`resCoronas${team}`);
    cont.innerHTML = [0, 1, 2].map((i) => `<i class="${i < B.coronas[team] ? 'si' : ''}" style="animation-delay:${0.3 + i * 0.25}s">${ICONOS.corona}</i>`).join('');
  }
  const motivo = textoMotivo(B.motivo, g);
  $('resPremios').innerHTML = `<div class="premio" style="animation-delay:.6s">${ico('amigos')} Batalla amistosa</div>`;
  if (motivo) $('resPremios').insertAdjacentHTML('beforeend', `<div class="premio" style="animation-delay:.75s;font-size:17px">${motivo}</div>`);
  $('btnAceptar').textContent = 'Salir';
  $('btnAceptar').onclick = () => {
    sonido.play('boton');
    cerrarSala(true);
    modo = 'ia';
    $('btnRevancha').classList.add('oculto');
    $('btnAceptar').textContent = 'Aceptar';
    mostrar('lobby');
    irPagina('pagBatalla');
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
  const { caja, cerrar } = modal(`<h2>Ajustes</h2>
    <div class="ajuste">Sonidos <button class="interruptor ${sonido.activo ? 'si' : ''}" id="swSonido"></button></div>
    <div class="ajuste">Música <button class="interruptor ${sonido.musicaActiva ? 'si' : ''}" id="swMusica"></button></div>
    <div class="ajuste" style="border:0">Cómo se juega</div>
    <ul class="reglas">
      <li><b>Arrastrá cartas</b> a tu lado de la arena. Cada una gasta elixir, que se recarga solo.</li>
      <li>Las tropas avanzan por su carril, <b>cruzan los puentes</b> y atacan lo que encuentran.</li>
      <li>Cada torre lateral que tirás es <b>una corona</b>. Si tirás la del rey, ganás al instante.</li>
      <li>Al terminar el tiempo gana el que tiene más coronas. Si hay empate, <b>muerte súbita</b>.</li>
      <li>En <b>Cartas</b>, mantené apretada una carta y arrastrala para armar tu mazo.</li>
    </ul>
    <div class="ajuste-version">Fortines v2.1</div>
    <div class="botonera"><button class="btn-rojo btn-chico" id="btnReiniciar">Borrar progreso</button></div>`);
  caja.querySelector('#swSonido').onclick = (e) => { e.currentTarget.classList.toggle('si', sonido.alternar()); sonido.play('boton'); };
  caja.querySelector('#swMusica').onclick = (e) => { e.currentTarget.classList.toggle('si', sonido.alternarMusica()); sonido.play('boton'); };
  caja.querySelector('#btnReiniciar').onclick = () => {
    const { caja: c2 } = modal(`<h2>¿Borrar todo?</h2><p>Se pierden los trofeos, el oro, las cartas y los cofres. No se puede deshacer.</p>
      <div class="botonera"><button class="btn-gris" data-cerrar>Cancelar</button><button class="btn-rojo" id="btnBorrarSi">Borrar</button></div>`);
    c2.querySelector('#btnBorrarSi').onclick = () => { reiniciarPerfil(); cerrarModal(); miniArenaPintada = null; irPagina('pagBatalla'); };
  };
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
    <div class="botonera"><button class="btn-amarillo" data-cerrar>¡A jugar!</button></div>`);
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

async function iniciar() {
  ponerIconos();
  for (const id of document.querySelectorAll('.coronas i')) id.innerHTML = ICONOS.corona;
  try { await Promise.race([document.fonts.load('20px Lilita'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* sin fuente */ }
  desbloquearPorArena();
  pintarPortada();
  configurarControles();
  // ?sala=PUMA-482: vino de una invitación de un amigo
  const q = new URLSearchParams(location.search);
  let salaLink = normalizarCodigo(q.get('sala'));
  if (salaLink) {
    $('toca').textContent = 'Tocá para entrar a la sala de tu amigo';
    history.replaceState(null, '', location.pathname);
  }
  $('inicio').addEventListener('click', () => {
    sonido.desbloquear();
    sonido.play('boton');
    mostrar('lobby');
    irPagina('pagBatalla');
    if (salaLink) {
      const c = salaLink;
      salaLink = null;
      pedirNombre(() => unirseSala(c));
    } else if (perfil.tutorial && !perfil.stats.victorias && !perfil.stats.derrotas) bienvenida();
  });
  for (const b of document.querySelectorAll('.nav-abajo button')) b.addEventListener('click', () => { sonido.play('boton'); irPagina(b.dataset.pag); });
  $('btnBatalla').addEventListener('click', buscarRival);
  $('btnAmigo').addEventListener('click', menuAmigo);
  $('btnDefensa').addEventListener('click', menuDefensa);
  $('btnCambiarNombre').addEventListener('click', () => { sonido.play('boton'); pedirNombre(() => { cerrarModal(); pintarPerfil(); }, true); });
  armarEmotes();
  editorMazo();
  $('btnAjustes').addEventListener('click', ajustes);
  $('cancelarCambio').addEventListener('click', () => { sonido.play('boton'); salirModoCambio(); });
  // para probar: ?batalla abre directo una partida
  if (q.has('batalla')) { mostrar('lobby'); rival = armarRival(); empezarBatalla(); }
  else if (q.has('defensa')) { mostrar('lobby'); empezarDefensaSolo(); }
  else if (q.has('lobby')) { mostrar('lobby'); irPagina(q.get('lobby') || 'pagBatalla'); }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__juego = { get B() { return B; }, R, perfil: () => perfil, intentar, empezarBatalla, armarRival, get sala() { return sala; }, get modo() { return modo; }, get vista() { return vista; }, get pantalla() { return pantalla; }, get defensa() { return defensa; }, detalleCarta };
}

iniciar();
