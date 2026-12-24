/* Service worker del juego: lo guarda en el celular para jugar sin internet.
   Cambiá VERSION cada vez que publiques cambios. */
const VERSION = 'fortines-v29';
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
  // cache: 'reload' para no guardar copias viejas que haya dejado el navegador
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' })))));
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
// 'no-cache' le pregunta siempre al servidor si cambió: así nunca se mezclan archivos de dos versiones.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache' })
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
