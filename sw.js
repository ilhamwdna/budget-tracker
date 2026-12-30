const CACHE_NAME = 'bt-shell-v11';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon.svg',
  './css/tokens.css',
  './css/base.css',
  './css/layout.css',
  './js/app.js',
  './js/api.js',
  './js/offline.js',
  './js/state.js',
  './js/utils.js',
  './js/components.js',
  './js/views/setup.js',
  './js/views/catat.js',
  './js/views/sisa.js',
  './js/views/transaksi.js',
  './js/views/budget.js',
  './js/views/aset.js',
  './js/views/kekayaan.js',
  './js/views/investasi.js',
  './js/views/saham.js',
  './js/views/emas.js',
  './js/views/setelan.js',
  './icons/favicon.ico',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Jangan cache request ke Apps Script atau domain eksternal
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
