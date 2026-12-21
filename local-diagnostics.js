'use strict';
// Device acceptance test. Uses stock fixture images, never athlete data, selection or cloud AI.
const NAKSUDiagnostics=(()=>{
 const base=new URL('./',document.baseURI).href;
 const key='naksu-diagnostics:'+base;
 let reports={},running=false,controller=null,stage='',runtimeStatus=null,runtimeSmoke=null;
 try{reports=JSON.parse(localStorage.getItem(key)||'{}')}catch{}
 const refresh=()=>{if(typeof page!=='undefined'&&page==='models')render()};
 async function checkRuntime(){runtimeStatus=await NAKSURuntimeAssets.status(base);refresh();return runtimeStatus}
 async function prepareRuntime(){if(running||localAI.job)throw Error('Local AI is busy');running=true;controller=new AbortController();try{await NAKSURuntimeAssets.ensure(base,{allowNetwork:navigator.onLine!==false,signal:controller.signal,progress:f=>{stage='Runtime: '+f;refresh()}});await checkRuntime()}finally{running=false;controller=null;stage='';refresh()}}
 async function smoke(){
  if(running||localAI.job)throw Error('Local AI is busy');running=true;controller=new AbortController();runtimeSmoke=null;
  let worker,timer,abort;stage='Import cached runtime / compile WASM';refresh();
  try{
   const value=await new Promise((resolve,reject)=>{
    worker=new Worker(new URL('local-ai-worker.js?v='+NAKSU_RELEASE.version,base),{type:'module'});
    abort=()=>reject(new DOMException('Cancelled','AbortError'));controller.signal.addEventListener('abort',abort,{once:true});timer=setTimeout(()=>reject(Error('Runtime smoke test timed out')),120000);
    worker.onmessage=({data:m})=>{if(m.id!==1)return;if(m.type==='result')resolve(m.value);if(m.type==='error')reject(Error(m.message))};
    worker.onerror=e=>reject(Error(e.message||'Runtime worker failed'));
    worker.postMessage({id:1,action:'runtime-check'});
   });
   runtimeSmoke={status:'PASS',app:NAKSU_RELEASE.version,network:navigator.onLine?'online (cache-only)':'offline',...value};
  }catch(e){runtimeSmoke={status:controller.signal.aborted?'CANCELLED':'FAIL',app:NAKSU_RELEASE.version,detail:String(e.message).slice(0,200)}}
  finally{clearTimeout(timer);controller.signal.removeEventListener('abort',abort);worker?.terminate();controller=null;running=false;stage='';refresh()}
 }
 const imageData=async()=>{let r=await fetch(new URL('assets/diagnostic-banana.jpg',base));if(!r.ok)throw Error('Food photo fixture unavailable');let img=await createImageBitmap(await r.blob());const c=document.createElement('canvas'),scale=Math.min(1,768/Math.max(img.width,img.height));c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();return c.toDataURL('image/jpeg',.86)};
 function workoutImage(){
  const c=document.createElement('canvas');c.width=640;c.height=400;const ctx=c.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,640,400);ctx.fillStyle='#101722';ctx.font='bold 38px sans-serif';ctx.fillText('WORKOUT COMPLETED',30,52);ctx.font='bold 36px sans-serif';ctx.fillText('Treadmill run',30,115);ctx.font='36px sans-serif';ctx.fillText('Duration: 30 min',30,195);ctx.fillText('Distance: 4.2 km',30,275);return c.toDataURL('image/jpeg',.92)
 }
 async function saveFixture(modelId,type,record){
  const d=await new Promise((resolve,reject)=>{const r=indexedDB.open('naksu_diagnostic_db',1);r.onupgradeneeded=()=>r.result.createObjectStore('fixtures');r.onsuccess=()=>resolve(r.result);r.onerror=r.onblocked=()=>reject(Error('Diagnostic IndexedDB unavailable'))});
  const k=base+'|'+modelId+'|'+type;
  try{
   await new Promise((resolve,reject)=>{const t=d.transaction('fixtures','readwrite');t.objectStore('fixtures').put(record,k);t.oncomplete=resolve;t.onerror=t.onabort=()=>reject(Error('Fixture save failed'))});
   const got=await new Promise((resolve,reject)=>{const r=d.transaction('fixtures').objectStore('fixtures').get(k);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('Fixture read failed'))});
   if(JSON.stringify(got)!==JSON.stringify(record))throw Error('IndexedDB round-trip mismatch');
  }finally{d.close()}
 }
 async function run(ids){
  if(running||localAI.job)throw Error('Local AI is busy');running=true;controller=new AbortController();
  const offline=navigator.onLine===false,now=new Date().toISOString();
  try{
   const gpu=await localAI.checkGpu();await localAI.refresh();
   for(const id of ids){
    if(controller.signal.aborted)break;
    const spec=NAKSUModels[id],report={version:NAKSU_RELEASE.version,revision:spec.revision,network:offline?'offline (browser reported)':'online',at:now,cases:[]};
    reports[id]=report;localAI.release();
    if(gpu!=='ready'){report.cases.push({type:'readiness',status:'SKIP',detail:'WebGPU adapter / shader-f16 unavailable'});continue}
    if(!localAI.ready(id)){
     if(localAI.vault[id]?.status!=='verify'||NAKSUDownloads.isActive(id)){
      const vault=localAI.vault[id],needsRepair=vault?.status==='repair'&&!NAKSUDownloads.isActive(id);
      report.cases.push({type:'readiness',status:needsRepair?'FAIL':'SKIP',detail:needsRepair?('Cached package needs repair: '+(vault.missingPaths?.join(', ')||vault.reason||'missing files')).slice(0,300):NAKSUDownloads.isActive(id)?'Download still active':'Model files not available'});continue;
     }
     stage=spec.name+' · verify';refresh();
     const start=performance.now();
     try{
      await localAI.prepare(id,{signal:controller.signal});await localAI.refresh();
      if(!localAI.ready(id))throw Error('Verification marker not found after self-test');
      report.cases.push({type:'verification',status:'PASS',detail:'Cached model loaded, generated correct synthetic answer and activated',seconds:Math.round((performance.now()-start)/1000)});
     }catch(e){report.cases.push({type:'verification',status:controller.signal.aborted?'CANCELLED':'FAIL',detail:String(e.message||e).slice(0,240),seconds:Math.round((performance.now()-start)/1000)});refresh();continue}
    }
    for(const type of ['food','workout']){
     if(controller.signal.aborted)break;
     const start=performance.now();stage=spec.name+' · '+type;refresh();
     const result={type,input:spec.vision?'image':'text',status:'FAIL'};
     try{
      const image=spec.vision?(type==='food'?await imageData():workoutImage()):null;
      const note=type==='food'?(spec.vision?'Edible portion 100 g, raw, no added oil or sauce.':'Raw banana, 100 g, no oil or sauce.'):(spec.vision?'':'Treadmill run, 30 min, 4.2 km.');
      const raw=await localAI.inferModel(id,StrictExtraction.prompt(type,note,!!image),image,controller.signal,1200);
      const normalized=normalizePhotoResult(parseLocalJSON(raw),type,note,spec.name,{image:!!image,readableEvidence:!!image&&type==='workout'});
      if(!normalized.ready)throw Error(normalized.reason);
      const rec=normalized.record;
      if(type==='food'){
       const expected=NutritionKB.calculate('173944',100);
       if(rec.items?.length!==1||rec.items[0].foodId!=='173944'||rec.items[0].weightG!==100||!['kcal','p','c','f'].every(k=>rec[k]===expected[k]))throw Error('Food identity, portion or deterministic nutrition did not match the fixture');
      }else if(rec.minutes!==30||rec.distanceKm!==4.2||rec.kcal!==null||rec.rpe!==null||rec.loadKg!==null||rec.sets!==null||rec.reps!==null)throw Error('Workout metrics were missing, incorrect or invented');
      await saveFixture(id,type,rec);
      if(offline&&navigator.onLine!==false)throw Error('Network came online during offline test');
      result.status='PASS';result.detail=type==='food'?'Banana · 100 g · '+rec.kcal+' kcal · Strict JSON + KB + IndexedDB':'30 min · 4.2 km · no invented metrics · Strict JSON + IndexedDB';
     }catch(e){result.detail=String(e.message||e).slice(0,200);if(controller.signal.aborted)result.status='CANCELLED'}
     result.seconds=Math.round((performance.now()-start)/1000);report.cases.push(result);refresh();
    }
    // Real chat schema/processor  acceptance on the selected model, with synthetic context only.
    for(const type of [...(spec.text?['chat-text']:[]),...(spec.vision?['chat-vision']:[])]){
     if(controller.signal.aborted)break;
     const start=performance.now(),imageMode=type==='chat-vision',result={type,input:imageMode?'image':'text',status:'FAIL'};
     stage=spec.name+' · '+type;refresh();
     try{
      const image=imageMode?await imageData():null;
      const prompt=NAKSUChatContext.envelope({type:imageMode?'image':'conversation',input:imageMode?'Describe the visible object.':'What about it?',recent:imageMode?[]:[{role:'user',text:'I want help with workout planning.'},{role:'coach',text:'Let us talk about training.'}],language:'en',budget:imageMode?4096:2048});
      const raw=parseLocalJSON(await localAI.inferModel(id,prompt,image,controller.signal,320));
      if(!NAKSUChatContext.validReply(raw,imageMode?'image':'conversation')||SafetyEngine.classify(raw.reply||raw.description))throw Error('Chat response schema or safety validation failed');
      if(imageMode&&(raw.kind!=='food'||!/banana/i.test(raw.description)))throw Error('Vision chat fixture did not identify the banana');
      if(!imageMode&&raw.intent!=='training')throw Error('Text chat did not use previous synthetic turn');
      await saveFixture(id,type,raw);if(offline&&navigator.onLine!==false)throw Error('Network returned during offline test');
      result.status='PASS';result.detail=imageMode?'Image chat schema · banana identified':'Multi-turn context · training intent · safe acknowledgement';
     }catch(e){result.detail=String(e.message||e).slice(0,200);if(controller.signal.aborted)result.status='CANCELLED'}
     result.seconds=Math.round((performance.now()-start)/1000);report.cases.push(result);refresh();
    }
    localAI.release();
   }
  }finally{try{localStorage.setItem(key,JSON.stringify(reports))}catch{}running=false;controller=null;stage='';localAI.release();await checkRuntime().catch(()=>{});refresh()}
 }
 function cancel(){controller?.abort();if(controller)localAI.cancel()}
 function reportText(){return JSON.stringify({app:NAKSU_RELEASE.version,runtime:NAKSURuntimeVersion,runtimeStatus,runtimeSmoke,routing:localAI.prefs.routing,deviceProfile:localAI.deviceProfile(),lastRoute:localAI.lastRoute,verification:localAI.verification,packages:Object.fromEntries(Object.entries(localAI.vault).map(([id,v])=>[id,{status:v.status,reason:v.reason,missingPaths:v.missingPaths||[],legacy:v.legacy}])),reports},null,2)}
 return {checkRuntime,prepareRuntime,smoke,run,cancel,reportText,get runtimeSmoke(){return runtimeSmoke},get running(){return running},get stage(){return stage},get runtimeStatus(){return runtimeStatus},get reports(){return reports}};
})();
