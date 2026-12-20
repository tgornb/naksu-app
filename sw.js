// Scope cache names and fetch handling to this PWA, not every GitHub Pages project.
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'naksu:' + encodeURIComponent(SCOPE.href) + ':';
const CACHE = PREFIX + 'v4';
const FILES = [
  './', 'index.html', 'style.css', 'app.js', 'intelligence.js', 'photo-log.js',
  'manifest.webmanifest', 'assets/icon.svg', 'assets/icon-192.png',
  'assets/icon-512.png', 'assets/mascot.png', 'assets/stickers.webp'
].map(path => new URL(path, SCOPE).href);
const INDEX = new URL('index.html', SCOPE).href;
self.addEventListener('install', event => event.waitUntil(
  caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting())
));
self.addEventListener('activate', event => event.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(key =>
    key.startsWith(PREFIX) && key !== CACHE
  ).map(key => caches.delete(key)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== SCOPE.origin ||
      !url.pathname.startsWith(SCOPE.pathname)) return;
  event.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(event.request);
    if (cached) return cached;
    try {
      return await fetch(event.request);
    } catch {
      return event.request.mode === 'navigate' ? (await cache.match(INDEX)) || Response.error() : Response.error();
    }
  }));
});
