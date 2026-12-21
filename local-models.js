'use strict';
// Fixed, reviewed model revisions. We never accept arbitrary model or executable URLs.
globalThis.NAKSUModels = Object.freeze({
 'lfm-vision': Object.freeze({id:'lfm-vision',name:'LFM3-VL 2B',repo:'onnx-community/LFM3-VL-2B-ONNX',revision:'d40cacd75af603679f80574054ab763d3ebd8f3b',vision:true,text:false,kind:'Vision',license:'LFM Open License 1.0',size:'~2 GB',reserve:2500000000,dtype:Object.freeze({vision_encoder:'fp16',embed_tokens:'fp16',decoder_model_merged:'q4f16'})}),
 'lfm-text': Object.freeze({id:'lfm-text',name:'LFM3 1.7B',repo:'onnx-community/LFM3-1.7B-ONNX',revision:'65693412fd6c53fe9bddcebf5e0a99fa08f2a870',vision:false,text:true,kind:'Text',license:'LFM Open License 1.0',size:'~1–2 GB',reserve:1800000000,dtype:'q4f16'}),
 'qwen-lite': Object.freeze({id:'qwen-lite',name:'Qwen3.5 0.8B',repo:'onnx-community/Qwen3.5-0.8B-ONNX',revision:'8fe9dbe3fb39fe902e18df9be84b6a0ac77ae0f6',vision:true,text:true,kind:'Lite · Text + Vision',license:'Apache 2.0',size:'~0.87 GB',reserve:1600000000,dtype:Object.freeze({embed_tokens:'q4',vision_encoder:'fp16',decoder_model_merged:'q4'})})
});
globalThis.NAKSURuntimeVersion='4.3.2';

// An artifact identity is immutable. To release a different revision/quantization, add
// a distinct reviewed catalog ID; keep the old ID/spec available for rollback and queue recovery.
globalThis.NAKSUArtifact=(spec)=>JSON.stringify([spec.repo,spec.revision,typeof spec.dtype==='string'?spec.dtype:Object.entries(spec.dtype).sort(([a],[b])=>a.localeCompare(b))]);
globalThis.NAKSUModelCache=(base,id)=>'naksu-model:'+encodeURIComponent(base)+':artifact-v2:'+id+':'+encodeURIComponent(NAKSUArtifact(NAKSUModels[id]));
globalThis.NAKSUModelMarker=(base,runtime=NAKSURuntimeVersion)=>new URL('local-models.js?ready='+runtime,base).href;
// Immutable v0.5/v0.6 definitions. Never derive these from a future, changed catalog.
// Legacy aliases are used directly (no copying/deleting gigabyte-sized weights).
globalThis.NAKSULegacyV06=Object.freeze({
 'lfm-vision':NAKSUArtifact({repo:'onnx-community/LFM3-VL-2B-ONNX',revision:'d40cacd75af603679f80574054ab763d3ebd8f3b',dtype:{vision_encoder:'fp16',embed_tokens:'fp16',decoder_model_merged:'q4f16'}}),
 'lfm-text':NAKSUArtifact({repo:'onnx-community/LFM3-1.7B-ONNX',revision:'65693412fd6c53fe9bddcebf5e0a99fa08f2a870',dtype:'q4f16'}),
 'qwen-lite':NAKSUArtifact({repo:'onnx-community/Qwen3.5-0.8B-ONNX',revision:'8fe9dbe3fb39fe902e18df9be84b6a0ac77ae0f6',dtype:{embed_tokens:'q4',vision_encoder:'fp16',decoder_model_merged:'q4'}})
});
globalThis.NAKSULegacyCache=(base,id)=>Object.hasOwn(NAKSULegacyV06,id)&&NAKSULegacyV06[id]===NAKSUArtifact(NAKSUModels[id])?'naksu-model:'+encodeURIComponent(base)+':'+id+':'+NAKSUModels[id].revision+':4.3.2':null;
