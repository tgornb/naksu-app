'use strict';
// The installed shell reports its own version, never the newest remote version.
const NAKSUUpdates=(()=>{
 let registration=null, waiting=null, activating=false, changed=false, remote=null, checking=false, interval=null, started=false;
 const versionParts=v=>typeof v==='string'&&/^\d+\.\d+\.\d+$/.test(v)?v.split('.').map(Number):null;
 function newer(a,b){const aa=versionParts(a),bb=versionParts(b);if(!aa||!bb)return false;for(let i=0;i<3;i++){if(aa[i]!==bb[i])return aa[i]>bb[i]}return false}
 const lang=(en,th)=>typeof isTH==='function'&&isTH()?th:en;
 function busy(){return !!(document.getElementById('modal')?.innerHTML||typeof sending!=='undefined'&&sending||typeof attach!=='undefined'&&attach||document.getElementById('message')?.value?.trim()||typeof photoSession!=='undefined'&&photoSession||typeof localAI!=='undefined'&&localAI.job||typeof NAKSUDownloads!=='undefined'&&NAKSUDownloads.isActive()||typeof NAKSUDiagnostics!=='undefined'&&NAKSUDiagnostics.running)}
 function paint(message=''){
  const el=document.getElementById('release-status');if(!el)return;
  if(waiting||changed){el.hidden=false;el.replaceChildren();const span=document.createElement('span');span.textContent=lang('NAKSU update ready. Save unfinished work before updating.','NAKSU พร้อมอัปเดต บันทึกงานที่ค้างไว้ก่อนอัปเดต');el.append(span);const btn=document.createElement('button');btn.className='btn tiny';btn.type='button';btn.textContent=lang('Update & reload','อัปเดตและโหลดใหม่');btn.onclick=apply;btn.disabled=activating;el.append(btn)}
  else if(message){el.hidden=false;el.replaceChildren();const span=document.createElement('span');span.textContent=message;el.append(span);const close=document.createElement('button');close.className='btn secondary tiny';close.type='button';close.textContent=lang('Dismiss','ปิด');close.onclick=()=>paint();el.append(close)}
  else{el.hidden=true;el.replaceChildren()}
 }
 async function apply(){if(typeof NAKSUDownloads!=='undefined')try{await NAKSUDownloads.refresh()}catch{}if(busy()){if(typeof toast==='function')toast(lang('Finish your open draft or task before updating.','บันทึกหรือปิดงานที่ค้างอยู่ก่อนอัปเดต'));return}
  if(changed&&!waiting){location.reload();return}
  if(waiting){activating=true;waiting.postMessage({type:'SKIP_WAITING'});paint(lang('Updating…','กำลังอัปเดต…'))}
 }
 function inspect(){if(registration?.waiting&&navigator.serviceWorker.controller){waiting=registration.waiting;paint()}}
 async function check(user=false){
  if(checking)return;checking=true;
  try{
   if(!navigator.onLine){if(user)paint(lang('Offline · using installed v','ออฟไลน์ · ใช้เวอร์ชันที่ติดตั้ง v')+NAKSU_RELEASE.version);return}
   if(registration)try{await registration.update()}catch{}
   inspect();
   let response=await fetch(new URL('version.json?check='+Date.now(),document.baseURI),{cache:'no-store',credentials:'same-origin'});if(!response.ok||response.headers.get('X-NAKSU-Offline')==='true')throw Error('Version request failed');
   const data=await response.json();if(!versionParts(data.version))throw Error('Invalid version metadata');remote=data.version;
   if(waiting||changed){paint();return}
   if(newer(remote,NAKSU_RELEASE.version)){paint(lang('New version v','มีเวอร์ชันใหม่ v')+remote+lang(' · downloading update.',' · กำลังดาวน์โหลดอัปเดต'));return}
   if(user)paint(lang('Up to date · v','เป็นเวอร์ชันล่าสุด · v')+NAKSU_RELEASE.version);
  }catch{if(user)paint(lang('Could not check updates. Installed v','ตรวจสอบอัปเดตไม่ได้ ใช้ v')+NAKSU_RELEASE.version)}
  finally{checking=false}
 }
 async function start(){
  if(started)return;started=true;
  if(!('serviceWorker' in navigator))return;
  let wasControlled=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
   if(activating){location.reload();return}
   if(wasControlled){changed=true;waiting=null;paint()}
   wasControlled=true;
  });
  try{
   registration=await navigator.serviceWorker.register('sw.js',{updateViaCache:'none'});inspect();
   registration.addEventListener('updatefound',()=>{const worker=registration.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed')inspect()})});
   window.addEventListener('online',()=>check());document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')check()});interval=setInterval(()=>check(),15*60*1000);check();
  }catch{paint(lang('Offline installation unavailable in this browser.','เบราว์เซอร์นี้ติดตั้งออฟไลน์ไม่ได้'))}
 }
 return Object.freeze({start,check,newer});
})();
