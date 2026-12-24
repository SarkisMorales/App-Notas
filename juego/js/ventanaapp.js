// Las ventanas de "jugarlo como app": instalarlo y pasar la cuenta.

import { ico } from './iconos.js';
import { esIphone, esAndroid, enAppAndroid, instalado, exportarCuenta, leerCuenta, ponerCuenta } from './app.js';

const APK = 'app/fortines.apk';
const COMPARTIR = '<svg class="ap-comp" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.500M8 7l4-4 4 4M7 10.500H5v10h14v-10h-2" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>';

let j; // lo que presta main.js: { modal, cerrarModal, sonido, esc, tieneProgreso }
export function prepararVentanas(juego) { j = juego; }

async function copiar(txt) {
  try { await navigator.clipboard.writeText(txt); return true; } catch (e) { /* por el camino viejo */ }
  const t = document.createElement('textarea');
  t.value = txt; t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(t); t.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { /* no se pudo */ }
  t.remove();
  return ok;
}

// Botón que copia la cuenta. El texto se prepara antes: Safari solo deja copiar en el mismo toque.
function botonCopiar(b, nota) {
  const lista = exportarCuenta();
  let txt = null;
  lista.then((t) => { txt = t; });
  b.onclick = async () => {
    j.sonido.play('boton');
    const t = txt || await lista;
    if (await copiar(t)) {
      b.classList.add('hecho'); b.textContent = '¡Copiada!';
      nota.textContent = 'Ahora pegala en la app nueva. Copiar no borra nada de acá.';
    } else {
      nota.innerHTML = 'No me dejó copiar. Mantené apretado el texto y copialo:<textarea class="campo ap-texto" readonly></textarea>';
      nota.querySelector('textarea').value = t;
    }
  };
}

export function menuInstalar() {
  j.sonido.play('boton');
  const hay = j.tieneProgreso(), n = hay ? 1 : 0;
  const pasoCuenta = hay ? `<li><i>1</i><div><b>Copiá tu cuenta</b><small>La app guarda aparte: así te llevás cartas, oro, trofeos y amigos.</small><button class="btn-azul btn-chico" id="apCopiar">Copiar mi cuenta</button></div></li>` : '';
  const pasoPegar = hay ? `<li><i>${n + 3}</i><div><b>Pegá tu cuenta</b><small>La primera vez que entres, tocá <b>Ya tengo cuenta</b>.</small></div></li>` : '';
  let pasos;
  if (esIphone) {
    pasos = `<li><i>${n + 1}</i><div><b>Tocá Compartir ${COMPARTIR}</b><small>Está abajo en Safari. Si no lo ves, tocá primero los tres puntitos <b>···</b></small></div></li>
      <li><i>${n + 2}</i><div><b>Elegí «Agregar a inicio»</b><small>Bajá en la lista hasta encontrarlo y después tocá <b>Agregar</b>. Te queda el ícono de Fortines.</small></div></li>`;
  } else if (esAndroid) {
    pasos = `<li><i>${n + 1}</i><div><b>Bajá la app</b><small>Pesa menos de 2 MB.</small><a class="btn-amarillo btn-chico ap-bajar" id="apBajar" href="${APK}" download="fortines.apk">Descargar</a></div></li>
      <li><i>${n + 2}</i><div><b>Abrí el archivo y tocá Instalar</b><small>Como no viene de la Play Store, Android te va a pedir permiso para instalarla: aceptá.</small></div></li>`;
  } else {
    pasos = '<li><i>★</i><div><b>Abrí esta página desde el celular</b><small>En iPhone queda con ícono en la pantalla de inicio; en Android se baja la app.</small></div></li>';
  }
  const { caja } = j.modal(`<h2>Instalá Fortines</h2><p>Pantalla completa, abre al toque, anda sin internet y usa toda la definición de tu pantalla.</p>
    <ol class="ap-pasos">${pasoCuenta}${pasos}${esIphone || esAndroid ? pasoPegar : ''}</ol><div class="ap-nota" id="apNota"></div>`);
  const b = caja.querySelector('#apCopiar');
  if (b) botonCopiar(b, caja.querySelector('#apNota'));
}

