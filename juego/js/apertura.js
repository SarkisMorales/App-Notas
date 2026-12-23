// La apertura de cofres: cae, lo reventás a golpes mientras sube de color según lo mejor que trae,
// estalla y cada premio sale volando. Las especiales y épicas se hacen desear.
// También muestra una carta suelta (comprada o de regalo) con la misma presentación.
import { CARTAS, MAX_NIVEL } from './cartas.js';
import { CARTAS_POR_NIVEL, TIPOS_COFRE } from './perfil.js';
import { EscenaCofre, TONO } from './escenas.js';
import { sonido } from './audio.js';
import { vibrar } from './sensacion.js';
import { VOCES, fraseDe } from './voces.js';
import { ico } from './iconos.js';
import { chispear, centroDe } from './interfaz.js';

const $ = (id) => document.getElementById(id);
const RANGO = { comun: 0, especial: 1, epica: 2 };
const SUSPENSO = { comun: 0.04, especial: 0.55, epica: 1.45 };
const TITULO = { comun: 'Común', especial: 'Especial', epica: 'Épica' };
const GOLPES = 3;
const rar = (id) => CARTAS[id].rareza;
const marco = (id) => (CARTAS[id].negra ? 'negra' : rar(id));

let E = null, turno = 0;

const reiniciar = (el, clase, ms) => { el.classList.remove(clase); void el.offsetWidth; el.classList.add(clase); if (ms) setTimeout(() => el.classList.remove(clase), ms); };
const sacudir = (fuerza) => reiniciar($('cofreAbrir'), `sacude-${fuerza}`, 480);
const destello = (color = '#fff') => { const f = $('cofreFlash'); f.style.background = color; reiniciar(f, 'ya'); };

// Cuenta de a a b llamando a poner(valor) en cada cuadro
function contar(el, a, b, ms, poner, fin) {
  const t0 = performance.now();
  const paso = (t) => {
    if (!el.isConnected) return;
    const p = Math.min(1, Math.max(0, (t - t0) / ms));
    poner(a + (b - a) * (1 - Math.pow(1 - p, 2.4)), p);
    if (p < 1) requestAnimationFrame(paso); else if (fin) fin();
  };
  requestAnimationFrame(paso);
}

