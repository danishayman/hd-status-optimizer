import {fit} from './settings';
self.onmessage=async (event:MessageEvent<{file:File;edge:number;quality:number}>)=>{
  let bitmap:ImageBitmap|undefined;
  try {
    const {file,edge,quality}=event.data;
    bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
    if(bitmap.width*bitmap.height>100_000_000) {self.postMessage({error:'This image is too large for browser memory. Try a smaller copy.',code:'too-large'});return;}
    const {width,height}=fit(bitmap.width,bitmap.height,edge);
    const canvas=new OffscreenCanvas(width,height);
    const ctx=canvas.getContext('2d',{alpha:false});
    if (!ctx) throw Error('Canvas is unavailable.');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.drawImage(bitmap,0,0,width,height);
    const blob=await canvas.convertToBlob({type:'image/jpeg',quality});
    if(blob.type!=='image/jpeg') throw Error('JPEG encoding is unavailable.');
    self.postMessage({blob,width,height});
  } catch(error) { self.postMessage({error:error instanceof Error?error.message:'Unsupported image.'}); }
  finally {bitmap?.close();}
};