export function menuCuenta() {
  j.sonido.play('boton');
  const { caja } = j.modal(`<h2>Pasar mi cuenta</h2><p>Sirve para seguir en otro celular, pasar de Safari a la app o guardarte una copia.</p>
    <div class="ap-dos">
      <div><b>Llevármela</b><small>Copiá tu cuenta y pegala donde vas a seguir jugando. No se la pases a nadie: entra como si fuera vos.</small><button class="btn-amarillo btn-chico" id="apCopiar">Copiar mi cuenta</button><div class="ap-nota" id="apNota"></div></div>
      <div><b>Traerla acá</b><small>Pegá la que copiaste en el otro lado.</small><button class="btn-azul btn-chico" id="apTraer">Pegar una cuenta</button></div>
    </div>`);
  botonCopiar(caja.querySelector('#apCopiar'), caja.querySelector('#apNota'));
  caja.querySelector('#apTraer').onclick = () => { j.sonido.play('boton'); traerCuenta(); };
}

export function traerCuenta() {
  const { caja } = j.modal(`<h2>Ya tengo cuenta</h2><p>Donde jugabas antes: <b>Ajustes → Pasar mi cuenta → Copiar</b>. Después pegala acá.</p>
    <textarea class="campo ap-texto" id="apTexto" placeholder="Mantené apretado y tocá Pegar" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
    <div class="ap-nota" id="apNota"></div>
    <div class="botonera"><button class="btn-gris" data-cerrar>Cancelar</button><button class="btn-amarillo" id="apSeguir">Seguir</button></div>`);
  const campo = caja.querySelector('#apTexto'), nota = caja.querySelector('#apNota');
  const seguir = async () => {
    const c = await leerCuenta(campo.value);
    if (!c) { nota.textContent = campo.value.trim() ? 'Eso no es una cuenta de Fortines, o se copió cortada. Copiala de nuevo.' : 'Pegá primero la cuenta.'; nota.classList.add('mal'); return; }
    const p = c.perfil, num = (x) => Math.max(0, Math.floor(+x) || 0).toLocaleString('es-AR');
    const { caja: c2 } = j.modal(`<h2>¿Es esta?</h2><div class="ap-cuenta"><b>${j.esc(String(p.nombre || 'Vos').slice(0, 12))}</b><span>🏆 ${num(p.trofeos)}</span><span>🪙 ${num(p.oro)}</span><span>🃏 ${Object.keys(p.cartas).length} cartas</span></div>
      ${j.tieneProgreso() ? '<p>Reemplaza el progreso que tenés <b>acá</b>. No se puede deshacer.</p>' : ''}
      <div class="botonera"><button class="btn-gris" data-cerrar>Cancelar</button><button class="btn-amarillo" id="apSi">Usar esta</button></div>`);
    c2.querySelector('#apSi').onclick = () => {
      if (ponerCuenta(c)) location.reload();
      else c2.querySelector('.botonera').insertAdjacentHTML('beforebegin', '<div class="ap-nota mal">No hay lugar en el celular para guardarla.</div>');
    };
  };
  caja.querySelector('#apSeguir').onclick = () => { j.sonido.play('boton'); seguir(); };
}

// Lo que se muestra en Ajustes
export function htmlAjustes() {
  const txt = enAppAndroid ? 'App de Android' : instalado() ? 'Instalado' : 'En el navegador';
  return `<div class="aj-grupo"><div class="aj-tit">Tu juego</div>
    <div class="ajuste"><span>${ico('bajar')} ${txt}</span>${instalado() ? '<b class="ap-ok" id="apGuardado"></b>' : '<button class="btn-amarillo btn-chico" id="btnInstalar">Instalar</button>'}</div>
    <div class="ajuste"><span>${ico('ciclo')} Pasar mi cuenta</span><button class="btn-azul btn-chico" id="btnCuenta">Abrir</button></div></div>`;
}
