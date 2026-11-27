/* Importantes: galería con cámara para lo que importa.
   Todo se guarda en el iPhone (IndexedDB). No usa internet. */
'use strict';

/* =========================================================
   Datos
   ========================================================= */
const DB_NAME = 'importantes';
const DB_VERSION = 1;
const ITEMS = 'items';   // datos de cada foto/video (livianos)
const MEDIA = 'media';   // el archivo en sí
const THUMBS = 'thumbs'; // miniatura para las grillas
const CATS = 'cats';

const LEVELS = {
  3: { name: 'Muy importante', plural: 'Muy importantes', color: '#ff453a' },
  2: { name: 'Importante', plural: 'Importantes', color: '#ffb020' },
  1: { name: 'Normal', plural: 'Normales', color: '#8e8e93' },
};

const COLORS = ['#0a84ff', '#30d158', '#ff9f0a', '#ff375f', '#bf5af2', '#64d2ff', '#ffd60a', '#ff453a', '#5e5ce6', '#ac8e68'];

const DEFAULT_CATS = [
  { name: 'Documentos', color: '#0a84ff', icon: 'id' },
  { name: 'Tickets y facturas', color: '#30d158', icon: 'receipt' },
  { name: 'Trabajo', color: '#ff9f0a', icon: 'briefcase' },
  { name: 'Salud', color: '#ff375f', icon: 'heart' },
  { name: 'Auto', color: '#bf5af2', icon: 'car' },
  { name: 'Casa', color: '#64d2ff', icon: 'home' },
  { name: 'Para recordar', color: '#ffd60a', icon: 'bulb' },
];

const QUALITIES = {
  alta: { label: 'Alta (recomendada)', max: 2560, q: 0.86, hint: 'Se leen bien los papeles. ~0,5–1 MB por foto.' },
  original: { label: 'Original', max: 0, q: 1, hint: 'Tal cual sale de la cámara. ~2–5 MB por foto.' },
  ahorro: { label: 'Ahorro de espacio', max: 1600, q: 0.8, hint: '~250–450 KB por foto.' },
};
const THUMB_MAX = 480;
const TRASH_DAYS = 30;

let dbPromise = null;
function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        [ITEMS, MEDIA, THUMBS].forEach((n) => { if (!db.objectStoreNames.contains(n)) db.createObjectStore(n, { keyPath: 'id' }); });
        if (!db.objectStoreNames.contains(CATS)) {
          const s = db.createObjectStore(CATS, { keyPath: 'id' });
          DEFAULT_CATS.forEach((c, i) => s.put({ id: uid(), ...c, order: i }));
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => { dbPromise = null; };
        db.onversionchange = () => { db.close(); dbPromise = null; };
        resolve(db);
      };
      req.onerror = () => { dbPromise = null; reject(req.error); };
    });
  }
  return dbPromise;
}

async function runTx(store, mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}
async function tx(store, mode, fn) {
  try { return await runTx(store, mode, fn); } catch (err) {
    dbPromise = null; // Safari a veces pierde la conexión: un reintento
    return runTx(store, mode, fn);
  }
}
function makeStore(name) {
  return {
    all: () => tx(name, 'readonly', (s) => s.getAll()),
    get: (id) => tx(name, 'readonly', (s) => s.get(id)),
    put: (rec) => tx(name, 'readwrite', (s) => { s.put(rec); }),
    putMany: (list) => tx(name, 'readwrite', (s) => { list.forEach((r) => s.put(r)); }),
    removeMany: (ids) => tx(name, 'readwrite', (s) => { ids.forEach((id) => s.delete(id)); }),
  };
}
const itemStore = makeStore(ITEMS);
const mediaStore = makeStore(MEDIA);
const thumbStore = makeStore(THUMBS);
const catStore = makeStore(CATS);

/* =========================================================
   Estado
   ========================================================= */
let items = [];
let cats = [];
let query = '';
const album = { id: null, filter: 0, selecting: false, selected: new Set(), order: [] };

const $ = (id) => document.getElementById(id);
const el = {
  home: $('home'), homeSub: $('home-sub'), homeMain: $('home-main'), homeEmpty: $('home-empty'),
  inbox: $('inbox'), inboxCount: $('inbox-count'),
  topBlock: $('top-block'), topStrip: $('top-strip'), topAll: $('top-all'), allBtn: $('all-btn'), catGrid: $('cat-grid'),
  searchBtn: $('search-btn'), searchWrap: $('search-wrap'), search: $('search'), searchCancel: $('search-cancel'),
  searchResults: $('search-results'), resultsCount: $('results-count'), resultsGrid: $('results-grid'),
  menuBtn: $('menu-btn'),
  albumView: $('album'), albumBack: $('album-back'), albumName: $('album-name'), albumSub: $('album-sub'),
  albumGlyph: $('album-glyph'), albumBody: $('album-body'), albumEmpty: $('album-empty'),
  albumEmptyTitle: $('album-empty-title'), albumEmptyText: $('album-empty-text'),
  albumMenu: $('album-menu'), selectBtn: $('select-btn'), filters: $('filters'),
  dock: $('dock'), cameraBtn: $('camera-btn'), videoBtn: $('video-btn'), importBtn: $('import-btn'),
  inCamera: $('in-camera'), inVideo: $('in-video'), inImport: $('in-import'), inBackup: $('in-backup'),
  selbar: $('selbar'), selCount: $('sel-count'), selMove: $('sel-move'), selLevel: $('sel-level'),
  selShare: $('sel-share'), selDelete: $('sel-delete'), selRestore: $('sel-restore'),
  assign: $('assign'), assignPreview: $('assign-preview'), assignTitle: $('assign-title'), assignStep: $('assign-step'),
  assignLevels: $('assign-levels'), assignNote: $('assign-note'), assignCats: $('assign-cats'),
  assignDiscard: $('assign-discard'), assignLater: $('assign-later'),
  viewer: $('viewer'), pvTrack: $('pv-track'), pvClose: $('pv-close'), pvCount: $('pv-count'),
  pvCat: $('pv-cat'), pvLevel: $('pv-level'), pvNote: $('pv-note'), pvDate: $('pv-date'),
  pvShare: $('pv-share'), pvMove: $('pv-move'), pvEdit: $('pv-edit'), pvDelete: $('pv-delete'), pvRestore: $('pv-restore'),
  menu: $('menu'), menuTitle: $('menu-title'), menuList: $('menu-list'),
  noteSheet: $('note-sheet'), noteText: $('note-text'), noteSave: $('note-save'),
  catSheet: $('cat-sheet'), catSheetTitle: $('cat-sheet-title'), catName: $('cat-name'), catColors: $('cat-colors'),
  catIcons: $('cat-icons'), catSave: $('cat-save'),
  manage: $('manage'), manageList: $('manage-list'), manageAdd: $('manage-add'),
  busy: $('busy'), busyText: $('busy-text'),
  toast: $('toast'), toastText: $('toast-text'), toastAction: $('toast-action'),
};

/* =========================================================
   Utilidades
   ========================================================= */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
function normalize(s) {
  return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}
