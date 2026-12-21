import {softwareJpeg} from './jpeg-software';
self.onmessage=async(event:MessageEvent<{file:File;edge:number;quality:number}>)=>{
  const {file,edge,quality}=event.data;
  try{self.postMessage(await softwareJpeg(file,edge,quality))}
  catch(error){self.postMessage({error:error instanceof Error?error.message:'Software JPEG decoding failed.'})}
};
