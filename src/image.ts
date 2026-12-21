import { fit, outputName, presets, type Quality, type Result } from './settings';
type Encoded = {blob:Blob;width:number;height:number};
type WorkerReply = Encoded | {error:string;code?:'too-large'};
const abortError=()=>new DOMException('Processing cancelled','AbortError');
class ImageTooLargeError extends Error {}
const checkAbort=(signal:AbortSignal)=>{if(signal.aborted)throw abortError()};

function loadImage(url:string,signal:AbortSignal):Promise<HTMLImageElement>{
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.decoding='async';
    const cleanup=()=>{image.onload=null;image.onerror=null;signal.removeEventListener('abort',cancel)};
    const cancel=()=>{cleanup();image.src='';reject(abortError())};
    if(signal.aborted){cancel();return}
    signal.addEventListener('abort',cancel,{once:true});
    image.onload=()=>{cleanup();resolve(image)};
    image.onerror=()=>{cleanup();reject(Error('This browser could not open the image. Try saving a new JPEG or PNG copy in your gallery.'))};
    // The normal <img> loader can decode images rejected by createImageBitmap
    // or Image.decode(), particularly on mobile devices.
    image.src=url;
  });
}

async function mainCanvas(file:File,edge:number,quality:number,signal:AbortSignal):Promise<Encoded>{
  checkAbort(signal);
  const url=URL.createObjectURL(file);
  let canvas:HTMLCanvasElement|undefined;
  try{
    const image=await loadImage(url,signal);
    checkAbort(signal);
    if(image.naturalWidth*image.naturalHeight>100_000_000)throw new ImageTooLargeError('This image is too large for browser memory. Try a smaller copy.');
    const {width,height}=fit(image.naturalWidth,image.naturalHeight,edge);
    canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas is unavailable.');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,width,height);
    const blob=await new Promise<Blob>((resolve,reject)=>canvas!.toBlob(b=>b?resolve(b):reject(Error('JPEG encoding failed. Try a smaller quality preset.')),'image/jpeg',quality));
    checkAbort(signal);
    if(blob.type!=='image/jpeg')throw Error('JPEG encoding is unavailable.');
    return {blob,width,height};
  }finally{if(canvas)canvas.width=canvas.height=1;URL.revokeObjectURL(url)}
}

function workerCanvas(file:File,edge:number,quality:number,signal:AbortSignal):Promise<Encoded>{
  return new Promise((resolve,reject)=>{
    checkAbort(signal);
    const worker=new Worker(new URL('./image.worker.ts',import.meta.url),{type:'module'});
    let settled=false;
    let timer:ReturnType<typeof setTimeout>|undefined;
    const finish=()=>{if(settled)return false;settled=true;clearTimeout(timer);worker.terminate();signal.removeEventListener('abort',cancel);return true};
    const fail=(error:Error)=>{if(finish())reject(error)};
    const cancel=()=>fail(abortError());
    signal.addEventListener('abort',cancel,{once:true});
    worker.onmessage=({data}:MessageEvent<WorkerReply>)=>{
      if('error'in data){fail(data.code==='too-large'?new ImageTooLargeError(data.error):Error(data.error));return}
      if(!(data.blob instanceof Blob)||data.blob.type!=='image/jpeg'||!data.blob.size){fail(Error('Invalid JPEG output from image worker.'));return}
      if(finish())resolve(data);
    };
    worker.onerror=(event)=>{event.preventDefault();fail(Error('Image worker failed.'))};
    worker.onmessageerror=()=>fail(Error('Image worker could not read the source file.'));
    timer=setTimeout(()=>fail(Error('Image worker timed out.')),45_000);
    try{worker.postMessage({file,edge,quality})}catch{fail(Error('Image worker could not access the file.'))}
  });
}

export async function optimizeImage(file:File,quality:Quality,signal:AbortSignal,edgeOverride?:number):Promise<Result>{
  const p=presets[quality],edge=edgeOverride??p.edge;
  let result:Encoded;
  checkAbort(signal);
  if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined'){
    result=await mainCanvas(file,edge,p.jpeg,signal);
  }else{
    try{
      result=await workerCanvas(file,edge,p.jpeg,signal);
    }catch(error){
      // API presence doesn't guarantee device support for a particular JPEG.
      // Retry with the same native image path used for thumbnail previews.
      checkAbort(signal);
      if(error instanceof ImageTooLargeError)throw error;
      result=await mainCanvas(file,edge,p.jpeg,signal);
    }
  }
  checkAbort(signal);
  return {file:new File([result.blob],outputName(file.name,'jpg'),{type:'image/jpeg'}),width:result.width,height:result.height,originalBytes:file.size,originalName:file.name};
}
