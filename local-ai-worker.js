// Runs in a dedicated module worker. No inference requests go to remote APIs.
import './local-models.js?v=0.9.0';
import './model-download-core.js?v=0.9.0';
import './model-vault.js?v=0.9.0';
import './runtime-assets.js?v=0.9.0';
import './chat-context.js?v=0.9.0';
const base=new URL('./',self.location.href).href;
let runtime, active=null, processor=null, model=null, generator=null, busy=false;
const emit=(type,id,extra={})=>self.postMessage({type,id,...extra});
async function release(){
 if(generator)await generator.dispose();
 else if(model)await model.dispose();
 generator=model=processor=null;active=null;
}
async function load(spec,allowDownload,id,verify=false){
 if(!allowDownload){
  const state=await NAKSUModelVault.inspect(base,spec.id);
  if(verify?!['ready','verify'].includes(state.status):state.status!=='ready')throw Error('Cached model requires verification or repair. Open Model Manager.');
 }
 if(active===spec.id&&!verify&&!allowDownload)return;
 await release();
 const adapter=await navigator.gpu?.requestAdapter();
 if(!adapter)throw Error('WebGPU unavailable. Use a current Chrome browser or manual logging.');
 if(!adapter.features.has('shader-f16'))throw Error('GPU does not support shader-f16 required by these model builds.');
 const cacheName=await NAKSUModelVault.getKey(base,spec.id),cache=await caches.open(cacheName);
 emit('progress',id,{stage:'Runtime',file:'Transformers.js'});
 runtime??=await NAKSURuntimeAssets.load(base,{allowNetwork:allowDownload||verify&&navigator.onLine!==false,progress:file=>emit('progress',id,{stage:'Offline runtime',file})});
 const {env,pipeline,AutoProcessor,AutoModelForImageTextToText,Qwen3_5ForConditionalGeneration}=runtime;
 NAKSURuntimeAssets.configure(env,{base,spec,cache,cacheName,allowDownload});
 let opts={revision:spec.revision,device:'webgpu',dtype:spec.dtype,local_files_only:!allowDownload,
  progress_callback:p=>emit('progress',id,{stage:p.status,file:String(p.file||p.name||'').split('/').pop(),loaded:p.loaded,total:p.total,percent:p.progress})};
 if(spec.id==='lfm-text'){
  generator=await pipeline('text-generation',spec.repo,opts);
 }else{
  processor=await AutoProcessor.from_pretrained(spec.repo,opts);
  model=await (spec.id==='qwen-lite'?Qwen3_5ForConditionalGeneration:AutoModelForImageTextToText).from_pretrained(spec.repo,opts);
 }
 active=spec.id;
}
async function generate(spec,prompt,image,maxTokens){
 let contextBudget=null;
 if(typeof NAKSUChatContext!=='undefined'&&NAKSUChatContext.isChat(prompt)){
  const tokenizer=generator?.tokenizer||processor?.tokenizer;
  if(!tokenizer||typeof tokenizer.encode!=='function')throw Error('Tokenizer unavailable for context accounting.');
  // Account for the actual chat template as well as reserved completion tokens.
  const count=t=>{
   const turns=generator?[{role:'system',content:'You are a concise structured-data extraction service. Follow the requested output format.'},{role:'user',content:t}]:[{role:'user',content:image?[{type:'image'},{type:'text',text:t}]:[{type:'text',text:t}]}];
   const template=generator?tokenizer:processor;
   const rendered=typeof template.apply_chat_template==='function'?template.apply_chat_template(turns,{tokenize:false,add_generation_prompt:true,enable_thinking:false}):t;
   return tokenizer.encode(typeof rendered==='string'?rendered:t).length+64+(image?768:0);
  };
  const fit=NAKSUChatContext.fit(prompt,count,Math.min(1200,Math.max(8,maxTokens||128)));
  prompt=fit.prompt;contextBudget=fit.budget;
 }
 const settings={max_new_tokens:Math.min(1200,Math.max(8,maxTokens||128)),do_sample:false,repetition_penalty:1.05};
 if(generator){
  const result=await generator([{role:'system',content:'You are a concise structured-data extraction service. Follow the requested output format.'},{role:'user',content:prompt}],{...settings,tokenizer_encode_kwargs:{enable_thinking:false}});
  const value=result[0]?.generated_text;
  return typeof value==='string'?value:value?.at(-1)?.content;
 }
 const content=image?[{type:'image'},{type:'text',text:prompt}]:[{type:'text',text:prompt}];
 const text=processor.apply_chat_template([{role:'user',content}],{add_generation_prompt:true,enable_thinking:false});
 let inputs;
 if(spec.id==='lfm-vision'){
  if(!image)throw Error('Select an image for the vision model.');
  const img=await runtime.load_image(image);
  inputs=await processor(img,text,{add_special_tokens:false});
 }else{
  // Qwen's processor supports both text-only and image-text inputs.
  let img=image?await runtime.RawImage.read(image):null;
  if(img&&Math.max(img.width,img.height)>768){const scale=768/Math.max(img.width,img.height);img=await img.resize(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)))}
  inputs=await processor(text,img??undefined);
 }
 try{
  if(contextBudget&&inputs.input_ids.dims.at(-1)+settings.max_new_tokens>contextBudget)throw Error('Image exceeds current context budget. Select a larger budget or smaller image.');
  const output=await model.generate({...inputs,...settings});
  try{return processor.batch_decode(output.slice(null,[inputs.input_ids.dims.at(-1),null]),{skip_special_tokens:true})[0]}
  finally{output.dispose?.()}
 }finally{for(const tensor of Object.values(inputs))tensor?.dispose?.()}
}
async function verifyModel(spec,id,allowDownload){
 await load(spec,allowDownload,id,true);
 emit('progress',id,{stage:'Device self-test',file:spec.name});
 if(spec.vision){
  const canvas=new OffscreenCanvas(224,224),ctx=canvas.getContext('2d');ctx.fillStyle='#ff0000';ctx.fillRect(0,0,224,224);
  const blob=await canvas.convertToBlob({type:'image/jpeg',quality:.85});
  const data='data:image/jpeg;base64,'+btoa(String.fromCharCode(...new Uint8Array(await blob.arrayBuffer())));
  const result=await generate(spec,'Identify the dominant colour of this image. Reply with one colour word.',data,24);
  if(!/\bred\b/i.test(result||''))throw Error('Vision self-test did not pass; model was not activated.');
 }
 if(spec.text){
  const result=await generate(spec,'Reply with exactly the word READY.',null,24);
  if(!/\bready\b/i.test(result||''))throw Error('Text self-test did not pass; model was not activated.');
 }
 const cache=await NAKSUModelVault.open(base,spec.id);
 await NAKSUModelVault.markVerified(cache,base,spec.id);
 return {installed:true};
}
self.onmessage=async({data:msg})=>{
 const {id,action,modelId,prompt,image,maxTokens}=msg||{};
 if(busy){emit('error',id,{message:'A local AI task is already running.'});return}
 busy=true;
 try{
  if(action==='runtime-check'){emit('progress',id,{stage:'Import cached runtime / compile WASM'});emit('result',id,{value:await NAKSURuntimeAssets.smoke(base)});return}
  const spec=NAKSUModels[modelId];if(!spec)throw Error('Unknown local model.');
  if(action==='download'){emit('result',id,{value:await verifyModel(spec,id,true)});return}
  if(action==='prepare'){emit('result',id,{value:await verifyModel(spec,id,false)});return}
  if(action!=='infer')throw Error('Unknown runtime action.');
  if(image&&!/^data:image\/jpeg;base64,/.test(image))throw Error('Use a locally compressed JPEG image.');
  if(image&&!spec.vision||!image&&!spec.text)throw Error('Selected model cannot process this input.');
  if(typeof prompt!=='string'||!prompt||prompt.length>12000)throw Error('Invalid or oversized prompt.');
  await load(spec,false,id);
  emit('progress',id,{stage:'Inference',file:spec.name});
  let value=await generate(spec,prompt,image,maxTokens);
  if(typeof value!=='string'||!value.trim())throw Error('Model returned no output.');
  emit('result',id,{value:value.slice(0,24000)});
 }catch(e){emit('error',id,{message:String(e?.message||e).slice(0,240)});try{await release()}catch{}}
 finally{busy=false}
};
