'use strict';
// Browser-owned Background Fetch when supported. Foreground fallback checkpoints each completed file.
const NAKSUDownloads=(()=>{
 const base=new URL('./',document.baseURI||'https://naksu.invalid/').href,C=NAKSUDownloadCore;
 let registration=null,protocolWorker=null,protocolOK=false,states={},running=null,starting=false,pumping=false,listener=()=>{},refreshTask=null,refreshAgain=false,started=false;
 const emit=()=>listener();
 const support=()=>protocolOK&&!!registration?.backgroundFetch&&typeof registration.backgroundFetch.fetch==='function'&&typeof registration.backgroundFetch.get==='function';
 async function getRegistration(){
  try{registration=await navigator.serviceWorker?.getRegistration(base)||null}catch{registration=null}
  const worker=registration?.active;
  if(worker!==protocolWorker||!protocolOK&&worker){
   protocolWorker=worker;protocolOK=false;
   if(worker&&registration.backgroundFetch&&typeof MessageChannel!=='undefined'){
    protocolOK=await new Promise(resolve=>{const channel=new MessageChannel(),timer=setTimeout(()=>done(false),1000);function done(ok){clearTimeout(timer);channel.port1.close();resolve(ok)}channel.port1.onmessage=e=>done(e.data?.protocol===1);try{worker.postMessage({type:'NAKSU_DOWNLOAD_CAPS'},[channel.port2])}catch{done(false)}});
   }
  }
  return registration
 }
 async function cacheFor(id){return NAKSUModelVault.open(base,id)}
 const activeStatus=s=>['queued','background','foreground','saving'].includes(s?.status);
 function isActive(id){return !!(running&&(!id||running.id===id)||starting||Object.entries(states).some(([key,s])=>(!id||key===id)&&activeStatus(s)))}
 async function scan(){
  if(typeof caches==='undefined')return;
   const prevSupport=support();await getRegistration();const keys=await caches.keys();let next={};
   for(const id of Object.keys(NAKSUModels)){
    if(!keys.includes(await NAKSUModelVault.getKey(base,id,keys)))continue;
    let cache=await cacheFor(id),j=await C.read(cache,base,id);if(!j)continue;
    const remaining=await C.missing(cache,j),persisted=j.total-remaining.reduce((a,f)=>a+f.size,0);
    let status=j.status,loaded=persisted,error=j.error||'';
    const reg=support()?await registration.backgroundFetch.get(C.fetchId(id)).catch(()=>null):null;
    if(reg&&(!reg.result||['background','saving'].includes(j.status))){status=reg.result?'saving':'background';loaded=Math.min(j.total,persisted+reg.downloaded)}
    else if(running?.id===id){status='foreground';loaded=Math.min(j.total,persisted+running.fileLoaded)}
    else if(status==='foreground'&&Date.now()-(j.updatedAt||0)<20000){}
    else if(!remaining.length){status='files_ready';loaded=j.total}
    else if(['background','foreground','saving','files_ready'].includes(status)){
     // Browser may be copying its completed result to Cache Storage; wait briefly rather than race it.
     if((status==='saving'&&Date.now()-(j.updatedAt||0)<300000)||(status==='background'&&Date.now()-(j.updatedAt||0)<15000)){status='saving'}
     else {status='paused';error=error||'Interrupted. Resume from completed files.'}
    }
    next[id]={id,status,loaded,persisted,total:j.total,done:j.files.length-remaining.length,files:j.files.length,error,queuedAt:j.queuedAt||0,queueMode:j.queueMode||'background'};
   }
   const changed=JSON.stringify(states)!==JSON.stringify(next)||prevSupport!==support();states=next;if(changed)emit();
 }
 function refresh(){
  if(refreshTask){refreshAgain=true;return refreshTask}
  refreshTask=(async()=>{do{refreshAgain=false;await scan()}while(refreshAgain)})().finally(()=>{refreshTask=null});return refreshTask
 }
 // Enqueue immediately after metadata is loaded. Multiple model selections are allowed.
 async function start(id,mode='background',{repair=false}={}){
  if(!C.validId(id)||!['background','foreground'].includes(mode))throw Error('Unknown model or download mode.');
  if(!navigator.onLine)throw Error('Connect to Wi-Fi to start or resume.');
  if(starting)throw Error('Adding a model to queue. Try again shortly.');starting=true;emit();
  try{
   await getRegistration();if(mode==='background'&&!support())throw Error('Background download unavailable. Use Download in app or update Chrome PWA.');
   const cache=await cacheFor(id);
   let j=await C.read(cache,base,id);
   if(j&&(j.status==='queued'||['background','foreground','saving'].includes(j.status)&&activeStatus(states[id])))return {mode:'queued'};
   if(!j||repair){
    const spec=NAKSUModels[id],response=await fetch('https://huggingface.co/api/models/'+spec.repo+'/tree/'+spec.revision+'?recursive=true&expand=false',{credentials:'omit',cache:'no-store'});
    if(!response.ok)throw Error('Model manifest unavailable (HTTP '+response.status+').');
    j={...C.manifest(id,await response.json()),status:'paused'};
   }
   if(repair){
    // Recover missing entries from the exact same pinned artifact's alternate
    // legacy/canonical cache; also re-tag existing untracked bytes by validating
    // their actual streamed length. No model data is deleted or sent elsewhere.
    const keys=await caches.keys(),selected=await NAKSUModelVault.getKey(base,id,keys);
    const alternatives=[NAKSUModelCache(base,id),NAKSULegacyCache(base,id)].filter(k=>k&&k!==selected&&keys.includes(k));
    for(const f of await C.missing(cache,j)){
     for(const candidate of [cache,...await Promise.all(alternatives.map(k=>caches.open(k)))]){
      const hit=await candidate.match(f.url);
      if(!hit?.ok)continue;
      try{await C.saveFile(cache,f,hit);break}catch(e){/* Preserve existing bytes; only missing entries are fetched. */}
     }
    }
   }
   const remaining=await C.missing(cache,j);
   if(!remaining.length){await C.write(cache,base,{...j,status:'files_ready',error:''});return {mode:'cached'}}
   await C.write(cache,base,{...j,status:'queued',queueMode:mode,queuedAt:Date.now(),error:''});
   await NAKSUModelVault.persistence(true);
   // Do not block the UI while the queue executes.
   return {mode:'queued'};
  }finally{starting=false;await refresh().catch(()=>{});emit();pump().catch(()=>{})}
 }
 async function foreground(j,cache){
  const id=j.id,controller=new AbortController();running={id,controller,fileLoaded:0};
  let tick,heartbeat=Promise.resolve();
  try{
   const remaining=await C.missing(cache,j);
   await C.reserve(remaining.reduce((n,f)=>n+f.size,0),'foreground');
   j={...j,status:'foreground',error:''};await C.write(cache,base,j);await refresh();
   // A heartbeat prevents another tab from treating a long file as abandoned.
   tick=setInterval(()=>{heartbeat=heartbeat.then(()=>C.write(cache,base,j)).catch(()=>{})},10000);
   for(const file of remaining){
    if(controller.signal.aborted)throw new DOMException('Paused','AbortError');
    running.fileLoaded=0;const response=await fetch(file.url,{credentials:'omit',signal:controller.signal});
    await C.saveFile(cache,file,response,n=>{if(running?.id===id)running.fileLoaded=n});
    running.fileLoaded=0;await refresh();
   }
   clearInterval(tick);await heartbeat;await C.write(cache,base,{...j,status:'files_ready',error:''});
  }catch(e){clearInterval(tick);await heartbeat;await C.write(cache,base,{...j,status:'paused',error:String(e?.message||e).slice(0,180)}).catch(()=>{})}
  finally{clearInterval(tick);running=null;await refresh().catch(()=>{});emit()}
 }
 async function pump(){
  if(pumping||starting||running||!navigator.onLine||document.visibilityState==='hidden')return;
  pumping=true;
  try{
   await getRegistration();
   await C.lock(base,async()=>{
    const rows=await C.journals(base);
    if(await C.activeBackground(registration)||rows.some(j=>j.status==='saving'&&Date.now()-(j.updatedAt||0)<300000||j.status==='background'&&Date.now()-(j.updatedAt||0)<15000||j.status==='foreground'&&Date.now()-(j.updatedAt||0)<20000))return;
    const j=C.queued(rows)[0];if(!j)return;
    if(j.queueMode==='background'){
     if(!support())return;
     const result=await C.advanceBackground(base,registration);result?.registration?.addEventListener?.('progress',()=>refresh().catch(()=>{}));
    }else await foreground(j,await cacheFor(j.id));
   });
  }finally{pumping=false;await refresh().catch(()=>{})}
 }
 async function pause(id){
  if(!C.validId(id))return;
  if(running?.id===id){running.controller.abort();return}
  await getRegistration();
  const reg=support()?await registration.backgroundFetch.get(C.fetchId(id)):null;
  if(reg&&!reg.result){await reg.abort();await refresh();return}
  const cache=await cacheFor(id),j=await C.read(cache,base,id);
  if(j?.status==='queued'){await C.write(cache,base,{...j,status:'paused',error:'Removed from queue.'});const started=support()?await registration.backgroundFetch.get(C.fetchId(id)):null;if(started&&!started.result)await started.abort();await refresh();pump().catch(()=>{})}
 }
 async function remove(id){await refresh();if(isActive(id))throw Error('Pause the download and wait for files to be saved before deleting.')}
 async function beforeReset(){await refresh();if(isActive())throw Error('Pause active model downloads before resetting.')}
 function startMonitoring(){
  if(started)return;started=true;
  navigator.serviceWorker?.addEventListener?.('controllerchange',()=>refresh().then(pump).catch(()=>{}));
  navigator.serviceWorker?.addEventListener?.('message',e=>{if(e.data?.type==='NAKSU_DOWNLOAD_CHANGED')refresh().then(pump).catch(()=>{})});
  window.addEventListener?.('online',()=>refresh().then(pump).catch(()=>{}));
  document.addEventListener?.('visibilitychange',()=>{if(document.visibilityState==='visible')refresh().then(pump).catch(()=>{})});
  setInterval(()=>{if(document.visibilityState==='visible')refresh().then(pump).catch(()=>{})},2500);
  refresh().then(pump).catch(()=>{});
 }
 return {support,isActive,refresh,start,pause,pump,remove,beforeReset,startMonitoring,onChange:fn=>listener=fn,get state(){return states},get starting(){return starting},get foreground(){return !!running}};
})();
