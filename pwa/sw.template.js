/* Q Typing Booster offline support for the website (PHASES §6).
   vite.config.ts fills in the version and the file list at build time.
   Every file of the app is saved on the first visit, so lessons work offline. */
const VERSION = '__VERSION__';
const FILES = __FILES__;
const CACHE = `qtb-${VERSION}`;
const INDEX = new URL('./index.html', self.location.href).href;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('qtb-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The page asks for this when the person presses "Reload" on the update message.
self.addEventListener('message', (event) => {
  if (event.data === 'qtb-update') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // The app uses #/ routes, so every page is index.html.
    event.respondWith(caches.match(INDEX, { ignoreVary: true }).then((hit) => hit || fetch(req)));
    return;
  }
  // ignoreVary: servers may send "Vary: Origin", and module scripts are requested with an Origin header.
  event.respondWith(caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || fetch(req)));
});
