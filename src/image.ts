import { fit, outputName, presets, type Quality, type Result } from './settings';
type Encoded = {blob:Blob;width:number;height:number};
const abortError=()=>new DOMException('Processing cancelled','AbortError');
async function mainCanvas(file:File,edge:number,quality:number,signal:AbortSignal):Promise<Encoded>{
  const url=URL.createObjectURL(file);
  try{
    const image=new Image(); image.src=url; await image.decode();
    if(signal.aborted) throw abortError();
    if(image.naturalWidth*image.naturalHeight>100_000_000) throw Error('Image is too large.');
    const {width,height}=fit(image.naturalWidth,image.naturalHeight,edge);
    const canvas=document.createElement('canvas'); canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d',{alpha:false}); if(!ctx)throw Error('Canvas is unavailable.');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,width,height);
    const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('JPEG encoding failed.')),'image/jpeg',quality));
    canvas.width=canvas.height=1;
    if(signal.aborted)throw abortError();
    if(blob.type!=='image/jpeg')throw Error('JPEG encoding is unavailable.');
    return {blob,width,height};
  }finally{URL.revokeObjectURL(url)}
}
export async function optimizeImage(file:File,quality:Quality,signal:AbortSignal,edgeOverride?:number):Promise<Result>{
  const p=presets[quality],edge=edgeOverride??p.edge;
  let result:Encoded;
  if(signal.aborted)throw abortError();
  if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined'){
    result=await mainCanvas(file,edge,p.jpeg,signal);
  }else{
    result=await new Promise<Encoded>((resolve,reject)=>{
      const worker=new Worker(new URL('./image.worker.ts',import.meta.url),{type:'module'});
      const finish=()=>{worker.terminate();signal.removeEventListener('abort',cancel)};
      const cancel=()=>{finish();reject(abortError())};
      signal.addEventListener('abort',cancel,{once:true});
      worker.onmessage=({data})=>{finish();data.error?reject(Error(data.error)):resolve(data)};
      worker.onerror=()=>{finish();reject(Error('Image decoding failed. Try a JPEG or PNG copy.'))};
      worker.postMessage({file,edge,quality:p.jpeg});
    });
  }
  return {file:new File([result.blob],outputName(file.name,'jpg'),{type:'image/jpeg'}),width:result.width,height:result.height,originalBytes:file.size,originalName:file.name};
}
