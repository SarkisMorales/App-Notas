// Todo lo de "jugarlo como app": saber si está instalado, instalarlo, pasar la cuenta de un lado a otro y actualizarse.
//
// En Android el juego puede correr adentro de su propia app (carpeta /android del repositorio), que deja un objeto
// AppFortines para lo que ahí adentro el navegador no trae: la voz, compartir y copiar. Se los pone con los nombres
// de siempre, así el resto del juego no se entera. Por eso este archivo se carga antes que los demás.

import { VERSION_APP } from './config.js';

const puente = window.AppFortines || null;

if (puente) {
  const poner = (obj, nombre, value) => { try { Object.defineProperty(obj, nombre, { value, configurable: true, writable: true }); } catch (e) { /* queda el de fábrica */ } };
  poner(navigator, 'share', async ({ text = '', url = '' } = {}) => puente.compartir(`${text} ${url}`.trim()));
  poner(navigator, 'clipboard', { writeText: async (t) => puente.copiar(String(t)) });
  poner(window, 'SpeechSynthesisUtterance', class { constructor(t) { this.text = t; this.rate = this.pitch = this.volume = 1; } });
  poner(window, 'speechSynthesis', { speaking: false, pending: false, getVoices: () => [], cancel: () => puente.callar(), speak: (u) => { if (u.volume > 0 && u.text.trim()) puente.hablar(u.text, u.pitch, u.rate, u.volume); } });
}

export const esIphone = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const esAndroid = /Android/i.test(navigator.userAgent);
export const enAppAndroid = !!puente;
export const instalado = () => enAppAndroid || navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;

// ================================================================ pasar la cuenta

const MARCA = 'FORTINES1.';
// lo que se lleva: todo lo que guarda el juego, menos lo que depende de cada celular
const DE_ACA = ['fortines-graficos', 'fortines-tope', 'fortines-tope3d'];
const vale = (k) => k.startsWith('fortines-') && !DE_ACA.includes(k);

const pasar = async (bytes, por) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(por)).arrayBuffer());
function aTexto(b) { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
const aBytes = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

// La cuenta entera en un texto para copiar y pegar
export async function exportarCuenta() {
  const d = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (vale(k)) d[k] = localStorage.getItem(k); }
  const b = new TextEncoder().encode(JSON.stringify(d));
  if (window.CompressionStream) { try { return `${MARCA}z${aTexto(await pasar(b, new CompressionStream('deflate-raw')))}`; } catch (e) { /* sin comprimir */ } }
  return `${MARCA}t${aTexto(b)}`;
}

// Devuelve { datos, perfil } o null si lo pegado no es una cuenta
export async function leerCuenta(txt) {
  const m = String(txt || '').replace(/\s+/g, '').match(/FORTINES1\.([zt])([\w-]+)/);
  if (!m || m[2].length > 400000) return null;
  try {
    let b = aBytes(m[2]);
    if (m[1] === 'z') b = await pasar(b, new DecompressionStream('deflate-raw'));
    if (b.length > 2e6) return null;
    const d = JSON.parse(new TextDecoder().decode(b)), datos = {};
    for (const k of Object.keys(d)) if (vale(k) && typeof d[k] === 'string') datos[k] = d[k];
    const perfil = JSON.parse(datos['fortines-perfil-v1']);
    return perfil && perfil.cartas && perfil.mazo ? { datos, perfil } : null;
  } catch (e) { return null; }
}

// Reemplaza lo que había por la cuenta pegada. Después hay que volver a cargar el juego.
export function ponerCuenta({ datos }) {
  const antes = {};
  for (const k of Object.keys(localStorage)) if (vale(k)) antes[k] = localStorage.getItem(k);
  const cambiar = (d) => { for (const k of Object.keys(localStorage)) if (vale(k)) localStorage.removeItem(k); for (const k of Object.keys(d)) localStorage.setItem(k, d[k]); };
  try { cambiar(datos); } catch (e) { cambiar(antes); return false; }
  Storage.prototype.setItem = () => {}; // hasta que recargue, que el juego no pise la cuenta nueva con la vieja
  return true;
}

