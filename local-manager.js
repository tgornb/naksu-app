'use strict';
let modelNotice='',testResults={},storageInfo='';
function localStatus(){
 if(cloudEnabled)return tx('Gemini · online opt-in','Gemini · ออนไลน์ (ยินยอม)');
 return localAI.prefs.mode==='local'?tx('On-device AI + Rules','AI ในเครื่อง + Rules'):tx('Rules Engine · Offline','Rules Engine · ออฟไลน์')
}
function localProvider(kind){
 if(cloudEnabled&&apiKey)return {mode:'cloud',name:'Gemini',ready:!!navigator.onLine};
 if(localAI.using(kind))return {mode:'local',name:localAI.models[localAI.select(kind)].name,ready:localAI.capability()};
 return {mode:'rules',name:'Rules Engine',ready:false};
}
function localModelManager(){
 const p=localAI.prefs,job=localAI.job,busy=!!job,supported=localAI.capability();
 const control=(label,action,style='secondary',disabled=false)=>'<button class="btn '+style+'" type="button" data-action="local-'+action+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';
 const options=(kind)=>Object.values(localAI.models).filter(m=>m[kind]).map(m=>'<option value="'+m.id+'" '+(p[kind]===m.id?'selected':'')+'>'+esc(m.name)+(localAI.ready(m.id)?' ✓':'')+'</option>').join('');
 const percent=job&&Object.values(job.files).length?Math.min(100,Math.round(Object.values(job.files).reduce((a,x)=>a+x.loaded,0)/Object.values(job.files).reduce((a,x)=>a+x.total,0)*100)):null;
 let mode=cloudEnabled?'cloud':p.mode;
 return head(tx('Model Manager','จัดการโมเดล AI'),tx('On-device runtime · WebGPU · ONNX','รันโมเดลบนอุปกรณ์ · WebGPU · ONNX'),control(tx('Check device','ตรวจสอบเครื่อง'),'refresh','secondary'))+
 '<section class="card runtime-overview"><div class="card-head"><div><h2>'+tx('AI execution mode','โหมดประมวลผล AI')+'</h2><p class="muted small">'+tx('Only one model stays in memory; training, totals and safety checks use deterministic rules.','โหลดโมเดลในหน่วยความจำทีละตัว ส่วนแผนฝึก ยอดรวม และการตรวจสอบใช้กฎที่กำหนดไว้')+'</p></div><span class="pill '+(supported?'local-pill':'')+'">'+(supported?'WebGPU detected':'WebGPU unavailable')+'</span></div>'+
 '<div class="runtime-mode">'+control(tx('Rules only','กฎเท่านั้น'),'mode:rules',mode==='rules'?'':'secondary',busy)+control(tx('Local AI','AI ในเครื่อง'),'mode:local',mode==='local'?'':'secondary',busy)+btn('Gemini','cloud-settings',mode==='cloud'?'':'secondary')+'</div>'+
 '<div class="runtime-presets"><div><b>Balanced · Galaxy S24 Ultra</b><p class="small muted">LFM3-VL 2B + LFM3 1.7B</p>'+control(tx('Select balanced','เลือก Balanced'),'preset:balanced','secondary tiny',busy)+'</div><div><b>Lite · Galaxy Tab S9</b><p class="small muted">Qwen3.5 0.8B · text & vision</p>'+control(tx('Select lite','เลือก Lite'),'preset:lite','secondary tiny',busy)+'</div></div>'+
 '<div class="form-grid"><div class="field"><label for="local-vision">Vision · food / workout photo</label><select id="local-vision" '+(busy?'disabled':'')+'>'+options('vision')+'</select></div><div class="field"><label for="local-text">Text · extraction & routing</label><select id="local-text" '+(busy?'disabled':'')+'>'+options('text')+'</select></div></div>'+
 '<div class="note '+(supported?'good':'warn')+'">'+(supported?tx('WebGPU API available. Download and run a self-test to verify your GPU/driver and actual memory.','พบ WebGPU ให้ดาวน์โหลดและทดสอบบนเครื่องเพื่อยืนยัน GPU/ไดรเวอร์และหน่วยความจำจริง'):tx('This browser does not expose WebGPU. Use up-to-date Chrome for Android; Rules and Manual are always available.','เบราว์เซอร์นี้ยังไม่มี WebGPU ลองอัปเดต Chrome สำหรับ Android หรือใช้ Rules และ Manual ได้เสมอ'))+'</div>'+
 (storageInfo?'<p class="small muted">'+esc(storageInfo)+'</p>':'')+(modelNotice?'<div class="note" role="status">'+esc(modelNotice)+'</div>':'')+
 (localAI.active?'<p class="small muted">In memory: '+esc(localAI.models[localAI.active].name)+' · auto-release after 45s of inactivity '+control('Release memory','release','secondary tiny',busy)+'</p>':'')+'</section>'+
 '<div class="list-grid runtime-models">'+Object.values(localAI.models).map(m=>{
  let installed=localAI.ready(m.id),running=job?.modelId===m.id;
  return '<article class="card model-card"><div class="card-row"><div class="model-logo">'+ic('chip')+'</div><div><h2>'+esc(m.name)+'</h2><p class="small muted">'+esc(m.kind)+'</p></div></div><div class="chip-row"><span class="chip">'+esc(m.size)+'</span><span class="chip">'+esc(m.license)+'</span></div><div class="model-status '+(installed?'model-ready':'')+'">'+(running?tx('Working…','กำลังทำงาน…'):installed?tx('Downloaded · cached','ดาวน์โหลดแล้ว · อยู่ในแคช'):tx('Not downloaded','ยังไม่ได้ดาวน์โหลด'))+'</div>'+
  (running?'<div class="runtime-progress" role="status"><b>'+esc(job.progress.stage||'Starting')+'</b> '+esc(job.progress.file||'')+(percent!==null?' · '+percent+'% of reported files':'')+'<progress max="100" '+(percent!==null?'value="'+percent+'"':'')+'></progress></div>':'')+
  (testResults[m.id]?'<div class="note '+(testResults[m.id].ok?'good':'warn')+'">'+esc(testResults[m.id].text)+'</div>':'')+
  '<div class="card-actions">'+(running?control(tx('Cancel','ยกเลิก'),'cancel','secondary'):installed?control(tx('Self-test','ทดสอบ'),'test:'+m.id,'green',busy||!supported)+control(tx('Delete','ลบ'),'delete:'+m.id,'outline',busy):control(tx('Download','ดาวน์โหลด'),'download:'+m.id,'green',busy||!supported)+control(tx('Clear partial','ลบไฟล์ค้าง'),'delete:'+m.id,'outline tiny',busy))+'</div>'+
  '<a class="small muted" href="https://huggingface.co/'+m.repo+'" target="_blank" rel="noopener noreferrer">Model card & license</a></article>'
 }).join('')+'</div><div class="note">First download needs Wi-Fi and free browser storage. Model weights and runtime are cached on this device; Android may evict cache if storage is low. No model weights or health data are stored in GitHub. Self-test before airplane mode. Local errors never send photos or text to Gemini automatically.</div>'+
 (data.modelMeta.length?section('Legacy imported model files')+'<div class="card"><p class="muted small">Stored files from the previous MVP are not runtime-compatible. Delete them to reclaim space.</p>'+data.modelMeta.map(m=>'<div class="settings-row"><div><b>'+esc(m.name)+'</b><p>'+esc(fmtBytes(m.size))+'</p></div>'+btn('Delete','delete-model:'+esc(m.id),'outline tiny','trash')+'</div>').join('')+'</div>':'');
}
async function localRefresh(){
 try{await localAI.refresh();let estimate=await navigator.storage?.estimate?.();if(estimate)storageInfo=tx('Browser storage: ','พื้นที่เบราว์เซอร์: ')+fmtBytes(estimate.usage)+' used / '+fmtBytes(estimate.quota)+' quota';if(navigator.gpu){let adapter=await navigator.gpu.requestAdapter();modelNotice=adapter?.features.has('shader-f16')?tx('GPU adapter and shader-f16 supported.','GPU รองรับ shader-f16'):tx('WebGPU adapter or shader-f16 unavailable; model loads may not work.','GPU หรือ shader-f16 ไม่พร้อม อาจรันโมเดลไม่ได้')}else modelNotice=tx('WebGPU is unavailable.','ไม่พบ WebGPU')}catch(e){modelNotice='Storage / GPU check failed: '+String(e.message).slice(0,160)}if(page==='models')render()
}
function localSetMode(mode){cloudEnabled=false;apiKey='';localAI.setMode(mode)}
async function localManagerAction(action,arg){
 try{
  if(action==='mode'){localSetMode(arg);return}
  if(action==='preset'){cloudEnabled=false;apiKey='';localAI.preset(arg);modelNotice=tx('Preset selected. Download the selected models individually.','เลือกโหมดแล้ว ดาวน์โหลดโมเดลที่เลือกทีละตัว');render();return}
  if(action==='refresh'){await localRefresh();return}
  if(action==='cancel'){localAI.cancel();return}
  if(action==='release'){localAI.release();return}
  if(!localAI.models[arg])return;
  if(action==='download'){
   const m=localAI.models[arg];
   confirmModal('Download '+m.name+'?',tx('Download '+m.size+' from Hugging Face using Wi-Fi. Browser and GPU memory must have enough space. Review the linked model license before continuing.','ดาวน์โหลด '+m.size+' จาก Hugging Face ผ่าน Wi-Fi ควรมีพื้นที่และหน่วยความจำเพียงพอ โปรดตรวจสอบใบอนุญาตใน model card ก่อนดำเนินการ'),async()=>{
    closeModal();modelNotice='';delete testResults[arg];
    try{await localAI.download(arg);localAI.setMode('local');cloudEnabled=false;apiKey='';modelNotice=m.name+' cached. Run a self-test.'}
    catch(e){modelNotice=String(e.message).slice(0,240)}
    await localAI.refresh().catch(()=>{});if(page==='models')render()
   });return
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
