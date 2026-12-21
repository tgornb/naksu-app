'use strict';
// Resource-aware scheduler. One worker/model in memory at a time; deterministic
// rules always own arithmetic, training, validation and persistence.
const localAI=(()=>{
 const base=typeof document!=='undefined'&&document.baseURI?new URL('./',document.baseURI).href:'https://naksu.invalid/';
 const prefKey='naksu-runtime:'+base,models=NAKSUModels;
 const defaults={vision:'lfm-vision',text:'lfm-text',mode:'rules',routing:'auto'};
 let routeJob=null,lastRoute=null,penalties={},deviceState='unchecked',prefs={...defaults},previous={},vault={},storagePersistence='unknown',installed=new Set(),worker=null,active=null,job=null,seq=0,idle=null,listener=()=>{};
 try{const saved=JSON.parse(localStorage.getItem(prefKey)||'{}');if(models[saved.vision]?.vision)prefs.vision=saved.vision;if(models[saved.text]?.text)prefs.text=saved.text;if(['local','rules'].includes(saved.mode))prefs.mode=saved.mode;if(['auto','manual'].includes(saved.routing))prefs.routing=saved.routing;for(const kind of ['vision','text'])if(models[saved.previous?.[kind]]?.[kind])previous[kind]=saved.previous[kind]}catch{}
 let verification={};
 const verifyKey='naksu-verification:'+base;
 try{verification=JSON.parse(localStorage.getItem(verifyKey)||'{}')||{}}catch{}
 function recordVerification(modelId,report){
  verification[modelId]={...report,app:NAKSU_RELEASE.version};
  try{localStorage.setItem(verifyKey,JSON.stringify(verification))}catch{}
 }
 const verifying=action=>action==='prepare'||action==='download';
 function failureReport(current,error){
  if(!verifying(current.action))return;
  const prev=verification[current.modelId];
  const report={...(prev||{}),modelId:current.modelId,status:error.name==='AbortError'?'CANCELLED':'FAIL',phase:prev?.phase||'load',code:error.name==='AbortError'?'CANCELLED':error.name==='TimeoutError'?'TIMEOUT':prev?.code||'WORKER_ERROR',detail:String(error.message||error).slice(0,240)};
  recordVerification(current.modelId,report);
 }
 const emit=()=>listener();
 const save=()=>{try{localStorage.setItem(prefKey,JSON.stringify({...prefs,previous}))}catch{}emit()};
 const capability=()=>typeof Worker!=='undefined'&&typeof caches!=='undefined'&&typeof navigator!=='undefined'&&!!navigator.gpu&&deviceState!=='unsupported';
 async function checkGpu(){try{const adapter=await navigator.gpu?.requestAdapter?.();deviceState=adapter?.features.has('shader-f16')?'ready':'unsupported'}catch{deviceState='unsupported'}emit();return deviceState}
 const ready=id=>installed.has(id);
 // Coarse, local-only hints (not a device benchmark). Unknown or memory-constrained
 // devices start with the smallest dual-purpose model. Never collect/send hints.
 function deviceProfile(){
  const n=typeof navigator==='undefined'?{}:navigator,memory=Number(n.deviceMemory)||null,ua=String(n.userAgent||'');
  const powerful=(memory===null||memory>4)&&(/SM-S928/i.test(ua)||(memory!==null&&memory>=12));
  return {tier:powerful?'balanced':'lite',memory,reason:powerful?'S24 Ultra hint or high reported memory':/SM-X71[06]/i.test(ua)?'Tab S9 hint':memory!==null&&memory<=4?'Limited reported memory':'Conservative default'};
 }
 function candidates(kind,{includeUnready=false,ignoreCooldown=false}={}){
  if(!['vision','text'].includes(kind))return [];
  const heavy=kind==='vision'?'lfm-vision':'lfm-text',profile=deviceProfile();
  let order=prefs.routing==='manual'?[prefs[kind],heavy,'qwen-lite']:profile.tier==='balanced'?[heavy,'qwen-lite']:['qwen-lite',heavy];
  order=[...new Set(order)].filter(id=>models[id]?.[kind]&&(includeUnready||ready(id)));
  if(!ignoreCooldown&&!includeUnready){const now=Date.now();order=order.filter(id=>(penalties[kind+':'+id]||0)<=now).concat(order.filter(id=>(penalties[kind+':'+id]||0)>now))}
  return order
 }
 const select=kind=>candidates(kind)[0]||candidates(kind,{includeUnready:true})[0];
 const using=kind=>prefs.mode==='local'&&candidates(kind).length>0;
 function setRouting(routing){if(!['auto','manual'].includes(routing)||routeJob||job)return false;prefs.routing=routing;penalties={};save();return true}
 const setMode=mode=>{if(['rules','local'].includes(mode)){prefs.mode=mode;if(mode==='rules'){if(routeJob||job)cancel();else unload()}save()}};
 function choose(kind,id){if(routeJob||job||!['vision','text'].includes(kind)||!models[id]?.[kind])return false;
  if(prefs[kind]!==id&&ready(prefs[kind])&&!ready(id))return false;
  if(prefs[kind]!==id&&ready(prefs[kind]))previous[kind]=prefs[kind];
  prefs[kind]=id;prefs.routing='manual';penalties={};save();return true
 }
 const canRollback=kind=>!!(previous[kind]&&previous[kind]!==prefs[kind]&&ready(previous[kind]));
 const rollback=kind=>canRollback(kind)&&choose(kind,previous[kind]);
 const preset=name=>{if(job||routeJob)return false;const ids=name==='lite'?['qwen-lite','qwen-lite']:['lfm-vision','lfm-text'];const ok1=choose('vision',ids[0]),ok2=choose('text',ids[1]);prefs.mode='local';save();return ok1&&ok2};
 async function refresh(){
  if(typeof caches==='undefined')return;
  if(deviceState==='unchecked'&&typeof navigator.gpu?.requestAdapter==='function')checkGpu().catch(()=>{});
  const keys=await caches.keys(),rows=await Promise.all(Object.keys(models).map(id=>NAKSUModelVault.inspect(base,id,keys).catch(()=>({id,status:'unknown'}))));
  vault=Object.fromEntries(rows.map(row=>[row.id,row]));installed=new Set(rows.filter(r=>r.status==='ready').map(r=>r.id));
  storagePersistence=await NAKSUModelVault.persistence();NAKSUModelVault.record(rows.filter(r=>r.key),base).catch(()=>{});emit();
 }
 async function retainStorage(){storagePersistence=await NAKSUModelVault.persistence(true);emit();return storagePersistence}
 function unload(){clearTimeout(idle);if(worker)worker.terminate();worker=null;active=null;emit()}
 function cancelWorker(reason='Local AI task cancelled'){
  if(!job){unload();return}
  const current=job;job=null;clearTimeout(current.timer);current.signal?.removeEventListener('abort',current.abort);const error=new DOMException(reason,'AbortError');failureReport(current,error);unload();current.reject(error);emit()
 }
 function cancel(reason='Local AI task cancelled'){
  if(routeJob&&!routeJob.controller.signal.aborted)routeJob.controller.abort();
  if(job)cancelWorker(reason);else unload()
 }
 function finish(error,value){
  if(!job)return;const current=job;job=null;clearTimeout(current.timer);current.signal?.removeEventListener('abort',current.abort);
  if(error){failureReport(current,error);unload();current.reject(error)}else{active=current.modelId;current.resolve(value);idle=setTimeout(()=>{if(!job)unload()},45000)}
  emit()
 }
 function request(action,modelId,opts={}){
  if(!models[modelId])return Promise.reject(Error('Unknown model'));
  if(!capability())return Promise.reject(Error('WebGPU / browser cache unavailable on this browser.'));
  if(job||routeJob&&opts.routeToken!==routeJob)return Promise.reject(Error('Local AI is busy. Wait or cancel the current task.'));
  if(opts.signal?.aborted)return Promise.reject(new DOMException('Cancelled','AbortError'));
  if(action==='infer'&&!ready(modelId))return Promise.reject(Error('Download this model in Model Manager first.'));
  clearTimeout(idle);
  if(worker&&active!==modelId)unload();
  return new Promise((resolve,reject)=>{
   try{
    worker??=new Worker(new URL('local-ai-worker.js?v='+NAKSU_RELEASE.version,base),{type:'module'});
    const currentWorker=worker,id=++seq,abort=()=>cancelWorker(),timeout=action==='download'?30*60*1000:action==='prepare'?10*60*1000:opts.timeoutMs??600000;
    job={id,action,modelId,resolve,reject,signal:opts.signal,abort,timer:setTimeout(()=>{if(job?.id===id){const e=Error('Local AI timed out');e.name='TimeoutError';finish(e)}},timeout),progress:{stage:'Starting',file:''},files:{}};
    if(verifying(action))recordVerification(modelId,{modelId,revision:models[modelId].revision,runtime:NAKSURuntimeVersion,status:'RUNNING',phase:'load',cases:[],at:new Date().toISOString()});
    worker.onmessage=({data:m})=>{
     if(worker!==currentWorker||!job||m.id!==job.id)return;
     if(m.type==='verification'&&verifying(job.action)&&m.report?.modelId===job.modelId){
      recordVerification(job.modelId,{...m.report,status:m.report.status==='PASS'?'PASS':m.report.code?'FAIL':'RUNNING'});emit();
     }else if(m.type==='progress'){
      job.progress={stage:m.stage,file:m.file,percent:m.percent};
      if(m.file&&Number.isFinite(m.loaded)&&Number.isFinite(m.total)&&m.total>0)job.files[m.file]={loaded:m.loaded,total:m.total};
      emit();
     }else if(m.type==='result'){
      if(verifying(job.action)){if(m.value?.verification)recordVerification(job.modelId,m.value.verification);installed.add(job.modelId);refresh().catch(()=>{})}
      finish(null,m.value);
     }else if(m.type==='error'){finish(Error(m.message||'Local inference error'))}
    };
    worker.onerror=e=>{if(worker===currentWorker&&job?.id===id)finish(Error(e.message||'Local worker failed.'))};
    opts.signal?.addEventListener('abort',abort,{once:true});
    worker.postMessage({id,action,modelId,prompt:opts.prompt,image:opts.image,maxTokens:opts.maxTokens});emit()
   }catch(e){if(job)finish(e);else reject(e)}
  });
 }
 async function download(id,mode='background'){if(!models[id])throw Error('Unknown model');if(ready(id)||vault[id]?.status==='verify')return {mode:'cached'};return NAKSUDownloads.start(id,mode)}
 async function prepare(id,{signal}={}){if(NAKSUDownloads.isActive(id))throw Error('Wait for download to finish.');return request('prepare',id,{signal})}
 // Explicit in-app repair for files which the runtime requires but a verified tree did not expose.
 async function repair(id){
  if(!navigator.onLine||NAKSUDownloads.isActive(id)||job||routeJob)throw Error('Connect to Wi-Fi and wait for active AI/download tasks.');
  return NAKSUDownloads.start(id,'foreground',{repair:true});
 }
 async function remove(id){if(!models[id])return;if(job||routeJob)throw Error('Cancel the active AI task first.');await NAKSUDownloads.remove(id);if(active===id)unload();for(const key of new Set([NAKSUModelCache(base,id),NAKSULegacyCache(base,id)].filter(Boolean)))await caches.delete(key);installed.delete(id);delete verification[id];try{localStorage.setItem(verifyKey,JSON.stringify(verification))}catch{}await NAKSUModelVault.forget(base,id);await refresh();await NAKSUDownloads.refresh();emit()}
 async function reset(){await NAKSUDownloads.beforeReset();cancel();if(typeof caches!=='undefined'){const prefix='naksu-model:'+encodeURIComponent(base)+':';await Promise.all((await caches.keys()).filter(k=>k.startsWith(prefix)).map(k=>caches.delete(k)))}installed.clear();verification={};try{localStorage.removeItem(verifyKey)}catch{}previous={};prefs={...defaults};penalties={};lastRoute=null;await NAKSUModelVault.forget(base);save();await refresh();await NAKSUDownloads.refresh()}
 // A route owns the scheduler across both attempts. Technical timeout is retryable;
 // user cancellation is terminal. Validation occurs before selecting a successful model.
 async function inferRouted(kind,prompt,image,signal,maxTokens=kind==='vision'?680:24,assess){
  if(job||routeJob)throw Error('Local AI is busy. Wait or cancel the current task.');
  if(!['vision','text'].includes(kind)||Boolean(image)!==(kind==='vision'))throw Error('Unsupported input type for this route.');
  if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
  const order=candidates(kind);
  if(!using(kind)||!order.length)throw Error('No verified local '+kind+' model. Use manual entry or the offline catalog.');
  if(!capability())throw Error('Local GPU is incompatible. Use manual entry or the offline catalog.');
  const controller=new AbortController(),abort=()=>controller.abort(),started=Date.now(),deadline=started+600000;
  signal?.addEventListener('abort',abort,{once:true});
  const route={kind,controller,order,modelId:order[0],attempts:[],started,stage:'Starting'};
  routeJob=route;emit();
  let lastError=null;
  try{
   for(const [index,id] of order.entries()){
    if(controller.signal.aborted)throw new DOMException('Cancelled','AbortError');
    const remaining=deadline-Date.now();if(remaining<=0)break;
    const timeoutMs=index===0&&order.length>1?Math.min(360000,remaining):remaining;
    route.modelId=id;route.stage=index?'Trying fallback':'Trying primary';const start=Date.now();emit();
    try{
     const raw=await request('infer',id,{prompt,image,signal:controller.signal,maxTokens,timeoutMs,routeToken:route});
     if(controller.signal.aborted)throw new DOMException('Cancelled','AbortError');
     let value=raw;
     if(assess){try{const result=assess(raw,models[id].name);if(!result?.accepted)throw Error('Strict output rejected');value=result.value}catch{const e=Error('Strict output rejected');e.name='ValidationError';throw e}}
     route.attempts.push({modelId:id,status:'pass',seconds:Math.round((Date.now()-start)/1000)});
     delete penalties[kind+':'+id];lastRoute={kind,status:'success',modelId:id,attempts:route.attempts.slice(),at:Date.now()};
     return {value,modelId:id,modelName:models[id].name,attempts:route.attempts.slice()};
    }catch(e){
     if(controller.signal.aborted||e.name==='AbortError')throw new DOMException('Cancelled','AbortError');
     lastError=e;const status=e.name==='TimeoutError'?'timeout':e.name==='ValidationError'?'invalid-output':'inference-error';
     route.attempts.push({modelId:id,status,seconds:Math.round((Date.now()-start)/1000)});
     penalties[kind+':'+id]=Date.now()+(status==='invalid-output'?60000:300000);
     unload();emit();
    }
   }
   lastRoute={kind,status:'failed',modelId:null,attempts:route.attempts.slice(),at:Date.now()};
   throw Error('All compatible cached models failed ('+route.attempts.map(a=>models[a.modelId].name+': '+a.status).join(', ')+'). Use manual entry or the offline catalog.'+(lastError?.name==='TimeoutError'?' Timeout.':''));
  }catch(e){if(e.name==='AbortError')lastRoute={kind,status:'cancelled',modelId:null,attempts:route.attempts.slice(),at:Date.now()};throw e}
  finally{signal?.removeEventListener('abort',abort);if(routeJob===route)routeJob=null;emit()}
 }
 async function infer(kind,prompt,image,signal,maxTokens=kind==='vision'?680:24){return (await inferRouted(kind,prompt,image,signal,maxTokens)).value}
 async function inferModel(id,prompt,image,signal,maxTokens=680){return request('infer',id,{prompt,image,signal,maxTokens})}
 async function test(id,image){return request('infer',id,{prompt:image?'Identify the dominant colour of this image. Reply with one colour word.':'Reply with exactly the word READY.',image,maxTokens:24})}
 return {models,get verification(){return verification},capability,checkGpu,get deviceState(){return deviceState},inferModel,inferRouted,deviceProfile,candidates,setRouting,get lastRoute(){return lastRoute},get routingJob(){return routeJob?{kind:routeJob.kind,modelId:routeJob.modelId,stage:routeJob.stage,order:routeJob.order.slice(),attempts:routeJob.attempts.slice()}:null},ready,select,using,setMode,choose,preset,canRollback,rollback,retainStorage,refresh,get vault(){return vault},get storagePersistence(){return storagePersistence},download,prepare,repair,remove,reset,infer,test,cancel,release:()=>{if(!job&&!routeJob)unload()},get prefs(){return {...prefs}},get job(){return job?{action:job.action,modelId:job.modelId,progress:job.progress,files:job.files}:routeJob?{action:'infer',modelId:routeJob.modelId,progress:{stage:routeJob.stage,file:''},files:{}}:null},get active(){return active},onChange:fn=>listener=fn};
})();
function parseLocalJSON(text){
 // Accept exactly one object; never evaluate or execute model output.
 let cleaned=String(text||'').trim().replace(/^\s*\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60\s*$/,'');
 return JSON.parse(cleaned);
}
function localRouteIntent(text){
 if(SafetyEngine.classify(text)||/เจ็บ|ปวด|pain/i.test(text))return 'safety';
 // Known intents and exact numeric input never need an AI call.
 if(/sleep|recover|rest|พัก|นอน/i.test(text))return 'recovery';
 if(/meal|food|macro|อาหาร|กิน|โปรตีน|แคลอรี|kcal/i.test(text))return 'nutrition';
 if(/workout|training|routine|train|ซ้อม|ฝึก/i.test(text))return 'training';
 if(/steps|weight|check.in|น้ำหนัก|ก้าว|เช็กอิน/i.test(text))return 'checkin';
 if(/race|spartan|trifecta|แข่ง/i.test(text))return 'race';
 if(/progress|weekly|review|แนวโน้ม|สัปดาห์/i.test(text))return 'progress';
 return null;
}
const localIntents=['nutrition','training','recovery','checkin','race','progress','other','safety'];
function localRouteResult(raw){try{return StrictExtraction.intent(typeof raw==='string'?parseLocalJSON(raw):raw)}catch{return 'other'}}
function localRuleResponse(intent,text){
 const th=/[\u0E00-\u0E7F]/.test(text)||isTH(),tr=(en,thai)=>th?thai:en;
 if(intent==='safety')return {text:SafetyEngine.message(SafetyEngine.classify(text)||'hold',th),provider:'Rules Engine'};
 if(intent==='race'&&currentRaceWeek())return {text:SafetyEngine.message('race',th),provider:'Rules Engine'};
 if(intent==='training'){let duration=checkPreviewText(text).duration;if(duration>=60)return {text:SafetyEngine.message('fuel',th),provider:'Rules Engine'};}
 const replies={
  safety:tr('Pause intense activity if you have pain, dizziness or injury. Seek appropriate medical assessment before resuming.','หากปวด เวียนศีรษะ หรือบาดเจ็บ ให้หยุดการฝึกหนักและปรึกษาแพทย์หรือผู้เชี่ยวชาญก่อนกลับไปฝึก'),
  recovery:tr('Check your readiness and sleep in Daily Check-in. If unusually tired, choose an easier session or rest.','เช็กความพร้อมและการนอนใน Daily Check-in หากล้าผิดปกติให้เลือกซ้อมเบาลงหรือพัก'),
  nutrition:tr('Use Quick log for food: take a photo, choose ingredients in the Nutrition KB, or enter values from the label/recipe. Review estimates. Daily totals and remaining targets are calculated from saved records.','บันทึกอาหารใน Quick log ด้วยรูปหรือกรอกค่าจากฉลาก/สูตรอาหาร ตรวจสอบค่าประมาณ ระบบคำนวณยอดรวมและยอดเหลือจากบันทึกจริง'),
  training:tr('Open Training plan to build an editable week around your availability and recovery. Record completed sessions, not estimated activity from appearance.','เปิด Training plan เพื่อสร้างแผนตามวันว่างและความพร้อม บันทึกเซสชันที่ทำจริง ไม่เดาปริมาณการซ้อมจากรูปลักษณ์'),
  checkin:tr('Use Daily Check-in to record weight, steps, sleep, food and training together. Review before saving.','ใช้ Daily Check-in บันทึกน้ำหนัก ก้าวเดิน การนอน อาหารและการฝึก แล้วตรวจสอบก่อนบันทึก'),
  race:tr('Use Race goals to set your next Trifecta distance and date; the Training plan uses your goal and availability.','ตั้งระยะ Trifecta และวันแข่งที่ Race goals แล้วสร้างแผนตามเป้าหมายและเวลาว่าง'),
  progress:tr('Open Weekly review for adherence, trends and recovery based on your actual logs. Missing records are not treated as zero.','เปิด Weekly review เพื่อดูความสม่ำเสมอ แนวโน้ม และการพักฟื้นจากข้อมูลจริง ข้อมูลที่ขาดไม่นับเป็นศูนย์'),
  other:tr('I can help with food, training, recovery, check-ins, race goals and weekly reviews. What would you like to log or review?','โค้ชช่วยบันทึกและทบทวนอาหาร การฝึก การพักฟื้น เช็กอิน เป้าหมายแข่ง และความก้าวหน้าได้ ต้องการทำอะไรต่อครับ?')
 };
 return {text:replies[intent]||replies.other,provider:'Rules Engine'};
}
async function localCoach(text,picture,provider=localProvider('text')){
 const route=localRouteIntent(text),estimate=text.match(/^\s*(?:estimate|ประเมิน)\s*[:：]\s*(.+)$/is);
 if(route==='safety')return localRuleResponse(route,text);
 if(picture)return {text:tx('Use AI Photo Log for structured extraction, review and confirmation.','ใช้ AI Photo Log เพื่อสกัดข้อมูลภาพ ตรวจสอบและยืนยันก่อนบันทึก'),provider:'Rules Engine'};
 let v=checkPreviewText(text);
 if(v.name&&[v.kcal,v.p,v.c,v.f].every(x=>x!==null&&Number.isFinite(x)&&x>=0))return {...localAnswer(text,null),provider:'Rules Engine'};
 const dish=NutritionKB.matchDish(estimate?estimate[1]:text);
 if(dish)return {text:tx('Found an offline dish template. Adjust actual quantities before calculating.','พบสูตรอาหารในเครื่อง ปรับปริมาณจริงก่อนคำนวณ'),dishId:dish.id,provider:'Nutrition KB + Rules Engine'};
 if(estimate){
  if(!provider.ready)return {text:tx('Select a local text model, opt in to Gemini, or choose food and grams from the offline nutrition catalog.','เลือก Text Model, ยินยอม Gemini หรือเลือกอาหารและกรัมจากฐานข้อมูลในเครื่อง'),provider:'Rules Engine'};
  let raw;try{raw=await strictProviderJSON(provider,'text',StrictExtraction.prompt('food',estimate[1],false),null,undefined,r=>StrictExtraction.accepts(r,'food',estimate[1],{image:false}))}catch(e){if(e.name==='AbortError'||provider.mode!=='local')throw e;return {text:tx('Local extraction could not complete. Choose ingredients and amounts from the offline food catalog or log manually.','AI ในเครื่องสกัดข้อมูลไม่สำเร็จ เลือกส่วนผสมและปริมาณจากฐานอาหารออฟไลน์หรือบันทึกเอง'),provider:'Rules Engine'}}
  const result=StrictExtraction.normalize(raw,'food',estimate[1],provider.name,{image:false});
  if(result.ready)return {text:tx('Ingredients extracted. Nutrition calculated by the reference database. Review and confirm before logging.','สกัดส่วนประกอบแล้ว ระบบคำนวณจากฐานข้อมูลอ้างอิง ตรวจสอบและยืนยันก่อนบันทึก'),meal:result.record,provider:provider.name+' + Nutrition KB + Rules Engine'};
  if(result.dishId)return {text:result.reason,dishId:result.dishId,provider:provider.name+' + Nutrition KB'};
  return {text:result.reason,provider:'Rules Engine'};
 }
 if(route||!provider.ready)return localRuleResponse(route||'other',text);
 let raw;try{raw=await strictProviderJSON(provider,'text',StrictExtraction.prompt('intent',text),null,undefined,r=>StrictExtraction.accepts(r,'intent'))}catch(e){if(e.name==='AbortError'||provider.mode!=='local')throw e;return localRuleResponse('other',text)}
 return {...localRuleResponse(StrictExtraction.intent(raw),text),provider:provider.name+' + Rules Engine'};
}
async function strictProviderJSON(provider,kind,prompt,picture,signal,assess){
 if(provider.mode==='local'){const result=await localAI.inferRouted(kind,prompt,picture,signal,kind==='vision'?1200:900,raw=>{const value=parseLocalJSON(raw);return {accepted:assess?assess(value):!!value&&typeof value==='object'&&!Array.isArray(value),value}});provider.name=result.modelName;provider.modelId=result.modelId;provider.attempts=result.attempts;return result.value}
 if(provider.mode!=='cloud'||!cloudEnabled||!apiKey)throw Error('No explicitly enabled provider');
 const ctrl=new AbortController(),abort=()=>ctrl.abort(),timer=setTimeout(abort,45000);
 if(signal?.aborted)abort();signal?.addEventListener('abort',abort,{once:true});
 try{
  const parts=[{text:prompt}];if(picture)parts.push({inline_data:{mime_type:'image/jpeg',data:picture.split(',')[1]}});
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(apiModel)+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':apiKey},body:JSON.stringify({contents:[{parts}],generationConfig:{responseMimeType:'application/json',maxOutputTokens:2000,temperature:0}}),signal:ctrl.signal,credentials:'omit'});
  if(!response.ok)throw Error('Gemini HTTP '+response.status);const json=await response.json(),raw=json.candidates?.[0]?.content?.parts?.filter(x=>!x.thought).map(x=>x.text||'').join('');
  if(!raw)throw Error('Empty AI response');return parseLocalJSON(raw);
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}