// res: {tipo, oro, premios} de un cofre, o {carta: {id, cant, ...}, titulo} para mostrar una sola.
// otro: {texto, abrir()} si se puede comprar otro igual desde el resumen
export function abrirPremios(res, { imgCarta, cartaViva, abajo = 0, alCerrar = null, otro = null }) {
  const yo = ++turno;
  const capa = $('cofreAbrir'), escena = $('cofreEscena'), pie = $('cofrePie'), titulo = $('cofreTitulo'), golpes = $('cofreGolpes'), saltar = $('cofreSaltar');
  const suelta = !!res.carta;
  for (const c of capa.querySelectorAll('.cofre-cartel')) c.remove();
  capa.className = 'capa recien';
  setTimeout(() => capa.classList.remove('recien'), 240); // si queda, vuelve a aparecer de cero después de cada sacudida
  capa.dataset.tono = '';
  titulo.textContent = suelta ? res.titulo : TIPOS_COFRE[res.tipo].nombre;
  reiniciar(titulo, 'entra');
  escena.innerHTML = '';
  const verPie = (t) => { pie.textContent = t; pie.classList.remove('esconder'); pie.classList.add('ver'); };
  const taparPie = () => { pie.classList.remove('ver'); pie.classList.add('esconder'); };
  taparPie();
  golpes.classList.remove('ver');
  for (const g of golpes.children) g.className = '';
  saltar.classList.remove('ver');
  if (!E) E = new EscenaCofre($('cofreFx'));
  const re = escena.getBoundingClientRect(), centro = { x: re.left + re.width / 2, y: re.top + re.height * 0.55 };

  const premios = suelta ? [res.carta] : [...res.premios].sort((a, b) => RANGO[rar(a.id)] - RANGO[rar(b.id)] || a.cant - b.cant);
  const items = suelta ? premios : [{ oro: res.oro }, ...premios];
  const mejor = Math.max(...premios.map((p) => RANGO[rar(p.id)]));
  let i = -1, dados = 0, ocupado = !suelta, apurar = null, enResumen = false;
  const timers = new Set();
  const luego = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (yo === turno) fn(); }, ms); timers.add(t); return t; };
  const cortar = () => { for (const t of timers) clearTimeout(t); timers.clear(); };
  const tono = (n) => { capa.dataset.tono = n; E.ponerTono(TONO[n] || TONO.comun); };

  E.empezar(suelta ? null : res.tipo, {
    centro,
    abajo: { x: centro.x, y: innerHeight - 58 - abajo },
    alCaer: () => {
      sonido.play('cofre-cae'); vibrar('fuerte'); sacudir('grande');
      ocupado = false;
      verPie('¡Dale, rompelo!'); golpes.classList.add('ver');
    },
  });
  if (suelta) { i = 0; siguiente(); } else E.ponerQuedan(items.length);

  saltar.onclick = (e) => { e.stopPropagation(); if (!enResumen) { cortar(); apurar = null; sonido.play('boton'); resumen(); } };
  capa.onclick = () => {
    if (enResumen) return;
    if (apurar) { apurar(); return; }
    if (ocupado) return;
    if (i === -1) { golpear(); return; }
    siguiente();
  };

  // tres golpes: cada uno puede hacer subir el color hasta el de la mejor carta que hay adentro
  function golpear() {
    if (dados >= GOLPES) return;
    dados++;
    const r = Math.min(mejor, dados - 1), antes = Math.min(mejor, dados - 2), n = ['comun', 'especial', 'epica'][r], sube = dados > 1 && r > antes;
    tono(n);
    golpes.children[dados - 1].className = `si ${n}`;
    sonido.play(`cofre-golpe-${dados}`);
    if (sube) sonido.play('cofre-sube');
    vibrar(sube ? 'fuerte' : 'golpe');
    sacudir(sube ? 'grande' : 'chica');
    if (sube) { destello(TONO[n]); cartel(n === 'epica' ? '¡ÉPICA!' : '¡ESPECIAL!', n); }
    E.golpe(dados, sube);
    if (dados < GOLPES) { verPie(['', '¡Otra vez!', '¡Una más!'][dados]); return; }
    ocupado = true; taparPie();
    luego(() => {
      golpes.classList.remove('ver');
      capa.classList.add('cargando');
      sonido.play('cofre-carga');
      E.abrir(() => {
        if (yo !== turno) return;
        capa.classList.remove('cargando');
        sonido.play('cofre'); sonido.play('estallido'); vibrar('torre');
        destello(); sacudir('grande');
        saltar.classList.add('ver');
      }, () => { if (yo !== turno || enResumen) return; ocupado = false; i = 0; siguiente(); });
    }, sube ? 520 : 260);
  }

  function cartel(txt, clase) {
    for (const v of capa.querySelectorAll('.cofre-cartel')) v.remove();
    const c = document.createElement('div');
    c.className = `cofre-cartel t-${clase}`;
    c.textContent = txt;
    capa.appendChild(c);
    setTimeout(() => c.remove(), 1000);
  }

  function siguiente() {
    if (i < items.length) { revelar(items[i++]); return; }
    if (suelta) cerrar(); else resumen();
  }

  function sacar() {
    for (const v of [...escena.children]) { v.classList.add('se-va'); setTimeout(() => v.remove(), 240); }
  }

  function volarDesdeCofre(vuelo) {
    const b = E.boca(), r = vuelo.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    vuelo.style.setProperty('--dx', `${b.x - x}px`); vuelo.style.setProperty('--dy', `${b.y - y}px`);
    return [x, y];
  }

  function revelar(it) {
    sacar(); taparPie();
    E.ponerQuedan(items.length - i);
    sonido.play('woosh');
    if (it.oro !== undefined) revelarOro(it); else revelarCarta(it);
  }

  function revelarOro(it) {
    tono('oro');
    const el = document.createElement('div');
    el.className = 'premio-grande pg-oro';
    el.innerHTML = `<div class="vuelo pg-moneda">${ico('oro')}</div><div class="pg-cant">+0</div><div class="pg-nombre">Oro</div>`;
    escena.appendChild(el);
    const [x, y] = volarDesdeCofre(el.querySelector('.vuelo'));
    el.classList.add('sale');
    E.monedas(x, y, 22);
    E.estela(x, y, 'oro');
    const cant = el.querySelector('.pg-cant');
    let tic = 0, listo = false;
    const fin = () => { if (listo) return; listo = true; apurar = null; cant.textContent = `+${it.oro}`; cant.classList.add('listo'); vibrar('golpe'); E.revelar(x, y, 'oro'); seguir(); };
    apurar = fin;
    luego(() => contar(cant, 0, it.oro, 620, (v) => { if (listo) return; cant.textContent = `+${Math.round(v)}`; const t = performance.now(); if (t - tic > 80) { tic = t; sonido.play('moneda'); } }, fin), 260);
  }

  function revelarCarta(it) {
    const c = CARTAS[it.id], r = c.rareza, m = marco(it.id), n = c.negra ? 'negra' : r;
    const frase = VOCES[it.id] ? fraseDe({}, it.id) : '';
    const el = document.createElement('div');
    el.className = `premio-grande pg-carta pr-${m}`;
    el.innerHTML = `<div class="pg-rayos"></div><div class="vuelo"><div class="giro"><div class="dorso"><i></i></div>
      <div class="carta r-${m}"><img class="arte" src="${imgCarta(it.id)}" alt=""><div class="costo">${ico('elixir')}<b>${c.costo}</b></div><div class="holo"></div></div></div>
      ${it.nueva ? '<div class="sello">¡Carta nueva!</div>' : ''}</div>
      <div class="pg-info"><div class="pg-rareza">${c.negra ? 'Carta negra' : TITULO[r]}</div><div class="pg-nombre">${c.nombre}</div>${frase ? `<div class="pg-frase">“${frase}”</div>` : ''}
      <div class="pg-fila"><div class="pg-cant">x${it.cant}</div>${barra(it)}</div></div>`;
    escena.appendChild(el);
    const [x, y] = volarDesdeCofre(el.querySelector('.vuelo'));
    el.classList.add('sale');
    E.estela(x, y, 'comun');
    luego(() => el.classList.remove('sale'), 480); // si no, al sacar 'suspenso' vuelve a volar desde el cofre
    const pausa = SUSPENSO[r];
    if (r === 'comun') tono('comun');
    else luego(() => {
      el.classList.add('suspenso');
      tono(n);
      E.remolino(x, y, n, pausa);
      sonido.play(r === 'epica' ? 'suspenso-largo' : 'suspenso');
      if (r !== 'epica') return;
      capa.classList.add('oscuro');
      for (const ms of [0, 480, 900, 1200]) luego(() => { sonido.play('latido'); vibrar('golpe'); E.rayo(x, y, n); }, ms);
    }, 480);

    let dada = false;
    const darVuelta = () => {
      if (dada) return;
      dada = true;
      cortar();
      apurar = null;
      el.classList.remove('suspenso', 'sale');
      el.classList.add('abierta');
      capa.classList.remove('oscuro');
      tono(n);
      E.revelar(x, y, n);
      sonido.cartaCofre(i - 1, r);
      if (r === 'epica') {
        sonido.play('trueno'); vibrar('torre'); destello(TONO[n]); sacudir('grande'); cartel(c.negra ? '¡CARTA NEGRA!' : '¡ÉPICA!', n);
        for (const ms of [60, 170, 330]) luego(() => E.rayo(x, y, n), ms);
      } else if (r === 'especial') { vibrar('fuerte'); sacudir('chica'); destello(TONO.especial); }
      else vibrar('golpe');
      cartaViva(el.querySelector('.carta'), it.id, 336, 420);
      if (it.nueva) luego(() => { sonido.play('nueva'); vibrar('golpe'); const s = el.querySelector('.sello'); if (s) chispear(...centroDe(s), { n: 16, colores: ['#e0ffd8', '#7fe07a', '#ffffff'], vel: 300 }); }, 380);
      const cant = el.querySelector('.pg-cant');
      contar(cant, 1, it.cant, 420, (v) => { cant.textContent = `x${Math.round(v)}`; });
      luego(() => llenarBarra(el, it), 430);
      if (frase && (r !== 'comun' || it.nueva)) luego(() => sonido.decir(frase, { pitch: VOCES[it.id].p, rate: VOCES[it.id].r, prio: 2 }), 520);
      luego(seguir, r === 'epica' ? 520 : 160);
    };
    apurar = darVuelta;
    luego(darVuelta, (0.48 + pausa) * 1000);
  }

  const seguir = () => { if (!enResumen) verPie(suelta ? 'Tocá para guardar' : i < items.length ? 'Tocá para seguir' : 'Tocá para ver todo'); };

  function resumen() {
    enResumen = true; apurar = null;
    cortar(); sacar(); taparPie();
    E.irse();
    capa.classList.remove('oscuro', 'cargando');
    saltar.classList.remove('ver'); golpes.classList.remove('ver');
    tono('');
    sonido.play('resumen');
    const orden = [...premios].reverse();
    const fichas = orden.map((p) => {
      const nec = CARTAS_POR_NIVEL[p.nivel], lista = p.nivel < MAX_NIVEL && p.antes + p.cant >= nec;
      return `<div class="rc"><div class="carta r-${marco(p.id)}"><img class="arte" src="${imgCarta(p.id)}" alt=""></div><span>x${p.cant}</span>${p.nueva ? '<em>¡Nueva!</em>' : lista ? `<em class="sube">${ico('subir')}</em>` : ''}</div>`;
    });
    fichas.unshift(`<div class="rc rc-oro"><div class="rc-moneda">${ico('oro')}</div><span>${res.oro}</span></div>`);
    luego(() => {
      escena.innerHTML = `<div class="resumen-cofre" style="--col:${fichas.length > 6 ? 4 : 3}">${fichas.map((f, k) => f.replace('class="rc', `style="--k:${k}" class="rc`)).join('')}</div>`;
      fichas.forEach((_, k) => luego(() => sonido.play('carta-sale'), 60 + k * 70));
    }, 180);
    luego(() => {
      pie.classList.remove('esconder', 'ver');
      pie.innerHTML = `<div class="cofre-botones">${otro ? `<button class="btn-verde" id="cofreOtro">${otro.texto}</button>` : ''}<button class="btn-amarillo" id="cofreListo">¡Listo!</button></div>`;
      $('cofreListo').onclick = (e) => { e.stopPropagation(); sonido.play('boton'); cerrar(); };
      if (otro) $('cofreOtro').onclick = (e) => { e.stopPropagation(); otro.abrir(); };
    }, 260 + fichas.length * 70);
  }

  function cerrar() {
    turno++;
    cortar();
    capa.onclick = null;
    capa.classList.add('cerrando');
    const mio = turno;
    if (alCerrar) alCerrar();
    setTimeout(() => {
      if (turno !== mio) return; // ya se abrió otra cosa
      capa.classList.add('oculto');
      capa.classList.remove('cerrando');
      E.parar();
      escena.innerHTML = ''; pie.innerHTML = '';
    }, 240);
  }
}

