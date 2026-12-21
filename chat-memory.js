'use strict';
// DB v2: chat metadata and Blobs are isolated from the athlete vault. No model cache changes.
const ChatMemory=(()=>{
 const C=NAKSUChatContext, stores=['chat_messages','chat_attachments','chat_sessions','chat_memory'];
 let session='default',sessions=[],memory=[],offset=0,images=new Map(),budget=4096,urls=new Map(),lastCleanup=0;
 const read=(d,s)=>new Promise((resolve,reject)=>{const q=d.transaction(s).objectStore(s).getAll();q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
 const keys=(d,s)=>new Promise((resolve,reject)=>{const q=d.transaction(s).objectStore(s).getAllKeys();q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
 const commit=(d,names,fn)=>new Promise((resolve,reject)=>{try{const t=d.transaction(names,'readwrite');t.oncomplete=()=>resolve();t.onerror=t.onabort=()=>reject(t.error||Error('Chat transaction failed'));fn(t)}catch(e){reject(e)}});
 function upgrade(d){for(const s of stores)if(!d.objectStoreNames.contains(s))d.createObjectStore(s,{keyPath:'id'})}
 const clean=m=>{const {image,...out}=m;return {...out,sessionId:typeof m.sessionId==='string'?m.sessionId:'default',createdAt:C.timestamp(m)}};
 const blob=uri=>{if(!/^data:image\/jpeg;base64,/.test(uri||''))return null;try{const bin=atob(uri.split(',')[1]);return new Blob([Uint8Array.from(bin,c=>c.charCodeAt(0))],{type:'image/jpeg'})}catch{return null}};
 const revoke=()=>{for(const u of urls.values())URL.revokeObjectURL(u);urls.clear()};
 function resetView(){offset=0;revoke()}
 function visible(rows){return C.trim(rows).filter(m=>m.sessionId===session)}
 function pageRows(rows){const a=visible(rows),end=Math.max(0,a.length-offset);return a.slice(Math.max(0,end-30),end)}
 function hasOlder(rows){return visible(rows).length>offset+30}
 function hasNewer(){return offset>0}
 function more(rows){if(hasOlder(rows))offset+=30}
 function newer(){offset=Math.max(0,offset-30)}
 function active(){return session}
 function sessionList(){return sessions.slice().sort((a,b)=>b.updatedAt-a.updatedAt)}
 function currentMemory(){return memory.slice()}
 function setting(){return budget}
 async function load(d,vault){
  const old=Array.isArray(vault.messages)?vault.messages:[];let existing;try{existing=await read(d,'chat_messages')}catch(e){throw Error('Read chat messages: '+e.message)}
  const ss=await read(d,'chat_sessions'),mem=await read(d,'chat_memory');
  sessions=ss.filter(x=>x.id!=='__settings');memory=mem.filter(x=>typeof x.text==='string').slice(0,32);budget=ss.find(x=>x.id==='__settings')?.budget||(typeof localAI!=='undefined'&&typeof localAI.deviceProfile==='function'&&localAI.deviceProfile().tier==='lite'?2048:4096);
  const now=Date.now(),all=new Map(existing.filter(m=>C.valid(m,now)).map(m=>[m.id,m]));
  const migrated=[];
  for(const m of C.trim(old,now))if(!all.has(m.id)){const row=clean(m),b=blob(m.image);if(b)row.attachment=true;migrated.push({row,b});all.set(row.id,row)}
  if(!sessions.some(s=>s.id==='default'))sessions.push({id:'default',title:'Coach chat',updatedAt:now});
  for(const row of all.values())if(!sessions.some(s=>s.id===row.sessionId))sessions.push({id:row.sessionId,title:'Coach chat',updatedAt:row.createdAt});
  try{await commit(d,['vault',...stores],t=>{
   for(const m of existing)if(!C.valid(m,now)){t.objectStore('chat_messages').delete(m.id);t.objectStore('chat_attachments').delete(m.id)}
   for(const {row,b} of migrated){t.objectStore('chat_messages').put(row);if(b)t.objectStore('chat_attachments').put({id:row.id,createdAt:row.createdAt,blob:b})}
   for(const s of sessions)t.objectStore('chat_sessions').put(s);
   t.objectStore('vault').put({...vault,messages:[]},'state');
  })}catch(e){throw Error('Migrate chat store: '+e.message)}
  session=sessions.slice().sort((a,b)=>b.updatedAt-a.updatedAt)[0]?.id||'default';resetView();images.clear();
  vault.messages=[...all.values()].sort((a,b)=>a.createdAt-b.createdAt);await expire(d,vault,true);
 }
 async function write(d,vault,m,picture=null){
  const row=clean({...m,sessionId:m.sessionId||session,createdAt:m.createdAt||Date.now()});
  if(!C.valid(row))throw Error('Invalid chat message');
  const b=blob(picture);if(b)row.attachment=true;
  const s=sessions.find(s=>s.id===row.sessionId)||{id:row.sessionId,title:'Coach chat',updatedAt:row.createdAt};
  s.updatedAt=row.createdAt;if(s.title==='Coach chat'&&row.role==='user')s.title=C.text(row.text,40)||'Coach chat';
  if(!sessions.some(x=>x.id===s.id))sessions.push(s);
  if(d)await commit(d,['chat_messages','chat_attachments','chat_sessions'],t=>{t.objectStore('chat_messages').put(row);if(b)t.objectStore('chat_attachments').put({id:row.id,createdAt:row.createdAt,blob:b});t.objectStore('chat_sessions').put(s)});
  if(b&&!d)images.set(row.id,b);vault.messages.push(row);return row;
 }
 async function expire(d,vault,force=false){
  const now=Date.now();if(!force&&now-lastCleanup<60000)return false;lastCleanup=now;
  const old=vault.messages||[],live=C.trim(old,now),changed=old.length!==live.length;
  if(changed){vault.messages=live;const keep=new Set(live.map(m=>m.id));for(const [k] of images)if(!keep.has(k))images.delete(k);revoke()}
  if(d){
   const rows=await read(d,'chat_messages'),attachments=await keys(d,'chat_attachments'),liveIds=new Set(rows.filter(m=>C.valid(m,now)).map(m=>m.id));
   const expired=rows.filter(m=>!liveIds.has(m.id)),orphan=attachments.filter(id=>!liveIds.has(id));
   const activeIds=new Set(rows.filter(m=>liveIds.has(m.id)).map(m=>m.sessionId));
   const expiredSessions=sessions.filter(s=>s.id!=='default'&&s.id!==session&&!activeIds.has(s.id));
   if(expired.length||orphan.length||expiredSessions.length)await commit(d,['chat_messages','chat_attachments','chat_sessions'],t=>{for(const m of expired)t.objectStore('chat_messages').delete(m.id);for(const id of orphan)t.objectStore('chat_attachments').delete(id);for(const s of expiredSessions)t.objectStore('chat_sessions').delete(s.id)});
   sessions=sessions.filter(s=>!expiredSessions.some(x=>x.id===s.id));
   // Session titles derived from messages must not outlive the last retained message.
   for(const s of sessions){const first=rows.find(m=>liveIds.has(m.id)&&m.sessionId===s.id&&m.role==='user');const title=first?C.text(first.text,40):'Coach chat';if(s.title!==title){s.title=title;await commit(d,['chat_sessions'],t=>t.objectStore('chat_sessions').put(s))}}
  }
  return changed;
 }
 async function picture(d,mid){
  if(images.has(mid))return images.get(mid);
  if(!d)return null;
  return new Promise((resolve,reject)=>{const q=d.transaction('chat_attachments').objectStore('chat_attachments').get(mid);q.onsuccess=()=>resolve(C.alive(q.result?.createdAt)?q.result.blob:null);q.onerror=()=>reject(q.error)});
 }
 async function dataURL(d,mid){const b=await picture(d,mid);if(!b)return null;return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(b)})}
 async function hydrate(d,rows,doc){
  revoke();const selected=pageRows(rows).filter(m=>m.attachment);
  for(const m of selected){const el=doc.getElementById('chat-img-'+m.id);if(!el)continue;try{const b=await picture(d,m.id);if(!b||!el.isConnected)continue;const u=URL.createObjectURL(b);urls.set(m.id,u);el.src=u;el.hidden=false}catch{}}
 }
 async function create(d){session=crypto.randomUUID();const s={id:session,title:'Coach chat',updatedAt:Date.now()};sessions.push(s);resetView();if(d)await commit(d,['chat_sessions'],t=>t.objectStore('chat_sessions').put(s));return session}
 function select(id){if(!sessions.some(s=>s.id===id))return false;session=id;resetView();return true}
 async function clear(d,vault,{allMemory=false}={}){
  if(d)await commit(d,allMemory?stores:stores.slice(0,3),t=>{for(const s of allMemory?stores:stores.slice(0,3))t.objectStore(s).clear();if(!allMemory)t.objectStore('chat_sessions').put({id:'__settings',budget})});
  vault.messages=[];session='default';sessions=[{id:'default',title:'Coach chat',updatedAt:Date.now()}];images.clear();resetView();if(allMemory){memory=[];budget=4096}
 }
 async function addMemory(d,value){const v=C.text(value,180);if(!v||memory.length>=32)throw Error('Enter a preference (max 32).');const m={id:crypto.randomUUID(),text:v,confirmedAt:Date.now()};if(d)await commit(d,['chat_memory'],t=>t.objectStore('chat_memory').put(m));memory.push(m)}
 async function editMemory(d,id,value){const v=C.text(value,180),m=memory.find(x=>x.id===id);if(!v||!m)throw Error('Enter a valid preference.');const next={...m,text:v,confirmedAt:Date.now()};if(d)await commit(d,['chat_memory'],t=>t.objectStore('chat_memory').put(next));memory=memory.map(x=>x.id===id?next:x)}
 async function deleteMemory(d,id){if(d)await commit(d,['chat_memory'],t=>t.objectStore('chat_memory').delete(id));memory=memory.filter(m=>m.id!==id)}
 async function setBudget(d,n){if(![2048,4096,8192].includes(n))return;budget=n;if(d)await commit(d,['chat_sessions'],t=>t.objectStore('chat_sessions').put({id:'__settings',budget:n}))}
 return {upgrade,load,write,expire,hydrate,dataURL,visible,pageRows,active,sessionList,currentMemory,setting,create,select,clear,addMemory,editMemory,deleteMemory,setBudget,more,newer,hasOlder,hasNewer,resetView};
})();
