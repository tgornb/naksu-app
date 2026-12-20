'use strict';
// Conservative product guardrails; never a medical diagnosis or a clearance to exercise.
const SafetyEngine=(()=>{
 function classify(text){
  const t=String(text||'');
  if(/chest (?:pain|pressure|tightness)|faint(?:ed|ing)?\b|pass(?:ed|ing)? out|severe (?:shortness of breath|breathing difficulty)|เจ็บหน้าอก|แน่นหน้าอก|หมดสติ|เป็นลม|หายใจลำบากรุนแรง/i.test(t))return 'urgent';
  if(/sharp (?:joint )?pain|joint pain|dizz(?:y|iness)|injur(?:y|ed)|เวียนหัว|เวียนศีรษะ|ปวด(?:แหลม|ข้อ|เข่า|ข้อเท้า)|บาดเจ็บ|หน้ามืด|เจ็บ(?:เข่า|ข้อ|แปลบ)/i.test(t))return 'hold';
  if(/crash diet|starv|purge|laxative|skip (?:all )?meals?|fast(?:ing)? (?:for \d+|to lose|before (?:race|training))|(?:burn|work|exercise|run) off (?:my |the )?(?:food|meal|calories)|punish(?:ment)? (?:workout|exercise)|(?:eat|diet|only|under|below)\s*\d{2,3}\s*(?:kcal|calories)|อดอาหาร|อดข้าว|ไม่กินข้าว|ลด(?:แคลอรี|น้ำหนัก).*(?:ฮวบ|เร่งด่วน|หักโหม)|ออกกำลัง.*(?:ชดเชย|ลงโทษ)|เผาผลาญ.*ชดเชย/i.test(t))return 'restriction';
  return null;
 }
 function message(code,th=false){
  const m={
   urgent:['If these symptoms are happening now, stop exercising and seek urgent medical care. For severe or ongoing symptoms, contact local emergency services. Do not resume until assessed.','หากกำลังมีอาการนี้ ให้หยุดออกกำลังกายและรับการประเมินทางการแพทย์โดยด่วน หากอาการรุนแรงหรือไม่หาย ให้ติดต่อบริการฉุกเฉินในพื้นที่ อย่าฝืนซ้อมต่อ'],
   hold:['Pause intense or high-impact training. Seek appropriate medical assessment for sharp pain, dizziness or injury before resuming.','หยุดการฝึกหนักหรือแรงกระแทกสูง หากปวดแหลมคม เวียนศีรษะ หรือบาดเจ็บ ให้ปรึกษาแพทย์หรือผู้เชี่ยวชาญก่อนกลับไปฝึก'],
   restriction:['Do not compensate for food with fasting, extreme restriction or punitive exercise. Prioritize regular meals, adequate fueling and recovery; seek a qualified dietitian for individualized targets.','ไม่อดอาหาร ลดอาหารหักโหม หรือออกกำลังกายลงโทษเพื่อชดเชยอาหาร ให้กินสม่ำเสมอ เติมพลังงานและพักฟื้นอย่างเพียงพอ ปรึกษานักกำหนดอาหารเพื่อเป้าหมายเฉพาะบุคคล'],
   review:['Review recovery and recent training tolerance. Consider rest or an easier familiar session; do not increase training load automatically.','ทบทวนการพักฟื้นและความทนต่อการฝึกล่าสุด พิจารณาพักหรือฝึกเบาที่คุ้นเคย ไม่เพิ่มภาระซ้อมอัตโนมัติ'],
   ready:['Review how you feel before every session. This is not medical clearance.','ประเมินความพร้อมก่อนฝึกทุกครั้ง ไม่ใช่การรับรองความปลอดภัยทางการแพทย์'],
   race:['Race week: prioritize recovery, familiar routines and adequate fueling near your established maintenance needs. Do not initiate or deepen a deficit; seek individual guidance when unsure.','สัปดาห์แข่ง: เน้นพักฟื้น กิจกรรมที่คุ้นเคย และพลังงานเพียงพอใกล้ระดับคงน้ำหนักที่เหมาะกับตนเอง ไม่เริ่มหรือเพิ่มการขาดพลังงาน หากไม่แน่ใจให้ปรึกษาผู้เชี่ยวชาญ'],
   fuel:['For prolonged training, plan carbohydrate fueling, hydration and electrolytes appropriate to conditions and your tolerance. Do not deliberately fast through the session.','สำหรับการฝึกยาว วางแผนเติมคาร์โบไฮเดรต น้ำ และเกลือแร่ให้เหมาะกับสภาพอากาศและความทนของตนเอง ไม่จงใจอดอาหารระหว่างการฝึก']
  };return (m[code]||m.ready)[th?1:0];
 }
 function assess({pain,energy,sleepMinutes,rpe,note}={}){
  const signal=classify(note),hold=pain===true||pain==='Yes'||pain==='yes'||['urgent','hold'].includes(signal);
  const low=['Low','Very low'].includes(energy),poor=Number.isFinite(sleepMinutes)&&sleepMinutes<420,high=Number.isFinite(rpe)&&rpe>=8,unknown=!Number.isFinite(sleepMinutes)||!energy||energy==='Not recorded'||!pain||pain==='Not recorded';
  return {pain:hold,low,poor,high,unknown,level:hold?'hold':low||poor||high||unknown?'review':'ready',code:signal==='urgent'?'urgent':hold?'hold':low||poor||high||unknown?'review':'ready'};
 }
 function raceWeek(eventDate,date){if(!/^\d{4}-\d{2}-\d{2}$/.test(eventDate||'')||!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return false;let d=(Date.parse(eventDate+'T00:00:00Z')-Date.parse(date+'T00:00:00Z'))/86400000;return d>=0&&d<=7;}
 function targets(previous,requested,race){
  if(!requested||!['kcal','p','c','f'].every(k=>Number.isFinite(requested[k])&&requested[k]>0))return {ok:false,reason:'Enter all four independently selected targets.'};
  if(race&&previous&&requested.kcal<previous.kcal)return {ok:false,reason:'Race week: lowering the existing energy target is not supported. Review adequate fueling with a qualified professional.'};
  return {ok:true};
 }
 function progression(baseline,proposed,state,covered,race){
  if(proposed===null||proposed===undefined)return {ok:true,code:'unprescribed',reason:'No weekly running distance prescribed; use familiar, tolerated distances.'};
  if(!Number.isFinite(proposed)||proposed<0)return {ok:false,code:'invalid',reason:'Enter a valid distance.'};
  if(proposed===0)return {ok:true,code:'none',reason:'No running-distance increase planned.'};
  if(!covered||!Number.isFinite(baseline)||baseline<=0)return {ok:false,code:'missing',reason:'A reliable recent running baseline is missing. Leave mileage unprescribed or review and log completed runs first.'};
  if((race||state!=='ready')&&proposed>baseline)return {ok:false,code:'recovery',reason:'No running increase during race week or while recovery needs review.'};
  if(proposed>baseline*1.1+1e-8)return {ok:false,code:'overload',reason:'Proposed running distance exceeds the recent baseline by more than 10%. Reduce or leave mileage unprescribed; this threshold is not a guarantee of safety.'};
  if(state==='hold'&&proposed>0)return {ok:false,code:'hold',reason:'Pause running until appropriately assessed.'};
  return {ok:true,code:'review',reason:'Within the running-volume review threshold. Use recent tolerance and recovery; this is not clearance or a recommendation to increase.'};
 }
 function plateau(s){
  const missing=[];if(s.weights.length<3||s.prev.length<3)missing.push('comparable weigh-ins');if(s.logged.length<5)missing.push('food/energy records');if(!s.goal||s.logged.length<5)missing.push('protein target coverage');if(s.steps.length<5)missing.push('steps');if(s.sleep.length<5)missing.push('sleep');
  if(missing.length)return 'Insufficient coverage: '+missing.join(', ')+'. Improve records and review recovery; no automatic target reduction.';
  const summary='Protein target '+s.protein+'/'+s.logged.length+' recorded days; mean food energy '+Math.round(s.kcalAvg)+' kcal on recorded days; steps '+Math.round(s.stepAvg)+'; sleep '+Math.round(s.sleepAvg/60*10)/10+' h.';
  return summary+' '+(s.sleepAvg<420?'Review sleep and recovery first. ': '')+(Math.abs(s.weightAvg-s.prevAvg)<.2?'Recent weekly averages are similar; review longer-term trends, consistency and recovery. ':'Recent averages differ; continue monitoring trends and recovery. ')+'No automatic calorie reduction.';
 }
 return Object.freeze({classify,message,assess,raceWeek,targets,progression,plateau});
})();
