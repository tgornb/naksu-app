'use strict';
let modelNotice='',testResults={},storageInfo='';
function localStatus(){
 if(cloudEnabled)return tx('Gemini · online opt-in','Gemini · ออนไลน์ (ยินยอม)');
 if(localAI.prefs.mode==='local'&&(!localAI.capability()||!['text','vision'].some(k=>localAI.using(k))))return tx('Local AI not ready · Rules fallback','AI ในเครื่องยังไม่พร้อม · ใช้ Rules แทน');
 return localAI.prefs.mode==='local'?(localAI.prefs.routing==='auto'?tx('Auto Local AI + Rules','AI ในเครื่องอัตโนมัติ + Rules'):tx('On-device AI + Rules','AI ในเครื่อง + Rules')):tx('Rules Engine · Offline','Rules Engine · ออฟไลน์')
}
function localProvider(kind){
 if(cloudEnabled&&apiKey)return {mode:'cloud',name:'Gemini',ready:!!navigator.onLine};
 if(localAI.using(kind))return {mode:'local',name:localAI.models[localAI.select(kind)].name,ready:localAI.capability()};
 return {mode:'rules',name:'Rules Engine',ready:false};
}
function localRouteProgress(){
 const r=localAI.routingJob;if(!r)return '';
 const name=localAI.models[r.modelId]?.name||'Local AI',i=r.order.indexOf(r.modelId)+1;
 return tx(i>1?'Trying fallback':'Processing locally',i>1?'กำลังลองโมเดลสำรอง':'กำลังประมวลผลในเครื่อง')+' · '+name+' ('+i+'/'+r.order.length+')';
}
function localRouteSummary(kind){
 const ids=localAI.candidates(kind);return ids.length?ids.map(id=>localAI.models[id].name).join(' → '):tx('No verified compatible model','ยังไม่มีโมเดลที่ผ่านการตรวจสอบ');
}
function localModelManager(){
 const p=localAI.prefs,job=localAI.job,busy=!!job||NAKSUDiagnostics.running,supported=localAI.capability(),downloads=NAKSUDownloads.state,downloadBusy=NAKSUDownloads.isActive(),background=NAKSUDownloads.support(),queue=Object.values(downloads).filter(d=>d.status==='queued').sort((a,b)=>a.queuedAt-b.queuedAt||a.id.localeCompare(b.id));
 const control=(label,action,style='secondary',disabled=false)=>'<button class="btn '+style+'" type="button" data-action="local-'+action+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';
 const options=(kind)=>Object.values(localAI.models).filter(m=>m[kind]).map(m=>'<option value="'+m.id+'" '+((p.routing==='auto'?localAI.select(kind):p[kind])===m.id?'selected':'')+'>'+esc(m.name)+(localAI.ready(m.id)?' ✓':'')+'</option>').join('');
 const percent=job&&Object.values(job.files).length?Math.min(100,Math.round(Object.values(job.files).reduce((a,x)=>a+x.loaded,0)/Object.values(job.files).reduce((a,x)=>a+x.total,0)*100)):null;
 let mode=cloudEnabled?'cloud':p.mode;
 return head(tx('Model Manager','จัดการโมเดล AI'),tx('On-device runtime · WebGPU · ONNX','รันโมเดลบนอุปกรณ์ · WebGPU · ONNX'),control(tx('Check device','ตรวจสอบเครื่อง'),'refresh','secondary'))+
 '<section class="card runtime-overview"><div class="card-head"><div><h2>'+tx('AI execution mode','โหมดประมวลผล AI')+'</h2><p class="muted small">'+tx('Only one model stays in memory; training, totals and safety checks use deterministic rules.','โหลดโมเดลในหน่วยความจำทีละตัว ส่วนแผนฝึก ยอดรวม และการตรวจสอบใช้กฎที่กำหนดไว้')+'</p></div><span class="pill '+(supported?'local-pill':'')+'">'+(localAI.deviceState==='ready'?'WebGPU + f16 ready':localAI.deviceState==='unsupported'?'GPU incompatible':supported?'GPU not checked':'WebGPU unavailable')+'</span></div>'+
 '<div class="runtime-mode">'+control(tx('Rules only','กฎเท่านั้น'),'mode:rules',mode==='rules'?'':'secondary',busy)+control(tx('Local AI','AI ในเครื่อง'),'mode:local',mode==='local'?'':'secondary',busy)+btn('Gemini','cloud-settings',mode==='cloud'?'':'secondary')+'</div>'+
 '<section class="card settings-section"><h2>'+tx('Local model selection','เลือกโมเดลในเครื่อง')+'</h2><div class="card-actions">'+control(tx('Auto · recommended','Auto · แนะนำ'),'routing:auto',p.routing==='auto'?'green':'secondary',busy)+control(tx('Manual preference','เลือกเอง'),'routing:manual',p.routing==='manual'?'green':'secondary',busy)+'</div>'+
 '<p class="small muted">'+tx('Device profile (heuristic): ','โปรไฟล์เครื่อง (ประมาณการ): ')+esc(localAI.deviceProfile().tier==='balanced'?'Balanced':'Lite')+' · '+esc(localAI.deviceProfile().reason)+'</p>'+
 '<p class="small muted">'+tx('Auto prioritizes verified models suitable for this device. If a model fails, only a compatible verified local model is tried. No automatic cloud calls or model downloads.','Auto เลือกโมเดลที่เหมาะกับเครื่องและ Verify แล้ว หากล้มเหลวจะลองเฉพาะโมเดลในเครื่องที่รองรับและ Verify แล้ว ไม่เรียก Cloud หรือดาวน์โหลดโมเดลอัตโนมัติ')+'</p>'+
 '<div class="settings-row"><div><b>Vision</b><p>'+esc(localRouteSummary('vision'))+'</p></div></div><div class="settings-row"><div><b>Text</b><p>'+esc(localRouteSummary('text'))+'</p></div></div>'+
 (localAI.routingJob?'<div class="note" role="status">'+esc(localRouteProgress())+'</div>':'')+
 (localAI.lastRoute?'<div class="note '+(localAI.lastRoute.status==='success'?'good':'warn')+'"><b>'+tx('Last local route','การเลือกโมเดลล่าสุด')+' · '+esc(localAI.lastRoute.status)+'</b><p class="small">'+esc(localAI.lastRoute.attempts.map(a=>localAI.models[a.modelId].name+' ('+a.status+')').join(' → ')||'Cancelled')+'</p></div>':'')+'</section>'+
 (p.routing==='manual'?'<div class="runtime-presets"><div><b>Balanced · Galaxy S24 Ultra</b><p class="small muted">LFM3-VL 2B + LFM3 1.7B</p>'+control(tx('Select balanced','เลือก Balanced'),'preset:balanced','secondary tiny',busy)+'</div><div><b>Lite · Galaxy Tab S9</b><p class="small muted">Qwen3.5 0.8B · text & vision</p>'+control(tx('Select lite','เลือก Lite'),'preset:lite','secondary tiny',busy)+'</div></div>'+
 '<div class="form-grid"><div class="field"><label for="local-vision">Vision · food / workout photo</label><select id="local-vision" '+(busy?'disabled':'')+'>'+options('vision')+'</select></div><div class="field"><label for="local-text">Text · extraction & routing</label><select id="local-text" '+(busy?'disabled':'')+'>'+options('text')+'</select></div></div>':'')+
 '<div class="note '+(localAI.deviceState==='ready'?'good':'warn')+'">'+(localAI.deviceState==='ready'?tx('GPU adapter and shader-f16 supported. Actual model inference still requires an on-device test.','GPU รองรับ shader-f16 ต้องทดสอบโมเดลจริงบนเครื่องอีกครั้ง'):tx('GPU adapter not confirmed or incompatible. Check device before using Local AI. Manual logging remains available.','ยังไม่ยืนยัน GPU หรือเครื่องไม่รองรับ โปรดตรวจสอบอุปกรณ์ บันทึกเองได้เสมอ'))+'</div>'+
 '<section class="card settings-section"><h2>'+tx('Offline runtime & E2E test','Runtime ออฟไลน์และทดสอบจริง')+'</h2><p class="small muted">'+tx('Cache the pinned 27.5 MB runtime once. Then verify models, activate any app update, disconnect Wi-Fi/mobile data and run the E2E fixtures. Cached unverified models are verified first. Food/workout and chat fixtures run only after activation. No personal logs or photos are used.','เก็บ Runtime 27.5 MB ครั้งเดียว E2E จะตรวจสอบโมเดลที่มีไฟล์ครบแต่ยังไม่เปิดใช้ก่อน แล้วทดสอบอาหาร ออกกำลังกายและแชท ไม่ใช้รูปหรือข้อมูลส่วนตัว')+'</p>'+
 '<p class="small"><b>'+tx('Runtime cache: ','แคช Runtime: ')+(NAKSUDiagnostics.runtimeStatus?(NAKSUDiagnostics.runtimeStatus.ready?'READY':'MISSING')+' · '+NAKSUDiagnostics.runtimeStatus.count+'/'+NAKSUDiagnostics.runtimeStatus.total:'Not checked')+'</b> · '+(navigator.onLine?'ONLINE':'OFFLINE')+' · v'+NAKSU_RELEASE.version+'</p>'+
 '<div class="card-actions">'+control(tx('Prepare offline runtime','เตรียม Runtime ออฟไลน์'),'runtime-prepare','secondary tiny',busy)+control(tx('Runtime smoke test','ทดสอบโหลด Runtime'),'runtime-smoke','secondary tiny',busy||!NAKSUDiagnostics.runtimeStatus?.ready)+control(tx('Run all E2E tests','ทดสอบ E2E ทุกโมเดล'),'e2e:all','green',busy)+control(tx('Copy report','คัดลอกผลทดสอบ'),'e2e-copy','secondary tiny',busy)+(NAKSUDiagnostics.running?control(tx('Cancel test','ยกเลิกทดสอบ'),'e2e-cancel','secondary tiny'):'')+'</div>'+
 (NAKSUDiagnostics.runtimeSmoke?'<div class="note '+(NAKSUDiagnostics.runtimeSmoke.status==='PASS'?'good':'warn')+'">Runtime smoke · '+esc(NAKSUDiagnostics.runtimeSmoke.status)+' · '+esc(NAKSUDiagnostics.runtimeSmoke.detail||'Cached modules loaded & WASM compiled')+'</div>':'')+
 (NAKSUDiagnostics.stage?'<p role="status">'+esc(NAKSUDiagnostics.stage)+'</p>':'')+
 '<p class="small muted">Food test photo: <a href="https://commons.wikimedia.org/wiki/File:Banana-Single.jpg" target="_blank" rel="noopener">Evan-Amos · Wikimedia Commons</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>. Workout fixture: synthetic screenshot.</p></section>'+
 '<div class="note '+(background?'good':'warn')+'"><b>'+tx('Background download','ดาวน์โหลดเบื้องหลัง')+'</b><p>'+ (background?tx('Available. Downloads are handled by the browser and may continue while the screen is off or the app is closed.','รองรับแล้ว เบราว์เซอร์จัดการดาวน์โหลด สามารถทำงานต่อเมื่อดับหน้าจอหรือปิดแอปได้ตามเงื่อนไขของ Android'):tx('Not available in this browser / service worker yet. In-app download preserves completed files; Android may pause it when the screen is off.','เบราว์เซอร์หรือ Service Worker ยังไม่รองรับ ดาวน์โหลดในแอปจะเก็บไฟล์ที่เสร็จแล้ว แต่ Android อาจพักงานเมื่อดับหน้าจอ'))+'</p>'+tx('After the files are cached, open NAKSU and verify the model once on this device.','เมื่อไฟล์ครบ ให้กลับมาเปิด NAKSU เพื่อตรวจสอบโมเดลบนเครื่องหนึ่งครั้ง')+'</div>'+
 '<div class="note '+(localAI.storagePersistence==='persistent'?'good':'warn')+'"><b>'+tx('Persistent Model Vault','คลังโมเดลถาวร')+'</b><p>'+tx('Verified packages survive ordinary app updates. Models and download checkpoints are reused without copying weights.','โมเดลที่ตรวจสอบแล้วและคิวดาวน์โหลดจะยังอยู่เมื่ออัปเดตแอปตามปกติ โดยไม่คัดลอกไฟล์ขนาดใหญ่')+'</p><p>'+tx('Storage: ','พื้นที่จัดเก็บ: ')+(localAI.storagePersistence==='persistent'?tx('Persistent · granted','ได้รับสิทธิ์จัดเก็บถาวร'):localAI.storagePersistence==='best-effort'?tx('Best effort · browser may evict files','เบราว์เซอร์อาจล้างไฟล์เมื่อพื้นที่ไม่พอ'):tx('Persistence not confirmed','ยังไม่ยืนยันสิทธิ์จัดเก็บถาวร'))+' · Transformers.js '+esc(NAKSURuntimeVersion)+'</p>'+control(tx('Request persistent storage','ขอสิทธิ์จัดเก็บถาวร'),'persist','secondary tiny',localAI.storagePersistence==='persistent')+'</div>'+
 (['vision','text'].some(k=>localAI.canRollback(k))?'<div class="card-actions">'+['vision','text'].filter(k=>localAI.canRollback(k)).map(k=>control(tx('Restore previous '+k+' model','กลับไปใช้โมเดล '+k+' ก่อนหน้า'),'rollback:'+k,'secondary tiny',busy)).join('')+'</div>':'')+
 (storageInfo?'<p class="small muted">'+esc(storageInfo)+'</p>':'')+(modelNotice?'<div class="note" role="status">'+esc(modelNotice)+'</div>':'')+
 (localAI.active?'<p class="small muted">In memory: '+esc(localAI.models[localAI.active].name)+' · auto-release after 45s of inactivity '+control('Release memory','release','secondary tiny',busy)+'</p>':'')+'</section>'+
 '<div class="section-title"><h2>'+tx('Available models','โมเดลที่ดาวน์โหลดได้')+'</h2>'+control(tx('Queue all missing models','เพิ่มโมเดลที่ขาดทั้งหมดในคิว'),'queue-all','secondary tiny',NAKSUDownloads.starting||Object.keys(localAI.models).every(id=>localAI.ready(id)||NAKSUDownloads.isActive(id)||(downloads[id]?.status==='files_ready'||localAI.vault[id]?.status==='verify')))+'</div>'+
 (queue.length?'<section class="card settings-section"><h2>'+tx('Download queue','คิวดาวน์โหลด')+'</h2>'+queue.map((d,i)=>'<div class="settings-row"><div><b>#'+(i+1)+' · '+esc(localAI.models[d.id].name)+'</b><p>'+esc(d.queueMode)+' · '+esc(fmtBytes(d.total-d.persisted))+' '+tx('remaining','เหลือ')+'</p></div>'+control(tx('Remove from queue','นำออกจากคิว'),'pause:'+d.id,'secondary tiny')+'</div>').join('')+'<p class="small muted">'+tx('Downloads run one at a time in queue order. Background jobs continue when supported; in-app jobs wait until you return.','ดาวน์โหลดทีละโมเดลตามคิว งานเบื้องหลังทำงานต่อได้เมื่อรองรับ งานในแอปจะรอจนคุณกลับมา')+'</p></section>':'')+
 '<div class="list-grid runtime-models">'+Object.values(localAI.models).map(m=>{
  let installed=localAI.ready(m.id),running=job?.modelId===m.id,d=downloads[m.id],transferring=['background','foreground','queued','saving'].includes(d?.status),v=localAI.vault[m.id],filesReady=d?.status==='files_ready'||v?.status==='verify',paused=d?.status==='paused',repair=v?.status==='repair';
  const status=installed?tx('Ready · verified on device','พร้อมใช้งาน · ตรวจสอบบนเครื่องแล้ว'):running?tx('Checking runtime…','กำลังตรวจสอบ Runtime…'):d?.status==='queued'?tx('Queued #'+(queue.findIndex(x=>x.id===m.id)+1),'รอคิว #'+(queue.findIndex(x=>x.id===m.id)+1)):d?.status==='saving'?tx('Saving downloaded files…','กำลังเก็บไฟล์ที่ดาวน์โหลด…'):d?.status==='background'?tx('Downloading in background','กำลังดาวน์โหลดเบื้องหลัง'):d?.status==='foreground'?tx('Downloading in app','กำลังดาวน์โหลดในแอป'):filesReady?tx('Files ready · verify on device','ไฟล์ครบ · ต้องตรวจสอบบนเครื่อง'):paused?tx('Paused · resume available','หยุดชั่วคราว · ดาวน์โหลดต่อได้'):repair?tx('Files retained · repair required','พบไฟล์เดิม · ต้องซ่อมไฟล์ที่ขาด'):tx('Not downloaded','ยังไม่ได้ดาวน์โหลด');
  const verification=localAI.verification[m.id];
  const progress=d&&d.total>0?Math.min(filesReady?100:99,Math.round(d.loaded/d.total*100)):0;
  return '<article class="card model-card"><div class="card-row"><div class="model-logo">'+ic('chip')+'</div><div><h2>'+esc(m.name)+'</h2><p class="small muted">'+esc(m.kind)+'</p></div></div><div class="chip-row"><span class="chip">'+esc(m.size)+'</span><span class="chip">'+esc(m.license)+'</span></div><div class="model-status '+(installed?'model-ready':'')+'">'+status+'</div>'+
  (v&&v.status!=='missing'&&v.status!=='unknown'?'<p class="small muted">'+(v.legacy?tx('Existing package reused in place · ','ใช้ไฟล์เดิมในตำแหน่งเดิม · '):'')+tx('Revision ','รุ่น ')+esc(m.revision.slice(0,8))+(v.retained?' · '+v.retained+' '+tx('other retained cache(s)','แคชเดิมที่เก็บไว้'):'')+'</p>':'')+
  (d&&!installed?'<div class="runtime-progress" role="status"><b>'+progress+'% · '+esc(fmtBytes(d.loaded))+' / '+esc(fmtBytes(d.total))+'</b><p class="small muted">'+d.done+' / '+d.files+' '+tx('files safely cached','ไฟล์เก็บแล้ว')+'</p><progress max="100" value="'+progress+'"></progress>'+(d.error&&paused?'<p class="small muted">'+esc(d.error)+'</p>':'')+'</div>':'')+
  (running?'<div class="runtime-progress" role="status"><b>'+esc(job.progress.stage||'Starting')+'</b> '+esc(job.progress.file||'')+(percent!==null?' · '+percent+'% of reported files':'')+'<progress max="100" '+(percent!==null?'value="'+percent+'"':'')+'></progress></div>':'')+
  (NAKSUDiagnostics.reports[m.id]?'<div class="note"><b>E2E · '+esc(NAKSUDiagnostics.reports[m.id].version)+' · '+esc(NAKSUDiagnostics.reports[m.id].network)+'</b>'+NAKSUDiagnostics.reports[m.id].cases.map(c=>'<p class="small"><b>'+esc(c.status)+' · '+esc(c.type)+' '+esc(c.input||'')+'</b> '+esc(c.detail)+'</p>').join('')+'</div>':'')+
  (v?.status==='repair'?'<div class="note warn"><b>'+tx('Repair required','ต้องซ่อมไฟล์')+'</b><p class="small">'+esc(v.reason||'')+'</p>'+(v.missingPaths||[]).slice(0,8).map(path=>'<p class="small">'+esc(path)+'</p>').join('')+'</div>':'')+
  (verification?'<div class="note '+(verification.status==='PASS'?'good':verification.status==='FAIL'?'warn':'')+'"><b>'+tx('Activation','การเปิดใช้')+' · '+esc(verification.app||'?')+' · '+esc(verification.status)+'</b><p class="small">'+esc(verification.phase||'')+(verification.code?' · '+esc(verification.code):'')+'</p>'+(verification.detail?'<p class="small">'+esc(verification.detail)+'</p>':'')+(verification.cases||[]).map(c=>'<p class="small"><b>'+esc(c.kind)+' #'+esc(String(c.attempt))+' · '+esc(c.status)+'</b> · '+esc(c.code||'')+' · '+tx('Expected: ','คาดหวัง: ')+esc(c.expected||'')+' · '+tx('Generated: ','โมเดลตอบ: ')+esc(c.output||c.detail||'(empty)')+'</p>').join('')+'</div>':'')+
  (testResults[m.id]?'<div class="note '+(testResults[m.id].ok?'good':'warn')+'">'+esc(testResults[m.id].text)+'</div>':'')+
  '<div class="card-actions">'+(running?control(tx('Cancel','ยกเลิก'),'cancel','secondary'):installed?control(tx('Self-test','ทดสอบ'),'test:'+m.id,'green',busy||!supported)+control('E2E','e2e:'+m.id,'secondary tiny',busy||!supported)+control(tx('Delete','ลบ'),'delete:'+m.id,'outline',busy):transferring?control(d.status==='saving'?tx('Saving…','กำลังเก็บไฟล์…'):d.status==='queued'?tx('Remove from queue','นำออกจากคิว'):tx('Pause','พักดาวน์โหลด'),'pause:'+m.id,'secondary',d.status==='saving'):filesReady?control(tx('Verify & activate','ตรวจสอบและเปิดใช้'),'prepare:'+m.id,'green',busy||!supported)+control(tx('Repair in app','ซ่อมไฟล์ในแอป'),'repair:'+m.id,'secondary tiny',busy||downloadBusy||!supported)+control(tx('Delete files','ลบไฟล์'),'delete:'+m.id,'outline tiny',busy):control(repair?tx('Repair missing files','ซ่อมไฟล์ที่ขาด'):paused?tx('Resume background','ดาวน์โหลดต่อเบื้องหลัง'):tx('Download background','ดาวน์โหลดเบื้องหลัง'),'download:'+m.id,'green',NAKSUDownloads.starting||!background)+control(repair?tx('Repair in app','ซ่อมในแอป'):paused?tx('Resume in app','ดาวน์โหลดต่อในแอป'):tx('Download in app','ดาวน์โหลดในแอป'),(repair?'repair:':'foreground:')+m.id,background?'secondary':'green',NAKSUDownloads.starting)+control(tx('Clear partial','ลบไฟล์ค้าง'),'delete:'+m.id,'outline tiny',downloadBusy||busy))+'</div>'+
  '<a class="small muted" href="https://huggingface.co/'+m.repo+'" target="_blank" rel="noopener noreferrer">Model card & license</a></article>'
 }).join('')+'</div><div class="note">Use Wi-Fi and sufficient browser storage (background downloads may need temporary extra storage). The browser manages background transfers; Android battery saver, force-stop, storage eviction, or network restrictions may interrupt them. Resume keeps completed files, not guaranteed byte-level progress for an incomplete file. Verify & self-test on-device before airplane mode. No weights or logs are stored on GitHub.</div>'+
 (data.modelMeta.length?section('Legacy imported model files')+'<div class="card"><p class="muted small">Stored files from the previous MVP are not runtime-compatible. Delete them to reclaim space.</p>'+data.modelMeta.map(m=>'<div class="settings-row"><div><b>'+esc(m.name)+'</b><p>'+esc(fmtBytes(m.size))+'</p></div>'+btn('Delete','delete-model:'+esc(m.id),'outline tiny','trash')+'</div>').join('')+'</div>':'');
}
async function localRefresh(){
 try{await localAI.refresh();let estimate=await navigator.storage?.estimate?.();if(estimate)storageInfo=tx('Browser storage: ','พื้นที่เบราว์เซอร์: ')+fmtBytes(estimate.usage)+' used / '+fmtBytes(estimate.quota)+' quota';let state=await localAI.checkGpu();modelNotice=state==='ready'?tx('GPU adapter and shader-f16 supported.','GPU รองรับ shader-f16'):tx('WebGPU adapter or shader-f16 unavailable.','GPU หรือ shader-f16 ไม่พร้อม');await NAKSUDiagnostics.checkRuntime()}catch(e){modelNotice='Storage / GPU check failed: '+String(e.message).slice(0,160)}if(page==='models')render()
}
function localSetMode(mode){cloudEnabled=false;apiKey='';localAI.setMode(mode)}
async function localManagerAction(action,arg){
 try{
  if(action==='runtime-prepare'){await NAKSUDiagnostics.prepareRuntime();modelNotice='Offline runtime ready';render();return}
  if(action==='runtime-smoke'){await NAKSUDiagnostics.smoke();return}
  if(action==='e2e'){await NAKSUDiagnostics.run(arg==='all'?Object.keys(localAI.models):[arg]);return}
  if(action==='e2e-cancel'){NAKSUDiagnostics.cancel();return}
  if(action==='e2e-copy'){await navigator.clipboard.writeText(NAKSUDiagnostics.reportText());toast('E2E report copied');return}
  if(action==='mode'){localSetMode(arg);return}
  if(action==='routing'){if(localAI.setRouting(arg)){localSetMode('local');modelNotice=arg==='auto'?tx('Automatic local routing enabled.','เปิดเลือกโมเดลในเครื่องอัตโนมัติ'):tx('Manual priority enabled; local fallback stays active.','เปิดเลือกโมเดลหลักเอง โดยยังใช้โมเดลสำรองในเครื่อง');render()}return}
  if(action==='preset'){cloudEnabled=false;apiKey='';const switched=localAI.preset(arg);modelNotice=switched?tx('Preset selected. Verify missing models first.','เลือกโหมดแล้ว ตรวจสอบโมเดลที่ยังไม่พร้อม'):tx('Existing verified selection retained. Verify the candidate before switching.','เก็บโมเดลเดิมที่ใช้งานได้ไว้ ตรวจสอบโมเดลใหม่ก่อนเปลี่ยน');render();return}
  if(action==='refresh'){await localRefresh();return}
  if(action==='persist'){await localAI.retainStorage();render();return}
  if(action==='rollback'){if(localAI.rollback(arg)){modelNotice=tx('Previous verified model restored.','กลับไปใช้โมเดลเดิมที่ผ่านการตรวจสอบแล้ว');render()}return}
  if(action==='cancel'){localAI.cancel();return}
  if(action==='release'){localAI.release();return}
  if(action==='queue-all'){
   const mode=NAKSUDownloads.support()?'background':'foreground';
   const ids=Object.keys(localAI.models).filter(id=>!localAI.ready(id)&&!NAKSUDownloads.isActive(id)&&NAKSUDownloads.state[id]?.status!=='files_ready'&&localAI.vault[id]?.status!=='verify');
   if(!ids.length)return;
   confirmModal(tx('Queue '+ids.length+' models?','เพิ่ม '+ids.length+' โมเดลในคิว?'),ids.map(id=>localAI.models[id].name+' ('+localAI.models[id].size+')').join(' → ')+'. '+tx('Sequential downloads use several GB. Review each model license and use Wi-Fi. '+(mode==='background'?'Browser background mode is selected.':'In-app mode may pause when the screen turns off.'),'ใช้พื้นที่หลาย GB ดาวน์โหลดทีละตัว โปรดตรวจสอบใบอนุญาตและใช้ Wi-Fi '+(mode==='background'?'โหมดเบื้องหลัง':'โหมดในแอปอาจหยุดเมื่อดับหน้าจอ')),async()=>{
    closeModal();let errors=[];for(const id of ids)try{await localAI.download(id,mode)}catch(e){errors.push(localAI.models[id].name+': '+e.message)}
    modelNotice=errors.length?errors.join(' · ').slice(0,300):tx('Models added to queue in order.','เพิ่มโมเดลตามลำดับแล้ว');if(page==='models')render()
   });return
  }
  if(!localAI.models[arg])return;
  if(action==='pause'){await NAKSUDownloads.pause(arg);return}
  if(action==='download'||action==='foreground'){
   const m=localAI.models[arg];
   const mode=action==='download'?'background':'foreground';
   confirmModal(tx('Download '+m.name+'?','ดาวน์โหลด '+m.name+'?'),(mode==='background'?tx('Browser-managed background transfer; you may turn off the screen. Android restrictions can still interrupt it. ','ดาวน์โหลดผ่านเบราว์เซอร์ สามารถดับหน้าจอได้ แต่ข้อจำกัด Android อาจหยุดงานชั่วคราว '):tx('In-app download may pause when the screen is off. Completed files are kept. ','ดาวน์โหลดในแอป อาจหยุดเมื่อดับหน้าจอ ไฟล์ที่เสร็จแล้วจะถูกเก็บไว้ '))+tx('Use Wi-Fi and free storage. Review the linked model license before continuing.','แนะนำ Wi-Fi และพื้นที่ว่างเพียงพอ โปรดตรวจสอบใบอนุญาตก่อนดาวน์โหลด'),async()=>{
    closeModal();modelNotice='';delete testResults[arg];
    try{const result=await localAI.download(arg,mode);modelNotice=result.mode==='queued'?tx('Added to the download queue. It will start in order.','เพิ่มในคิวดาวน์โหลดแล้ว ระบบจะเริ่มตามลำดับ'):tx('Files cached. Tap Verify & activate to initialize the model.','เก็บไฟล์แล้ว กดตรวจสอบและเปิดใช้เพื่อเริ่มโมเดล')}
    catch(e){modelNotice=String(e.message).slice(0,240)}
    await NAKSUDownloads.refresh().catch(()=>{});if(page==='models')render()
   });return
  }
  if(action==='prepare'||action==='repair'){
   modelNotice='';delete testResults[arg];
   const work=async()=>{try{
    if(action==='repair'){const result=await localAI.repair(arg);modelNotice=result.mode==='cached'?tx('All required files are present. Verify & activate next.','ไฟล์ที่ต้องใช้ครบแล้ว กดตรวจสอบและเปิดใช้ต่อ'):tx('Repair queued: only missing or unverifiable files are downloaded. Verify after completion.','เข้าคิวซ่อมเฉพาะไฟล์ที่ขาดหรือยืนยันไม่ได้ เมื่อเสร็จให้ตรวจสอบและเปิดใช้');await NAKSUDownloads.refresh();return}
    await localAI.prepare(arg);await localAI.refresh();if(!localAI.ready(arg))throw Error('Verification marker missing; model not activated');localAI.setMode('local');cloudEnabled=false;apiKey='';modelNotice=tx('Model passed the device self-test. You can select it for local AI.','โมเดลผ่านการทดสอบบนเครื่องแล้ว เลือกใช้ Local AI ได้')
   }catch(e){modelNotice=String(e.message).slice(0,240)}finally{await localAI.refresh().catch(()=>{});if(page==='models')render()}};
   if(action==='repair'){confirmModal(tx('Repair runtime files?','ซ่อมไฟล์โมเดล?'),tx('This may download missing runtime/model files in the foreground. Keep the app open.','อาจดาวน์โหลดไฟล์ที่ขาดในแอป โปรดเปิดแอปไว้'),async()=>{closeModal();await work()});return}
   await work();return;
  }
  if(action==='delete'){
   confirmModal('Delete '+localAI.models[arg].name+'?',tx('Remove downloaded or partial model weights only. Your training and food logs stay intact.','ลบเฉพาะไฟล์โมเดล ข้อมูลอาหารและการฝึกยังอยู่'),async()=>{try{await localAI.remove(arg);delete testResults[arg];modelNotice='Model cache removed.'}catch(e){modelNotice=e.message}closeModal();render()});return
  }
  if(action==='test'){
   const m=localAI.models[arg];let image;
   if(m.vision){const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;const ctx=canvas.getContext('2d');ctx.fillStyle='#ff0000';ctx.fillRect(0,0,256,256);image=canvas.toDataURL('image/jpeg',.85)}
   const start=performance.now();try{const answer=await localAI.test(arg,image);let ok=m.vision?/\bred\b/i.test(answer):/\bready\b/i.test(answer);let extra='';if(m.vision&&m.text){const textAnswer=await localAI.test(arg);ok=ok&&/\bready\b/i.test(textAnswer);extra=' · Text: '+textAnswer.slice(0,50)}
    testResults[arg]={ok,text:(ok?'Self-test passed':'Inference returned an unexpected answer')+' · '+((performance.now()-start)/1000).toFixed(1)+'s · '+answer.slice(0,100)+extra}
   }catch(e){testResults[arg]={ok:false,text:'Self-test failed: '+String(e.message).slice(0,160)}}if(page==='models')render()
  }
 }catch(e){modelNotice=String(e.message).slice(0,220);if(page==='models')render()}
}
