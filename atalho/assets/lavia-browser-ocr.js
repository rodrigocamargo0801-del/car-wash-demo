/* LavIA: compute-only browser OCR. No image upload, persistence or remote inference. */
(function (root) {
 'use strict';
 const MAX_IMAGE_CHARS=1333350, MAX_TEXT_CHARS=32768, TIMEOUT_MS=45000;
 const STAGES=new Set(['worker_start','module_load','region_prepare','engine_start','wasm_load','language_load','engine_initialize','parameters','recognize']);
 let active=null;
 function result(status,candidates=[],truncated=false){return {status,candidates,candidates_truncated:truncated,manual_review_required:true,manual_entry_available:true};}
 function sanitizeDiagnostics(value){
  // Only bounded operational metadata crosses this boundary. Never copy arbitrary
  // worker fields, OCR text, image data, filenames, URLs or error messages.
  if(!value||typeof value!=='object'||Array.isArray(value)||!['ready','no_regions','api_unavailable','decode_failed','canvas_unavailable','processing_failed'].includes(value.region_status))return null;
  const safe={region_status:value.region_status};
  for(const [key,max] of Object.entries({detected_regions:3,prepared_regions:2,skipped_regions:3,passes:6,input_width:1200,input_height:1200})){
   if(!Number.isInteger(value[key])||value[key]<0||value[key]>max)return null;
   safe[key]=value[key];
  }
  for(const key of ['offscreen_canvas','image_bitmap','used_full_image']){if(typeof value[key]!=='boolean')return null;safe[key]=value[key];}
  if(safe.prepared_regions>safe.detected_regions||safe.skipped_regions!==safe.detected_regions-safe.prepared_regions)return null;
  if((safe.region_status==='ready'&&safe.detected_regions===0)||(safe.region_status==='no_regions'&&safe.detected_regions!==0))return null;
  if(['original','preview_fallback'].includes(value.original_source))safe.original_source=value.original_source;
  if(value.used_alignment===true)safe.used_alignment=true;
  return safe;
 }
 function parse(text){
  if(typeof text!=='string')return result('engine_error');
  if(text.length>MAX_TEXT_CHARS)return result('output_limit');
  const candidates=[];
  // Exact Brazilian legacy/Mercosul shape only. Never guess O/0, I/1, or a vehicle identity.
  const pattern=/(?<![\p{L}\p{N}\p{M}_])([A-Z]{3})[ \t-]?([0-9][A-Z0-9][0-9]{2})(?![\p{L}\p{N}\p{M}_])/gu;
  const asciiText=text.replace(/[a-z]/g,char=>char.toUpperCase());
  for(const match of asciiText.matchAll(pattern)){
   const plate=match[1]+match[2];
   if(!candidates.some(item=>item.plate===plate))candidates.push({plate,evidence:[{text:match[0]}]});
  }
  return result(candidates.length>1?'ambiguous':candidates.length?'candidate':'no_result',candidates.slice(0,3),candidates.length>3);
 }
 function jobPath(){
  const path=new URL('./assets/lavia-ocr-job.js?v=ocr-diagnostics-consistency-20261116-3',root.document.baseURI);
  if(path.origin!==root.location.origin)throw Error('OCR assets must be same origin');
  return path.href;
 }
 function supported(){return typeof root.Worker==='function'&&typeof root.WebAssembly==='object';}
 function cancel(){if(active)active.finish(result('cancelled'));}
 function read(image,options={}){
  if(typeof image!=='string'||image.length>MAX_IMAGE_CHARS||!/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(image))return Promise.resolve(result('invalid_input'));
  if(!supported())return Promise.resolve(result('unavailable'));
  cancel();
  return new Promise(resolve=>{
   let settled=false,worker=null,stage='worker_start';
   const failed=status=>({...result(status),failure_stage:stage});
   const job={finish(value){if(settled)return;settled=true;clearTimeout(timer);if(active===job)active=null;
    // A browser cleanup exception must not strand the completed read or block
    // the next photo. Late messages remain ignored after this job settles.
    try{if(worker)Promise.resolve(worker.terminate()).catch(()=>{})}catch{}
    resolve(value);
   }};
   const timer=setTimeout(()=>job.finish(failed('timeout')),TIMEOUT_MS);active=job;
   try{
    // Own this worker before any OCR initialization. Termination also ends its nested
    // Tesseract worker, including hung core/language loads before createWorker resolves.
    worker=new root.Worker(jobPath());
    worker.onerror=()=>job.finish(failed('engine_error'));
    worker.onmessageerror=()=>job.finish(failed('engine_error'));
    worker.onmessage=event=>{
     if(settled)return;
     const data=event.data;
     if(data?.status==='progress'){
      if(STAGES.has(data.stage)){stage=data.stage;try{if(typeof options?.onProgress==='function')options.onProgress({stage})}catch{/* Feedback cannot break OCR. */}}
      return;
     }
     if(data?.status==='text'){
      const parsed=parse(data.text);
      if(data.candidates_truncated===true&&parsed.candidates.length){parsed.candidates_truncated=true;parsed.status='ambiguous';}
      if(['candidate','ambiguous','no_result'].includes(parsed.status)){
       const diagnostics=sanitizeDiagnostics(data.diagnostics);
       if(diagnostics){
        parsed.diagnostics=diagnostics;
        if(parsed.candidates.length&&diagnostics.skipped_regions>0){parsed.candidates_truncated=true;parsed.status='ambiguous';}
       }
      }
      job.finish(parsed);
     }
     else{if(STAGES.has(data?.failure_stage))stage=data.failure_stage;job.finish(failed('engine_error'));}
    };
    const value=options?.original;
    const original=root.LavIAPhotoSource?.valid(value)?{blob:value.blob,width:value.width,height:value.height}:null;
    worker.postMessage(original?{image,original}:{image});
   }catch{job.finish(failed('engine_error'));}
  });
 }
 const api={read,cancel,supported,parse};root.LavIABrowserOCR=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
