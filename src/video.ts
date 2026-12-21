import {FFmpeg} from '@ffmpeg/ffmpeg';
import {videoArgs,outputName,type Result,type VideoOptions} from './settings';
import {optimizeImage} from './image';
const dir='/engine/0.12.10';
type Probe={streams?:{codec_type:string;width?:number;height?:number;codec_name?:string;duration?:string}[];format?:{duration?:string}};
export async function hardwareSupport():Promise<boolean>{
  if(typeof VideoEncoder==='undefined')return false;
  try{return !!(await VideoEncoder.isConfigSupported({codec:'avc1.42001f',width:1280,height:720,bitrate:3_000_000,framerate:30,hardwareAcceleration:'prefer-hardware'})).supported}catch{return false}
}
export async function optimizeVideo(source:File,options:VideoOptions,photo:boolean,signal:AbortSignal,onProgress:(v:number,label:string)=>void):Promise<Result[]>{
  let engine:FFmpeg|undefined;
  const cancel=()=>engine?.terminate();
  const check=()=>{if(signal.aborted)throw new DOMException('Processing cancelled','AbortError')};
  signal.addEventListener('abort',cancel,{once:true});
  async function load(multi:boolean){
    engine=new FFmpeg();
    const base=location.origin+dir+(multi?'/mt':'/st');
    await engine.load({coreURL:base+'/ffmpeg-core.js',wasmURL:base+'/ffmpeg-core.wasm',...(multi?{workerURL:base+'/ffmpeg-core.worker.js'}:{})});
  }
  let usedMulti=false;
  async function run(preferMulti:boolean){
    check();onProgress(0,'Loading video engine…');
    let multi=preferMulti&&crossOriginIsolated&&typeof SharedArrayBuffer!=='undefined';
    try{await load(multi)}catch(e){
      check();engine?.terminate();if(!multi)throw e;
      onProgress(0,'Switching to compatible engine…');multi=false;await load(false);
    }
    usedMulti=multi;check();const ff=engine!;
    const file=photo?(await optimizeImage(source,'max',signal,Math.round(options.resolution*16/9))).file:source;
    check();onProgress(0.04,'Reading media…');
    const input='input.'+(photo?'jpg':(source.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g,'')||'mp4').slice(0,8));
    await ff.writeFile(input,new Uint8Array(await file.arrayBuffer()));check();
    async function probe(name:string):Promise<Probe>{
      // This core can return -1 after ffprobe successfully writes its JSON.
      await ff.ffprobe(['-v','error','-show_streams','-show_format','-of','json',name,'-o','probe.json'], 60_000);
      try{const json=await ff.readFile('probe.json','utf8');await ff.deleteFile('probe.json');const parsed=JSON.parse(String(json)) as Probe;if(!parsed.streams?.length)throw Error('Missing streams');return parsed;}catch{throw Error('Unreadable media. Try a standard MP4 or JPEG.');}
    }
    const meta=await probe(input);
    if(!meta.streams?.some(s=>s.codec_type==='video'))throw Error('No video track found.');
    const duration=photo?options.duration:Number(meta.format?.duration);
    if(!photo&&(!Number.isFinite(duration)||duration<=0||duration>600))throw Error('Choose a video with a known duration of 10 minutes or less.');
    if(options.split&&duration/options.split>60)throw Error('Use longer segments or a shorter video (maximum 60 output clips).');
    ff.on('progress',({time,progress})=>{
      const ratio=Number.isFinite(duration)&&duration>0?time/1e6/duration:progress;
      if(Number.isFinite(ratio))onProgress(Math.min(.94,.06+Math.max(0,ratio)*.88),'Optimizing video…');
    });
    const code=await ff.exec(videoArgs(input,{...options,threads:multi},photo), 15*60*1000);
    check();if(code!==0)throw Error('Video encoding failed. The format may be unsupported, the file damaged, or device memory too low. Try 720p or disable fast processing.');
    await ff.deleteFile(input);
    const outputs=(await ff.listDir('/')).filter(n=>/^out-\d+\.mp4$/.test(n.name)).sort((a,b)=>a.name.localeCompare(b.name));
    if(!outputs.length)throw Error('No video was produced.');
    const results:Result[]=[];
    for(const [i,out] of outputs.entries()){
      check();const m=await probe(out.name);
      const stream=m.streams?.find(s=>s.codec_type==='video');
      if(!stream?.width||!stream.height||stream.codec_name!=='h264')throw Error('Invalid encoded video.');
      const data=await ff.readFile(out.name);
      if(typeof data==='string'||!data.length)throw Error('Invalid encoded video.');
      const buffer=new Uint8Array(data).buffer;
      const resultFile=new File([buffer],outputName(source.name,'mp4',outputs.length>1?i:undefined),{type:'video/mp4'});
      results.push({file:resultFile,width:stream.width,height:stream.height,originalBytes:source.size,originalName:source.name,duration:Number(m.format?.duration)});
      await ff.deleteFile(out.name);
    }
    onProgress(1,'Done');return results;
  }
  try{
    try{return await run(options.threads)}catch(e){
      check();if(!usedMulti)throw e;engine?.terminate();usedMulti=false;onProgress(0,'Retrying with compatible engine…');return await run(false);
    }
  }catch(e){check();throw e instanceof Error?e:Error(String(e))}finally{signal.removeEventListener('abort',cancel);engine?.terminate()}
}
