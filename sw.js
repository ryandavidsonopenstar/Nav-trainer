// Kontour service worker: keeps the app and downloaded map tiles available offline.
const APP = 'nt-app-v20';
const TILES = 'nt-tiles';
const SHELL = [
  './index.html',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'
];
const EXTRAS = [
  './icon.png',
  './qr.js',
  './lerc.js',
  'https://fonts.googleapis.com/css2?family=Overpass:wght@400..900&display=swap'
];
const SLOW = 3000; // on weak signal, open the saved copy after this long
const tileKey = u => u.replace(/[?&]api=[^&]*/, '');
const TILE_HOSTS = /opentopomap\.org$|basemaps\.linz\.govt\.nz$|arcgisonline\.com$/;
const ASSET_HOSTS = /cdnjs\.cloudflare\.com$|fonts\.googleapis\.com$|fonts\.gstatic\.com$/;

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(APP)
      // If the essentials can't be saved, the install fails and the previous version stays in place.
      .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))
        .then(() => Promise.all(EXTRAS.map(u => c.add(u).catch(() => {})))))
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
        .then(c => c.match(tileKey(req.url), { ignoreVary: true })
          .then(hit => hit || c.match(req.url, { ignoreVary: true })))
        .then(hit => hit || fetch(req))
    );
    return;
  }

  // Any other page on the site, such as /watch/, goes straight to the network.
  if (req.mode === 'navigate' && !/^\/(index\.html)?$/.test(url.pathname)) return;

  // The app page: network first so updates arrive, but the saved copy if that is slow or fails.
  if (req.mode === 'navigate') {
    const saved = () => caches.open(APP).then(c => c.match('./index.html'));
    const fresh = fetch(req).then(res => {
      if (!res.ok) return res;
      const copy = res.clone();
      return caches.open(APP).then(c => c.put('./index.html', copy)).then(() => res, () => res);
    });
    e.waitUntil(fresh.catch(() => {}));
    const slow = new Promise(r => setTimeout(r, SLOW)).then(saved).then(hit => hit || fresh);
    e.respondWith(
      Promise.race([fresh, slow])
        .then(res => res.ok ? res : saved().then(hit => hit || res))
        .catch(() => saved().then(hit => hit || Response.error()))
    );
    return;
  }

  // Leaflet, fonts and the app's own files: cached copy first, saved on first use.
  if (ASSET_HOSTS.test(url.hostname) || url.origin === self.location.origin) {
    e.respondWith(
      caches.match(req, { ignoreVary: true }).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') {
          const copy = res.clone();
          caches.open(APP).then(c => c.put(req, copy));
        }
        return res;
      }))
    );
  }
});
