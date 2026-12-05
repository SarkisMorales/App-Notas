/* Service worker: guarda la app en el iPhone para que funcione sin internet.
   Cambiá CACHE_VERSION cada vez que publiques cambios importantes. */
const CACHE_VERSION = 'notas-v15';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './interprete.js',
  './app.js',
  './recordatorio.html',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_VERSION).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      // Solo borra cachés viejas de Notas: Escala y el juego comparten el mismo dominio.
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('notas-') && k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Responde desde la caché al instante y actualiza en segundo plano
// (la próxima vez que abras la app vas a ver la versión nueva).
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  // Escala (/escala/) y el juego (/juego/) tienen su propio service worker: no tocar sus pedidos.
  const scope = new URL(self.registration.scope).pathname;
  const path = new URL(req.url).pathname;
  if (['escala', 'juego'].some((d) => path.startsWith(scope + d + '/') || path === scope + d)) return;

  // Solo la app en sí (la raíz o index.html) se responde con index.html;
  // otras páginas (como recordatorio.html) se guardan con su propio nombre.
  const isApp = req.mode === 'navigate' && (path === scope || path === scope + 'index.html');
  const key = isApp ? './index.html' : req;

  event.respondWith(
    caches.open(CACHE_VERSION).then(async (cache) => {
      const cached = await cache.match(key, { ignoreSearch: true });
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok) cache.put(key, res.clone());
          return res;
        })
        .catch(() => undefined);
      if (cached) {
        event.waitUntil(network);
        return cached;
      }
      const res = await network;
      return res || (isApp ? cache.match("./index.html") : (await cache.match(req, { ignoreSearch: true })) || Response.error());
    })
  );
});
