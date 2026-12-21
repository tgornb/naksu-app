'use strict';
// Shared pinned runtime artifacts; independent of app releases and model weights.
globalThis.NAKSURuntimeAssets=(()=>{
 const root='https://cdn.jsdelivr.net/npm/@huggingface/transformers@'+NAKSURuntimeVersion;
 const ort='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/ort-wasm-simd-threaded.asyncify.';
 const files=Object.freeze([
  {url:root,size:587917,sha:'8b5a3171f8876bab2b1820a7d65eb87628e3d30bb5ea85b9dd398e76eb34decb',type:'text/javascript'},
  {url:ort+'mjs',size:53057,sha:'0966b6105cd936744498aa60df7a22cbd47af3374dbc64a9ab561c08a71e3611',type:'text/javascript'},
  {url:ort+'wasm',size:26861777,sha:'49871f5a4409519797e127440868a6d1923339d9185907f301a5b2a1d90af082',type:'application/wasm'}
 ].map(Object.freeze));
 const key=base=>'naksu-runtime:'+encodeURIComponent(base)+':'+NAKSURuntimeVersion;
 const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');
 async function status(base){
  const c=await caches.open(key(base)),found=await Promise.all(files.map(async f=>{const r=await c.match(f.url);const ok=r?.ok&&r.headers.get('X-NAKSU-SHA256')===f.sha;try{r?.body?.cancel().catch(()=>{})}catch{}return !!ok}));
  return {ready:found.every(Boolean),count:found.filter(Boolean).length,total:files.length};
 }
 async function ensure(base,{allowNetwork=false,progress=()=>{},signal}={}){
  const c=await caches.open(key(base));
  for(const f of files){
   signal?.throwIfAborted();progress(f.url.split('/').pop());
   let r=await c.match(f.url);
   if(r?.ok&&r.headers.get('X-NAKSU-SHA256')===f.sha){try{r.body?.cancel().catch(()=>{})}catch{}continue}
   if(!r?.ok){
    // Reuse exact previously cached runtime assets from older model caches if present.
    for(const id of Object.keys(NAKSUModels)){const k=await NAKSUModelVault.getKey(base,id);if(!(await caches.keys()).includes(k))continue;r=await (await caches.open(k)).match(f.url);if(r?.ok)break}
   }
   if(!r?.ok){if(!allowNetwork)throw Error('Offline runtime assets missing. Connect to Wi-Fi and prepare offline runtime in Model Manager.');r=await fetch(f.url,{cache:'reload',credentials:'omit',signal});}
   if(!r?.ok)throw Error('Runtime asset download failed: HTTP '+r?.status);
   let bytes=await r.arrayBuffer();
   if(bytes.byteLength!==f.size||await digest(bytes)!==f.sha){
    if(!allowNetwork)throw Error('Runtime integrity check failed. Prepare online in Model Manager.');
    const fresh=await fetch(f.url,{cache:'reload',credentials:'omit',signal});if(!fresh.ok)throw Error('Runtime repair failed');bytes=await fresh.arrayBuffer();
    if(bytes.byteLength!==f.size||await digest(bytes)!==f.sha)throw Error('Runtime integrity check failed: '+f.url.split('/').pop());
   }
   signal?.throwIfAborted();await c.put(f.url,new Response(bytes,{headers:{'Content-Type':f.type,'X-NAKSU-SHA256':f.sha,'Content-Length':String(f.size)}}));
  }
  return c;
 }
 async function load(base,opts){
  const c=await ensure(base,opts),buffers=await Promise.all(files.map(async f=>(await c.match(f.url)).arrayBuffer()));
  for(const [i,f] of files.entries())if(buffers[i].byteLength!==f.size||await digest(buffers[i])!==f.sha){await c.delete(f.url);throw Error('Runtime cache damaged. Prepare offline runtime again.')}
  const factory=URL.createObjectURL(new Blob([buffers[1]],{type:'text/javascript'}));
  const module=URL.createObjectURL(new Blob([buffers[0]],{type:'text/javascript'}));
  try{
   const runtime=await import(module),env=runtime.env;
   // Explicit binary + module: ORT cannot issue CDN fetches during offline initialization.
   Object.assign(env.backends.onnx.wasm,{wasmPaths:{mjs:factory,wasm:files[2].url},wasmBinary:new Uint8Array(buffers[2]),numThreads:1,proxy:false});
   env.useWasmCache=false;
   return runtime;
  }catch(e){URL.revokeObjectURL(factory);throw e}finally{URL.revokeObjectURL(module)}
 }
 async function smoke(base){
  const runtime=await load(base,{allowNetwork:false});
  const wasm=runtime.env.backends.onnx.wasm;
  const factory=await import(wasm.wasmPaths.mjs);
  if(typeof factory.default!=='function'||runtime.env.version!==NAKSURuntimeVersion)throw Error('Cached executable runtime version or factory is invalid.');
  await WebAssembly.compile(wasm.wasmBinary);
  return {version:runtime.env.version,wasmCompiled:true,modulesLoaded:true};
 }
 function configure(env,{base,spec,cache,cacheName,allowDownload=false}){
  const raw=r=>typeof r==='string'?r:r?.url||r?.href;
  function path(request){
   const u=raw(request);if(typeof u!=='string')return null;let p=NAKSUModelVault.urlPath(spec.id,u);if(p)return p;
   try{const parsed=new URL(u,base);if(parsed.origin!==new URL(base).origin)return null;
    for(const prefix of ['/models/'+spec.repo+'/',new URL(spec.repo+'/',base).pathname])if(parsed.pathname.startsWith(prefix)){
     p=parsed.pathname.slice(prefix.length);if(NAKSUDownloadCore.allowedPath(spec.id,p))return p;
    }
   }catch{}return null
  }
  Object.assign(env,{allowLocalModels:true,allowRemoteModels:allowDownload,cacheKey:cacheName,useBrowserCache:false,useCustomCache:true,useWasmCache:false,
   customCache:{
    match:async request=>{const p=path(request);return p?cache.match(NAKSUDownloadCore.url(spec.id,p)):undefined},
    put:async(request,response)=>{const p=path(request);if(!p)throw Error('Unapproved model cache path');
     const journal=await NAKSUDownloadCore.read(cache,base,spec.id),f=journal?.files.find(f=>f.path===p);
     if(f)await NAKSUDownloadCore.saveFile(cache,f,response);else await cache.put(NAKSUDownloadCore.url(spec.id,p),response);
    }
   },
   fetch:async(request,opts)=>{
    const url=raw(request);
    if(/^data:image\/jpeg;base64,/.test(url))return fetch(request,opts);
    // Transformers.js can request either a virtual local path or the fully pinned
    // Hub URL. Resolve both through the same canonical artifact cache.
    const p=path(request);
    if(p){const canonical=NAKSUDownloadCore.url(spec.id,p),hit=await cache.match(canonical);if(hit?.ok)return hit;if(allowDownload)return fetch(canonical,{...opts,credentials:'omit'});}
    // Transformers.js probes /models before determining the local-only cache miss.
    return new Response(null,{status:404});
   }
  });
 }
 return Object.freeze({files,key,status,ensure,load,smoke,configure});
})();
