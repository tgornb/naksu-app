'use strict';
const VERSION = '0.5.0';
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'naksu:' + encodeURIComponent(SCOPE.href) + ':';
const CACHE = PREFIX + 'v' + VERSION;
const JS = ['release','update-manager','nutrition-data','nutrition-recipes','nutrition','safety-engine','strict-extraction','review-nutrition','local-models','local-ai','local-manager','photo-log','intelligence','app'];
const FILES = [
  './','index.html','style.css?v='+VERSION,...JS.map(x=>x+'.js?v='+VERSION),
  'version.json','RELEASE_NOTES.md','local-ai-worker.js','local-models.js','manifest.webmanifest',
  'assets/icon.svg','assets/icon-192.png','assets/icon-512.png','assets/mascot.png','assets/stickers.webp'
].map(path => new URL(path,SCOPE).href);
const RUNTIME = 'naksu-runtime:' + encodeURIComponent(SCOPE.href) + ':4.3.2';
const INDEX = new URL('index.html',SCOPE).href;
const VERSION_URL = new URL('version.json',SCOPE).href;
self.addEventListener('install', event => event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  // Fetch fresh resources before allowing activation. An incomplete install cannot replace the old shell.
  await cache.addAll(FILES.map(path=>new Request(path,{cache:'reload'})));
  // v0.4.0 has no update manager. Migrate it once; later versions wait for explicit confirmation.
  const keys=await caches.keys();if(keys.includes(PREFIX+'v7')&&!keys.some(k=>k!==CACHE&&k.startsWith(PREFIX+'v')&&/^\d+\.\d+\.\d+$/.test(k.slice((PREFIX+'v').length))))await self.skipWaiting();
})()));
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')event.waitUntil(self.skipWaiting())});
self.addEventListener('activate', event => event.waitUntil((async()=>{
  const keys=await caches.keys();
  // Retain a single preceding cache for already-open tabs; never delete model/runtime caches.
  const obsolete=keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE);
  await Promise.all(obsolete.slice(0,-1).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method==='GET'&&url.origin==='https://cdn.jsdelivr.net'&&
     (url.pathname.startsWith('/npm/@huggingface/transformers@4.3.2')||/^\/npm\/onnxruntime-web@[0-9][^/]*\//.test(url.pathname))){
    event.respondWith(caches.open(RUNTIME).then(async cache=>{const cached=await cache.match(event.request);if(cached)return cached;const r=await fetch(event.request);if(r.ok)try{await cache.put(event.request,r.clone())}catch{}return r}));return;
  }
  if(event.request.method!=='GET'||url.origin!==SCOPE.origin||!url.pathname.startsWith(SCOPE.pathname))return;
  if(url.pathname===new URL(VERSION_URL).pathname){event.respondWith((async()=>{try{const response=await fetch(event.request,{cache:'no-store'});if(!response.ok)throw Error('version');return response}catch{const cached=await (await caches.open(CACHE)).match(VERSION_URL);return cached?new Response(await cached.text(),{headers:{'Content-Type':'application/json','X-NAKSU-Offline':'true'}}):Response.error()}})());return}
  if(event.request.mode==='navigate'&&(url.pathname===SCOPE.pathname||url.pathname===new URL(INDEX).pathname)){event.respondWith((async()=>{const cache=await caches.open(CACHE);return (await cache.match(INDEX))||fetch(event.request)})());return}
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE),hit=await cache.match(event.request);if(hit)return hit;
    const keys=(await caches.keys()).filter(k=>k.startsWith(PREFIX)&&k!==CACHE);
    for(const key of keys){const old=await (await caches.open(key)).match(event.request);if(old)return old}
    try{return await fetch(event.request)}catch{return Response.error()}
  })());
});
