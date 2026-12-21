'use strict';
// Shared by page and service worker. Only pinned public weights from the reviewed catalog.
globalThis.NAKSUDownloadCore=(()=>{
 const rootFiles=new Set(['config.json','generation_config.json','tokenizer.json','tokenizer_config.json','special_tokens_map.json','added_tokens.json','processor_config.json','preprocessor_config.json','image_processor_config.json','video_preprocessor_config.json','chat_template.json','chat_template.jinja','vocab.json','vocab.txt','merges.txt','tokenizer.model','spiece.model','sentencepiece.bpe.model']);
 const validId=id=>Object.hasOwn(NAKSUModels,id);
 const graphs=id=>{let dtype=NAKSUModels[id].dtype;return typeof dtype==='string'?['model_'+dtype]:Object.entries(dtype).map(([graph,precision])=>graph+'_'+precision)};
 // Each reviewed pinned graph has a separate external-weight file (verified against
 // the exact Hugging Face revisions). A graph alone is never a complete package.
 const requiredPaths=id=>['config.json','tokenizer.json','tokenizer_config.json',...graphs(id).flatMap(g=>['onnx/'+g+'.onnx','onnx/'+g+'.onnx_data'])];
 const allowedPath=(id,path)=>validId(id)&&typeof path==='string'&&(rootFiles.has(path)||graphs(id).some(g=>path==='onnx/'+g+'.onnx'||new RegExp('^onnx/'+g+'\\.onnx_data(?:_[0-9]+)?$').test(path)));
 const url=(id,path)=>{if(!allowedPath(id,path))throw Error('Unapproved model file');const s=NAKSUModels[id];return 'https://huggingface.co/'+s.repo+'/resolve/'+s.revision+'/'+path};
 const journalKey=(base,id)=>new URL('local-models.js?download='+id+'&revision='+NAKSUModels[id].revision,base).href;
 const fetchPrefix='naksu-model-v1:';
 const fetchId=id=>fetchPrefix+id+':'+NAKSUModels[id].revision;
 const idFromFetch=key=>Object.keys(NAKSUModels).find(id=>fetchId(id)===key)||null;
 function manifest(id,tree){
  if(!validId(id)||!Array.isArray(tree))throw Error('Model catalog response invalid.');
  const files=tree.filter(x=>x?.type==='file'&&allowedPath(id,x.path)).map(x=>({path:x.path,size:x.size,url:url(id,x.path)}));
  const paths=new Set(files.map(f=>f.path));
  if(files.length>100||paths.size!==files.length||files.some(f=>!Number.isSafeInteger(f.size)||f.size<=0||f.size>3e9))throw Error('Model file manifest invalid.');
  for(const p of requiredPaths(id))if(!paths.has(p))throw Error('Missing required model file: '+p);
  if(NAKSUModels[id].vision&&!['preprocessor_config.json','processor_config.json','image_processor_config.json'].some(p=>paths.has(p)))throw Error('Missing vision processor configuration.');
  const total=files.reduce((a,f)=>a+f.size,0);if(total<100000000||total>8e9)throw Error('Unexpected model package size.');
  return {id,revision:NAKSUModels[id].revision,files,total};
 }
 function validJournal(id,j){
  if(!j||j.id!==id||j.revision!==NAKSUModels[id].revision||!Array.isArray(j.files)||!['queued','background','foreground','saving','paused','files_ready'].includes(j.status))return false;
  if(j.status==='queued'&&(!['background','foreground'].includes(j.queueMode)||!Number.isFinite(j.queuedAt)))return false;
  try{const check=manifest(id,j.files.map(f=>({type:'file',path:f.path,size:f.size})));return check.total===j.total&&j.files.every(f=>f.url===url(id,f.path))}catch{return false}
 }
 async function read(cache,base,id){try{let r=await cache.match(journalKey(base,id)),j=await r?.json();return validJournal(id,j)?j:null}catch{return null}}
 async function write(cache,base,j){if(!validJournal(j.id,j))throw Error('Invalid download journal');await cache.put(journalKey(base,j.id),new Response(JSON.stringify({...j,updatedAt:Date.now()}),{headers:{'Content-Type':'application/json'}}))}
 async function missing(cache,j){const result=[];for(const f of j.files){const saved=await cache.match(f.url);if(!saved||!saved.ok||saved.headers.get('X-NAKSU-Bytes')!==String(f.size)){// Existing verified legacy cache remains valid via its own installation marker; no blind reuse of new partials.
   result.push(f);
  }
  try{saved?.body?.cancel().catch(()=>{})}catch{}}
 return result}
 // Stream to Cache Storage without creating a multi-GB JS Blob. A truncated/oversized stream rejects the put.
 async function saveFile(cache,file,response,onProgress=()=>{}){
  if(!response?.ok||response.status!==200||!response.body)throw Error('Download response unavailable: '+file.path);
  let bytes=0;const stream=response.body.pipeThrough(new TransformStream({transform(chunk,controller){bytes+=chunk.byteLength;if(bytes>file.size)throw Error('File larger than manifest: '+file.path);onProgress(bytes);controller.enqueue(chunk)},flush(){if(bytes!==file.size)throw Error('Incomplete file: '+file.path)}}));
  const headers=new Headers();headers.set('Content-Type',response.headers.get('Content-Type')||'application/octet-stream');headers.set('Content-Length',String(file.size));headers.set('X-NAKSU-Bytes',String(file.size));
  await cache.put(file.url,new Response(stream,{status:200,headers}));
 }
 async function journals(base){
  const keys=await caches.keys(),result=[];
  for(const id of Object.keys(NAKSUModels)){const key=await NAKSUModelVault.getKey(base,id,keys);if(keys.includes(key)){const cache=await caches.open(key),j=await read(cache,base,id);if(j)result.push(j)}}
  return result;
 }
 const order=(a,b)=>(a.queuedAt||0)-(b.queuedAt||0)||a.id.localeCompare(b.id);
 const queued=rows=>rows.filter(j=>j.status==='queued').sort(order);
 // Same lock name in page and SW; the lock is held during foreground transfers.
 async function lock(base,fn){if(typeof navigator!=='undefined'&&navigator.locks?.request)return navigator.locks.request('naksu-download-queue:'+base,{ifAvailable:true},l=>l?fn():null);return fn()}
 async function activeBackground(reg){
  if(!reg?.backgroundFetch||typeof reg.backgroundFetch.get!=='function')return false;
  for(const id of Object.keys(NAKSUModels)){const r=await reg.backgroundFetch.get(fetchId(id)).catch(()=>null);if(r&&!r.result)return true}
  return false;
 }
 async function reserve(bytes,mode){
  const e=await navigator.storage?.estimate?.(),required=bytes*(mode==='background'?2:1)+100000000;
  if(Number.isFinite(e?.quota)&&Number.isFinite(e?.usage)&&e.quota-e.usage<required)throw Error('Not enough browser storage. Free space or use in-app mode.');
 }
 // Requires caller to hold queue lock; does not advance past a foreground head.
 async function dispatchBackground(base,reg){
  if(!reg?.backgroundFetch||typeof reg.backgroundFetch.fetch!=='function'||typeof navigator!=='undefined'&&navigator.onLine===false)return null;
  const rows=await journals(base);
  if(await activeBackground(reg)||rows.some(j=>j.status==='background'&&Date.now()-(j.updatedAt||0)<15000||j.status==='saving'&&Date.now()-(j.updatedAt||0)<300000||j.status==='foreground'&&Date.now()-(j.updatedAt||0)<20000))return null;
  const j=queued(rows)[0];if(!j||j.queueMode!=='background')return null;
  const cache=await NAKSUModelVault.open(base,j.id);
  try{
   const remaining=await missing(cache,j);if(!remaining.length){await write(cache,base,{...j,status:'files_ready',error:''});return {id:j.id,mode:'cached'}}
   const bytes=remaining.reduce((n,f)=>n+f.size,0);await reserve(bytes,'background');
   const latest=await read(cache,base,j.id);if(latest?.status!=='queued'||latest.queuedAt!==j.queuedAt)return null;
   await write(cache,base,{...j,status:'background',error:''});
   const r=await reg.backgroundFetch.fetch(fetchId(j.id),remaining.map(f=>new Request(f.url,{mode:'cors',credentials:'omit'})),{title:'NAKSU · '+NAKSUModels[j.id].name,icons:[{src:new URL('assets/icon-192.png',base).href,sizes:'192x192',type:'image/png'}],downloadTotal:Math.ceil(bytes*1.03)+1048576});
   return {id:j.id,mode:'background',registration:r};
  }catch(e){await write(cache,base,{...j,status:'paused',error:String(e?.message||e).slice(0,180)});return {id:j.id,mode:'paused'}}
 }
 // Skip completed/failed-to-start jobs while retaining their paused status; start at most one.
 async function advanceBackground(base,reg){
  for(let i=0;i<Object.keys(NAKSUModels).length;i++){const result=await dispatchBackground(base,reg);if(!result||result.mode==='background')return result}
  return null;
 }
 return Object.freeze({validId,graphs,requiredPaths,allowedPath,url,manifest,validJournal,journalKey,fetchId,idFromFetch,read,write,missing,saveFile,journals,queued,lock,activeBackground,reserve,dispatchBackground,advanceBackground});
})();