function pad(n) { return String(n).padStart(2, '0'); }
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function niceDate(ts) {
  const d = new Date(ts);
  const now = new Date();
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (ts >= day0) return `Hoy, ${time}`;
  if (ts >= day0 - 864e5) return `Ayer, ${time}`;
  const y = d.getFullYear() !== now.getFullYear() ? ` ${d.getFullYear()}` : '';
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${y}, ${time}`;
}
function stamp(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}`;
}
function fmtSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0).replace('.', ',')} MB`;
  return `${(bytes / 1024 ** 3).toFixed(1).replace('.', ',')} GB`;
}
function fmtDur(s) {
  s = Math.round(s || 0);
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
}
function plural(n, one, many) { return `${n} ${n === 1 ? one : many}`; }
function countText(list) {
  const v = list.filter((i) => i.kind === 'video').length;
  const f = list.length - v;
  const parts = [];
  if (f || !v) parts.push(plural(f, 'foto', 'fotos'));
  if (v) parts.push(plural(v, 'video', 'videos'));
  return parts.join(' y ');
}
function safeName(s) {
  return (s || '').replace(/[\\/:*?"<>|\n\r\t]+/g, ' ').replace(/\s+/g, ' ').trim();
}
const EXT_TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', heif: 'image/heif', gif: 'image/gif', webp: 'image/webp', mov: 'video/quicktime', mp4: 'video/mp4', m4v: 'video/x-m4v', webm: 'video/webm' };
function extOf(item) {
  const t = item.type || '';
  const found = Object.keys(EXT_TYPES).find((k) => EXT_TYPES[k] === t && k !== 'jpeg');
  return found || (item.kind === 'video' ? 'mov' : 'jpg');
}
function fileName(item) {
  const c = catOf(item);
  const base = safeName(item.note).slice(0, 40) || (c ? c.name : 'Importante');
  return `${base} ${stamp(item.created)}.${extOf(item)}`;
}

/* ---------- Íconos ---------- */
const ICONS = {
  camera: '<path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h3l1.6-2.5h5.8L16.5 7h3A1.5 1.5 0 0 1 21 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/><circle cx="12" cy="13.2" r="3.6"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>',
  more: '<circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="9.5" r="1.8"/><path d="m4 18 5-5 4 4 3-3 4 4"/>',
  import: '<rect x="3" y="3" width="18" height="18" rx="4.5"/><path d="M12 7.5v8M8.5 12l3.5 3.5 3.5-3.5"/>',
  video: '<rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="m15.5 10.5 6-3.5v10l-6-3.5z"/>',
  folder: '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  share: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M7 10.5H5.5a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-8.5a1 1 0 0 0-1-1H17"/>',
  trash: '<path d="M4 6h16M9 6V4h6v2M6 6l1 14a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-14"/>',
  restore: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  pencil: '<path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  note: '<path d="M5 4h14v10.5L14.5 20H5z"/><path d="M14 20v-5.5h5"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
  inbox: '<path d="M3.5 13.5 6 5h12l2.5 8.5V19a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z"/><path d="M3.5 13.5H9l1 2h4l1-2h5.5"/>',
  // Categorías
  id: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16c.6-1.6 1.7-2.3 3-2.3s2.4.7 3 2.3M14 10h4M14 13.5h4"/>',
  receipt: '<path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z"/><path d="M9 8h6M9 11.5h6M9 15h4"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8.5 7V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v2M3 13h18"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z"/>',
  car: '<path d="M5 16V12l1.8-4.6A2 2 0 0 1 8.7 6h6.6a2 2 0 0 1 1.9 1.4L19 12v4"/><path d="M3.5 12h17v5.5a1 1 0 0 1-1 1H18v1.5h-2.5v-1.5h-7v1.5H6v-1.5H4.5a1 1 0 0 1-1-1z"/><circle cx="7.5" cy="15.2" r=".9" fill="currentColor"/><circle cx="16.5" cy="15.2" r=".9" fill="currentColor"/>',
  home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1.1 1.3 1.1 2.2h5c0-.9.5-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>',
  doc: '<path d="M6.5 3h7.5l4.5 4.5v12A1.5 1.5 0 0 1 17 21H6.5A1.5 1.5 0 0 1 5 19.5v-15A1.5 1.5 0 0 1 6.5 3z"/><path d="M13.5 3v5h5M8.5 12.5h7M8.5 16h7"/>',
  money: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l2.5 2.5M14.5 8.5l2 2"/>',
  travel: '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4.5h6V7M8 7v13M16 7v13"/>',
  book: '<path d="M4 19.5v-15A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5zm0 0A1.5 1.5 0 0 0 5.5 21H20v-3"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h3l2.3 11.5h11l2-8H6.6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  paw: '<circle cx="6.5" cy="10.5" r="1.8"/><circle cx="10" cy="6.5" r="1.8"/><circle cx="14" cy="6.5" r="1.8"/><circle cx="17.5" cy="10.5" r="1.8"/><path d="M12 12c-2.5 0-5 3.2-5 5.3 0 1.6 1.3 2.4 2.7 2.2 1-.1 1.6-.5 2.3-.5s1.3.4 2.3.5c1.4.2 2.7-.6 2.7-2.2 0-2.1-2.5-5.3-5-5.3z"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8S10.5 3.5 8 4.2C6 4.8 7 8 12 8zM12 8s1.5-4.5 4-3.8c2 .6 1 3.8-4 3.8z"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>',
  tag: '<path d="M3 12V4h8l9 9-8 8z"/><circle cx="7.5" cy="8.5" r="1.4"/>',
};
const CAT_ICONS = ['id', 'receipt', 'doc', 'briefcase', 'heart', 'car', 'home', 'bulb', 'money', 'key', 'travel', 'book', 'cart', 'user', 'paw', 'gift', 'star', 'tag'];

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.tag}</svg>`;
}
document.querySelectorAll('[data-icon]').forEach((n) => { n.innerHTML = icon(n.dataset.icon); });

