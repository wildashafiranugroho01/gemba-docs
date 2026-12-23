/* GEMBA DOCS – Service Worker
 * Tugas: (1) menyimpan file aplikasi agar bisa dibuka tanpa sinyal, (2) mendeteksi versi baru.
 * SETIAP RILIS: naikkan VERSION di bawah. Browser membandingkan file ini; bila berbeda,
 * versi baru diunduh di latar belakang lalu aplikasi memasangnya di saat aman.
 * Permintaan ke server data (Apps Script) TIDAK disentuh di sini; antrean offline ada di js/sync.js. */
const VERSION = '3.0.2';
const CACHE = 'gemba-' + VERSION;
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/app.js', './js/config.js', './js/util.js', './js/db.js', './js/api.js', './js/demo.js', './js/calc.js',
  './js/store.js', './js/sync.js', './js/ui.js', './js/sign.js', './js/image.js', './js/update.js',
  './js/views/login.js', './js/views/beranda.js', './js/views/gemba.js', './js/views/lainnya.js', './js/views/segera.js', './js/views/pic.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))));
  // Tidak langsung aktif: aplikasi yang memutuskan kapan aman memasang (lihat js/update.js).
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('gemba-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
  if (e.data && e.data.type === 'VERSION' && e.ports[0]) e.ports[0].postMessage(VERSION);
});

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('./index.html').then((r) => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((r) => r || fetch(req)));
});
