/* Local Mercosul candidate-region heuristic. No network, persistence or identity guessing.
 * This finds plausible blue-header/bright-body text regions, not vehicle identities.
 * Return scores rank candidates; they are not calibrated probabilities.
 * Detection expects an already oriented RGBA preview <= 1200 pixels per side.
 * Call OCR on padded crops; preserve manual review and a full-photo fallback.
 */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LavIAPlateRegions=api;}(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
function components(mask,w,h,minArea=1){
 const visited=new Uint8Array(mask.length), queue=new Int32Array(mask.length), out=[];
 for(let p=0;p<mask.length;p++)if(mask[p]&&!visited[p]){
  let head=0,tail=1;queue[0]=p;visited[p]=1;let left=w,right=0,top=h,bottom=0,area=0;
  while(head<tail){const i=queue[head++],x=i%w,y=(i/w)|0;area++;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
   for(const j of [x>0?i-1:-1,x+1<w?i+1:-1,y>0?i-w:-1,y+1<h?i+w:-1])if(j>=0&&mask[j]&&!visited[j]){visited[j]=1;queue[tail++]=j;}
  }
  if(area>=minArea)out.push({x:left,y:top,width:right-left+1,height:bottom-top+1,area});
 }
 return out;
}
function close3(mask,w,h){
 const dil=new Uint8Array(mask.length),out=new Uint8Array(mask.length);
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){let yes=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)yes|=mask[(y+dy)*w+x+dx];dil[y*w+x]=yes;}
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){let yes=1;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)yes&=dil[(y+dy)*w+x+dx];out[y*w+x]=yes;}
 return out;
}
function otsu(pixels){const hist=new Uint32Array(256);for(const v of pixels)hist[v]++;let sum=0;for(let i=0;i<256;i++)sum+=i*hist[i];let w=0,s=0,best=-1,threshold=127;for(let i=0;i<255;i++){w+=hist[i];s+=i*hist[i];if(!w||w===pixels.length)continue;const d=sum*w-s*pixels.length;const score=d*d/(w*(pixels.length-w));if(score>best){best=score;threshold=i;}}return threshold;}
function headerSkew(blue,w,band){
 // Geometry only: fit the blue header, never infer or replace a character.
 let n=0,sx=0,sy=0,sxx=0,sxy=0,syy=0,minX=band.width,maxX=0;
 for(let y=0;y<band.height;y++)for(let x=0;x<band.width;x++)if(blue[(band.y+y)*w+band.x+x]){n++;sx+=x;sy+=y;sxx+=x*x;sxy+=x*y;syy+=y*y;minX=Math.min(minX,x);maxX=Math.max(maxX,x);}
 const denominator=n*sxx-sx*sx;
 if(n<40||maxX-minX<band.width*.8||denominator<=0)return null;
 const slope=(n*sxy-sx*sy)/denominator;
 const residual=Math.max(0,syy-sy*sy/n-slope*(sxy-sx*sy/n));
 // Reject broad/noisy blue patches even if their outer bounding box is slanted.
 if(Math.sqrt(residual/n)>Math.max(2,band.width*.04))return null;
 const angle=-Math.atan(slope);
 return Number.isFinite(angle)&&Math.abs(angle)>=Math.PI/360&&Math.abs(angle)<=Math.PI/30?angle:null;
}
function detect(input){
 if(!input || !Number.isInteger(input.width) || !Number.isInteger(input.height) || input.width<1 || input.height<1)throw new TypeError('Invalid image dimensions');
 const {data,width:w,height:h}=input;
 if(!data || data.length!==w*h*4)throw new TypeError('Expected decoded RGBA pixels');
 if(w>1200||h>1200)throw Error('Downsample detection canvas first');
 const blue=new Uint8Array(w*h),gray=new Uint8Array(w*h);
 for(let i=0;i<w*h;i++){const r=data[i*4],g=data[i*4+1],b=data[i*4+2];blue[i]=b>80&&b>1.35*r&&b>1.12*g&&b-r>35;gray[i]=Math.round(.299*r+.587*g+.114*b);}
 const bands=components(close3(blue,w,h),w,h,40).filter(c=>c.width>=w*.06&&c.width/c.height>=3&&c.width/c.height<=20&&c.area/(c.width*c.height)>.4);
 const results=[];
 for(const band of bands){
  // Try overlap when no line is found, or every plausible line touches the window top.
  // Keep the established candidate if overlap cannot recover a complete line.
  const initialCount=results.length;let clippedCandidates=null;
  for(const overlap of [false,true]){
   if(overlap&&results.length>initialCount){
    const previous=results.slice(initialCount);
    if(previous.some(r=>!r.touchesTop))break;
    clippedCandidates=previous;
   }
  const x=band.x,y=band.y+Math.round(band.height*(overlap ? .5 : 1)),rw=band.width,rh=Math.min(h-y,Math.ceil(rw*.3));if(rh<10)continue;
  const pixels=new Uint8Array(rw*rh);let white=0;
  for(let yy=0;yy<rh;yy++)for(let xx=0;xx<rw;xx++){const p=(y+yy)*w+x+xx,i=p*4;pixels[yy*rw+xx]=gray[p];const r=data[i],g=data[i+1],b=data[i+2];if((r+g+b)/3>160&&Math.max(r,g,b)-Math.min(r,g,b)<70)white++;}
  const whiteness=white/pixels.length;if(whiteness<.4)continue;
  const t=otsu(pixels);
  for(const threshold of [Math.round(t*.85),t]){
   const dark=Uint8Array.from(pixels,v=>v<=threshold?1:0);
   const chars=components(dark,rw,rh,Math.round(rw*rw*.0007)).filter(c=>c.height>=rw*.12&&c.height<=rw*.3&&c.width>=rw*.015&&c.width<=rw*.16&&c.area/(c.width*c.height)>.15).sort((a,b)=>a.x-b.x);
   if(chars.length<5||chars.length>9)continue;
   const avgH=chars.reduce((s,c)=>s+c.height,0)/chars.length,top=Math.min(...chars.map(c=>c.y)),bottom=Math.max(...chars.map(c=>c.y+c.height));
   if(Math.max(...chars.map(c=>c.y))-top>avgH*.25||chars.some((c,i)=>i&&c.x-(chars[i-1].x+chars[i-1].width)>avgH))continue;
   const left=chars[0].x,right=chars[chars.length-1].x+chars[chars.length-1].width,pad=Math.max(2,Math.round(avgH*.04));
   const touchesTop=chars.some(c=>c.y===0),rect={x:Math.max(0,x+left-pad),y:Math.max(0,y+top-pad),width:right-left+pad*2,height:bottom-top+pad*2};
   const recoveredClipping=Boolean(overlap&&clippedCandidates);
   if(recoveredClipping){
    // A joined/missing component above the old window must not shrink the line.
    // Recovery may add missing top pixels, never discard previously retained ones.
    if(touchesTop||!clippedCandidates.every(item=>{const old=item.rect;return chars.length===item.characterCount&&rect.x<=old.x&&rect.y<=old.y&&rect.x+rect.width>=old.x+old.width&&rect.y+rect.height>=old.y+old.height;}))continue;
    for(let i=results.length-1;i>=initialCount;i--)if(results[i].touchesTop)results.splice(i,1);
   }
   results.push({kind:'character-line',touchesTop,recoveredClipping,enhance:overlap,skew:headerSkew(blue,w,band),score:.4*whiteness+.3*Math.min(1,band.area/(band.width*band.height))+.3/(1+Math.abs(chars.length-7)),band,threshold,otsu:t,whiteness,characterCount:chars.length,rect,chars:chars.map(c=>({...c,x:c.x+x,y:c.y+y}))});
  }
 }
 }
 // Keep the lower-threshold candidate first on ties. Deduplicate overlapping
 // thresholds so additional OCR passes can test preprocessing, not near-identical boxes.
 const ranked=results.sort((a,b)=>b.score-a.score),unique=[];
 for(const candidate of ranked){const a=candidate.rect;if(unique.some(item=>{const b=item.rect,inter=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));return inter/(a.width*a.height+b.width*b.height-inter)>.9;}))continue;unique.push(candidate);if(unique.length>=3)break;}
 return unique;
}
function render(source,region,canvasFactory){
 if(!source||!Number.isInteger(source.width)||!Number.isInteger(source.height)||source.width<1||source.height<1)throw new TypeError('Invalid source canvas');
 const r=region&&region.rect;if(!r||![r.x,r.y,r.width,r.height].every(Number.isFinite)||r.width<=0||r.height<=0)throw new TypeError('Invalid region');
 if(typeof canvasFactory!=='function')throw new TypeError('Canvas factory required');
 const left=Math.max(0,Math.floor(r.x)),top=Math.max(0,Math.floor(r.y)),right=Math.min(source.width,Math.ceil(r.x+r.width)),bottom=Math.min(source.height,Math.ceil(r.y+r.height));
 if(right<=left||bottom<=top)throw new RangeError('Region outside source');
 const sw=right-left,sh=bottom-top,scale=900/Math.max(sw,sh),cw=Math.max(1,Math.round(sw*scale)),ch=Math.max(1,Math.round(sh*scale)),padding=24;
 const canvas=canvasFactory(cw+padding*2,ch+padding*2),ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas unavailable');
 ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 // New overlap crops get one local contrast pass; original crops remain byte-identical.
 if(region.enhance){
  const prepared=canvasFactory(sw,sh),pctx=prepared.getContext('2d');if(!pctx)throw new Error('Canvas unavailable');pctx.drawImage(source,left,top,sw,sh,0,0,sw,sh);
  const data=pctx.getImageData(0,0,sw,sh),gray=new Uint8Array(sw*sh);
  for(let i=0;i<gray.length;i++)gray[i]=Math.round(.299*data.data[i*4]+.587*data.data[i*4+1]+.114*data.data[i*4+2]);
  const threshold=Math.max(1,Math.round(otsu(gray)*.9));
  for(let i=0;i<gray.length;i++){const value=gray[i]<threshold?0:255;data.data[i*4]=data.data[i*4+1]=data.data[i*4+2]=value;}
  pctx.putImageData(data,0,0);ctx.drawImage(prepared,0,0,sw,sh,padding,padding,cw,ch);prepared.width=1;prepared.height=1;
 }else ctx.drawImage(source,left,top,sw,sh,padding,padding,cw,ch);
 return canvas;
}
function renderAligned(source,region,canvasFactory){
 const angle=region?.skew;
 if(!Number.isFinite(angle)||Math.abs(angle)<Math.PI/360||Math.abs(angle)>Math.PI/30)throw new RangeError('Unsupported header angle');
 let prepared,output;const scratch=[];
 try{
  // Keep original contrast, and preserve all established render paths separately.
  prepared=render(source,{...region,enhance:false},(w,h)=>{const item=canvasFactory(w,h);scratch.push(item);return item;});
  const width=prepared.width-48,height=prepared.height-48,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
  output=canvasFactory(Math.ceil(width*c+height*s)+48,Math.ceil(width*s+height*c)+48);
  const ctx=output.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,output.width,output.height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.translate(output.width/2,output.height/2);ctx.rotate(angle);ctx.drawImage(prepared,24,24,width,height,-width/2,-height/2,width,height);
  return output;
 }catch(error){if(output){output.width=1;output.height=1;}throw error;}
 finally{for(const item of scratch){item.width=1;item.height=1;}}
}
return Object.freeze({detect:detect,render:render,renderAligned:renderAligned});
}));
