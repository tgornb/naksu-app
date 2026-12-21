'use strict';
// Shared by the page, inference worker and service worker. Cache Storage is authoritative;
// IndexedDB is a derived registry, not a condition for using a valid local package.
globalThis.NAKSUModelVault=(()=>{
 const C=()=>NAKSUDownloadCore;
 const policy=id=>id.startsWith('lfm-')?'webgpu-fp32-accum-v1':'';
 const markerKey=(base,id,runtime=NAKSURuntimeVersion)=>new URL('local-models.js?verifiedArtifact='+encodeURIComponent(NAKSUArtifact(NAKSUModels[id]))+'&runtime='+runtime+(policy(id)?'&policy='+policy(id):''),base).href;
 async function getKey(base,id,keys){
  if(!Object.hasOwn(NAKSUModels,id))throw Error('Unknown model');keys??=await caches.keys();
  const legacy=NAKSULegacyCache(base,id),canonical=NAKSUModelCache(base,id);
  if(!legacy||!keys.includes(legacy))return canonical;
  if(!keys.includes(canonical))return legacy;
  // Normally only one exists. An older tab might have opened the legacy cache
  // while a newer tab created the stable cache. Prefer the live transfer, then
  // a verified/complete package, then the largest checkpoint. Never delete either.
  const rank=async key=>{
   const cache=await caches.open(key),j=await journal(cache,base,id);
   const active=j.valid?({saving:5,background:5,foreground:4,queued:3}[j.value.status]||0):0;
   const missing=j.valid?await C().missing(cache,j.value):null,bytes=j.valid?j.value.total-missing.reduce((n,f)=>n+f.size,0):0;
   const mark=await parse(cache,markerKey(base,id)),verified=mark.value?.schema===2&&mark.value.artifact===NAKSUArtifact(NAKSUModels[id])&&mark.value.runtime===NAKSURuntimeVersion&&await checkInventory(cache,id,mark.value.files);
   const old=key===legacy&&NAKSURuntimeVersion==='4.3.2'?await parse(cache,NAKSUModelMarker(base,'4.3.2')):null;
   const oldReady=old?.value?.model===id&&old.value.revision===NAKSUModels[id].revision&&typeof old.value.installedAt==='string'&&j.valid&&!missing.length;
   const tier=active?10+active:j.exists&&!j.valid?0:verified&&(!j.valid||!missing.length)||oldReady?4:j.valid&&!missing.length?3:completeInventory(id,(await inventory(cache,id)).map(f=>f.path))?2:1;
   return {key,tier,bytes,updated:j.value?.updatedAt||0};
  };
  return (await Promise.all([rank(legacy),rank(canonical)])).sort((a,b)=>b.tier-a.tier||((b.tier>10)?b.updated-a.updated:b.bytes-a.bytes)||Number(b.key===canonical)-Number(a.key===canonical))[0].key;
 }
 async function open(base,id){return caches.open(await getKey(base,id))}
 async function parse(cache,key){const r=await cache.match(key);if(!r)return {exists:false,value:null};try{return {exists:true,value:await r.json()}}catch{return {exists:true,value:null}}}
 async function journal(cache,base,id){const r=await parse(cache,C().journalKey(base,id));return {...r,valid:C().validJournal(id,r.value)}}
 function urlPath(id,raw){const spec=NAKSUModels[id],prefix='https://huggingface.co/'+spec.repo+'/resolve/'+spec.revision+'/';if(typeof raw!=='string'||!raw.startsWith(prefix))return null;const path=raw.slice(prefix.length);return C().allowedPath(id,path)?path:null}
 const required=id=>C().requiredPaths(id);
 const visionFiles=['preprocessor_config.json','processor_config.json','image_processor_config.json'];
 function completeInventory(id,paths){return required(id).every(p=>paths.includes(p))&&(!NAKSUModels[id].vision||visionFiles.some(p=>paths.includes(p)))}
 async function inventory(cache,id){
  const files=[];for(const r of await cache.keys()){const raw=typeof r==='string'?r:r.url,path=urlPath(id,raw);if(!path)continue;const hit=await cache.match(raw);if(hit?.ok){const n=hit.headers.get('X-NAKSU-Bytes');files.push({path,bytes:n&&/^\d+$/.test(n)?Number(n):null})}try{hit?.body?.cancel().catch(()=>{})}catch{}}
  return files.sort((a,b)=>a.path.localeCompare(b.path));
 }
 async function checkInventory(cache,id,files){
  if(!Array.isArray(files)||files.length>150||files.some(f=>!f||!C().allowedPath(id,f.path)||!(f.bytes===null||Number.isSafeInteger(f.bytes)&&f.bytes>0))||new Set(files.map(f=>f.path)).size!==files.length||!completeInventory(id,files.map(f=>f.path)))return false;
  for(const f of files){const hit=await cache.match(C().url(id,f.path));const ok=hit?.ok&&(f.bytes===null||hit.headers.get('X-NAKSU-Bytes')===String(f.bytes));try{hit?.body?.cancel().catch(()=>{})}catch{}if(!ok)return false}
  return true;
 }
 async function markVerified(cache,base,id,{legacy=false}={}){
  const j=await journal(cache,base,id);
  if(j.exists&&(!j.valid||(await C().missing(cache,j.value)).length))throw Error('Download manifest incomplete or incompatible; repair missing files first.');
  const files=await inventory(cache,id);
  if(!completeInventory(id,files.map(f=>f.path)))throw Error('Required cached model assets are missing.');
  const value={schema:2,artifact:NAKSUArtifact(NAKSUModels[id]),runtime:NAKSURuntimeVersion,files,verifiedAt:new Date().toISOString(),legacy};
  await cache.put(markerKey(base,id),new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}}));return value;
 }
 async function inspect(base,id,keys,opts={}){
  keys??=await caches.keys();const key=await getKey(base,id,keys),legacy=key===NAKSULegacyCache(base,id),artifact=NAKSUArtifact(NAKSUModels[id]);
  const result={id,key,artifact,runtime:NAKSURuntimeVersion,status:'missing',legacy,retained:keys.filter(k=>k.startsWith('naksu-model:'+encodeURIComponent(base)+':'+id+':')||k.startsWith('naksu-model:'+encodeURIComponent(base)+':artifact-v2:'+id+':')).filter(k=>k!==key).length};
  if(!keys.includes(key))return result;
  const cache=await caches.open(key),j=await journal(cache,base,id);result.journal=j.valid?j.value:null;
  if(j.exists&&!j.valid)return {...result,status:'repair',reason:'Manifest incompatible or damaged'};
  const missing=j.valid?await C().missing(cache,j.value):null;
  if(missing?.length)return {...result,status:'repair',missing:missing.length,reason:'Some model files are missing',missingPaths:missing.map(f=>f.path)};
  const marker=await parse(cache,markerKey(base,id));
  if(marker.value?.schema===2&&marker.value.artifact===artifact&&marker.value.runtime===NAKSURuntimeVersion&&await checkInventory(cache,id,marker.value.files))return {...result,status:'ready',verifiedAt:marker.value.verifiedAt};
  // Preserve v0.6 readiness only with the exact reviewed artifact and runtime,
  // a valid complete manifest and a correctly parsed old worker marker.
  if(legacy&&!policy(id)&&NAKSURuntimeVersion==='4.3.2'&&j.valid&&!marker.exists){
   const old=await parse(cache,NAKSUModelMarker(base,'4.3.2'));
   if(old.value?.model===id&&old.value.revision===NAKSUModels[id].revision&&typeof old.value.installedAt==='string'){
    try{const v=opts.migrate===false?{verifiedAt:old.value.installedAt}:await markVerified(cache,base,id,{legacy:true});return {...result,status:'ready',verifiedAt:v.verifiedAt}}catch{}
   }
  }
  // A no-journal legacy package is not blindly trusted. Verify it locally first.
  const files=await inventory(cache,id);
  if(completeInventory(id,files.map(f=>f.path)))return {...result,status:'verify',reason:'Cached files available; verify with the current runtime'};
  const paths=files.map(f=>f.path),missingPaths=required(id).filter(p=>!paths.includes(p));
  return {...result,status:files.length||marker.exists?'repair':'missing',reason:'Required model files missing',missingPaths};
 }
 // Derived metadata only; an unavailable IDB or interrupted transaction cannot hide weights.
 let dbPromise;
 async function db(){
  if(typeof indexedDB==='undefined')return null;
  if(!dbPromise)dbPromise=new Promise(resolve=>{try{const r=indexedDB.open('naksu_model_registry',1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('artifacts'))r.result.createObjectStore('artifacts',{keyPath:'key'})};r.onsuccess=()=>resolve(r.result);r.onerror=r.onblocked=()=>resolve(null)}catch{resolve(null)}});return dbPromise;
 }
 async function record(rows,base){
  try{const d=await db();if(!d)return;await new Promise((resolve,reject)=>{const t=d.transaction('artifacts','readwrite'),s=t.objectStore('artifacts');for(const row of rows){const {journal,...meta}=row;s.put({...meta,scope:base,updatedAt:Date.now()})}t.oncomplete=resolve;t.onerror=t.onabort=reject})}catch{}
 }
 async function forget(base,id){
  try{const d=await db();if(!d)return;await new Promise((resolve,reject)=>{const t=d.transaction('artifacts','readwrite'),s=t.objectStore('artifacts'),r=s.openCursor();r.onsuccess=()=>{const c=r.result;if(c){if(c.value.scope===base&&(!id||c.value.id===id))c.delete();c.continue()}};t.oncomplete=resolve;t.onerror=t.onabort=reject})}catch{}
 }
 async function persistence(request=false){try{const granted=request?await navigator.storage?.persist?.():undefined;const p=await navigator.storage?.persisted?.()??granted;return p===true?'persistent':p===false?'best-effort':'unknown'}catch{return 'unknown'}}
 return Object.freeze({getKey,open,inspect,markVerified,markerKey,journal,inventory,record,forget,persistence,urlPath});
})();
