/* Transient originals for local OCR only. Never part of a photo record or storage. */
(function(root){
 'use strict';
 const MAX_BYTES=25*1024*1024,MAX_PIXELS=16000000,MAX_EDGE=8192,MAX_COUNT=2;
 function valid(value){
  return Boolean(value&&typeof root.Blob==='function'&&value.blob instanceof root.Blob&&
   ['image/jpeg','image/png','image/webp'].includes(value.blob.type)&&value.blob.size>0&&value.blob.size<=MAX_BYTES&&
   Number.isInteger(value.width)&&Number.isInteger(value.height)&&value.width>0&&value.height>0&&
   value.width<=MAX_EDGE&&value.height<=MAX_EDGE&&value.width*value.height<=MAX_PIXELS);
 }
 function createStore(){
  const items=new Map();let bytes=0;
  function remove(id){const item=items.get(id);if(item){bytes-=item.blob.size;items.delete(id);}}
  return Object.freeze({
   retain(id,value){
    remove(id);if(typeof id!=='string'||!id||!valid(value))return false;
    while(items.size>=MAX_COUNT||bytes+value.blob.size>MAX_BYTES)remove(items.keys().next().value);
    // Slice removes File name/lastModified properties, not embedded EXIF bytes.
    // The Blob stays local in memory and never becomes part of the photo record.
    const source=Object.freeze({blob:value.blob.slice(0,value.blob.size,value.blob.type),width:value.width,height:value.height});
    items.set(id,source);bytes+=source.blob.size;return true;
   },
   get(id){return items.get(id)||null;},
   prune(ids){const keep=new Set(ids);for(const id of items.keys())if(!keep.has(id))remove(id);},
   clear(){items.clear();bytes=0;},
   stats(){return {count:items.size,bytes};}
  });
 }
 function mapRegion(region,preview,original){
  if(!valid(original)||![preview?.width,preview?.height].every(n=>Number.isInteger(n)&&n>0&&n<=1200))throw Error('Invalid original mapping');
  // Preview dimensions may round by one pixel, but a swapped orientation is unsafe.
  if(Math.abs(preview.width/preview.height-original.width/original.height)>2/preview.height)throw Error('Orientation mismatch');
  const r=region?.rect;
  if(!r||![r.x,r.y,r.width,r.height].every(Number.isFinite)||r.width<=0||r.height<=0)throw Error('Invalid region');
  return {...region,rect:{x:r.x*original.width/preview.width,y:r.y*original.height/preview.height,width:r.width*original.width/preview.width,height:r.height*original.height/preview.height}};
 }
 root.LavIAPhotoSource=Object.freeze({valid,createStore,mapRegion});
})(typeof window!=='undefined'?window:globalThis);
