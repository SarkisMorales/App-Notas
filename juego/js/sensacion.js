// Vibración del teléfono: en Android con navigator.vibrate; en iPhone (iOS 18 o más nuevo) Safari no
// tiene vibrate, pero un interruptor nativo (<input type="checkbox" switch>) hace un "tic" al cambiar,
// así que se toca uno escondido. Cada golpe tiene su patrón.

const PATRONES = {
  toque: [10],
  golpe: [18],
  fuerte: [30, 40, 30],
  torre: [45, 50, 70],
  victoria: [30, 60, 30, 60, 90],
  derrota: [90, 80, 120],
};
// en iPhone solo se puede hacer "tic": cuántos y separados por cuánto
const TICS = { toque: [0], golpe: [0], fuerte: [0, 70], torre: [0, 80, 170], victoria: [0, 110, 220, 380], derrota: [0, 200] };

const esIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let interruptor = null;
let ultimo = 0;

function armarInterruptor() {
  if (interruptor) return interruptor;
  const label = document.createElement('label');
  label.setAttribute('aria-hidden', 'true');
  label.style.cssText = 'position:fixed;left:-200px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.tabIndex = -1;
  label.appendChild(input);
  // que el toque falso no le llegue a nadie más
  label.addEventListener('click', (e) => e.stopPropagation());
  document.body.appendChild(label);
  interruptor = label;
  return label;
}

export function vibracionActiva() { return localStorage.getItem('fortines-vibrar') !== 'no'; }
export function ponerVibracion(si) { localStorage.setItem('fortines-vibrar', si ? 'si' : 'no'); }

export function vibrar(tipo = 'toque') {
  if (!vibracionActiva()) return;
  const ahora = performance.now();
  // los golpes chicos no se pisan entre sí (si no, el teléfono zumba todo el rato)
  if ((tipo === 'toque' || tipo === 'golpe') && ahora - ultimo < 90) return;
  ultimo = ahora;
  try {
    if (navigator.vibrate && !esIOS) { navigator.vibrate(PATRONES[tipo] || PATRONES.toque); return; }
    if (!esIOS) return;
    const l = armarInterruptor();
    for (const t of TICS[tipo] || [0]) {
      if (t === 0) l.click();
      else setTimeout(() => l.click(), t);
    }
  } catch (e) { /* sin vibración */ }
}

export function locutorActivo() { return localStorage.getItem('fortines-locutor') !== 'no'; }
export function ponerLocutor(si) { localStorage.setItem('fortines-locutor', si ? 'si' : 'no'); }
