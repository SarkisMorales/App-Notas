// Arranque del juego: pantallas, menú, mazo, cofres y el bucle de la batalla.

import { W, H, MEDIO, DUR_NORMAL, FACTOR_TORRE } from './config.js';
import { CARTAS, RAREZAS, IDS, statsCarta, TEXTO_OBJETIVOS, textoVel, MAX_NIVEL } from './cartas.js';
import { Batalla } from './motor.js';
import { IA } from './ia.js';
import { Render } from './render.js';
import { sonido } from './audio.js';
import { retrato, lienzoCofre, dibujarSprite, EQUIPOS, torreLateral, torreRey } from './dibujo.js';
import { pintarArena, PALETAS } from './arena.js';
import { ICONOS, ponerIconos, ico } from './iconos.js';
import {
  perfil, guardar, reiniciarPerfil, ARENAS, arenaActual, siguienteArena, nivelesMazo, puedeMejorar, mejorar,
  CARTAS_POR_NIVEL, ORO_POR_NIVEL, TIPOS_COFRE, armarRival, registrarResultado, estadoCofre, empezarCofre,
  abrirCofre, abriendoAlguno, segundosRestantes, textoTiempo, elixirPromedio, desbloquearPorArena,
} from './perfil.js';

const $ = (id) => document.getElementById(id);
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

// ================================================================ utilidades de UI