// La barrita con las cartas que tenías y las que se suman
function barra(it) {
  const nec = CARTAS_POR_NIVEL[it.nivel];
  if (!(it.nivel < MAX_NIVEL) || it.antes === undefined) return '';
  return `<div class="barra-nivel ${it.antes >= nec ? 'llena' : ''}"><i style="width:${Math.min(100, (it.antes / nec) * 100)}%"></i><span>${it.antes}/${nec}</span></div>`;
}
function llenarBarra(el, it) {
  const b = el.querySelector('.barra-nivel');
  if (!b) return;
  const nec = CARTAS_POR_NIVEL[it.nivel], hasta = it.antes + it.cant, i = b.querySelector('i'), s = b.querySelector('span');
  i.style.transition = 'none';
  let llena = it.antes >= nec;
  contar(b, it.antes, hasta, 640, (v) => {
    i.style.width = `${Math.min(100, (v / nec) * 100)}%`;
    s.textContent = `${Math.round(v)}/${nec}`;
    sonido.play('barra');
    if (!llena && v >= nec) {
      llena = true;
      b.classList.add('llena', 'late');
      sonido.play('mejora'); vibrar('fuerte');
      chispear(...centroDe(b), { n: 18, colores: ['#e0ffd8', '#7fe07a', '#ffffff'], vel: 320 });
    }
  }, () => { if (hasta >= nec) s.textContent = `${hasta}/${nec} · ¡Lista para mejorar!`; });
}
