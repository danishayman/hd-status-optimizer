// Examine rendered pixels before compositing transparency onto a white background.
// A failed hardware draw often leaves the whole destination transparent.
export function hasVisiblePixels(pixels:Uint8ClampedArray|Uint8Array){
  for(let i=3;i<pixels.length;i+=4)if(pixels[i]>0)return true;
  return false;
}
export function suspiciousJpegPixels(pixels:Uint8ClampedArray|Uint8Array,width:number,height:number){
  // JPEG has no transparency. Missing pixels are always suspicious.
  for(let i=3;i<pixels.length;i+=4)if(pixels[i]!==255)return true;
  // Large, completely black/white strips often indicate a failed or partial
  // decode. This is only a signal to retry in software, never a rejection of
  // a legitimately black or white source photo.
  let run=0;
  const minRun=Math.max(1,Math.ceil(height*.30));
  for(let y=0;y<height;y++){
    let white=true,black=true;
    for(let x=0;x<width&&(white||black);x++){
      const p=(y*width+x)*4;
      white=white&&pixels[p]>=253&&pixels[p+1]>=253&&pixels[p+2]>=253;
      black=black&&pixels[p]<=2&&pixels[p+1]<=2&&pixels[p+2]<=2;
    }
    run=white||black?run+1:0;
    if(run>=minRun)return true;
  }
  return false;
}
export async function isJpegBytes(file:Blob){
  const signature=new Uint8Array(await file.slice(0,3).arrayBuffer());
  return signature[0]===255&&signature[1]===216&&signature[2]===255;
}
