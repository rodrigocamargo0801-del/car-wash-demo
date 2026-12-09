/* One-shot, dedicated OCR job. Parent owns and terminates the full worker tree. */
'use strict';
let started=false;
const platePattern=/\b[A-Z]{3}[ \t-]?[0-9][A-Z0-9][0-9]{2}\b/;
const hasPlate=text=>typeof text==='string'&&platePattern.test(text.toUpperCase());
// Tesseract confidence is a quality signal, never a probability or proof of identity.
const reliable=reading=>hasPlate(reading.text)&&Number.isFinite(reading.confidence)&&reading.confidence>=25;
async function cropDataUrl(blob,stale=()=>false){
 // Tesseract's byte-array path references File in the worker realm. A data URL
 // uses its browser-safe decoder instead, without File/FileReader or an upload.
 const bytes=new Uint8Array(await blob.arrayBuffer());if(stale())return null;let binary='';
 for(let offset=0;offset<bytes.length;offset+=32768)binary+=String.fromCharCode(...bytes.subarray(offset,offset+32768));
 return 'data:image/png;base64,'+btoa(binary);
}
async function decodeOriginal(source){
 let expired=false,timer;
 const pending=Promise.resolve().then(()=>createImageBitmap(source.blob)).then(bitmap=>{
  if(expired){try{bitmap.close()}catch{};return null;}
  if(bitmap.width!==source.width||bitmap.height!==source.height){try{bitmap.close()}catch{};return null;}
  return bitmap;
 }).catch(()=>null);
 try{return await Promise.race([pending,new Promise(resolve=>{timer=setTimeout(()=>{expired=true;resolve(null)},5000)})]);}
 finally{clearTimeout(timer);}
}
async function plateRegions(image,original){
 const diagnostics={region_status:'api_unavailable',detected_regions:0,prepared_regions:0,skipped_regions:0,passes:0,input_width:0,input_height:0,offscreen_canvas:typeof OffscreenCanvas==='function',image_bitmap:typeof createImageBitmap==='function',used_full_image:false};
 const fallback=()=>({images:[],truncated:diagnostics.detected_regions>0,diagnostics});
 // The optimization is optional: older browsers retain the full-image OCR path.
 if(!diagnostics.offscreen_canvas||!diagnostics.image_bitmap)return fallback();
 let bitmap,originalBitmap,canvas;
 try{
  diagnostics.region_status='decode_failed';
  const response=await fetch(image);bitmap=await createImageBitmap(await response.blob());
  diagnostics.region_status='processing_failed';
  if(!bitmap.width||!bitmap.height||bitmap.width>1200||bitmap.height>1200)return fallback();
  diagnostics.input_width=bitmap.width;diagnostics.input_height=bitmap.height;
  diagnostics.region_status='canvas_unavailable';
  canvas=new OffscreenCanvas(bitmap.width,bitmap.height);const context=canvas.getContext('2d',{willReadFrequently:true});
  if(!context)return fallback();
  diagnostics.region_status='processing_failed';
  context.drawImage(bitmap,0,0);
  const detected=self.LavIAPlateRegions.detect(context.getImageData(0,0,canvas.width,canvas.height));
  diagnostics.detected_regions=Math.min(3,detected.length);
  const regions=detected.slice(0,2);
  const prepared=[],previewFallbacks=[],alignedFallbacks=[],alignedLineFallbacks=[];
  if(regions.length&&self.LavIAPhotoSource?.valid(original)){
   diagnostics.original_source='preview_fallback';
   originalBitmap=await decodeOriginal(original);
  }
  for(const region of regions){
   let source=canvas,mapped=region;
   if(originalBitmap){
    try{
     const candidate=self.LavIAPhotoSource.mapRegion(region,bitmap,original);
     // Bound the temporary contrast buffer as well as the decoded original.
     if(Math.ceil(candidate.rect.width+1)*Math.ceil(candidate.rect.height+1)<=1000000){source=originalBitmap;mapped=candidate;}
    }catch{/* Orientation/geometry mismatch keeps the established preview path. */}
   }
   async function encode(from,selection,aligned=false){
    let target,timer,expired=false;
    try{
     target=self.LavIAPlateRegions[aligned?'renderAligned':'render'](from,selection,(w,h)=>new OffscreenCanvas(w,h));
     const convert=async()=>{const blob=await target.convertToBlob({type:'image/png'});return !expired&&blob.size<=1000000?await cropDataUrl(blob,()=>expired):null;};
     // A hanging optional encode must not prevent established crops from reaching
     // OCR. Late conversion is ignored; this attempt owns and releases its canvas.
     return await Promise.race([convert(),new Promise(resolve=>{timer=setTimeout(()=>{expired=true;resolve(null)},1000)})]);
    }finally{if(timer)clearTimeout(timer);if(target){target.width=1;target.height=1;}}
   }
   // Preserve the previously successful preview crop as a bounded fallback.
   // More original pixels can help, but must not remove an existing good path.
   let originalImage=null;
   if(source===originalBitmap)try{originalImage=await encode(source,mapped);}catch{/* Optional original crop failed. */}
   // A failed optional preview crop must not discard this prepared original.
   // Without an original, preserve the established full-image failure fallback.
   let previewImage=null;
   try{previewImage=await encode(canvas,region);}catch(error){if(!originalImage)throw error;}
   if(originalImage||previewImage){
    prepared.push(originalImage||previewImage);previewFallbacks.push(originalImage?previewImage:null);
    let alignedImage=null;
    // One optional geometric fallback only. Two-plate reads retain their full
    // existing pass budget and ambiguity behavior; no text is normalized.
    if(regions.length===1&&region.characterCount===7&&Number.isFinite(region.skew)&&Math.abs(region.skew)>=Math.PI/360&&Math.abs(region.skew)<=Math.PI/30){
     try{alignedImage=await encode(source,mapped,true);}catch{/* Keep both established crops on optional alignment failure. */}
    }
    alignedFallbacks.push(alignedImage);alignedLineFallbacks.push(region.recoveredClipping===true?alignedImage:null);
    if(originalImage)diagnostics.original_source='original';
   }
  }
  canvas.width=1;canvas.height=1;
  diagnostics.prepared_regions=prepared.length;
  diagnostics.skipped_regions=diagnostics.detected_regions-prepared.length;
  diagnostics.region_status=detected.length?'ready':'no_regions';
  return {images:prepared,previewFallbacks,alignedFallbacks,alignedLineFallbacks,truncated:detected.length>prepared.length,diagnostics};
 }catch{diagnostics.skipped_regions=diagnostics.detected_regions;return fallback();}
 finally{
  for(const value of [bitmap,originalBitmap])try{value?.close?.()}catch{}
  if(canvas)try{canvas.width=1;canvas.height=1}catch{}
 }
}
self.onmessage=async event=>{
 if(started)return;started=true;
 const image=event.data?.image;
 if(typeof image!=='string'||image.length>1333350||!/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(image)){self.postMessage({status:'error'});return;}
 let worker,stage='module_load',ended=false;
 const stageNames=new Set(['module_load','region_prepare','engine_start','wasm_load','language_load','engine_initialize','parameters','recognize']);
 function progress(next){if(ended||!stageNames.has(next))return;stage=next;self.postMessage({status:'progress',stage});}
 function failed(){if(ended)return;ended=true;self.postMessage({status:'error',failure_stage:stage});}
 function complete(value){if(ended)return;ended=true;self.postMessage(value);}
 try{
  progress('module_load');
  const base=new URL('./vendor/ocr/',self.location.href);
  self.importScripts(new URL('./lavia-photo-source.js?v=original-crop-1',self.location.href).href,new URL('./lavia-plate-regions.js?v=top-edge-line-1',self.location.href).href,new URL('tesseract.min.js',base).href);
  // Find the character line before treating a complete vehicle photo as a document.
  // Detection never supplies letters or digits; every candidate still comes from OCR.
  progress('region_prepare');
  const prepared=await plateRegions(image,event.data?.original),regions=prepared.images,diagnostics=prepared.diagnostics;
  progress('engine_start');
  worker=await self.Tesseract.createWorker('eng',1,{
   workerPath:new URL('worker.min.js',base).href,corePath:new URL('core/',base).href,
   langPath:new URL('lang',base).href,workerBlobURL:false,cacheMethod:'none',gzip:true,
   // Map only exact engine lifecycle labels to a fixed local vocabulary. Never
   // forward logger objects, errors, image data, text, file names or URLs.
   logger:message=>{const names={'loading tesseract core':'wasm_load','loading language traineddata':'language_load','initializing tesseract':'engine_initialize','initializing api':'engine_initialize'};const next=names[message?.status];if(next&&next!==stage)progress(next);},
   errorHandler:failed
  });
  if(ended)return;
  progress('parameters');
  await worker.setParameters({tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-'});
  async function recognize(input,mode){
   if(ended)throw Error('OCR job already ended');
   progress('recognize');
   await worker.setParameters({tessedit_pageseg_mode:String(mode)});
   diagnostics.passes++;
   const output=await worker.recognize(input,{}, {text:true});
   const text=output?.data?.text;
   if(typeof text!=='string'||text.length>32768)throw Error('OCR output limit');
   return {text,confidence:output.data.confidence};
  }
  const found=[];
  // Raw-line segmentation avoids treating the Mercosul header, seal and border as text.
  // Read both retained regions so a second plate is not silently selected away.
  for(let index=0;index<regions.length;index++){
   let reading=await recognize(regions[index],13);
   if(!reliable(reading)&&prepared.previewFallbacks?.[index])reading=await recognize(prepared.previewFallbacks[index],13);
   if(!reliable(reading)&&prepared.alignedFallbacks?.[index]){diagnostics.used_alignment=true;reading=await recognize(prepared.alignedFallbacks[index],13);}
   // One extra existing-engine mode only after measured top-edge recovery; at most six total passes.
   if(!reliable(reading)&&prepared.alignedLineFallbacks?.[index])reading=await recognize(prepared.alignedLineFallbacks[index],7);
   if(reliable(reading))found.push(reading.text);
  }
  if(found.length){complete({status:'text',text:found.join('\n'),candidates_truncated:prepared.truncated,diagnostics});return;}
  diagnostics.used_full_image=true;
  let reading=await recognize(image,11);
  if(!reliable(reading))reading=await recognize(image,7);
  // Manually selected character lines can have no visible blue header.
  if(!reliable(reading)&&regions.length===0)reading=await recognize(image,13);
  complete({status:'text',text:reliable(reading)?reading.text:'',candidates_truncated:prepared.truncated,diagnostics});
 }catch{failed();}
 finally{try{if(worker)await worker.terminate()}catch{/* Cleanup cannot replace an already reported result. */}}
};
