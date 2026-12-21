// Runs in a dedicated module worker. No inference requests go to remote APIs.
import './local-models.js?v=0.9.4';
import './model-download-core.js?v=0.9.4';
import './model-vault.js?v=0.9.4';
import './runtime-assets.js?v=0.9.4';
import './chat-context.js?v=0.9.4';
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
 // Use the pinned ONNX Runtime WebGPU provider's explicit FP32 accumulation
 // option for LFM quantized MatMul. We still use the same FP16 weight artifact.
 // Verification is mandatory because shader-f16 alone is not a correctness test.
 const lfm=spec.id.startsWith('lfm-');
 const session_options=lfm?{executionProviders:[{name:'webgpu',enableMatmulFp32Accumulation:true}],enableGraphCapture:false,extra:{'optimization.disable_specified_optimizers':'ConstantFolding'}}:undefined;
 NAKSURuntimeAssets.configure(env,{base,spec,cache,cacheName,allowDownload});
 let opts={revision:spec.revision,device:'webgpu',dtype:spec.dtype,local_files_only:!allowDownload,...(session_options?{session_options}:{}),
  progress_callback:p=>emit('progress',id,{stage:p.status,file:String(p.file||p.name||'').split('/').pop(),loaded:p.loaded,total:p.total,percent:p.progress})};
 if(spec.id==='lfm-text'){
  generator=await pipeline('text-generation',spec.repo,opts);
 }else{
  processor=await AutoProcessor.from_pretrained(spec.repo,opts);
  model=await (spec.id==='qwen-lite'?Qwen3_5ForConditionalGeneration:AutoModelForImageTextToText).from_pretrained(spec.repo,opts);
 }
 active=spec.id;
}
async function generate(spec,prompt,image,maxTokens,{probe=false,retry=false}={}){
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
 const settings={max_new_tokens:Math.min(1200,Math.max(8,maxTokens||128)),do_sample:probe&&!retry,repetition_penalty:probe?1.1:1.05,...(probe&&!retry?{temperature:0.1,top_k:50}:{})};
 if(generator){
  const result=await generator([{role:'system',content:probe?'You are a helpful assistant. Answer the question briefly.':'You are a concise structured-data extraction service. Follow the requested output format.'},{role:'user',content:prompt}],{...settings,return_full_text:false,tokenizer_encode_kwargs:{enable_thinking:false}});
  const value=result[0]?.generated_text;
  // Only consume the generated assistant turn, never the original user prompt.
  return typeof value==='string'?value:Array.isArray(value)&&value.at(-1)?.role==='assistant'?value.at(-1).content:'';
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
  let generated;
  try{generated=output.slice(null,[inputs.input_ids.dims.at(-1),null]);return processor.batch_decode(generated,{skip_special_tokens:true})[0]}
  finally{if(generated!==output)generated?.dispose?.();output.dispose?.()}
 }finally{for(const tensor of Object.values(inputs))tensor?.dispose?.()}
}
// For verification only, use synthetic fixtures and never retain real prompts or images.
const probePreview=value=>String(value??'').replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,240);
function probeAnswer(value,expected){
 const answer=String(value??'').trim().replace(/^<think>[\s\S]*?<\/think>\s*/i,'').replace(/[*_`"'“”]/g,'').trim();
 // Require the expected answer, not a substring such as "not red", an echoed question,
 // or an unfinished reasoning trace. Common short complete sentences are accepted.
 if(expected==='paris')return /^(?:(?:the capital of france is|the answer is|answer:)\s*)?paris(?:, france)?[.!]?$/i.test(answer);
 if(expected==='5')return /^(?:(?:2\s*\+\s*3\s*=|the answer is|answer:)\s*)?(?:5|five)[.!]?$/i.test(answer);
 return new RegExp('^(?:(?:the (?:dominant |main )?(?:colou?r|image|picture) (?:is|appears)|it is|answer:)\\s*)?(?:solid |bright |pure )?'+expected+'(?: colou?r)?[.!]?$','i').test(answer);
}
async function colorFixture(color){
 const canvas=new OffscreenCanvas(224,224),ctx=canvas.getContext('2d');if(!ctx)throw Error('Image fixture canvas unavailable');
 ctx.fillStyle=color;ctx.fillRect(0,0,224,224);
 const blob=await canvas.convertToBlob({type:'image/jpeg',quality:.85});
 return 'data:image/jpeg;base64,'+btoa(String.fromCharCode(...new Uint8Array(await blob.arrayBuffer())));
}
async function verifyModel(spec,id,allowDownload){
 const report={modelId:spec.id,revision:spec.revision,runtime:NAKSURuntimeVersion,status:'FAIL',phase:'load',profile:spec.id.startsWith('lfm-')?'webgpu-fp32-accum-v1':'webgpu-default',cases:[],at:new Date().toISOString()};
 function update(phase){report.phase=phase;emit('verification',id,{report});emit('progress',id,{stage:'Verification: '+phase,file:spec.name})}
 async function probe(kind){
  const tests=kind==='text'?[
   {prompt:'What is the capital of France? Answer with the city name only.',expected:'paris'},
   {prompt:'What is 2 + 3? Answer with only the number.',expected:'5'}
  ]:[
   {prompt:'What is the main color of this image? Answer with one color name.',expected:'red',color:'#ff0000'},
   {prompt:'Name the solid color shown in the image.',expected:'blue',color:'#0000ff'}
  ];
  for(const [i,test] of tests.entries()){
   const entry={kind,attempt:i+1,expected:test.expected,status:'FAIL'},start=Date.now();
   update(kind+'-probe-'+(i+1));
   try{
    const image=test.color?await colorFixture(test.color):null;
    const result=await generate(spec,test.prompt,image,128,{probe:true,retry:i===1});
    entry.output=probePreview(result);entry.code=typeof result!=='string'||!result.trim()?'EMPTY_OUTPUT':probeAnswer(result,test.expected)?'OK':'UNEXPECTED_OUTPUT';
    entry.status=entry.code==='OK'?'PASS':'FAIL';
   }catch(e){entry.code='INFERENCE_ERROR';entry.detail=probePreview(e?.message||e)}
   entry.seconds=Math.round((Date.now()-start)/1000);report.cases.push(entry);emit('verification',id,{report});
   if(entry.status==='PASS')return;
   // Retry a wrong/empty answer once. Technical failures are reported without
   // spinning up another GPU allocation on a possibly exhausted device.
   if(entry.code==='INFERENCE_ERROR')break;
  }
  throw Error(kind+' self-test failed: '+report.cases.at(-1).code);
 }
 try{
  update('load');await load(spec,allowDownload,id,true);
  report.load='PASS';update('loaded');
  if(spec.vision)await probe('vision');
  if(spec.text)await probe('text');
  update('cache-commit');const cache=await NAKSUModelVault.open(base,spec.id);
  await NAKSUModelVault.markVerified(cache,base,spec.id);
  report.status='PASS';report.phase='ready';emit('verification',id,{report});
  return {installed:true,verification:report};
 }catch(e){
  report.detail=probePreview(e?.message||e);report.code=report.phase==='load'?'MODEL_LOAD_FAILED':report.phase==='cache-commit'?'CACHE_COMMIT_FAILED':report.cases.at(-1)?.code||'VERIFICATION_FAILED';
  emit('verification',id,{report});throw Error(report.code+' · '+report.detail);
 }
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
