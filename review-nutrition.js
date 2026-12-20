'use strict';
// Drafts are reviewed before any vault write; manual ingredients use the same KB.
function nutritionDetails(record){
 return record.items?.length?'<div class="nutrition-evidence">'+record.items.map(i=>'<div class="settings-row"><div><b>'+esc(isTH()?NutritionKB.lookup(i.foodId)?.th||i.name:i.name)+'</b><p>'+esc(i.portion)+' · '+esc(i.cookingMethod)+' · '+esc(i.weightEvidence||'user selected')+'</p><a href="'+esc(NutritionKB.lookup(i.foodId)?.url||'https://fdc.nal.usda.gov/')+'" target="_blank" rel="noopener noreferrer"> USDA FDC '+esc(i.foodId)+'</a></div><b>'+fmt(i.kcal)+' kcal</b></div>').join('')+'<p class="small muted">'+esc(record.kbVersion||'')+' · '+tx('Reference values and portion estimates may differ from actual food.','ค่าฐานข้อมูลและการประมาณปริมาณอาจต่างจากอาหารจริง')+'</p></div>':record.labelFacts?'<div class="note">'+tx('Review the original label and serving count: ','ตรวจสอบฉลากจริงและจำนวนหน่วย: ')+esc(record.portion)+'</div>':'';
}
function showPhotoDraft(s,record){
 const food=s.type==='food';
 showModal(tx('Review extracted draft','ตรวจสอบข้อมูลที่สกัด'),'<div class="card-row">'+avatar()+'<div><h3>'+esc(record.name)+'</h3><p class="muted small">'+esc(s.date)+' · '+esc(record.provider)+'</p></div></div>'+(food?nutritionDetails(record)+budgetRows(record,s.date):'<div class="receipt-metrics">'+receiptMetric('Duration',fmt(record.minutes),'min')+receiptMetric('Distance',record.distanceKm??'—','km')+receiptMetric('Energy',record.kcal??'—','kcal')+receiptMetric('RPE',record.rpe??'—','/10')+'</div><p class="small muted">'+tx('Check the original workout summary; unknown fields remain blank.','ตรวจสอบผลออกกำลังกายต้นฉบับ ช่องที่ไม่ทราบจะไม่ใส่ค่า')+'</p>'+(record.minutes>=60?'<div class="note">'+esc(SafetyEngine.message('fuel',isTH()))+'</div>':''))+'<div class="note warn">'+tx('Confirm the actual portion, preparation or recorded activity. Nothing has been saved yet.','ยืนยันปริมาณ วิธีปรุง หรือกิจกรรมที่เกิดขึ้นจริง ขณะนี้ยังไม่มีข้อมูลถูกบันทึก')+'</div><div class="form-actions">'+photoBtn(tx('Edit manually','แก้ไขเอง'),'fallback','secondary')+(food&&record.items?.length?'<button type="button" class="btn secondary" id="edit-catalog">'+tx('Edit ingredients','แก้ไขส่วนผสม')+'</button>':'')+'<button type="button" class="btn" id="confirm-photo">'+tx('Confirm & save','ยืนยันและบันทึก')+'</button></div>',true);
 $('confirm-photo').onclick=()=>confirmPhotoDraft(s);
 if($('edit-catalog'))$('edit-catalog').onclick=()=>catalogMealModal(s.date,record,s);
}
async function confirmPhotoDraft(s){
 if(photoSession!==s||!s.reviewing||!s.result?.ready||s.committing)return;
 s.committing=true;
 try{
  const entry=await persistPhoto(s,s.result.record);
  if(!entry){toast('This photo is already logged.');return}
  photoSession=null;closeModal();render();showCaptureReceipt(s,entry);toast(tx('Saved to Local Vault.','บันทึกลง Local Vault แล้ว'));
 }catch{toast('Could not save. Draft retained. Try again.')}finally{s.committing=false}
}
function reviewCoachMeal(record){
 showModal(tx('Review calculated meal','ตรวจสอบมื้ออาหาร'),'<h3>'+esc(record.name)+'</h3>'+nutritionDetails(record)+budgetRows(record)+'<div class="form-actions">'+btn(tx('Cancel','ยกเลิก'),'close-modal','secondary')+'<button type="button" class="btn secondary" id="edit-coach-catalog">'+tx('Edit ingredients / manual','แก้ไขหรือกรอกเอง')+'</button><button type="button" id="confirm-coach-meal" class="btn">'+tx('Confirm & save','ยืนยันและบันทึก')+'</button></div>',true);
 $('edit-coach-catalog').onclick=()=>record.items?.length?catalogMealModal(today(),record):foodModal({...record,kbVersion:undefined,labelFacts:undefined,items:undefined,source:'Manual entry'});
 $('confirm-coach-meal').onclick=async()=>{if(record.messageId&&Object.values(data.days).some(d=>d.food.some(x=>x.messageId===record.messageId)))return toast('Draft already logged.');let button=$('confirm-coach-meal');button.disabled=true;let snapshot=structuredClone(data);try{addFood(record);if(!db)throw Error();await dbPut('vault','state',data);closeModal();render();toast('Meal saved to Local Vault.')}catch{data=snapshot;button.disabled=false;toast('Could not save. Draft retained.')}};
}
function catalogMealModal(dt=today(),initial={},session=null){
 if(!requireProfile())return;
 if(!validDate(dt)||dt>today())return;
 let rows=initial.items?.length?initial.items.map(i=>({id:i.foodId,grams:i.weightG})):[{id:'',grams:''}];
 let meal=initial.name||'',saving=false;
 function draw(){
  showModal(tx('Nutrition Knowledge Base','ฐานข้อมูลโภชนาการ'),'<p class="small muted">'+tx('Select the matching preparation and edible weight in grams, including added oils and sauces. Unknown foods require manual entry.','เลือกอาหารตามวิธีปรุงและน้ำหนักส่วนที่กินได้เป็นกรัม รวมถึงน้ำมันและซอส หากไม่มีในฐานข้อมูล ให้กรอกเอง')+'</p><form id="catalog-form">'+field(tx('Meal name','ชื่อมื้อ'),'catalog-name',meal,'text','required maxlength="100"',true)+'<div id="catalog-rows">'+rows.map((r,i)=>'<div class="form-grid"><div class="field"><label>'+tx('Ingredient','ส่วนประกอบ')+'</label><select name="ingredient-'+i+'" required><option value="">'+tx('Choose food','เลือกอาหาร')+'</option>'+NutritionKB.entries.map(k=>'<option value="'+k.id+'" '+(k.id===r.id?'selected':'')+'>'+esc(isTH()?k.th:k.name)+'</option>').join('')+'</select></div>'+field(tx('Grams','กรัม'),'grams-'+i,r.grams,'number','required min=".1" max="5000" step=".1"')+'</div>').join('')+'</div><div class="form-actions"><button type="button" class="btn secondary" id="catalog-add">'+tx('+ Ingredient','+ ส่วนผสม')+'</button><button type="button" class="btn secondary" id="catalog-remove" '+(rows.length===1?'disabled':'')+'>'+tx('Remove last','ลบรายการท้าย')+'</button></div><div class="note">'+tx('Sources: USDA FoodData Central, preparation-specific SR Legacy entries.','ที่มา: USDA FoodData Central, รายการ SR Legacy แยกตามวิธีปรุง')+'</div><div class="form-actions">'+btn(tx('Cancel','ยกเลิก'),'close-modal','secondary')+'<button type="submit" class="btn">'+tx('Calculate & review','คำนวณและตรวจสอบ')+'</button></div></form>',true);
  function read(){let fd=new FormData($('catalog-form'));meal=String(fd.get('catalog-name')||'');rows=rows.map((_,i)=>({id:fd.get('ingredient-'+i),grams:fd.get('grams-'+i)}))}
  $('catalog-add').onclick=()=>{read();if(rows.length<20)rows.push({id:'',grams:''});draw()};
  $('catalog-remove').onclick=()=>{read();if(rows.length>1)rows.pop();draw()};
  $('catalog-form').onsubmit=e=>{e.preventDefault();read();let items=rows.map(r=>NutritionKB.calculate(r.id,Number(r.grams)));if(!meal.trim()||items.some(i=>!i)){toast('Select each food and its weight.');return}
   let record={name:meal.trim(),items:items.map(i=>({...i,weightEvidence:'user_confirmed'})),...NutritionKB.sum(items),portion:items.map(i=>i.portion).join(' + '),source:'Nutrition KB · user selected',kbVersion:NutritionKB.version,estimated:true,provider:session?.result?.record?.provider||initial.provider||'Rules Engine',messageId:initial.messageId};
   if(session&&photoSession===session){session.result={ready:true,record};session.reviewing=true;showPhotoDraft(session,record);return}
   showModal(tx('Review calculated meal','ตรวจสอบมื้ออาหาร'),'<h3>'+esc(record.name)+'</h3>'+nutritionDetails(record)+budgetRows(record,dt)+'<div class="form-actions"><button class="btn secondary" type="button" id="catalog-back">'+tx('Edit','แก้ไข')+'</button><button class="btn" type="button" id="catalog-save">'+tx('Confirm & save','ยืนยันและบันทึก')+'</button></div>',true);
   $('catalog-back').onclick=draw;
   $('catalog-save').onclick=async()=>{if(saving)return;if(record.messageId&&Object.values(data.days).some(d=>d.food.some(x=>x.messageId===record.messageId)))return toast('Draft already logged.');saving=true;let prev=structuredClone(data);try{dayAt(dt).food.push({id:id(),...record,emoji:'🍽️',time:new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})});if(!db)throw Error();await dbPut('vault','state',data);closeModal();render();toast('Saved to Local Vault.')}catch{data=prev;saving=false;toast('Could not save. Draft retained.')}};
  };
 }
 draw();
}
