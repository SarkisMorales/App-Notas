/* Service worker del juego: lo guarda entero en el celular, así abre al toque y anda sin internet.
   Cambiá VERSION (y VERSION_APP en js/config.js, que tiene que ser igual) cada vez que publiques cambios.
   Cada versión se baja completa en segundo plano y recién entra cuando la página lo pide (js/app.js):
   nunca se mezclan archivos de dos versiones. */
const VERSION = 'fortines-v34';
const ARCHIVOS = [
  './',
  './index.html',
  './estilos.css',
  './menus.css',
  './manifest.webmanifest',
  './fuentes/lilita-one.woff2',
  './fuentes/nunito.woff2',
  './iconos/icono-192.png',
  './iconos/icono-512.png',
  './iconos/apple-touch-icon.png',
  './js/main.js',
  './js/interfaz.js',
  './js/portada.js',
  './js/apertura.js',
  './js/afiches.js',
  './js/config.js',
  './js/app.js',
  './js/ventanaapp.js',
  './js/cartas.js',
  './js/motor.js',
  './js/ia.js',
  './js/render.js',
  './js/efectos.js',
  './js/dibujo.js',
  './js/arena.js',
  './js/ambiente.js',
  './js/defensa.js',
  './js/caos.js',
  './js/accion1p.js',
  './js/rival1p.js',
  './js/medallas1p.js',
  './js/voces.js',
  './js/audio.js',
  './js/perfil.js',
  './js/progreso.js',
  './js/escenas.js',
  './js/iconos.js',
  './js/red.js',
  './js/online.js',
  './js/amigos.js',
  './js/panelamigos.js',
  './js/sensacion.js',
  './js/vendor/peerjs.min.js',
  './js/fps.js',
  './js/carteles1p.js',
  './js/red1p.js',
  './js/taller3d.js',
  './js/piezas3d.js',
  './js/modelos3d.js',
  './js/anima3d.js',
  './js/manos3d.js',
  './js/mundo3d.js',
  './js/escenario3d.js',
  './js/particulas3d.js',
  './js/vendor/tres.min.js',
];

self.addEventListener('install', (e) => {
  // el "?v=" hace que el servidor dé el archivo de esta versión y no una copia vieja que haya quedado por el camino
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(ARCHIVOS.map(async (u) => {
    const r = await fetch(`${u}?v=${VERSION}`, { cache: 'reload' });
    if (!r.ok) throw new Error(`${u}: ${r.status}`);
    await c.put(u, r);
  }))));
});

self.addEventListener('message', (e) => {
  if (e.data === 'ya') self.skipWaiting();
  else if (e.data === 'version' && e.ports[0]) e.ports[0].postMessage(VERSION);
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('fortines-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Primero lo guardado; lo que no está guardado (la app de Android para bajar, por ejemplo) sale de la red.
const RAIZ = new URL('./', self.location.href).pathname;
self.addEventListener('fetch', (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== self.location.origin) return;
  if (req.mode === 'navigate' && u.pathname !== RAIZ && u.pathname !== `${RAIZ}index.html`) return;
  e.respondWith(
    caches.open(VERSION)
      .then((c) => c.match(req.mode === 'navigate' ? './index.html' : req, { ignoreSearch: true }))
      .then((r) => r || fetch(req))
  );
});
