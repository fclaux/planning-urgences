/*
 * Service worker : rend le planning consultable hors ligne.
 * - Page et scripts : réseau d'abord (pour avoir la dernière version),
 *   copie enregistrée en secours quand il n'y a pas de réseau.
 * - Bibliothèque, police et icônes (fixes) : copie enregistrée d'abord.
 */
const CACHE = 'planning-urgences-v2';
const DATA_CACHE = 'planning-donnees'; // copie du Google Sheet, gérée par app.js
const FILES = [
  './', 'index.html', 'style.css', 'parser.js', 'app.js', 'manifest.webmanifest',
  'vendor/exceljs.min.js', 'fonts/figtree-latin.woff2', 'fonts/figtree-latin-ext.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];
const STATIC = /\/(vendor|fonts|icons)\//;

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k !== DATA_CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    if (res.ok) await cache.put(req.mode === 'navigate' ? 'index.html' : req, res.clone());
    return res;
  } catch (e) {
    const hit = req.mode === 'navigate'
      ? await cache.match('index.html')
      : await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw e;
  }
}

async function cacheFirst(req) {
  const hit = await caches.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
  return res;
}

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  ev.respondWith(STATIC.test(new URL(req.url).pathname) ? cacheFirst(req) : networkFirst(req));
});
