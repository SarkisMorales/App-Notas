// Íconos del juego en SVG (se insertan en los <i class="ico" data-ico="...">).

const OL = '#1b1030';

function engranaje() {
  const pts = [];
  for (let i = 0; i < 16; i++) {
    const an = (i / 16) * Math.PI * 2;
    const r = i % 2 ? 11.5 : 14.5;
    const a1 = an - 0.17, a2 = an + 0.17;
    pts.push(`${(16 + Math.cos(a1) * r).toFixed(1)},${(16 + Math.sin(a1) * r).toFixed(1)}`);
    pts.push(`${(16 + Math.cos(a2) * r).toFixed(1)},${(16 + Math.sin(a2) * r).toFixed(1)}`);
  }
  return `<svg viewBox="0 0 32 32"><polygon points="${pts.join(' ')}" fill="#e8eefc" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="16" cy="16" r="4.5" fill="#6f86c4" stroke="${OL}" stroke-width="2.4"/></svg>`;
}

export const ICONOS = {
  tienda: `<svg viewBox="0 0 32 32"><g stroke="${OL}" stroke-width="2.3" stroke-linejoin="round"><rect x="5" y="14" width="22" height="14" rx="2" fill="#c98a4b"/><rect x="13" y="19" width="6" height="9" fill="#7a4a22"/><path d="M3 8h26l-1.5 7.5a3 3 0 0 1-5 0 3 3 0 0 1-5.2 0 3 3 0 0 1-5.2 0 3 3 0 0 1-5.2 0 3 3 0 0 1-2.4-1.2z" fill="#ff5a5f"/><path d="M8 8l-.8 7.6M13.2 8l-.4 7.6M18.4 8l.4 7.6M23.6 8l.9 7.6" stroke="#fff" stroke-width="2.2"/><path d="M3 8l2-4.5h22L29 8z" fill="#ffd23f"/></g></svg>`,
  misiones: `<svg viewBox="0 0 32 32"><g stroke="${OL}" stroke-width="2.3" stroke-linejoin="round"><path d="M8 5h17a3 3 0 0 1 0 6h-2v14a3 3 0 0 1-3 3H7a3 3 0 0 1 0-6h1z" fill="#f4e2b8"/><path d="M7 22h12v3a3 3 0 0 1-3 3" fill="#e2c88c"/><path d="M23 11V8a3 3 0 0 1 2-3" fill="none"/></g><path d="M11.5 12.5l2 2 4-4.5" fill="none" stroke="#2fa83a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M11.5 18.5h7" stroke="#b08a50" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  trofeo: `<svg viewBox="0 0 32 32"><path d="M9 6H5a4 4 0 0 0 5 7M23 6h4a4 4 0 0 1-5 7" fill="none" stroke="${OL}" stroke-width="2.6" stroke-linecap="round"/><path d="M8.5 3.5h15v7a7.5 7.5 0 0 1-15 0z" fill="#ffd23f" stroke="${OL}" stroke-width="2.6" stroke-linejoin="round"/><path d="M13.5 18h5v5h-5z" fill="#e89a00" stroke="${OL}" stroke-width="2.4"/><rect x="8.5" y="22.5" width="15" height="6" rx="2" fill="#ffd23f" stroke="${OL}" stroke-width="2.6"/><path d="M12 6.5v4" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".7"/></svg>`,
  oro: `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12.5" fill="#ffc928" stroke="${OL}" stroke-width="2.6"/><circle cx="16" cy="16" r="8.5" fill="#ffdf6a" stroke="#d98f00" stroke-width="2"/><path d="M16 10.5v11M13 13.5h5a2 2 0 0 1 0 4h-4" fill="none" stroke="#d98f00" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="11" cy="10.5" rx="2.4" ry="1.5" fill="#fff" opacity=".75" transform="rotate(-35 11 10.5)"/></svg>`,
  elixir: `<svg viewBox="0 0 32 34"><path d="M16 2.5C16 2.5 5.5 15 5.5 21.5a10.5 10.5 0 0 0 21 0C26.5 15 16 2.5 16 2.5z" fill="#d43be8" stroke="${OL}" stroke-width="2.6" stroke-linejoin="round"/><path d="M16 6.5c-2.4 3.2-7 9.2-7 14.8a7 7 0 0 0 2.6 5.6" fill="none" stroke="#ff9cf5" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="12.3" cy="18.5" rx="2" ry="3.6" fill="#fff" opacity=".75"/></svg>`,
  corona: `<svg viewBox="0 0 36 30"><path d="M4 24V9l7.5 6.5L18 4l6.5 11.5L32 9v15z" fill="currentColor" stroke="${OL}" stroke-width="2.6" stroke-linejoin="round"/><rect x="3.5" y="21" width="29" height="6" rx="2" fill="currentColor" stroke="${OL}" stroke-width="2.4"/><circle cx="18" cy="15.5" r="2.3" fill="#fff" opacity=".65"/><circle cx="4" cy="8.5" r="2" fill="currentColor" stroke="${OL}" stroke-width="1.8"/><circle cx="32" cy="8.5" r="2" fill="currentColor" stroke="${OL}" stroke-width="1.8"/><circle cx="18" cy="3.5" r="2" fill="currentColor" stroke="${OL}" stroke-width="1.8"/></svg>`,
  engranaje: engranaje(),
  cartas: `<svg viewBox="0 0 32 32"><rect x="4" y="7" width="14" height="19" rx="3" fill="#ffa53a" stroke="${OL}" stroke-width="2.4" transform="rotate(-12 11 16)"/><rect x="13" y="5" width="14" height="19" rx="3" fill="#8fc0ff" stroke="${OL}" stroke-width="2.4" transform="rotate(10 20 14)"/><circle cx="20.5" cy="14" r="3.5" fill="#fff" stroke="${OL}" stroke-width="2" transform="rotate(10 20 14)"/></svg>`,
  espadas: `<svg viewBox="0 0 32 32"><g stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"><path d="M6 4l3 0 15 15-3 3L6 7z" fill="#e8eefc"/><path d="M26 4l-3 0L8 19l3 3L26 7z" fill="#e8eefc"/><path d="M5 22l5 5M27 22l-5 5" stroke-width="5" stroke-linecap="round"/><path d="M5 22l5 5M27 22l-5 5" stroke="#ffd23f" stroke-width="2.4" stroke-linecap="round"/></g></svg>`,
  perfil: `<svg viewBox="0 0 32 32"><path d="M6 28c0-6 4.5-9 10-9s10 3 10 9z" fill="#3f92ff" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="16" cy="12" r="7" fill="#ffcd9c" stroke="${OL}" stroke-width="2.4"/><path d="M9 11a7 7 0 0 1 14 0z" fill="#cfd8e8" stroke="${OL}" stroke-width="2.2"/></svg>`,
  amigos: `<svg viewBox="0 0 32 32"><circle cx="11" cy="11" r="5.5" fill="#ffd9b0" stroke="${OL}" stroke-width="2.4"/><path d="M2.5 28c0-6 3.8-9.5 8.5-9.5s8.5 3.5 8.5 9.5z" fill="#4f8df0" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="22" cy="12.5" r="5" fill="#ffd9b0" stroke="${OL}" stroke-width="2.4"/><path d="M14.5 28.5c0-5.5 3.3-8.7 7.5-8.7s7.5 3.2 7.5 8.7z" fill="#ff6b6b" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/></svg>`,
  candado: `<svg viewBox="0 0 32 32"><path d="M10 14v-4a6 6 0 0 1 12 0v4" fill="none" stroke="${OL}" stroke-width="5"/><path d="M10 14v-4a6 6 0 0 1 12 0v4" fill="none" stroke="#cfd8e8" stroke-width="2.4"/><rect x="7" y="14" width="18" height="14" rx="3" fill="#ffd23f" stroke="${OL}" stroke-width="2.4"/></svg>`,
  mano: `<svg viewBox="0 0 32 32"><circle cx="13" cy="7.5" r="6" fill="none" stroke="#fff" stroke-width="2" opacity=".55"/><path d="M11 8a2 2 0 0 1 4 0v8.2l.6-.3a2 2 0 0 1 2.6.9l.2.4.4-.2a2 2 0 0 1 2.7 1l.1.3.3-.1a2 2 0 0 1 2.6 1.9V24c0 3.9-3 6.5-6.8 6.5h-2.3a6 6 0 0 1-4.7-2.3l-4.3-5.6a2 2 0 0 1 3.1-2.5L11 21.5z" fill="#ffd9b0" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/><path d="M15.5 21v3.5M19 21.5v3M22.4 22v2.5" stroke="#d99a6a" stroke-width="1.6" stroke-linecap="round"/></svg>`,
};

export function ponerIconos(raiz = document) {
  for (const el of raiz.querySelectorAll('.ico[data-ico]')) {
    if (el.dataset.puesto) continue;
    el.innerHTML = ICONOS[el.dataset.ico] || '';
    el.dataset.puesto = '1';
  }
}

export function ico(nombre) {
  return `<i class="ico" data-ico="${nombre}" data-puesto="1">${ICONOS[nombre] || ''}</i>`;
}
