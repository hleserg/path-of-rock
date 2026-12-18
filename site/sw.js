/* sw.js — Service Worker для PWA «КАБАН · жрец Серого».
   Строго относительные пути (./) для работы и на Cloud Run, и на GitHub Pages.
   /api/* всегда идёт только в сеть (без кэширования). */

const CACHE_NAME = 'kaban-shell-v6';

const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css',
  './layout.css',
  './manifest.webmanifest',
  './vendor/react.development.js',
  './vendor/react-dom.development.js',
  './vendor/babel.min.js',
  './vendor/pdf-lib.min.js',
  './vendor/fontkit.umd.min.js',
  './data.js',
  './icons.js',
  './ui-icons.js',
  './store.js',
  './art-store.js',
  './pdf-export.js',
  './ui.jsx',
  './dice.jsx',
  './art-modal.jsx',
  './fishing.jsx',
  './grey.jsx',
  './fight.jsx',
  './sheet.jsx',
  './chronicle.jsx',
  './lore.jsx',
  './app.jsx',
  './fonts/golos-text-400.ttf',
  './fonts/golos-text-500.ttf',
  './fonts/golos-text-600.ttf',
  './fonts/golos-text-700.ttf',
  './assets/ground-bg.png',
  './assets/stone-flat.png',
  './assets/stone-edge.png',
  './assets/stone-mute.png',
  './assets/stone-roll.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/fishing-pond-bg.jpg',
  './assets/pet-concept.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isNetworkFirst(req, url) {
  if (req.mode === 'navigate') return true;
  return /\.(?:html|css|js|jsx|webmanifest)$/i.test(url.pathname) || url.pathname.endsWith('/');
}

function isCacheFirst(url) {
  return /\.(?:png|jpg|jpeg|webp|ttf|woff2|svg)$/i.test(url.pathname);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // API никогда не кэшируем
  if (url.pathname.includes('/api/')) {
    event.respondWith(
      fetch(req).catch(() =>
        new Response(JSON.stringify({ ok: false, error: 'Нет сети.' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        })
      )
    );
    return;
  }

  // HTML / CSS / JS / JSX / manifest: сначала сеть, при сбое — кэш
  if (isNetworkFirst(req, url)) {
    event.respondWith(
      fetch(req)
        .then((resp) => {
          if (resp && resp.status === 200) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return resp;
        })
        .catch(() =>
          caches.match(req).then((cached) => {
            if (cached) return cached;
            if (req.mode === 'navigate') return caches.match('./index.html');
            return undefined;
          })
        )
    );
    return;
  }

  // Картинки и шрифты: сначала кэш (PDF-иллюстрации кэшируются лениво при первом запросе)
  if (isCacheFirst(url)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((resp) => {
          if (resp && resp.status === 200) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return resp;
        });
      })
    );
  }
});