// ================================================================ guardado en el celular y actualizaciones

let nuevo = null, recargar = false, alHaber = null, ultimaVez = 0;

const preguntar = (w) => new Promise((r) => {
  const c = new MessageChannel(), t = setTimeout(() => r(''), 3000);
  c.port1.onmessage = (e) => { clearTimeout(t); r(e.data); };
  w.postMessage('version', [c.port2]);
});

// Ya se bajó una versión entera en segundo plano y espera para entrar
async function llego(w) {
  const v = await preguntar(w);
  if (v === VERSION_APP) { w.postMessage('ya'); return; } // es la misma que se está viendo: que tome la posta sin molestar
  nuevo = w;
  if (alHaber) alHaber();
}

export function actualizar() {
  if (!nuevo) return;
  recargar = true;
  nuevo.postMessage('ya');
  setTimeout(() => location.reload(), 4000); // por si el aviso del cambio no llega
}

// haber(): qué hacer cuando hay una versión nueva lista (en la portada se pone sola; en el menú se ofrece)
export function guardarEnElCelular(haber) {
  alHaber = haber;
  if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || window.__probarSW)) return;
  const sw = navigator.serviceWorker;
  sw.addEventListener('controllerchange', () => { if (recargar) { recargar = false; location.reload(); } });
  sw.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    const mirar = (w) => { if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && sw.controller) llego(w); }); };
    if (reg.waiting && sw.controller) llego(reg.waiting);
    mirar(reg.installing);
    reg.addEventListener('updatefound', () => mirar(reg.installing));
    // al abrir se pregunta si hay algo nuevo: si no, el navegador recién mira cuando se cierra del todo
    if (sw.controller) reg.update().catch(() => {});
    // una app queda días abierta de fondo: al volver se fija si hay algo nuevo
    ultimaVez = Date.now();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - ultimaVez > 600000) { ultimaVez = Date.now(); reg.update().catch(() => {}); } });
  }).catch(() => {});
  sw.ready.then(() => { if (puente) puente.guardado(); }).catch(() => {});
}

export const estaGuardado = async () => { try { return !!(window.caches && await (await caches.open(VERSION_APP)).match('./index.html')); } catch (e) { return false; } };
// que el teléfono no borre la partida guardada cuando le falta espacio
export function cuidarDatos() { try { navigator.storage?.persist?.().catch(() => {}); } catch (e) { /* no hay */ } }

// ================================================================ cuánta definición usar

export function graficos() {
  const g = localStorage.getItem('fortines-graficos');
  return g === 'alta' || g === 'ligera' ? g : 'auto';
}
// Puntos de pantalla que se dibujan por cada punto: 2 en el navegador; instalado o en Ultra, todos los que
// tenga (hasta 3). En 3D, que pide mucha más memoria, eso va solo en Ultra.
// En Auto, si el celular no llega, se baja y queda anotado para la próxima.
export function definicion(en3d = false) {
  const pantalla = window.devicePixelRatio || 1, g = graficos();
  const guardado = +localStorage.getItem(en3d ? 'fortines-tope3d' : 'fortines-tope') || 3, tope = Math.min(3, pantalla, guardado);
  if (g === 'alta') return Math.max(Math.min(2, pantalla), tope);
  if (en3d) return Math.min(2, pantalla, guardado * 1.12); // un poquito más que la última vez, por si ahora el celular está más descansado
  if (g === 'ligera' || !instalado()) return Math.min(2, pantalla);
  return tope;
}
export function anotarTope(d, en3d = false) { try { localStorage.setItem(en3d ? 'fortines-tope3d' : 'fortines-tope', String(+Math.max(en3d ? 1 : 2, d).toFixed(2))); } catch (e) { /* sin espacio */ } }
export function olvidarTopes() { localStorage.removeItem('fortines-tope'); localStorage.removeItem('fortines-tope3d'); }
