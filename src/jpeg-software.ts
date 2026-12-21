import {decode,encode} from 'jpeg-js';
import {Buffer} from 'buffer';
import {fit} from './settings';
// jpeg-js uses Buffer for its CommonJS encoder. Keep the shim local to this
// lazily loaded software path (normally a dedicated worker).
const runtime=globalThis as unknown as {Buffer?:typeof Buffer};
runtime.Buffer??=Buffer;

export function jpegOrientation(bytes:Uint8Array):number{
  // Search only header segments; never interpret entropy-coded image data.
  try{
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    let p=2;
    while(p+4<=bytes.length&&bytes[p]===0xff){
      while(bytes[p]===0xff)p++;
      const marker=bytes[p++];
      if(marker===0xda||marker===0xd9)break;
      if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
      if(p+2>bytes.length)break;
      const len=view.getUint16(p);
      if(len<2||p+len>bytes.length)break;
      const start=p+2,end=p+len;
      if(marker===0xe1&&end-start>=14&&bytes[start]===0x45&&bytes[start+1]===0x78&&bytes[start+2]===0x69&&bytes[start+3]===0x66&&bytes[start+4]===0&&bytes[start+5]===0){
        const t=start+6,order=view.getUint16(t);
        if(order!==0x4949&&order!==0x4d4d)return 1;
        const le=order===0x4949;
        if(view.getUint16(t+2,le)!==42)return 1;
        const ifd=t+view.getUint32(t+4,le);
        if(ifd<t+8||ifd+2>end)return 1;
        const count=view.getUint16(ifd,le);
        for(let n=0;n<count;n++){
          const entry=ifd+2+12*n;
          if(entry+12>end)break;
          if(view.getUint16(entry,le)===0x112&&view.getUint16(entry+2,le)===3&&view.getUint32(entry+4,le)===1){
            const value=view.getUint16(entry+8,le);
            return value>=1&&value<=8?value:1;
          }
        }
      }
      p=end;
    }
  }catch{/* Malformed metadata falls back to the stored pixel orientation. */}
  return 1;
}

export function decodeJpeg(bytes:Uint8Array){
  return decode(bytes,{useTArray:true,formatAsRGBA:true,tolerantDecoding:false,maxResolutionInMP:100,maxMemoryUsageInMB:384});
}

export async function softwareJpeg(file:Blob,edge:number,quality:number){
  const bytes=new Uint8Array(await file.arrayBuffer());
  const orientation=jpegOrientation(bytes);
  const decoded=decodeJpeg(bytes);
  const w=decoded.width,h=decoded.height,sw=orientation>=5?h:w,sh=orientation>=5?w:h;
  const {width,height}=fit(sw,sh,edge);
  const target=new Uint8Array(width*height*4);
  const src=decoded.data,rx=sw/width,ry=sh/height;
  // Area resampling in CPU memory, including all eight EXIF orientations.
  // This avoids drawImage, GPU textures and browser image decoders entirely.
  for(let y=0;y<height;y++){
    const top=y*ry,bottom=Math.min(sh,(y+1)*ry);
    for(let x=0;x<width;x++){
      const left=x*rx,right=Math.min(sw,(x+1)*rx);
      let r=0,g=0,b=0,weight=0;
      for(let v=Math.floor(top);v<Math.ceil(bottom);v++){
        const wy=Math.min(v+1,bottom)-Math.max(v,top);
        for(let u=Math.floor(left);u<Math.ceil(right);u++){
          const factor=wy*(Math.min(u+1,right)-Math.max(u,left));
          let sx=u,sy=v;
          switch(orientation){
            case 2:sx=w-1-u;break;
            case 3:sx=w-1-u;sy=h-1-v;break;
            case 4:sy=h-1-v;break;
            case 5:sx=v;sy=u;break;
            case 6:sx=v;sy=h-1-u;break;
            case 7:sx=w-1-v;sy=h-1-u;break;
            case 8:sx=w-1-v;sy=u;break;
          }
          const i=(sy*w+sx)*4;
          r+=src[i]*factor;g+=src[i+1]*factor;b+=src[i+2]*factor;weight+=factor;
        }
      }
      const i=(y*width+x)*4;
      target[i]=Math.round(r/weight);target[i+1]=Math.round(g/weight);target[i+2]=Math.round(b/weight);target[i+3]=255;
    }
  }
  const encoded=encode({width,height,data:target},Math.round(quality*100));
  const blob=new Blob([new Uint8Array(encoded.data)],{type:'image/jpeg'});
  return {blob,width,height};
}
