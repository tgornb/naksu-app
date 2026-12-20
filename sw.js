// Scope cache names and fetch handling to this PWA, not every GitHub Pages project.
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'naksu:' + encodeURIComponent(SCOPE.href) + ':';
const CACHE = PREFIX + 'v7';
const FILES = [
  './', 'index.html', 'nutrition.js?v=0.4.0', 'safety-engine.js?v=0.4.0', 'strict-extraction.js?v=0.4.0', 'review-nutrition.js?v=0.4.0', 'style.css?v=0.4.0', 'app.js?v=0.4.0', 'intelligence.js?v=0.4.0', 'photo-log.js?v=0.4.0', 'local-models.js?v=0.4.0', 'local-ai.js?v=0.4.0', 'local-ai-worker.js', 'local-models.js', 'local-manager.js?v=0.4.0',
  'manifest.webmanifest', 'assets/icon.svg', 'assets/icon-192.png',
  'assets/icon-512.png', 'assets/mascot.png', 'assets/stickers.webp'
].map(path => new URL(path, SCOPE).href);
const RUNTIME = 'naksu-runtime:' + encodeURIComponent(SCOPE.href) + ':4.3.2';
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
  // Cache only public, pinned library resources, never API calls or attached photos.
  if(event.request.method === 'GET' && url.origin === 'https://cdn.jsdelivr.net' &&
     (url.pathname.startsWith('/npm/@huggingface/transformers@4.3.2') ||
      /^\/npm\/onnxruntime-web@[0-9][^/]*\//.test(url.pathname))) {
    event.respondWith(caches.open(RUNTIME).then(async cache=>{
      const cached=await cache.match(event.request);if(cached)return cached;
      const response=await fetch(event.request);
      if(response.ok)try{await cache.put(event.request,response.clone())}catch{}
      return response;
    }));return;
  }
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