const RETRATOS = {};
function imgCarta(id) {
  if (!RETRATOS[id]) RETRATOS[id] = retrato(id, CARTAS[id].rareza, 160, 200).toDataURL();
  return RETRATOS[id];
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
    el.insertAdjacentHTML('beforeend', `<div class="candado">${ico('candado')}<br>${a.nombre}</div>`);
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
  const resto = IDS.filter((id) => !perfil.mazo.includes(id));
  resto.sort((a, b) => (!!perfil.cartas[b] - !!perfil.cartas[a]) || CARTAS[a].arena - CARTAS[b].arena || CARTAS[a].costo - CARTAS[b].costo);
  for (const id of resto) {
    const el = cartaColeccion(id);
    el.onclick = () => { sonido.play('boton'); if (!modoCambio) detalleCarta(id); };
    gc.appendChild(el);
  }
  $('elixirProm').textContent = elixirPromedio();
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
  if (c.tipo === 'hechizo') {
    if (id === 'chispas') {
      filas += filaStat('Daño por oleada', s.dano, sg('dano'));
      filas += filaStat('Oleadas', s.pulsos);
      filas += filaStat('Daño total', s.dano * s.pulsos, s2 ? s2.dano * s2.pulsos : undefined);
    } else {
      filas += filaStat('Daño', s.dano, sg('dano'));
      filas += filaStat('Empuje', `${s.empuje} casillas`);
    }
    filas += filaStat('Daño a torres', `${Math.round(FACTOR_TORRE * 100)}%`);
    filas += filaStat('Radio', `${s.area} casillas`);
    filas += filaStat('Objetivos', 'Aire y tierra');
  } else {
    filas += filaStat('Vida', s.hp, sg('hp'));
    filas += filaStat('Daño', s.dano, sg('dano'));
    filas += filaStat('Daño por segundo', Math.round(s.dano / s.cadencia), s2 ? Math.round(s2.dano / s2.cadencia) : undefined);
    filas += filaStat('Vel. de ataque', `${s.cadencia} s`);
    filas += filaStat('Objetivos', TEXTO_OBJETIVOS[s.objetivos]);
    filas += filaStat('Alcance', s.alcance < 1.5 ? 'Cuerpo a cuerpo' : `${s.alcance} casillas`);
    if (c.tipo === 'tropa') filas += filaStat('Velocidad', textoVel(s.vel));
    if (c.cantidad) filas += filaStat('Cantidad', `x${c.cantidad}`);
    if (s.area) filas += filaStat('Daño en área', `${s.area} casillas`);
    if (s.lento) filas += filaStat('Ralentiza', `${Math.round((1 - s.lento.factor) * 100)}% · ${s.lento.dur} s`);
    if (s.vida) filas += filaStat('Dura', `${s.vida} s`);
    if (s.dmgMuerte) filas += filaStat('Daño al caer', s.dmgMuerte.dano, s2 ? s2.dmgMuerte.dano : undefined);
    if (s.aereo) filas += filaStat('Tipo', 'Vuela');
    if (s.cruzaRio) filas += filaStat('Especial', 'Cruza el río nadando');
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
    <div class="det-cab"><div class="carta r-${c.rareza}" style="width:96px"><img class="arte" src="${imgCarta(id)}" alt=""><div class="costo">${ico('elixir')}<b>${c.costo}</b></div></div>
      <div class="det-info"><div class="det-nombre">${c.nombre}</div><div class="det-rareza" style="color:${rar.color}">${rar.nombre} · ${c.tipo === 'hechizo' ? 'Hechizo' : c.tipo === 'edificio' ? 'Edificio' : 'Tropa'}</div><div class="det-nivel">${pie}</div></div></div>
    <p class="det-desc">${c.desc}</p>
    <div class="tabla-stats">${filas}</div>
    <div class="botonera">${botones}</div>`);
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
    fila.className = `arena-fila ${a.id > actual.id ? 'bloq' : ''}`;
    const cv = document.createElement('canvas');
    cv.width = 172; cv.height = 120;
    pintarMiniArena(cv, a.paleta, false);
    fila.appendChild(cv);
    const cartas = IDS.filter((id) => CARTAS[id].arena === a.id && a.id > 0);
    fila.insertAdjacentHTML('beforeend', `<div class="af-txt"><small>Arena ${a.id + 1} · ${ico('trofeo')} ${a.desde}</small><span>${a.nombre}</span></div>` +
      `<div class="af-cartas">${cartas.map((id) => `<img src="${imgCarta(id)}" alt="">`).join('')}</div>`);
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
  let i = -1;
  capa.onclick = () => {
    if (i === -1) {
      sonido.play('cofre');
      escena.innerHTML = '';
      escena.appendChild(lienzoCofre(res.tipo, 300, 250, { abierto: 1 }));
      i = 0;
      setTimeout(() => mostrarItem(), 380);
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
    }
    pie.textContent = i < items.length ? `Quedan ${items.length - i}` : 'Tocá para ver todo';
  }
}

// ================================================================ batalla

function buscarRival() {
  sonido.play('boton');
  rival = armarRival();
  mostrar('buscando');
  const cap = $('buscando');
  cap.classList.remove('listo');
  $('vsTexto').textContent = 'Buscando rival…';
  $('vsRival').textContent = rival.nombre;
  $('vsRivalTrofeos').textContent = rival.trofeos;
  $('vsYoTrofeos').textContent = perfil.trofeos;
  setTimeout(() => {
    cap.classList.add('listo');
    $('vsTexto').textContent = 'VS';
    sonido.play('doble');
  }, 1100);
  setTimeout(() => empezarBatalla(), 2700);
}

function medirBatalla() {
  const sa = seguridad();
  const panelH = $('panel').offsetHeight || 170;
  R.medir(arenaActual().paleta, sa.arriba + 6, panelH);
  const L = R.L;
  document.querySelector('.coronas-lado').style.top = (L.oy + MEDIO * L.T) + 'px';
  $('toast').style.bottom = panelH + 14 + 'px';
  $('tutorial').style.bottom = panelH + 14 + 'px';
}

function empezarBatalla() {
  B = new Batalla({ mazos: [perfil.mazo, rival.mazo], niveles: [nivelesMazo(), rival.niveles] });
  rivalIA = new IA(B, 1, { habilidad: rival.habilidad, semilla: (Math.random() * 1e9) | 0 });
  iaDemo = new URLSearchParams(location.search).has('demo') ? new IA(B, 0, { habilidad: 0.8, semilla: 5 }) : null;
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
  $('tutorial').classList.toggle('oculto', !perfil.tutorial);
  acumulado = 0;
  ultimo = performance.now();
  aviso('¡A PELEAR!');
  sonido.iniciarMusica();
  requestAnimationFrame(bucle);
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
    if (el) el.classList.toggle('cara', CARTAS[j.mano[i]].costo > j.elixir);
  }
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

function procesarEventos() {
  for (const e of B.eventos) {
    R.evento(e, B);
    sonido.evento(e);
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

function bucle(ahora) {
  if (pantalla !== 'batalla') return;
  requestAnimationFrame(bucle);
  const dt = Math.min(0.05, Math.max(0, (ahora - ultimo) / 1000));
  ultimo = ahora;
  if (!pausado) {
    acumulado += dt;
    let n = 0;
    while (acumulado >= PASO && n < 5) {
      rivalIA.paso(PASO);
      if (iaDemo) iaDemo.paso(PASO);
      B.paso(PASO);
      procesarEventos();
      acumulado -= PASO;
      n++;
    }
    if (n === 5) acumulado = 0;
    R.tick(dt);
  }
  R.dibujar(B, Math.min(1, acumulado / PASO), { preview });
  hud();
  if (finEn && ahora >= finEn) { finEn = 0; mostrarResultado(); }
}

function finalizar() {
  cancelarArrastre();
  elegida = null;
  sonido.pararMusica();
  const g = B.ganador;
  setTimeout(() => {
    sonido.play(g === 0 ? 'victoria' : g === 1 ? 'derrota' : 'empate');
    aviso(g === 0 ? '¡VICTORIA!' : g === 1 ? 'DERROTA' : 'EMPATE', g === 1 ? 'naranja' : '');
  }, 600);
  finEn = performance.now() + 3000;
}

function mostrarResultado() {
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
  if (pantalla !== 'batalla' || B.fase === 'fin' || pausado) return;
  pausado = true;
  cancelarArrastre();
  sonido.pararMusica();
  const { caja } = modal(`<h2>Pausa</h2><p>La batalla está detenida.</p>
    <div class="botonera"><button class="btn-amarillo" id="btnSeguir">Continuar</button></div>
    <div class="botonera"><button class="btn-rojo" id="btnRendirse">Rendirse</button></div>`, { cerrable: false });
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
  const r = B.jugar(0, slot, x, y);
  if (r === 'ok') {
    elegida = null;
    if (perfil.tutorial) $('tutorial').classList.add('oculto');
    armarMano();
    return true;
  }
  if (r === 'elixir') { toast('¡Te falta elixir!'); sonido.play('error'); }
  else if (r === 'zona') { toast('No podés tirarla ahí'); sonido.play('error'); }
  return false;
}

function calcularPreview(slot, cx, cy) {
  const id = B.jug[0].mano[slot];
  const [ax, ay] = R.aArena(cx, cy);
  if (ax < -0.5 || ax > W + 0.5 || ay < -0.5 || ay > H + 0.5) return null;
  const [x, y] = B.ajustarCasilla(ax, ay);
  return { carta: id, x, y, valida: B.zonaValida(0, id, x, y) };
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
    drag = { slot, id: B.jug[0].mano[slot], x0: e.clientX, y0: e.clientY, moviendo: false, el, pid: e.pointerId };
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
    if (elegida !== null) {
      intentar(elegida, e.clientX, e.clientY);
      preview = null;
      for (const c of mano.children) c.classList.toggle('elegida', +c.dataset.slot === elegida);
    }
  });
  $('btnPausa').addEventListener('click', () => { sonido.play('boton'); pausar(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });
  window.addEventListener('resize', () => { if (pantalla === 'batalla') medirBatalla(); });
}

// ================================================================ ajustes

function ajustes() {
  sonido.play('boton');
  const { caja, cerrar } = modal(`<h2>Ajustes</h2>
    <div class="ajuste">Sonidos <button class="interruptor ${sonido.activo ? 'si' : ''}" id="swSonido"></button></div>
    <div class="ajuste">Música <button class="interruptor ${sonido.musicaActiva ? 'si' : ''}" id="swMusica"></button></div>
    <div class="ajuste" style="border:0">Cómo se juega</div>
    <p style="text-align:left;font-size:15px">Arrastrá cartas a tu lado de la arena (abajo). Cada carta gasta elixir, que se recarga solo.
    Las tropas avanzan por su carril, cruzan los puentes y atacan. Tirá una torre lateral para ganar una corona; tirando la del rey ganás al instante.
    Ganás si tenés más coronas cuando se termina el tiempo. Si hay empate, viene la muerte súbita.</p>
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

async function iniciar() {
  ponerIconos();
  for (const id of document.querySelectorAll('.coronas i')) id.innerHTML = ICONOS.corona;
  try { await Promise.race([document.fonts.load('20px Lilita'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* sin fuente */ }
  desbloquearPorArena();
  pintarPortada();
  configurarControles();
  $('inicio').addEventListener('click', () => {
    sonido.desbloquear();
    sonido.play('boton');
    mostrar('lobby');
    irPagina('pagBatalla');
    if (perfil.tutorial && !perfil.stats.victorias && !perfil.stats.derrotas) bienvenida();
  });
  for (const b of document.querySelectorAll('.nav-abajo button')) b.addEventListener('click', () => { sonido.play('boton'); irPagina(b.dataset.pag); });
  $('btnBatalla').addEventListener('click', buscarRival);
  $('btnAjustes').addEventListener('click', ajustes);
  $('cancelarCambio').addEventListener('click', () => { sonido.play('boton'); salirModoCambio(); });
  // para probar: ?batalla abre directo una partida
  const q = new URLSearchParams(location.search);
  if (q.has('batalla')) { mostrar('lobby'); rival = armarRival(); empezarBatalla(); }
  else if (q.has('lobby')) { mostrar('lobby'); irPagina(q.get('lobby') || 'pagBatalla'); }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__juego = { get B() { return B; }, R, perfil: () => perfil, intentar, empezarBatalla, armarRival };
}

iniciar();
