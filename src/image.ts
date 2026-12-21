import { fit, outputName, presets, type Quality, type Result } from './settings';
import {hasVisiblePixels,isJpegBytes,suspiciousJpegPixels} from './image-check';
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

async function mainCanvas(file:File,edge:number,quality:number,signal:AbortSignal,jpeg:boolean):Promise<Encoded>{
  checkAbort(signal);
  const url=URL.createObjectURL(file);
  let canvas:HTMLCanvasElement|undefined;
  try{
    const image=await loadImage(url,signal);
    checkAbort(signal);
    if(image.naturalWidth*image.naturalHeight>100_000_000)throw new ImageTooLargeError('This image is too large for browser memory. Try a smaller copy.');
    const {width,height}=fit(image.naturalWidth,image.naturalHeight,edge);
    canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d',{alpha:true,willReadFrequently:true});if(!ctx)throw Error('Canvas is unavailable.');
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,width,height);
    const pixels=ctx.getImageData(0,0,width,height).data;
    if(!hasVisiblePixels(pixels)||(jpeg&&suspiciousJpegPixels(pixels,width,height)))throw Error('The rendered image is blank or incomplete.');
    ctx.globalCompositeOperation='destination-over';ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
    const blob=await new Promise<Blob>((resolve,reject)=>canvas!.toBlob(b=>b?resolve(b):reject(Error('JPEG encoding failed. Try a smaller quality preset.')),'image/jpeg',quality));
    checkAbort(signal);
    if(blob.type!=='image/jpeg')throw Error('JPEG encoding is unavailable.');
    return {blob,width,height};
  }finally{if(canvas)canvas.width=canvas.height=1;URL.revokeObjectURL(url)}
}

function workerCanvas(file:File,edge:number,quality:number,signal:AbortSignal,jpeg:boolean,software=false):Promise<Encoded>{
  return new Promise((resolve,reject)=>{
    checkAbort(signal);
    const worker=software?new Worker(new URL('./jpeg-software.worker.ts',import.meta.url),{type:'module'}):new Worker(new URL('./image.worker.ts',import.meta.url),{type:'module'});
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
    timer=setTimeout(()=>fail(Error('Image worker timed out.')),software?90_000:45_000);
    try{worker.postMessage({file,edge,quality,jpeg})}catch{fail(Error('Image worker could not access the file.'))}
  });
}

async function verifyNative(result:Encoded,jpeg:boolean){
  // A flat JPEG can be only a few KB even at camera resolution. Decode
  // unusually tiny JPEG outputs in software to catch silent encoder failures.
  if(jpeg&&result.blob.size<result.width*result.height*.025){
    const {decodeJpeg}=await import('./jpeg-software');
    const decoded=decodeJpeg(new Uint8Array(await result.blob.arrayBuffer()));
    if(decoded.width!==result.width||decoded.height!==result.height||
      suspiciousJpegPixels(decoded.data,decoded.width,decoded.height))throw Error('The encoded JPEG is blank or incomplete.');
  }
  return result;
}

export async function optimizeImage(file:File,quality:Quality,signal:AbortSignal,edgeOverride?:number):Promise<Result>{
  const p=presets[quality],edge=edgeOverride??p.edge;
  let result:Encoded|undefined, lastError:unknown;
  checkAbort(signal);
  const jpeg=await isJpegBytes(file);
  checkAbort(signal);
  if(typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'&&typeof createImageBitmap!=='undefined'){
    try{result=await verifyNative(await workerCanvas(file,edge,p.jpeg,signal,jpeg),jpeg)}
    catch(error){checkAbort(signal);if(error instanceof ImageTooLargeError)throw error;lastError=error}
  }
  if(!result){
    try{result=await verifyNative(await mainCanvas(file,edge,p.jpeg,signal,jpeg),jpeg)}
    catch(error){checkAbort(signal);if(error instanceof ImageTooLargeError)throw error;lastError=error}
  }
  if(!result&&jpeg){
    // Retry from the original bytes, not from a potentially blank canvas.
    try{result=await workerCanvas(file,edge,p.jpeg,signal,true,true)}
    catch(error){
      checkAbort(signal);
      // Worker creation may itself be blocked by the browser. The independent
      // CPU codec still works on the main thread, with a short UI pause.
      try{const {softwareJpeg}=await import('./jpeg-software');result=await softwareJpeg(file,edge,p.jpeg)}
      catch{throw Error('The JPEG could not be decoded completely. Try opening the original in Gallery and saving a fresh copy.')}
    }
  }
  checkAbort(signal);
  if(!result)throw(lastError instanceof Error?lastError:Error('Image decoding failed.'));
  return {file:new File([result.blob],outputName(file.name,'jpg'),{type:'image/jpeg'}),width:result.width,height:result.height,originalBytes:file.size,originalName:file.name};
}
