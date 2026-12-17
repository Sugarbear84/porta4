// Offline-first service worker. Bump VERSION with every release (it must match APP.version in index.html; CI checks).
const VERSION = '0.3.7';
const CACHE = 'headbump-' + VERSION;
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'];

self.addEventListener('install', e => {
  // No skipWaiting here: a new version waits until the person taps "Update ready", so a take is never cut off mid-recording.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => (k.startsWith('headbump-') || k.startsWith('porta4-')) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  // The landing page (/get/) always comes from the network so it never goes stale for people who installed the app.
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/get/')) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
