'use strict';
// Conversation orchestration uses the same local scheduler, strict extraction and manual-confirmation UI.
// Model-written language is restricted to acknowledgements/clarification, never prescriptions or calculated facts.
const ChatCoach=(()=>{
 const C=NAKSUChatContext;
 const tr=(en,th,text='')=>/[\u0e00-\u0e7f]/.test(text)||isTH()?th:en;
 function facts(input,intent){
  const a=[],profile=data.profile,days=Object.entries(data.days||{}).sort((x,y)=>y[0].localeCompare(x[0])).slice(0,7);
  if(profile?.goal)a.push('Goal: '+C.text(profile.goal,80));
  if(profile?.event)a.push('Event: '+C.text(profile.event,80));
  if(profile?.eventDate)a.push('Event date: '+C.text(profile.eventDate,20));
  if(intent==='training'||intent==='recovery'||intent==='progress'||intent==='other'){
   for(const [date,d] of days.slice(0,3)){
    if(d.exercise?.length)a.push(date+': '+d.exercise.slice(-3).map(x=>C.text(x.name,45)+' '+(Number.isFinite(x.minutes)?x.minutes+' min':'duration unrecorded')).join(', '));
    if(d.sleep&&Number.isFinite(d.sleep.minutes))a.push(date+': sleep '+d.sleep.minutes+' min');
   }
  }
  if(intent==='nutrition'||intent==='progress'){
   const d=data.days?.[today()];if(d?.food?.length)a.push('Today confirmed food entries: '+d.food.length);
  }
  if(intent==='race')for(const g of (data.raceGoals||[]).filter(x=>x.status==='Planned').slice(0,2))a.push('Planned event: '+C.text(g.name||g.event||g.distance,60)+' '+C.text(g.date,20));
  return a.slice(0,8);
 }
 function makeEnvelope(type,input,opts,intent='other'){
  const ctx=C.compact((opts.history||[]).filter(m=>m.id!==opts.currentId),opts.session,Date.now(),8,input);
  return C.envelope({type,input,...ctx,facts:facts(input,intent),memory:ChatMemory.currentMemory().map(m=>m.text),language:/[\u0e00-\u0e7f]/.test(input)||isTH()?'th':'en',budget:ChatMemory.setting()});
 }
 const failure=(text,reason)=>({text:tr('Local AI could not complete this request. '+reason,'AI ในเครื่องประมวลผลไม่สำเร็จ กรุณาลองใหม่หรือใช้การบันทึกด้วยตนเอง',text),provider:'Rules Engine · Local AI unavailable'});
 async function infer(provider,type,input,picture,opts,intent){
  // Cloud consent remains limited to the CURRENT user message and image; never send history or vault.
  if(provider.mode==='cloud'){
   const p=C.envelope({type,input,language:isTH()?'th':'en',budget:4096});
   const prompt=C.fit(p,s=>Math.ceil(s.length/2),320).prompt;
   const raw=await strictProviderJSON(provider,picture?'vision':'text',prompt,picture,opts.signal);
   if(!C.validReply(raw,type)||SafetyEngine.classify(raw.reply||raw.description))throw Error('Invalid conversational result');return raw;
  }
  const result=await localAI.inferRouted(picture?'vision':'text',makeEnvelope(type,input,opts,intent),picture,opts.signal,320,raw=>{
   const v=parseLocalJSON(raw);return {accepted:C.validReply(v,type)&&!SafetyEngine.classify(v.reply||v.description),value:v};
  });
  provider.name=result.modelName;provider.attempts=result.attempts;return result.value;
 }
 function grounded(intent,text){
  if(intent==='safety')return localRuleResponse('safety',text);
  const rule=localRuleResponse(intent,text),d=data.days?.[today()];
  if(intent==='training'||intent==='recovery'||intent==='progress'){
   const ctx=safetyContext();
   if(ctx.level==='hold'||ctx.code==='urgent')return {text:ctx.text,provider:'Rules Engine'};
   if(currentRaceWeek())return {text:SafetyEngine.message('race',isTH()||/[\u0e00-\u0e7f]/.test(text)),provider:'Rules Engine'};
   // Actual recorded evidence only; no generated exercise targets.
   const relevant=facts(text,intent).filter(s=>/^\d{4}-\d{2}-\d{2}:/.test(s)).slice(0,2);
   if(relevant.length)rule.text+= '\n'+tr('Recent logged records: ','ข้อมูลที่บันทึกล่าสุด: ',text)+relevant.join(' · ');
  }
  if(intent==='nutrition'&&d?.food?.length&&/today|วันนี้|remaining|เหลือ|ยอดรวม/i.test(text)){
   const v=totals(d);rule.text+='\n'+tr('Confirmed today: ','ยอดบันทึกจริงวันนี้: ',text)+fmt(v.kcal)+' kcal · P '+fmt(v.p)+' g · C '+fmt(v.c)+' g · F '+fmt(v.f)+' g';
  }
  return rule;
 }
 function explicitType(text){
  if(/workout|treadmill|running.*(?:summary|screen)|exercise|garmin|strava|workout summary|ผล(?:การ)?(?:วิ่ง|ซ้อม|ออกกำลัง)|หน้าจอ(?:การวิ่ง|เครื่อง)|ลู่วิ่ง|บันทึกการฝึก/i.test(text))return 'workout';
  if(/food|meal|nutrition|ingredient|label|dish|อาหาร|กิน|มื้อ|ฉลาก|โภชนาการ|แคลอรี|โปรตีน/i.test(text))return 'food';
  return null;
 }
 async function extract(type,text,picture,provider,opts,observation=''){
  const guard=SafetyEngine.classify(text);if(guard)return localRuleResponse('safety',text);
  // A workout image is not proof of completed duration. Let the athlete attest in the existing review flow.
  if(type==='workout'&&picture&&!/\d+(?:\.\d+)?\s*(?:h\b|hr|hours?|m\b|min|minutes?|s\b|sec|seconds?|นาที|ชม|ชั่วโมง|วินาที)/i.test(text)){
   return {text:tr('I can examine this workout record. Confirm the completed duration is readable in the photo, or enter the actual duration before extraction.','ตรวจสอบภาพการออกกำลังกายได้ กรุณายืนยันว่าอ่านระยะเวลาที่ทำจริงได้จากภาพ หรือระบุระยะเวลาก่อนสกัดข้อมูล',text),imageObservation:observation||'Workout image, duration unconfirmed',reviewType:'workout',sourceMessageId:opts.currentId,provider:provider.name};
  }
  const raw=await strictProviderJSON(provider,picture?'vision':'text',StrictExtraction.prompt(type,text,!!picture),picture,opts.signal,r=>StrictExtraction.accepts(r,type,text,{image:!!picture,readableEvidence:false}));
  const result=StrictExtraction.normalize(raw,type,text,provider.name,{image:!!picture,readableEvidence:false});
  const attr=provider.name+' + Rules Engine'+(type==='food'?' + Nutrition KB':'');
  const base={imageObservation:observation||(picture?type+' image: '+C.text(result.record?.name||result.name||'details need confirmation',100):undefined),provider:attr};
  if(result.ready)return {...base,text:tr('I extracted a draft. Review the evidence and values before saving.','สกัดข้อมูลเป็นฉบับร่างแล้ว ตรวจสอบหลักฐานและค่าก่อนยืนยันบันทึก',text),...(type==='food'?{meal:result.record}:{workout:result.record}),sourceMessageId:opts.currentId};
  if(result.dishId)return {...base,text:result.reason,dishId:result.dishId};
  return {...base,text:result.reason,reviewType:type,sourceMessageId:opts.currentId};
 }
 async function answer(text,picture,opts){
  const direct=localRouteIntent(text),guard=SafetyEngine.classify(text);
  if(guard||direct==='safety')return localRuleResponse('safety',text);
  const provider=localProvider(picture?'vision':'text'),est=text.match(/^\s*(?:estimate|ประเมิน)\s*[:：]\s*(.+)$/is);
  const previous=ChatMemory.visible(opts.history||[]).filter(m=>m.id!==opts.currentId).slice(-8);
  // Safety checks cannot be bypassed by follow-up pronouns after an unresolved urgent/hold/restriction message.
  const priorGuard=previous.slice(-4).reverse().find(m=>m.role==='user'&&SafetyEngine.classify(m.text));
  if(priorGuard&&!/หายแล้ว|แพทย์.*อนุญาต|cleared by (?:my )?doctor/i.test(text))return localRuleResponse('safety',priorGuard.text);
  if(!picture){
   const v=checkPreviewText(text);
   if(v.name&&[v.kcal,v.p,v.c,v.f].every(x=>x!==null&&Number.isFinite(x)&&x>=0))return {...localAnswer(text,null),provider:'Rules Engine'};
   const dish=NutritionKB.matchDish(est?est[1]:text);if(dish)return {text:tr('Review the recipe template before logging.','ตรวจสอบสูตรและปริมาณก่อนบันทึก',text),dishId:dish.id,provider:'Nutrition KB + Rules Engine'};
  }
  if(!provider.ready)return {...grounded(direct||'other',text),text:tr('No verified compatible AI is ready. ','ยังไม่มีโมเดลที่พร้อมใช้งาน ',text)+grounded(direct||'other',text).text,provider:'Rules Engine · AI not ready',...(picture?{reviewType:explicitType(text)||'food',sourceMessageId:opts.currentId}:{})};
  try{
   if(picture){
    let kind=explicitType(text),observation='';
    if(!kind||kind==='workout'){const specified=kind;const v=await infer(provider,'image',text||'Describe the attached photo.',picture,opts,'other');kind=specified||v.kind;observation=v.description;}
    if(kind==='food'||kind==='workout'){
     const result=await extract(kind,text,picture,provider,opts,observation);
     return {...result,sourceMessageId:opts.currentId};
    }
    return {text:observation,imageObservation:observation,provider:provider.name+' · Vision'};
   }
   if(est)return await extract('food',est[1],null,provider,opts);
   if(/^\s*(?:log workout|บันทึกการฝึก|บันทึกการออกกำลังกาย)\s*[:：]/i.test(text))return await extract('workout',text,null,provider,opts);
   // Both LFM text and Qwen fallback participate in normal chat, not only unknown intents.
   const v=await infer(provider,'conversation',text,null,opts,direct||'other'),intent=direct||v.intent;
   const rule=grounded(intent,text),prefix=v.reply.trim();
   let response=intent==='other'?prefix:prefix+'\n'+rule.text;
   if(/(?:what|which).*(?:goal|preference|remember)|จำ.*(?:อะไร|เป้าหมาย)|เป้าหมาย.*(?:อะไร|คือ)/i.test(text)){
    const info=[...facts(text,'other').filter(x=>/^(?:Goal|Event)/.test(x)),...ChatMemory.currentMemory().map(m=>m.text)].slice(0,6);if(info.length)response+='\n'+tr('Saved goals and confirmed preferences: ','เป้าหมายและความจำที่ยืนยันแล้ว: ',text)+info.join(' · ');
   }
   return {text:response,provider:provider.name+' + Rules Engine',intent};
  }catch(e){
   if(e.name==='AbortError')throw e;
   const result=failure(text,'Try again or use manual logging.');
   if(picture)Object.assign(result,{reviewType:explicitType(text)||'food',sourceMessageId:opts.currentId});
   return result;
  }
 }
 return {answer,makeEnvelope,grounded,explicitType};
})();
