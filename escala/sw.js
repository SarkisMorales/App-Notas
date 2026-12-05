/* Escala · service worker: guarda la app en el iPhone para que funcione sin internet.
   Cambiá CACHE cada vez que publiques cambios importantes. */
const CACHE = 'escala-v6';
const FUENTES = 'escala-fuentes-v1';
const ARCHIVOS = [
  './',
  './index.html',
  './estilos.css',
  './contenido.js',
  './dibujos.js',
  './app.js',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Solo borra cachés viejas de Escala (la app de Notas comparte el mismo dominio).
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('escala-') && k !== CACHE && k !== FUENTES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fuentes de Google: se guardan la primera vez y después salen de la caché.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FUENTES).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        try {
          const res = await fetch(req);
          if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
          return res;
        } catch (e) {
          return Response.error();
        }
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;
  const scope = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scope)) return;

  // Cualquier navegación dentro de la app responde con index.html.
  const clave = req.mode === 'navigate' ? './index.html' : req;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(clave, { ignoreSearch: true });
      const red = fetch(req)
        .then((res) => { if (res && res.ok) cache.put(clave, res.clone()); return res; })
        .catch(() => undefined);
      if (hit) { event.waitUntil(red); return hit; }
      const res = await red;
      return res || (await cache.match('./index.html')) || Response.error();
    })
  );
});
