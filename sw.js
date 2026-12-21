'use strict';
importScripts('local-models.js','model-download-core.js','model-vault.js');
const VERSION = '0.9.2';
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'naksu:' + encodeURIComponent(SCOPE.href) + ':';
const CACHE = PREFIX + 'v' + VERSION;
const JS = ['release','update-manager','nutrition-data','nutrition-recipes','nutrition','safety-engine','strict-extraction','review-nutrition','local-models','model-download-core','model-vault','model-download','runtime-assets','chat-context','chat-memory','local-ai','chat-coach','local-manager','photo-log','local-diagnostics','intelligence','app'];
const FILES = [
  './','index.html','style.css?v='+VERSION,...JS.map(x=>x+'.js?v='+VERSION),
  'version.json','RELEASE_NOTES.md','local-ai-worker.js','local-ai-worker.js?v='+VERSION,'local-models.js','model-download-core.js','model-vault.js','manifest.webmanifest',
  'assets/diagnostic-banana.jpg','assets/icon.svg','assets/icon-192.png','assets/icon-512.png','assets/mascot.png','assets/stickers.webp'
].map(path => new URL(path,SCOPE).href);
const RUNTIME = 'naksu-runtime:' + encodeURIComponent(SCOPE.href) + ':'+NAKSURuntimeVersion;
const INDEX = new URL('index.html',SCOPE).href;
const VERSION_URL = new URL('version.json',SCOPE).href;
self.addEventListener('install', event => event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  // Fetch fresh resources before allowing activation. An incomplete install cannot replace the old shell.
  await cache.addAll(FILES.map(path=>new Request(path,{cache:'reload'})));
  // v0.4.0 has no update manager. Migrate it once; later versions wait for explicit confirmation.
  const keys=await caches.keys();if(keys.includes(PREFIX+'v7')&&!keys.some(k=>k!==CACHE&&k.startsWith(PREFIX+'v')&&/^\d+\.\d+\.\d+$/.test(k.slice((PREFIX+'v').length))))await self.skipWaiting();
})()));
self.addEventListener('message',event=>{
 if(event.data?.type==='SKIP_WAITING')event.waitUntil(self.skipWaiting());
 if(event.data?.type==='NAKSU_DOWNLOAD_CAPS')event.ports?.[0]?.postMessage({protocol:1});
});
// Browser-managed background fetch can finish even when the PWA UI is closed.
// Commit only files from the pinned journal to the same model cache used by inference.
async function finishBackground(event){
 const C=NAKSUDownloadCore,id=C.idFromFetch(event.registration.id);if(!id)return;
 const keys=await caches.keys(),key=await NAKSUModelVault.getKey(SCOPE.href,id,keys);if(!keys.includes(key))return;
 const cache=await caches.open(key),j=await C.read(cache,SCOPE.href,id);if(!j)return;
 await C.write(cache,SCOPE.href,{...j,status:'saving',error:''});
 let error='';
 try{
  const wanted=new Map(j.files.map(f=>[f.url,f]));
  const records=await event.registration.matchAll();
  const settled=records.map(record=>({record,promise:Promise.resolve(record.responseReady).then(value=>({value}),error=>({error}))}));
  // Preserve completed records from a partial/aborted registration too.
  for(const {record,promise} of settled){
   const file=wanted.get(record.request.url);if(!file)continue;
   const existing=await cache.match(file.url);
   if(existing?.ok&&existing.headers.get('X-NAKSU-Bytes')===String(file.size)){try{existing.body?.cancel().catch(()=>{})}catch{};continue}
   try{const result=await promise;if(result.error)throw result.error;await C.saveFile(cache,file,result.value)}catch(e){error=String(e?.message||e).slice(0,180)}
  }
 }catch(e){error=String(e?.message||e).slice(0,180)}
 const remaining=await C.missing(cache,j);
 await C.write(cache,SCOPE.href,{...j,status:remaining.length?'paused':'files_ready',error:remaining.length?(error||event.registration.failureReason||'Interrupted; resume remaining files.'):''});
 if(event.updateUI)try{await event.updateUI({title:'NAKSU · '+NAKSUModels[id].name+(remaining.length?' · paused':' · files cached')})}catch{}
 // Start the next consented background job even if the app is not open.
 try{await C.lock(SCOPE.href,()=>C.advanceBackground(SCOPE.href,self.registration))}catch{}
 for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true}))client.postMessage({type:'NAKSU_DOWNLOAD_CHANGED',id});
}
for(const type of ['backgroundfetchsuccess','backgroundfetchfail','backgroundfetchabort'])self.addEventListener(type,event=>event.waitUntil(finishBackground(event)));
self.addEventListener('backgroundfetchclick',event=>{
 if(!NAKSUDownloadCore.idFromFetch(event.registration.id))return;
 event.waitUntil((async()=>{for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true})){if(client.url.startsWith(SCOPE.href)){await client.focus();return}}await self.clients.openWindow(new URL('./#models',SCOPE).href)})());
});
self.addEventListener('activate', event => event.waitUntil((async()=>{
  const keys=await caches.keys();
  // Retain a single preceding cache for already-open tabs; never delete model/runtime caches.
  const obsolete=keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE);
  await Promise.all(obsolete.slice(0,-1).map(key=>caches.delete(key)));
  await self.clients.claim();
  // Continue a consented queue after automatic activation with no open app.
  if(self.registration.backgroundFetch)try{await NAKSUDownloadCore.lock(SCOPE.href,()=>NAKSUDownloadCore.advanceBackground(SCOPE.href,self.registration))}catch{}
})()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method==='GET'&&url.origin==='https://cdn.jsdelivr.net'&&
     (url.pathname.startsWith('/npm/@huggingface/transformers@'+NAKSURuntimeVersion)||/^\/npm\/onnxruntime-web@[0-9][^/]*\//.test(url.pathname))){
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
