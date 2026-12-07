// Service worker: permite que la app abra sin internet.
// Estrategia: intenta la red primero (para recibir cambios) y si no hay conexión usa la copia guardada.
// Si cambias archivos de la app, sube el número de versión para limpiar la copia vieja.
const CACHE = 'finanzas-v7';
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/app.js', './js/db.js', './js/store.js', './js/dates.js', './js/format.js', './js/calc.js',
  './js/ui.js', './js/components.js', './js/charts.js', './js/bac.js', './js/sync.js', './js/views/inbox.js',
  './js/views/home.js', './js/views/movements.js', './js/views/analysis.js', './js/views/more.js',
  './js/views/accounts.js', './js/views/categories.js', './js/views/recurring.js',
  './js/views/shopping.js', './js/views/settings.js', './js/views/quickadd.js',
  './icons/icon.svg', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'no-cache' })))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    // cache: 'no-cache' = siempre pregunta al servidor si hay versión nueva (GitHub Pages guarda copias 10 min).
    withTimeout(fetch(req, { cache: 'no-cache' }), 3500)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')))
  );
});
