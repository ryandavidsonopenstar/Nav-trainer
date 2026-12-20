// Nav trainer service worker: keeps the app and downloaded map tiles available offline.
const APP = 'nt-app-v3';
const TILES = 'nt-tiles';
const SHELL = [
  './',
  './index.html',
  './icon.png',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'
];
const TILE_HOSTS = /opentopomap\.org$|basemaps\.linz\.govt\.nz$|arcgisonline\.com$/;
const ASSET_HOSTS = /cdnjs\.cloudflare\.com$|fonts\.googleapis\.com$|fonts\.gstatic\.com$/;

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(APP)
      .then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== APP && k !== TILES).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Map tiles: use the downloaded copy if there is one, otherwise the network.
  if (TILE_HOSTS.test(url.hostname)) {
    e.respondWith(
      caches.open(TILES)
        .then(c => c.match(req.url, { ignoreVary: true }))
        .then(hit => hit || fetch(req))
    );
    return;
  }

  // The app page: network first so updates arrive, cached copy when offline.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(APP).then(c => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // Leaflet, fonts and the app's own files: cached copy first, saved on first use.
  if (ASSET_HOSTS.test(url.hostname) || url.origin === self.location.origin) {
    e.respondWith(
      caches.match(req, { ignoreVary: true }).then(hit => hit || fetch(req).then(res => {
        const copy = res.clone();
        caches.open(APP).then(c => c.put(req, copy));
        return res;
      }))
    );
  }
});
