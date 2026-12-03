/* Service worker del juego: lo guarda en el celular para jugar sin internet.
   Cambiá VERSION cada vez que publiques cambios. */
const VERSION = 'fortines-v3';
const ARCHIVOS = [
  './',
  './index.html',
  './estilos.css',
  './manifest.webmanifest',
  './fuentes/lilita-one.woff2',
  './iconos/icono-192.png',
  './iconos/icono-512.png',
  './iconos/apple-touch-icon.png',
  './js/main.js',
  './js/config.js',
  './js/cartas.js',
  './js/motor.js',
  './js/ia.js',
  './js/render.js',
  './js/efectos.js',
  './js/dibujo.js',
  './js/arena.js',
  './js/audio.js',
  './js/perfil.js',
  './js/iconos.js',
  './js/red.js',
  './js/online.js',
  './js/vendor/peerjs.min.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('fortines-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Primero la red (para ver siempre lo último); si no hay internet, lo guardado.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copia = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copia));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')))
  );
});