function glyph(cat, cls) {
  const s = document.createElement('span');
  s.className = cls || 'glyph';
  s.style.color = cat.color;
  s.style.background = hexToRgba(cat.color, 0.16);
  s.innerHTML = icon(cat.icon);
  return s;
}
function hexToRgba(hex, a) {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || '');
  if (!m) return `rgba(128,128,128,${a})`;
  return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})`;
}
function lvlDot(level) {
  const s = document.createElement('span');
  s.className = `lvl-dot l${level}`;
  return s;
}

/* ---------- Consultas ---------- */
const SPECIAL = {
  all: { name: 'Todo', icon: 'image', color: '#8e9bb5' },
  none: { name: 'Sin clasificar', icon: 'inbox', color: '#ff9f0a' },
  top: { name: 'Muy importantes', icon: 'flag', color: '#ff453a' },
  trash: { name: 'Papelera', icon: 'trash', color: '#8e8e93' },
};
function catById(id) { return cats.find((c) => c.id === id) || null; }
function catOf(item) { return item.catId ? catById(item.catId) : null; }
function live() { return items.filter((i) => !i.deleted); }
function byNewest(a, b) { return b.created - a.created; }
function itemsIn(id) {
  if (id === 'trash') return items.filter((i) => i.deleted).sort((a, b) => b.deleted - a.deleted);
  const l = live();
  let out;
  if (id === 'all') out = l;
  else if (id === 'none') out = l.filter((i) => !catOf(i));
  else if (id === 'top') out = l.filter((i) => i.level === 3);
  else out = l.filter((i) => i.catId === id);
  return out.sort(byNewest);
}
function albumInfo(id) { return SPECIAL[id] || catById(id); }

/* =========================================================
   Miniaturas
   ========================================================= */
const thumbURLs = new Map();
const thumbLoads = new Map();
function thumbURL(id) {
  if (thumbURLs.has(id)) return Promise.resolve(thumbURLs.get(id));
  if (!thumbLoads.has(id)) {
    thumbLoads.set(id, thumbStore.get(id).then((rec) => {
      thumbLoads.delete(id);
      if (!rec || !rec.blob) return null;
      const url = URL.createObjectURL(rec.blob);
      thumbURLs.set(id, url);
      return url;
    }).catch(() => { thumbLoads.delete(id); return null; }));
  }
  return thumbLoads.get(id);
}
function forgetThumbs(ids) {
  ids.forEach((id) => {
    const u = thumbURLs.get(id);
    if (u) URL.revokeObjectURL(u);
    thumbURLs.delete(id);
  });
}
const lazy = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      lazy.unobserve(e.target);
      fillThumb(e.target);
    });
  }, { rootMargin: '600px 0px' })
  : null;
function fillThumb(img) {
  const id = img.dataset.id;
  thumbURL(id).then((u) => { if (u) { img.src = u; img.classList.add('ok'); } else img.classList.add('none'); });
}
function lazyImg(id) {
  const img = document.createElement('img');
  img.alt = '';
  img.decoding = 'async';
  img.dataset.id = id;
  if (lazy) lazy.observe(img); else fillThumb(img);
  return img;
}

/** Celda de la grilla. */
function tile(item, opts = {}) {
  const b = document.createElement('button');
  b.className = 'tile';
  b.dataset.id = item.id;
  b.append(lazyImg(item.id));
  if (item.kind === 'video') {
    const v = document.createElement('span');
    v.className = 'tile-video';
    v.innerHTML = icon('play') + `<span>${fmtDur(item.dur)}</span>`;
    b.append(v);
  }
  const marks = document.createElement('span');
  marks.className = 'tile-marks';
  if (opts.showLevel && item.level === 3) marks.append(lvlDot(3));
  if (item.note) { const n = document.createElement('span'); n.className = 'tile-note'; n.innerHTML = icon('note'); marks.append(n); }
  if (marks.childNodes.length) b.append(marks);
  if (opts.showCat) {
    const c = catOf(item);
    const bar = document.createElement('span');
    bar.className = 'tile-cat';
    bar.style.background = c ? c.color : SPECIAL.none.color;
    b.append(bar);
  }
  if (opts.trash) {
    const d = document.createElement('span');
    d.className = 'tile-days';
    d.textContent = `${trashDaysLeft(item)} d`;
    b.append(d);
  }
  const check = document.createElement('span');
  check.className = 'tile-check';
  check.innerHTML = icon('check');
  b.append(check);
  return b;
}

/* =========================================================
   Procesar archivos (fotos y videos)
   ========================================================= */
function quality() {
  try { const q = localStorage.getItem('imp.calidad'); return QUALITIES[q] ? q : 'alta'; } catch (e) { return 'alta'; }
}

function loadImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('imagen')); };
    img.src = url; // Safari endereza la foto solo (EXIF)
  });
}

function drawScaled(src, w0, h0, max, q) {
  const k = max ? Math.min(1, max / Math.max(w0, h0)) : 1;
  const w = Math.max(1, Math.round(w0 * k));
  const h = Math.max(1, Math.round(h0 * k));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(src, 0, 0, w, h);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      canvas.width = 0; canvas.height = 0; // libera memoria (importante en iPhone)
      if (blob) resolve({ blob, w, h }); else reject(new Error('toBlob'));
    }, 'image/jpeg', q);
  });
}

function videoInfo(blob) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const v = document.createElement('video');
    let done = false;
    const finish = (res) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      v.removeAttribute('src');
      try { v.load(); } catch (e) { /* nada */ }
      URL.revokeObjectURL(url);
      resolve(res);
    };
    const timer = setTimeout(() => finish({ thumb: null, w: v.videoWidth, h: v.videoHeight, dur: v.duration || 0 }), 10000);
    v.muted = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.preload = 'auto';
    v.addEventListener('loadedmetadata', () => {
      const t = Math.min(0.4, (v.duration || 1) / 2);
      try { v.currentTime = t; } catch (e) { /* nada */ }
    });
    v.addEventListener('seeked', async () => {
      try {
        const r = await drawScaled(v, v.videoWidth, v.videoHeight, THUMB_MAX, 0.72);
        finish({ thumb: r.blob, w: v.videoWidth, h: v.videoHeight, dur: v.duration || 0 });
      } catch (e) {
        finish({ thumb: null, w: v.videoWidth, h: v.videoHeight, dur: v.duration || 0 });
      }
    });
    v.addEventListener('error', () => finish({ thumb: null, w: 0, h: 0, dur: 0 }));
    v.src = url;
  });
}

function isVideoFile(f) {
  return (f.type || '').startsWith('video/') || /\.(mov|mp4|m4v|webm)$/i.test(f.name || '');
}
function isMediaFile(f) {
  return isVideoFile(f) || (f.type || '').startsWith('image/') || /\.(jpe?g|png|heic|heif|gif|webp)$/i.test(f.name || '');
}

/** Guarda un archivo (queda "Sin clasificar" hasta que elijas a dónde va). */
async function storeFile(file, extra = {}) {
  const video = isVideoFile(file);
  let blob = file;
  let type = file.type || (video ? 'video/quicktime' : 'image/jpeg');
  let thumb = null;
  let w = 0; let h = 0; let dur = 0;
  if (video) {
    const info = await videoInfo(file);
    thumb = info.thumb; w = info.w; h = info.h; dur = info.dur;
  } else {
    const img = await loadImage(file);
    w = img.naturalWidth; h = img.naturalHeight;
    const q = QUALITIES[quality()];
    if (q.max) {
      const full = await drawScaled(img, w, h, q.max, q.q);
      blob = full.blob; w = full.w; h = full.h; type = 'image/jpeg';
    }
    thumb = (await drawScaled(img, img.naturalWidth, img.naturalHeight, THUMB_MAX, 0.72)).blob;
  }
  const item = {
    id: uid(),
    kind: video ? 'video' : 'photo',
    type,
    catId: null,
    level: 2,
    note: '',
    created: Date.now(),
    w, h, dur,
    size: blob.size,
    deleted: 0,
    ...extra,
  };
  await mediaStore.put({ id: item.id, blob });
  if (thumb) await thumbStore.put({ id: item.id, blob: thumb });
  await itemStore.put(item);
  items.push(item);
  askPersist();
  return item;
}

let persistAsked = false;
function askPersist() {
  if (persistAsked) return;
  persistAsked = true;
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* nada */ }
}

async function saveItem(item) { await itemStore.put({ ...item }); }
async function saveItems(list) { await itemStore.putMany(list.map((i) => ({ ...i }))); }

async function purge(ids) {
  const set = new Set(ids);
  items = items.filter((i) => !set.has(i.id));
  await itemStore.removeMany(ids);
  await mediaStore.removeMany(ids);
  await thumbStore.removeMany(ids);
  forgetThumbs(ids);
}

function trashDaysLeft(item) {
  return Math.max(0, TRASH_DAYS - Math.floor((Date.now() - item.deleted) / 864e5));
}
async function purgeOldTrash() {
  const old = items.filter((i) => i.deleted && Date.now() - i.deleted > TRASH_DAYS * 864e5).map((i) => i.id);
  if (old.length) await purge(old);
}

/* =========================================================
   Entrada: cámara, video, importar
   ========================================================= */
let lastSource = 'camera';
function openInput(input) {
  input.value = '';
  input.click(); // tiene que ser dentro del toque para que iOS abra la cámara
}
el.cameraBtn.addEventListener('click', () => { lastSource = 'camera'; openInput(el.inCamera); });
el.videoBtn.addEventListener('click', () => { lastSource = 'video'; openInput(el.inVideo); });
el.importBtn.addEventListener('click', () => { lastSource = 'import'; openInput(el.inImport); });
[el.inCamera, el.inVideo, el.inImport].forEach((input) => {
  input.addEventListener('change', () => {
    const files = input.files ? [...input.files] : [];
    input.value = '';
    ingest(files);
  });
});

async function ingest(files) {
  files = files.filter(isMediaFile);
  if (!files.length) return;
  const slow = files.length > 1 || files.some(isVideoFile);
  if (slow) busy(files.length > 1 ? `Guardando 0 de ${files.length}…` : 'Guardando el video…');
  const ids = [];
  let failed = 0;
  for (const f of files) {
    try {
      const it = await storeFile(f);
      ids.push(it.id);
    } catch (err) {
      console.error(err);
      failed++;
    }
    if (files.length > 1) busy(`Guardando ${ids.length + failed} de ${files.length}…`);
  }
  unbusy();
  render();
  if (!ids.length) { toast('No se pudo guardar. Probá de nuevo.'); return; }
  if (failed) toast(`${failed} no se pudieron leer`);
  openAssign([ids], { mode: 'new' });
}

/* =========================================================
   ¿A dónde la mandás?
   ========================================================= */
const assign = { queue: [], mode: 'new', level: 2, total: 0, previewURL: null };

function openAssign(batches, opts = {}) {
  assign.queue = batches.filter((b) => b.length);
  if (!assign.queue.length) return;
  assign.mode = opts.mode || 'new';
  assign.total = assign.queue.length;
  hideToast();
  el.assign.hidden = false;
  document.body.classList.add('sheet-open');
  renderAssign();
}

function closeAssign() {
  el.assign.hidden = true;
  document.body.classList.remove('sheet-open');
  el.assignNote.blur();
  if (assign.previewURL) { URL.revokeObjectURL(assign.previewURL); assign.previewURL = null; }
  el.assignPreview.replaceChildren();
  assign.queue = [];
}

function batchItems() {
  return (assign.queue[0] || []).map((id) => items.find((i) => i.id === id)).filter(Boolean);
}

function setAssignLevel(l) {
  assign.level = l;
  el.assignLevels.querySelectorAll('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.l) === l));
}

function renderAssign() {
  const list = batchItems();
  if (!list.length) { nextBatch(); return; }
  const n = list.length;
  const first = list[0];
  const moving = assign.mode === 'move';

  el.assignTitle.textContent = moving
    ? (n > 1 ? `¿A dónde movés estas ${n}?` : '¿A dónde la movés?')
    : (n > 1 ? `¿A dónde mandás estas ${n}?` : `¿A dónde ${first.kind === 'video' ? 'mandás el video' : 'la mandás'}?`);
  const done = assign.total - assign.queue.length + 1;
  el.assignStep.textContent = assign.total > 1 ? `${done} de ${assign.total}` : '';

  // Vista previa
  if (assign.previewURL) { URL.revokeObjectURL(assign.previewURL); assign.previewURL = null; }
  el.assignPreview.replaceChildren();
  el.assignPreview.classList.toggle('multi', n > 1);
  if (n === 1) {
    const img = document.createElement('img');
    img.alt = '';
    thumbURL(first.id).then((u) => { if (u && !img.dataset.full) img.src = u; });
    if (first.kind === 'photo') {
      mediaStore.get(first.id).then((m) => {
        if (!m || el.assign.hidden || batchItems()[0] !== first) return;
        assign.previewURL = URL.createObjectURL(m.blob);
        img.dataset.full = '1';
        img.src = assign.previewURL;
      }).catch(() => {});
    }
    el.assignPreview.append(img);
    if (first.kind === 'video') {
      const v = document.createElement('span');
      v.className = 'tile-video';
      v.innerHTML = icon('play') + `<span>${fmtDur(first.dur)}</span>`;
      el.assignPreview.append(v);
    }
  } else {
    list.slice(0, 12).forEach((it) => el.assignPreview.append(tile(it)));
    if (n > 12) {
      const more = document.createElement('span');
      more.className = 'more-count';
      more.textContent = `+${n - 12}`;
      el.assignPreview.append(more);
    }
  }

  // Importancia y nota (si ya tenía, la mostramos)
  setAssignLevel(assign.mode === 'new' ? 2 : first.level || 2);
  el.assignNote.value = n === 1 ? first.note || '' : '';
  el.assignNote.placeholder = n > 1 ? 'Nota para todas (opcional)' : 'Nota (opcional): ej. vence el 12/3';

  // Categorías
  el.assignCats.replaceChildren();
  const here = album.id && catById(album.id) ? album.id : null;
  const ordered = here ? [catById(here), ...sortedCats().filter((c) => c.id !== here)] : sortedCats();
  ordered.forEach((c) => {
    const b = document.createElement('button');
    b.className = 'assign-cat';
    b.dataset.cat = c.id;
    if (moving && n === 1 && first.catId === c.id) b.classList.add('current');
    b.append(glyph(c));
    const name = document.createElement('span');
    name.className = 'assign-cat-name';
    name.textContent = c.name;
    b.append(name);
    if (c.id === here) {
      const tag = document.createElement('small');
      tag.textContent = 'acá';
      b.append(tag);
    }
    el.assignCats.append(b);
  });
  const add = document.createElement('button');
  add.className = 'assign-cat add';
  add.dataset.cat = '__new';
  add.innerHTML = `<span class="glyph">${icon('plus')}</span><span class="assign-cat-name">Nueva</span>`;
  el.assignCats.append(add);

  // Botones de abajo
  if (moving) {
    el.assignDiscard.hidden = true;
    el.assignLater.textContent = 'Cancelar';
  } else if (assign.mode === 'inbox') {
    el.assignDiscard.hidden = false;
    el.assignDiscard.textContent = 'Eliminar';
    el.assignLater.textContent = assign.queue.length > 1 ? 'Saltar' : 'Después';
  } else {
    el.assignDiscard.hidden = false;
    el.assignDiscard.textContent = 'Descartar';
    el.assignLater.textContent = 'Después';
  }
  el.assign.querySelector('.sheet-panel').scrollTop = 0;
}

function nextBatch() {
  assign.queue.shift();
  if (!assign.queue.length) { closeAssign(); render(); return; }
  renderAssign();
}

async function sendTo(catId) {
  const list = batchItems();
  const cat = catById(catId);
  if (!list.length || !cat) return;
  const note = el.assignNote.value.trim();
  list.forEach((it) => {
    it.catId = catId;
    it.level = assign.level;
    if (list.length === 1) it.note = note;
    else if (note) it.note = note;
  });
  await saveItems(list);
  const fresh = assign.mode === 'new';
  const word = list.length === 1 ? (list[0].kind === 'video' ? 'Guardado' : 'Guardada') : `${list.length} guardadas`;
  const verb = assign.mode === 'move' ? (list.length === 1 ? 'Movida' : `${list.length} movidas`) : word;
  nextBatch();
  if (fresh && lastSource === 'camera' && el.assign.hidden) {
    toast(`${verb} en «${cat.name}»`, 'Sacar otra', () => { lastSource = 'camera'; openInput(el.inCamera); });
  } else if (fresh && lastSource === 'video' && el.assign.hidden) {
    toast(`${verb} en «${cat.name}»`, 'Grabar otro', () => { lastSource = 'video'; openInput(el.inVideo); });
  } else if (album.id !== catId && el.assign.hidden) {
    toast(`${verb} en «${cat.name}»`, 'Ver', () => openAlbum(catId));
  } else {
    toast(`${verb} en «${cat.name}»`);
  }
  if (!el.viewer.hidden) refreshViewerInfo();
}

el.assignLevels.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-l]');
  if (b) setAssignLevel(Number(b.dataset.l));
});
el.assignCats.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cat]');
  if (!b) return;
  if (b.dataset.cat === '__new') {
    openCatEditor(null, (cat) => sendTo(cat.id));
    return;
  }
  sendTo(b.dataset.cat);
});
el.assignNote.addEventListener('keydown', (e) => { if (e.key === 'Enter') el.assignNote.blur(); });
el.assignLater.addEventListener('click', async () => {
  if (assign.mode === 'move') { closeAssign(); return; }
  // Guarda la nota/importancia aunque la deje para después
  const list = batchItems();
  const note = el.assignNote.value.trim();
  list.forEach((it) => { it.level = assign.level; if (note || list.length === 1) it.note = note; });
  await saveItems(list);
  const fresh = assign.mode === 'new';
  nextBatch();
  if (fresh && el.assign.hidden) toast('Quedó en «Sin clasificar»');
});
el.assignDiscard.addEventListener('click', async () => {
  const list = batchItems();
  if (!list.length) return;
  if (assign.mode === 'new') {
    if (!confirm(list.length > 1 ? `¿Descartar estas ${list.length}?` : '¿Descartar esta foto?')) return;
    await purge(list.map((i) => i.id));
    nextBatch();
    toast('Descartada');
  } else {
    await moveToTrash(list);
    nextBatch();
  }
});
el.assign.querySelector('.sheet-backdrop').addEventListener('click', () => {
  if (assign.mode === 'new' && batchItems().length) toast('Quedó en «Sin clasificar»');
  closeAssign();
  render();
});

/* =========================================================
   Inicio
   ========================================================= */
function sortedCats() { return [...cats].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)); }

function render() {
  renderHome();
  if (!el.albumView.hidden) renderAlbum();
  if (query) renderSearch();
}

function renderHome() {
  const l = live();
  const bytes = l.reduce((s, i) => s + (i.size || 0), 0);
  el.homeSub.textContent = l.length ? `${countText(l)} · ${fmtSize(bytes)} en tu iPhone` : 'Solo lo que importa, separado de tu galería';

  const inbox = itemsIn('none');
  el.inbox.hidden = !inbox.length;
  el.inboxCount.textContent = inbox.length;

  const top = itemsIn('top');
  el.topBlock.hidden = !top.length;
  el.topStrip.replaceChildren();
  top.slice(0, 20).forEach((it) => el.topStrip.append(tile(it)));

  el.homeEmpty.hidden = l.length > 0;
  el.allBtn.hidden = !l.length;

  el.catGrid.replaceChildren();
  sortedCats().forEach((c) => {
    const list = itemsIn(c.id);
    const card = document.createElement('button');
    card.className = 'cat-card';
    card.dataset.cat = c.id;
    card.style.setProperty('--c', c.color);
    if (list.length) {
      const cover = lazyImg(list[0].id);
      cover.className = 'cat-cover';
      card.append(cover);
      card.classList.add('has-cover');
    }
    const body = document.createElement('span');
    body.className = 'cat-body';
    body.append(glyph(c));
    const txt = document.createElement('span');
    txt.className = 'cat-text';
    const name = document.createElement('strong');
    name.textContent = c.name;
    const cnt = document.createElement('small');
    cnt.textContent = list.length ? countText(list) : 'Vacía';
    txt.append(name, cnt);
    body.append(txt);
    card.append(body);
    const urgent = list.filter((i) => i.level === 3).length;
    if (urgent) {
      const u = document.createElement('span');
      u.className = 'cat-urgent';
      u.textContent = urgent;
      u.title = 'Muy importantes';
      card.append(u);
    }
    el.catGrid.append(card);
  });
  const add = document.createElement('button');
  add.className = 'cat-card add';
  add.innerHTML = `<span class="cat-body"><span class="glyph">${icon('plus')}</span><span class="cat-text"><strong>Nueva categoría</strong></span></span>`;
  add.addEventListener('click', () => openCatEditor(null, () => render()));
  el.catGrid.append(add);
}

el.catGrid.addEventListener('click', (e) => {
  const c = e.target.closest('.cat-card[data-cat]');
  if (c) openAlbum(c.dataset.cat);
});
el.inbox.addEventListener('click', () => {
  const ids = itemsIn('none').map((i) => i.id);
  openAssign(ids.map((id) => [id]), { mode: 'inbox' });
});
el.topAll.addEventListener('click', () => openAlbum('top'));
el.allBtn.addEventListener('click', () => openAlbum('all'));
el.topStrip.addEventListener('click', (e) => {
  const t = e.target.closest('.tile');
  if (!t) return;
  const ids = itemsIn('top').map((i) => i.id);
  openViewer(ids, ids.indexOf(t.dataset.id));
});

/* ---------- Buscar ---------- */
el.searchBtn.addEventListener('click', () => {
  el.searchWrap.hidden = false;
  el.search.focus();
});
el.searchCancel.addEventListener('click', () => {
  el.search.value = '';
  query = '';
  el.searchWrap.hidden = true;
  el.search.blur();
  el.searchResults.hidden = true;
  el.homeMain.hidden = false;
});
el.search.addEventListener('input', () => {
  query = el.search.value.trim();
  renderSearch();
});
el.search.addEventListener('keydown', (e) => { if (e.key === 'Enter') el.search.blur(); });

function searchText(it) {
  const c = catOf(it);
  const d = new Date(it.created);
  return normalize([it.note, c ? c.name : 'sin clasificar', LEVELS[it.level].name, it.kind === 'video' ? 'video' : 'foto',
    `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`, MONTHS[d.getMonth()]].join(' '));
}
function renderSearch() {
  const q = normalize(query);
  el.homeMain.hidden = !!q;
  el.searchResults.hidden = !q;
  if (!q) return;
  const terms = q.split(/\s+/).filter(Boolean);
  const res = live().filter((it) => { const t = searchText(it); return terms.every((w) => t.includes(w)); }).sort(byNewest);
  el.resultsCount.textContent = res.length ? `${res.length} ${res.length === 1 ? 'resultado' : 'resultados'}` : 'No encontré nada con eso';
  el.resultsGrid.replaceChildren();
  res.forEach((it) => el.resultsGrid.append(tile(it, { showCat: true, showLevel: true })));
}
el.resultsGrid.addEventListener('click', (e) => {
  const t = e.target.closest('.tile');
  if (!t) return;
  const ids = [...el.resultsGrid.querySelectorAll('.tile')].map((n) => n.dataset.id);
  el.search.blur();
  openViewer(ids, ids.indexOf(t.dataset.id));
});

/* =========================================================
   Álbum (una categoría)
   ========================================================= */
function openAlbum(id) {
  album.id = id;
  album.filter = 0;
  exitSelect();
  el.home.hidden = true;
  el.albumView.hidden = false;
  window.scrollTo(0, 0);
  renderAlbum();
}
function closeAlbum() {
  exitSelect();
  album.id = null;
  el.albumView.hidden = true;
  el.home.hidden = false;
  el.albumBody.replaceChildren();
  render();
}
el.albumBack.addEventListener('click', closeAlbum);

function renderAlbum() {
  const info = albumInfo(album.id);
  if (!info) { closeAlbum(); return; }
  const isTrash = album.id === 'trash';
  const isCat = !!catById(album.id);
  el.albumName.textContent = info.name;
  el.albumGlyph.replaceChildren(glyph(info, 'glyph big'));

  let list = itemsIn(album.id);
  const total = list.length;
  el.albumSub.textContent = isTrash
    ? (total ? `${countText(list)} · se borran solas a los ${TRASH_DAYS} días` : `Lo que borrás queda acá ${TRASH_DAYS} días`)
    : (total ? `${countText(list)} · ${fmtSize(list.reduce((s, i) => s + (i.size || 0), 0))}` : '');

  const showFilters = !isTrash && album.id !== 'top' && total > 0;
  el.filters.hidden = !showFilters;
  el.filters.querySelectorAll('button').forEach((b) => {
    const f = Number(b.dataset.f);
    b.classList.toggle('on', f === album.filter);
    if (f) {
      const n = list.filter((i) => i.level === f).length;
      b.hidden = !n && f !== album.filter;
    }
  });
  if (album.filter) list = list.filter((i) => i.level === album.filter);

  el.albumBody.replaceChildren();
  album.order = [];
  const opts = { showCat: !isCat && !isTrash, showLevel: !isCat, trash: isTrash };
  const addGrid = (arr, title, level) => {
    if (!arr.length) return;
    if (title) {
      const h = document.createElement('h3');
      h.className = 'section-title';
      if (level) h.append(lvlDot(level));
      h.append(`${title} `);
      const n = document.createElement('span');
      n.className = 'section-count';
      n.textContent = arr.length;
      h.append(n);
      el.albumBody.append(h);
    }
    const g = document.createElement('div');
    g.className = 'grid';
    arr.forEach((it) => {
      const t = tile(it, opts);
      if (album.selected.has(it.id)) t.classList.add('sel');
      g.append(t);
      album.order.push(it.id);
    });
    el.albumBody.append(g);
  };

  if (isCat && !album.filter) {
    // Separadas por importancia, lo más importante arriba
    const levels = [3, 2, 1].filter((l) => list.some((i) => i.level === l));
    levels.forEach((l) => addGrid(list.filter((i) => i.level === l), levels.length > 1 || l !== 2 ? LEVELS[l].plural : '', l));
  } else {
    addGrid(list, '', 0);
  }

  el.albumEmpty.hidden = list.length > 0;
  if (!list.length) {
    el.albumEmptyTitle.textContent = isTrash ? 'La papelera está vacía' : album.id === 'none' ? 'Todo clasificado' : 'Todavía no hay nada acá';
    el.albumEmptyText.textContent = isTrash ? '' : album.id === 'none' ? 'No tenés fotos esperando categoría.' : isCat ? 'Sacá una foto y elegí esta categoría.' : '';
  }
  el.selectBtn.hidden = !total;
  updateSelUI();
}

el.filters.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-f]');
  if (!b) return;
  album.filter = Number(b.dataset.f);
  renderAlbum();
});

el.albumBody.addEventListener('click', (e) => {
  const t = e.target.closest('.tile');
  if (!t) return;
  const id = t.dataset.id;
  if (album.selecting) {
    if (album.selected.has(id)) album.selected.delete(id); else album.selected.add(id);
    t.classList.toggle('sel', album.selected.has(id));
    updateSelUI();
    return;
  }
  openViewer(album.order, album.order.indexOf(id));
});

// Mantener apretada una foto: entra en modo elegir
(function longPress() {
  let timer = null;
  let startX = 0; let startY = 0;
  el.albumBody.addEventListener('touchstart', (e) => {
    const t = e.target.closest('.tile');
    if (!t || album.selecting) return;
    startX = e.touches[0].clientX; startY = e.touches[0].clientY;
    timer = setTimeout(() => {
      timer = null;
      enterSelect();
      album.selected.add(t.dataset.id);
      t.classList.add('sel');
      updateSelUI();
      if (navigator.vibrate) navigator.vibrate(10);
      suppressClick = true;
    }, 450);
  }, { passive: true });
  el.albumBody.addEventListener('touchmove', (e) => {
    if (timer && Math.hypot(e.touches[0].clientX - startX, e.touches[0].clientY - startY) > 10) { clearTimeout(timer); timer = null; }
  }, { passive: true });
  el.albumBody.addEventListener('touchend', () => { if (timer) { clearTimeout(timer); timer = null; } });
})();
let suppressClick = false;
el.albumBody.addEventListener('click', (e) => {
  if (suppressClick) { suppressClick = false; e.stopImmediatePropagation(); e.preventDefault(); }
}, true);
el.albumBody.addEventListener('contextmenu', (e) => e.preventDefault());

/* ---------- Elegir varias ---------- */
function enterSelect() {
  album.selecting = true;
  album.selected.clear();
  el.albumView.classList.add('selecting');
  updateSelUI();
}
function exitSelect() {
  album.selecting = false;
  album.selected.clear();
  el.albumView.classList.remove('selecting');
  el.albumBody.querySelectorAll('.tile.sel').forEach((t) => t.classList.remove('sel'));
  updateSelUI();
}
function updateSelUI() {
  const on = album.selecting && !el.albumView.hidden;
  el.selbar.hidden = !on;
  el.dock.hidden = on || album.id === 'trash' && !el.albumView.hidden;
  el.selectBtn.textContent = album.selecting ? 'Listo' : 'Elegir';
  const n = album.selected.size;
  el.selCount.textContent = n ? plural(n, 'elegida', 'elegidas') : 'Tocá para elegir';
  const trash = album.id === 'trash';
  el.selMove.hidden = trash;
  el.selLevel.hidden = trash;
  el.selShare.hidden = trash;
  el.selRestore.hidden = !trash;
  el.selDelete.querySelector('small').textContent = trash ? 'Borrar' : 'Eliminar';
  [el.selMove, el.selLevel, el.selShare, el.selDelete, el.selRestore].forEach((b) => { b.disabled = !n; });
}
el.selectBtn.addEventListener('click', () => { if (album.selecting) exitSelect(); else enterSelect(); });

function selectedItems() {
  return album.order.filter((id) => album.selected.has(id)).map((id) => items.find((i) => i.id === id)).filter(Boolean);
}
el.selMove.addEventListener('click', () => {
  const ids = selectedItems().map((i) => i.id);
  exitSelect();
  openAssign([ids], { mode: 'move' });
});
el.selLevel.addEventListener('click', async () => {
  const list = selectedItems();
  const l = await chooseLevel(`Importancia de ${plural(list.length, 'foto', 'fotos')}`);
  if (!l) return;
  list.forEach((i) => { i.level = l; });
  await saveItems(list);
  exitSelect();
  render();
  toast(`Marcadas como «${LEVELS[l].name}»`);
});
el.selShare.addEventListener('click', () => shareItems(selectedItems()));
el.selDelete.addEventListener('click', async () => {
  const list = selectedItems();
  if (!list.length) return;
  if (album.id === 'trash') {
    if (!confirm(`¿Borrar para siempre ${plural(list.length, 'archivo', 'archivos')}? No se puede deshacer.`)) return;
    await purge(list.map((i) => i.id));
    exitSelect();
    render();
    toast('Borradas para siempre');
    return;
  }
  exitSelect();
  await moveToTrash(list);
});
el.selRestore.addEventListener('click', async () => {
  const list = selectedItems();
  list.forEach((i) => { i.deleted = 0; });
  await saveItems(list);
  exitSelect();
  render();
  toast(list.length === 1 ? 'Recuperada' : `${list.length} recuperadas`);
});

async function moveToTrash(list) {
  list.forEach((i) => { i.deleted = Date.now(); });
  await saveItems(list);
  render();
  toast(list.length === 1 ? 'Enviada a la papelera' : `${list.length} a la papelera`, 'Deshacer', async () => {
    list.forEach((i) => { i.deleted = 0; });
    await saveItems(list);
    render();
    if (!el.viewer.hidden) closeViewer();
  });
}

/* ---------- Menú de la categoría ---------- */
el.albumMenu.addEventListener('click', () => {
  const cat = catById(album.id);
  const opts = [];
  const list = itemsIn(album.id);
  if (album.id === 'trash') {
    if (list.length) opts.push({ label: 'Vaciar papelera', danger: true, run: async () => {
      if (!confirm(`¿Borrar para siempre ${plural(list.length, 'archivo', 'archivos')}?`)) return;
      await purge(list.map((i) => i.id));
      render();
      toast('Papelera vacía');
    } });
  } else {
    if (list.length) opts.push({ label: `Compartir / guardar todo (${list.length})`, run: () => shareItems(list) });
    if (cat) {
      opts.push({ label: 'Editar nombre, color o ícono', run: () => openCatEditor(cat, () => render()) });
      opts.push({ label: 'Eliminar categoría', danger: true, run: () => deleteCat(cat) });
    }
  }
  if (!opts.length) return;
  showMenu(albumInfo(album.id).name, opts);
});

/* Deslizar desde el borde izquierdo para volver */
(function edgeSwipe() {
  let start = null;
  document.addEventListener('touchstart', (e) => {
    if (el.albumView.hidden || !el.viewer.hidden || !el.assign.hidden) return;
    const t = e.touches[0];
    start = t.clientX < 24 ? { x: t.clientX, y: t.clientY } : null;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!start) return;
    const t = e.changedTouches[0];
    if (t.clientX - start.x > 80 && Math.abs(t.clientY - start.y) < 60) closeAlbum();
    start = null;
  }, { passive: true });
})();

/* =========================================================
   Visor a pantalla completa
   ========================================================= */
const viewer = { ids: [], index: 0, urls: new Map() };

function viewerItem() { return items.find((i) => i.id === viewer.ids[viewer.index]); }

async function fullURL(id) {
  if (viewer.urls.has(id)) return viewer.urls.get(id);
  const rec = await mediaStore.get(id);
  const url = rec && rec.blob ? URL.createObjectURL(rec.blob) : null;
  if (url) viewer.urls.set(id, url);
  return url;
}

function openViewer(ids, index) {
  viewer.ids = ids.filter((id) => items.some((i) => i.id === id));
  if (!viewer.ids.length) return;
  el.pvTrack.replaceChildren();
  viewer.ids.forEach((id) => {
    const it = items.find((i) => i.id === id);
    const slide = document.createElement('div');
    slide.className = 'pv-slide';
    slide.dataset.id = id;
    if (it.kind === 'video') {
      const v = document.createElement('video');
      v.controls = true;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.preload = 'metadata';
      thumbURL(id).then((u) => { if (u) v.poster = u; });
      slide.append(v);
    } else {
      const img = document.createElement('img');
      img.alt = it.note || 'Foto';
      thumbURL(id).then((u) => { if (u && !img.dataset.full) img.src = u; });
      slide.append(img);
    }
    el.pvTrack.append(slide);
  });
  el.viewer.hidden = false;
  el.viewer.classList.remove('bare');
  document.body.classList.add('viewing');
  goToSlide(Math.max(0, index), false);
}

function loadSlide(i) {
  const slide = el.pvTrack.children[i];
  if (!slide || slide.dataset.loaded) return;
  slide.dataset.loaded = '1';
  const id = slide.dataset.id;
  fullURL(id).then((u) => {
    if (!u) return;
    const media = slide.firstElementChild;
    if (media.tagName === 'VIDEO') media.src = u;
    else { media.dataset.full = '1'; media.src = u; }
  });
}

function closeViewer() {
  if (el.viewer.hidden) return;
  el.viewer.hidden = true;
  document.body.classList.remove('viewing');
  resetZoom();
  el.pvTrack.querySelectorAll('video').forEach((v) => { v.pause(); v.removeAttribute('src'); });
  el.pvTrack.replaceChildren();
  viewer.urls.forEach((u) => URL.revokeObjectURL(u));
  viewer.urls.clear();
  viewer.ids = [];
}

function goToSlide(i, smooth) {
  viewer.index = Math.min(Math.max(0, i), viewer.ids.length - 1);
  el.pvTrack.scrollTo({ left: viewer.index * el.pvTrack.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
  onSlide();
}

function onSlide() {
  [viewer.index, viewer.index + 1, viewer.index - 1].forEach(loadSlide);
  el.pvTrack.querySelectorAll('video').forEach((v, k) => { if (!v.paused) v.pause(); });
  refreshViewerInfo();
}

function refreshViewerInfo() {
  const it = viewerItem();
  if (!it) return;
  el.pvCount.textContent = viewer.ids.length > 1 ? `${viewer.index + 1} de ${viewer.ids.length}` : '';
  const c = catOf(it);
  el.pvCat.replaceChildren();
  const ci = c || SPECIAL.none;
  const g = document.createElement('span');
  g.className = 'mini-glyph';
  g.style.color = ci.color;
  g.innerHTML = icon(ci.icon);
  el.pvCat.append(g, ci.name);
  el.pvLevel.replaceChildren(lvlDot(it.level), LEVELS[it.level].name);
  el.pvNote.textContent = it.note || '+ Agregar nota';
  el.pvNote.classList.toggle('empty', !it.note);
  el.pvDate.textContent = `${niceDate(it.created)} · ${fmtSize(it.size || 0)}${it.kind === 'video' ? ` · ${fmtDur(it.dur)}` : ''}`;
  const trash = !!it.deleted;
  el.pvRestore.hidden = !trash;
  el.pvMove.hidden = trash;
  el.pvEdit.hidden = trash;
  el.pvShare.hidden = trash;
  el.pvDelete.querySelector('small').textContent = trash ? 'Borrar' : 'Eliminar';
  el.pvCat.disabled = trash;
  el.pvLevel.disabled = trash;
  el.pvNote.disabled = trash;
}

el.pvTrack.addEventListener('scroll', () => {
  const w = el.pvTrack.clientWidth || 1;
  const i = Math.round(el.pvTrack.scrollLeft / w);
  if (i !== viewer.index && i >= 0 && i < viewer.ids.length) { viewer.index = i; resetZoom(); onSlide(); }
}, { passive: true });

el.pvClose.addEventListener('click', () => { closeViewer(); render(); });
el.pvShare.addEventListener('click', () => { const it = viewerItem(); if (it) shareItems([it]); });
el.pvMove.addEventListener('click', () => { const it = viewerItem(); if (it) openAssign([[it.id]], { mode: 'move' }); });
el.pvCat.addEventListener('click', () => el.pvMove.click());
el.pvLevel.addEventListener('click', async () => {
  const it = viewerItem();
  if (!it) return;
  const l = await chooseLevel('¿Qué tan importante es?', it.level);
  if (!l) return;
  it.level = l;
  await saveItem(it);
  refreshViewerInfo();
  render();
});
el.pvEdit.addEventListener('click', () => editNote(viewerItem()));
el.pvNote.addEventListener('click', () => editNote(viewerItem()));
el.pvDelete.addEventListener('click', async () => {
  const it = viewerItem();
  if (!it) return;
  if (it.deleted) {
    if (!confirm('¿Borrar para siempre? No se puede deshacer.')) return;
    await purge([it.id]);
    toast('Borrada para siempre');
  } else {
    await moveToTrash([it]);
  }
  removeFromViewer(it.id);
  render();
});
el.pvRestore.addEventListener('click', async () => {
  const it = viewerItem();
  if (!it) return;
  it.deleted = 0;
  await saveItem(it);
  removeFromViewer(it.id);
  render();
  toast('Recuperada');
});

function removeFromViewer(id) {
  const at = viewer.ids.indexOf(id);
  if (at < 0) return;
  const ids = viewer.ids.filter((x) => x !== id);
  if (!ids.length) { closeViewer(); return; }
  const slide = el.pvTrack.children[at];
  const v = slide && slide.querySelector('video');
  if (v) { v.pause(); v.removeAttribute('src'); }
  if (slide) slide.remove();
  const u = viewer.urls.get(id);
  if (u) { URL.revokeObjectURL(u); viewer.urls.delete(id); }
  viewer.ids = ids;
  goToSlide(Math.min(at, ids.length - 1), false);
}

/* Toque simple: muestra/oculta los botones. Dos dedos o doble toque: zoom. */
const zoom = { scale: 1, x: 0, y: 0, img: null, pinch: null, pan: null, lastTap: 0, tapTimer: null, moved: false };
function currentImg() {
  const slide = el.pvTrack.children[viewer.index];
  return slide ? slide.querySelector('img') : null;
}
function applyZoom() {
  if (!zoom.img) return;
  zoom.img.style.transform = zoom.scale > 1 ? `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` : '';
  el.viewer.classList.toggle('zoomed', zoom.scale > 1);
}
function resetZoom() {
  if (zoom.img) zoom.img.style.transform = '';
  zoom.scale = 1; zoom.x = 0; zoom.y = 0; zoom.img = null; zoom.pinch = null; zoom.pan = null;
  el.viewer.classList.remove('zoomed');
}
function clampPan() {
  if (!zoom.img) return;
  const r = zoom.img.getBoundingClientRect();
  const w = r.width / zoom.scale; const h = r.height / zoom.scale;
  const mx = Math.max(0, (w * zoom.scale - window.innerWidth) / 2);
  const my = Math.max(0, (h * zoom.scale - window.innerHeight) / 2);
  zoom.x = Math.min(mx, Math.max(-mx, zoom.x));
  zoom.y = Math.min(my, Math.max(-my, zoom.y));
}
const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

el.pvTrack.addEventListener('touchstart', (e) => {
  zoom.moved = false;
  zoom.startX = e.touches[0].clientX; zoom.startY = e.touches[0].clientY;
  const img = currentImg();
  if (!img) return;
  if (zoom.img !== img) { resetZoom(); zoom.img = img; }
  if (e.touches.length === 2) {
    zoom.pinch = { d: dist(e.touches[0], e.touches[1]), scale: zoom.scale };
    zoom.pan = null;
  } else if (e.touches.length === 1 && zoom.scale > 1) {
    zoom.pan = { x: e.touches[0].clientX - zoom.x, y: e.touches[0].clientY - zoom.y };
  }
}, { passive: true });

el.pvTrack.addEventListener('touchmove', (e) => {
  if (Math.hypot(e.touches[0].clientX - zoom.startX, e.touches[0].clientY - zoom.startY) > 8) zoom.moved = true;
  if (zoom.pinch && e.touches.length === 2) {
    e.preventDefault();
    zoom.scale = Math.min(6, Math.max(1, zoom.pinch.scale * dist(e.touches[0], e.touches[1]) / zoom.pinch.d));
    clampPan();
    applyZoom();
  } else if (zoom.pan && e.touches.length === 1 && zoom.scale > 1) {
    e.preventDefault();
    zoom.x = e.touches[0].clientX - zoom.pan.x;
    zoom.y = e.touches[0].clientY - zoom.pan.y;
    clampPan();
    applyZoom();
  }
}, { passive: false });

el.pvTrack.addEventListener('touchend', (e) => {
  if (e.touches.length < 2) zoom.pinch = null;
  if (e.touches.length) return;
  zoom.pan = null;
  if (zoom.scale < 1.05 && zoom.scale !== 1) resetZoom();
  if (zoom.moved || e.changedTouches.length !== 1) return;
  if (e.target.closest('video')) return; // el video maneja sus toques
  const now = Date.now();
  if (now - zoom.lastTap < 300) {
    clearTimeout(zoom.tapTimer);
    const img = currentImg();
    if (zoom.scale > 1) resetZoom();
    else if (img) { zoom.img = img; zoom.scale = 2.5; applyZoom(); }
    zoom.lastTap = 0;
  } else {
    zoom.lastTap = now;
    clearTimeout(zoom.tapTimer);
    zoom.tapTimer = setTimeout(() => el.viewer.classList.toggle('bare'), 300);
  }
});
// En compu (para probar): clic muestra/oculta
el.pvTrack.addEventListener('click', (e) => {
  if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
  if ('ontouchstart' in window || e.target.closest('video')) return;
  el.viewer.classList.toggle('bare');
});

/* ---------- Nota ---------- */
let noteTarget = null;
function editNote(it) {
  if (!it) return;
  noteTarget = it;
  el.noteText.value = it.note || '';
  el.noteSheet.hidden = false;
  setTimeout(() => el.noteText.focus(), 50);
}
el.noteSave.addEventListener('click', async () => {
  if (!noteTarget) return;
  noteTarget.note = el.noteText.value.trim();
  await saveItem(noteTarget);
  el.noteText.blur();
  el.noteSheet.hidden = true;
  noteTarget = null;
  refreshViewerInfo();
  render();
});

/* =========================================================
   Compartir / guardar fuera de la app
   ========================================================= */
async function shareItems(list) {
  list = list.filter(Boolean);
  if (!list.length) return;
  let files;
  try {
    const recs = await Promise.all(list.map((i) => mediaStore.get(i.id)));
    files = recs.map((r, k) => new File([r.blob], fileName(list[k]), { type: list[k].type || r.blob.type }));
  } catch (err) {
    toast('No se pudieron leer los archivos');
    return;
  }
  const text = list.length === 1 && list[0].note ? list[0].note : undefined;
  await shareFiles(files, text);
}

async function shareFiles(files, text) {
  const data = { files };
  if (text) data.text = text;
  if (!(navigator.canShare && navigator.canShare({ files }))) {
    // Plan B: descarga
    files.forEach((f) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(f);
      a.download = f.name;
      document.body.append(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    });
    return;
  }
  try {
    await navigator.share(data);
  } catch (err) {
    if (err && err.name === 'NotAllowedError') {
      // iOS pide que sea con un toque directo: ofrecemos el botón
      showMenu(files.length === 1 ? 'Listo para compartir' : `${files.length} archivos listos`, [
        { label: 'Compartir / Guardar en Fotos o Archivos', run: () => navigator.share(data).catch(() => {}) },
      ]);
    } else if (!err || err.name !== 'AbortError') {
      toast('No se pudo compartir');
    }
  }
}

/* =========================================================
   Menús y hojas
   ========================================================= */
let menuOpts = [];
function showMenu(title, opts) {
  menuOpts = opts;
  el.menuTitle.textContent = title || '';
  el.menuTitle.hidden = !title;
  el.menuList.replaceChildren();
  opts.forEach((o, i) => {
    const b = document.createElement('button');
    b.dataset.i = i;
    if (o.danger) b.classList.add('danger');
    if (o.checked) b.classList.add('checked');
    if (o.info) b.classList.add('info');
    if (o.dot) b.append(lvlDot(o.dot));
    const s = document.createElement('span');
    s.textContent = o.label;
    b.append(s);
    if (o.sub) { const sm = document.createElement('small'); sm.textContent = o.sub; b.append(sm); }
    if (o.checked) { const c = document.createElement('span'); c.className = 'check'; c.innerHTML = icon('check'); b.append(c); }
    el.menuList.append(b);
  });
  hideToast();
  el.menu.hidden = false;
}
function closeMenu() {
  el.menu.hidden = true;
  const cb = menuOpts.onClose;
  menuOpts = [];
  if (cb) cb();
}
el.menu.addEventListener('click', (e) => {
  if (e.target.closest('[data-close]')) { closeMenu(); return; }
  const b = e.target.closest('button[data-i]');
  if (!b) return;
  const o = menuOpts[Number(b.dataset.i)];
  if (!o || o.info) return;
  menuOpts.onClose = null;
  el.menu.hidden = true;
  menuOpts = [];
  if (o.run) o.run();
});

function chooseLevel(title, current) {
  return new Promise((resolve) => {
    const opts = [3, 2, 1].map((l) => ({ label: LEVELS[l].name, dot: l, checked: l === current, run: () => resolve(l) }));
    showMenu(title, opts);
    menuOpts.onClose = () => resolve(null);
  });
}

[el.noteSheet, el.catSheet, el.manage].forEach((sheet) => {
  sheet.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) {
      sheet.hidden = true;
      if (document.activeElement) document.activeElement.blur();
      if (sheet === el.manage) render();
    }
  });
});

/* ---------- Categorías ---------- */
let catEditing = null;
let catOnSaved = null;
let catColor = COLORS[0];
let catIcon = 'tag';

function openCatEditor(cat, onSaved) {
  catEditing = cat;
  catOnSaved = onSaved;
  el.catSheetTitle.textContent = cat ? 'Editar categoría' : 'Nueva categoría';
  el.catName.value = cat ? cat.name : '';
  catColor = cat ? cat.color : COLORS[cats.length % COLORS.length];
  catIcon = cat ? cat.icon : 'tag';
  renderCatPickers();
  el.catSheet.hidden = false;
  setTimeout(() => el.catName.focus(), 50);
}
function renderCatPickers() {
  el.catColors.replaceChildren();
  COLORS.forEach((c) => {
    const b = document.createElement('button');
    b.className = 'swatch' + (c === catColor ? ' on' : '');
    b.style.background = c;
    b.dataset.c = c;
    b.setAttribute('aria-label', 'Color');
    el.catColors.append(b);
  });
  el.catIcons.replaceChildren();
  CAT_ICONS.forEach((ic) => {
    const b = document.createElement('button');
    b.className = 'icon-opt' + (ic === catIcon ? ' on' : '');
    b.dataset.ic = ic;
    b.style.color = ic === catIcon ? catColor : '';
    b.innerHTML = icon(ic);
    el.catIcons.append(b);
  });
}
el.catColors.addEventListener('click', (e) => {
  const b = e.target.closest('[data-c]');
  if (!b) return;
  catColor = b.dataset.c;
  renderCatPickers();
});
el.catIcons.addEventListener('click', (e) => {
  const b = e.target.closest('[data-ic]');
  if (!b) return;
  catIcon = b.dataset.ic;
  renderCatPickers();
});
el.catName.addEventListener('keydown', (e) => { if (e.key === 'Enter') el.catSave.click(); });
el.catSave.addEventListener('click', async () => {
  const name = el.catName.value.trim();
  if (!name) { el.catName.focus(); return; }
  const dup = cats.find((c) => normalize(c.name) === normalize(name) && c !== catEditing);
  if (dup) { toast('Ya hay una categoría con ese nombre'); return; }
  let cat = catEditing;
  if (cat) Object.assign(cat, { name, color: catColor, icon: catIcon });
  else {
    cat = { id: uid(), name, color: catColor, icon: catIcon, order: cats.reduce((m, c) => Math.max(m, c.order ?? 0), -1) + 1 };
    cats.push(cat);
  }
  await catStore.put({ ...cat });
  el.catName.blur();
  el.catSheet.hidden = true;
  const cb = catOnSaved;
  catOnSaved = null;
  if (!el.manage.hidden) renderManage();
  if (!el.assign.hidden && assign.queue.length) renderAssign();
  render();
  if (cb) cb(cat);
});

async function deleteCat(cat) {
  const n = itemsIn(cat.id).length;
  const msg = n ? `¿Eliminar «${cat.name}»? Sus ${plural(n, 'archivo pasa', 'archivos pasan')} a «Sin clasificar».` : `¿Eliminar «${cat.name}»?`;
  if (!confirm(msg)) return;
  const affected = items.filter((i) => i.catId === cat.id);
  affected.forEach((i) => { i.catId = null; });
  await saveItems(affected);
  cats = cats.filter((c) => c !== cat);
  await catStore.removeMany([cat.id]);
  if (album.id === cat.id) closeAlbum();
  if (!el.manage.hidden) renderManage();
  render();
  toast('Categoría eliminada');
}

function renderManage() {
  el.manageList.replaceChildren();
  const list = sortedCats();
  list.forEach((c, i) => {
    const row = document.createElement('div');
    row.className = 'manage-row';
    row.dataset.id = c.id;
    row.append(glyph(c));
    const txt = document.createElement('span');
    txt.className = 'manage-text';
    const s = document.createElement('strong');
    s.textContent = c.name;
    const sm = document.createElement('small');
    const n = itemsIn(c.id).length;
    sm.textContent = n ? countText(itemsIn(c.id)) : 'Vacía';
    txt.append(s, sm);
    row.append(txt);
    const mk = (act, ic, label, dis) => {
      const b = document.createElement('button');
      b.className = 'mini-btn';
      b.dataset.act = act;
      b.setAttribute('aria-label', label);
      b.innerHTML = icon(ic);
      b.disabled = !!dis;
      return b;
    };
    row.append(mk('up', 'up', 'Subir', i === 0), mk('down', 'down', 'Bajar', i === list.length - 1), mk('edit', 'pencil', 'Editar'), mk('del', 'trash', 'Eliminar'));
    el.manageList.append(row);
  });
}
el.manageList.addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const cat = catById(b.closest('.manage-row').dataset.id);
  if (!cat) return;
  const act = b.dataset.act;
  if (act === 'edit') { openCatEditor(cat, () => renderManage()); return; }
  if (act === 'del') { deleteCat(cat); return; }
  const list = sortedCats();
  const i = list.indexOf(cat);
  const j = act === 'up' ? i - 1 : i + 1;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  list.forEach((c, k) => { c.order = k; });
  await catStore.putMany(list.map((c) => ({ ...c })));
  renderManage();
});
el.manageAdd.addEventListener('click', () => openCatEditor(null, () => renderManage()));

/* =========================================================
   Menú principal
   ========================================================= */
el.menuBtn.addEventListener('click', async () => {
  const trashN = itemsIn('trash').length;
  let est = '';
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const e = await navigator.storage.estimate();
      if (e.usage) est = `Ocupa ${fmtSize(e.usage)}`;
    }
  } catch (e) { /* nada */ }
  const last = lastBackup();
  showMenu('', [
    { label: 'Categorías', sub: 'Crear, ordenar, renombrar o borrar', run: () => { renderManage(); el.manage.hidden = false; } },
    { label: 'Ver todo', run: () => openAlbum('all') },
    { label: `Papelera${trashN ? ` (${trashN})` : ''}`, run: () => openAlbum('trash') },
    { label: 'Hacer copia de seguridad', sub: last ? `Última: ${niceDate(last)}` : 'Nunca hiciste una', run: exportBackup },
    { label: 'Recuperar una copia', sub: 'Desde un .zip guardado en Archivos', run: () => openInput(el.inBackup) },
    { label: `Calidad de fotos: ${QUALITIES[quality()].label}`, sub: est, run: chooseQuality },
  ]);
});

function chooseQuality() {
  const cur = quality();
  showMenu('Calidad de las fotos nuevas', Object.keys(QUALITIES).map((k) => ({
    label: QUALITIES[k].label,
    sub: QUALITIES[k].hint,
    checked: k === cur,
    run: () => {
      try { localStorage.setItem('imp.calidad', k); } catch (e) { /* nada */ }
      toast(`Calidad: ${QUALITIES[k].label}`);
    },
  })));
}

/* =========================================================
   Copia de seguridad (.zip con carpetas por categoría)
   ========================================================= */
function lastBackup() {
  try { return Number(localStorage.getItem('imp.copia')) || 0; } catch (e) { return 0; }
}

async function exportBackup() {
  const list = live().sort((a, b) => a.created - b.created);
  if (!list.length) { toast('Todavía no hay nada para copiar'); return; }
  busy('Armando la copia…');
  try {
    const entries = [];
    const used = new Set();
    const meta = { app: 'importantes', version: 1, exported: Date.now(), cats: sortedCats(), items: [] };
    for (const it of list) {
      const m = await mediaStore.get(it.id);
      if (!m) continue;
      const c = catOf(it);
      const folder = safeName(c ? c.name : 'Sin clasificar') || 'Categoria';
      let base = `${folder}/${LEVELS[it.level].name} - ${fileName(it)}`;
      let k = 2;
      while (used.has(base)) base = base.replace(/(\.\w+)$/, ` (${k++})$1`);
      used.add(base);
      entries.push({ name: base, blob: m.blob, date: new Date(it.created) });
      const t = await thumbStore.get(it.id);
      let thumb = '';
      if (t) { thumb = `_app/miniaturas/${it.id}.jpg`; entries.push({ name: thumb, blob: t.blob, date: new Date(it.created) }); }
      meta.items.push({ ...it, file: base, thumb });
    }
    entries.push({ name: '_app/importantes.json', blob: new Blob([JSON.stringify(meta)], { type: 'application/json' }), date: new Date() });
    const zip = await Zip.build(entries, (p) => busy(`Armando la copia… ${Math.round(p * 100)}%`));
    const d = new Date();
    const file = new File([zip], `Importantes ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.zip`, { type: 'application/zip' });
    unbusy();
    try { localStorage.setItem('imp.copia', String(Date.now())); } catch (e) { /* nada */ }
    showMenu(`Copia lista: ${countText(list)}, ${fmtSize(file.size)}`, [
      { label: 'Guardar en Archivos / iCloud Drive', sub: 'Tocá "Guardar en Archivos" en el menú que aparece', run: () => shareFiles([file]) },
    ]);
  } catch (err) {
    console.error(err);
    unbusy();
    toast('No se pudo armar la copia (¿poco espacio?)');
  }
}

el.inBackup.addEventListener('change', () => {
  const f = el.inBackup.files && el.inBackup.files[0];
  el.inBackup.value = '';
  if (f) importBackup(f);
});

async function importBackup(file) {
  busy('Leyendo la copia…');
  let added = 0; let skipped = 0;
  try {
    const entries = await Zip.read(file);
    const metaEntry = entries.find((e) => e.name === '_app/importantes.json');
    if (metaEntry) {
      const meta = JSON.parse(await (await metaEntry.blob()).text());
      const catMap = new Map();
      for (const c of meta.cats || []) {
        let mine = cats.find((x) => x.id === c.id) || cats.find((x) => normalize(x.name) === normalize(c.name));
        if (!mine) {
          mine = { ...c, order: cats.reduce((m, x) => Math.max(m, x.order ?? 0), -1) + 1 };
          cats.push(mine);
          await catStore.put({ ...mine });
        }
        catMap.set(c.id, mine.id);
      }
      const byName = new Map(entries.map((e) => [e.name, e]));
      const total = (meta.items || []).length;
      let n = 0;
      for (const it of meta.items || []) {
        n++;
        busy(`Recuperando ${n} de ${total}…`);
        if (items.some((x) => x.id === it.id)) { skipped++; continue; }
        const fe = byName.get(it.file);
        if (!fe) continue;
        const blob = await fe.blob(it.type);
        const te = it.thumb && byName.get(it.thumb);
        const item = { ...it, catId: it.catId ? catMap.get(it.catId) || null : null, deleted: 0, size: blob.size };
        delete item.file; delete item.thumb;
        await mediaStore.put({ id: item.id, blob });
        if (te) await thumbStore.put({ id: item.id, blob: await te.blob('image/jpeg') });
        await itemStore.put(item);
        items.push(item);
        added++;
      }
    } else {
      // Un .zip cualquiera: las fotos y videos entran a "Sin clasificar"
      const media = entries.filter((e) => !e.name.split('/').some((p) => p.startsWith('.') || p === '__MACOSX'))
        .filter((e) => /\.(jpe?g|png|heic|heif|gif|webp|mov|mp4|m4v|webm)$/i.test(e.name));
      let n = 0;
      for (const e of media) {
        n++;
        busy(`Importando ${n} de ${media.length}…`);
        const ext = e.name.split('.').pop().toLowerCase();
        const blob = await e.blob(EXT_TYPES[ext]);
        try { await storeFile(new File([blob], e.name.split('/').pop(), { type: EXT_TYPES[ext] })); added++; } catch (err) { skipped++; }
      }
    }
    askPersist();
    unbusy();
    render();
    if (!added && skipped) toast('Ya tenías todo lo de esa copia');
    else toast(`Se recuperaron ${plural(added, 'archivo', 'archivos')}${skipped ? ` (${skipped} ya estaban)` : ''}`);
  } catch (err) {
    console.error(err);
    unbusy();
    render();
    toast(added ? `Se recuperaron ${added}, pero hubo un error` : 'No pude leer ese archivo');
  }
}

/* =========================================================
   Avisos
   ========================================================= */
function busy(text) {
  el.busyText.textContent = text;
  el.busy.hidden = false;
}
function unbusy() { el.busy.hidden = true; }

let toastTimer = null;
let toastFn = null;
function toast(text, actionLabel, fn) {
  el.toastText.textContent = text;
  el.toastAction.hidden = !actionLabel;
  el.toastAction.textContent = actionLabel || '';
  toastFn = fn || null;
  el.toast.hidden = false;
  el.toast.classList.remove('show');
  void el.toast.offsetWidth;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.toast.hidden = true; toastFn = null; }, actionLabel ? 5000 : 2600);
}
function hideToast() {
  el.toast.hidden = true;
  toastFn = null;
  clearTimeout(toastTimer);
}
el.toastAction.addEventListener('click', () => {
  const fn = toastFn;
  el.toast.hidden = true;
  toastFn = null;
  clearTimeout(toastTimer);
  if (fn) fn();
});

/* =========================================================
   Arranque
   ========================================================= */
async function start() {
  try {
    [items, cats] = await Promise.all([itemStore.all(), catStore.all()]);
    await purgeOldTrash();
  } catch (err) {
    console.error(err);
    toast('No se pudo abrir el almacenamiento');
  }
  render();
}
start();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
