import {fit} from './settings';
import {hasVisiblePixels,suspiciousJpegPixels} from './image-check';
self.onmessage=async (event:MessageEvent<{file:File;edge:number;quality:number;jpeg:boolean}>)=>{
  let bitmap:ImageBitmap|undefined;
  let canvas:OffscreenCanvas|undefined;
  try {
    const {file,edge,quality,jpeg}=event.data;
    bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
    if(bitmap.width*bitmap.height>100_000_000) {self.postMessage({error:'This image is too large for browser memory. Try a smaller copy.',code:'too-large'});return;}
    const {width,height}=fit(bitmap.width,bitmap.height,edge);
    canvas=new OffscreenCanvas(width,height);
    const ctx=canvas.getContext('2d',{alpha:true,willReadFrequently:true});
    if (!ctx) throw Error('Canvas is unavailable.');
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.drawImage(bitmap,0,0,width,height);
    const pixels=ctx.getImageData(0,0,width,height).data;
    if(!hasVisiblePixels(pixels)||(jpeg&&suspiciousJpegPixels(pixels,width,height))) throw Error('The rendered image is blank or incomplete.');
    ctx.globalCompositeOperation='destination-over';ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
    const blob=await canvas.convertToBlob({type:'image/jpeg',quality});
    if(blob.type!=='image/jpeg'||!blob.size) throw Error('JPEG encoding is unavailable.');
    self.postMessage({blob,width,height});
  } catch(error) { self.postMessage({error:error instanceof Error?error.message:'Unsupported image.'}); }
  finally {bitmap?.close();if(canvas)canvas.width=canvas.height=1}
};
