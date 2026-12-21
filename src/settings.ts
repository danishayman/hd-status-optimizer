export type Mode = 'photo' | 'video' | 'motion';
export type Quality = 'balanced' | 'hd' | 'max';
export const presets = {
  balanced: { label:'Balanced', edge:1280, jpeg:0.85, crf:26, maxrate:'2500k' },
  hd: { label:'HD', edge:1920, jpeg:0.92, crf:21, maxrate:'4500k' },
  max: { label:'Maximum quality', edge:2560, jpeg:0.98, crf:17, maxrate:'8000k' },
} as const;
export function fit(w:number,h:number,maxW:number,maxH=maxW) {
  if (![w,h,maxW,maxH].every(n=>Number.isFinite(n)&&n>0)) throw Error('Invalid image dimensions.');
  const ratio=Math.min(1,maxW/w,maxH/h);
  return {width:Math.max(1,Math.round(w*ratio)),height:Math.max(1,Math.round(h*ratio))};
}
export function outputName(name:string,ext:string,part?:number) {
  const base=name.replace(/\.[^.]+$/,'').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,100)||'media';
  return base+'-hd'+(part===undefined?'':'-'+String(part+1).padStart(2,'0'))+'.'+ext;
}
export function size(bytes:number) {
  return bytes<1024 ? bytes+' B' : bytes<1024**2 ? (bytes/1024).toFixed(1)+' KB' : (bytes/1024**2).toFixed(2)+' MB';
}
export const maxInput = {image: 70*1024**2, video: 180*1024**2};
export function isPhoto(file:Pick<File,'type'|'name'>) {
  return file.type.startsWith('image/') || /\.(jpe?g|png|webp|avif|bmp|gif|heic|heif|tiff?)$/i.test(file.name);
}
export function isVideo(file:Pick<File,'type'|'name'>) {
  return file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv|avi|3gp|mts)$/i.test(file.name);
}
export interface Result {file:File; width:number; height:number; originalBytes:number; originalName:string; duration?:number}
export interface VideoOptions {resolution:720|1080; quality:Quality; split:number; duration:number; threads:boolean}
export function videoArgs(input:string, options:VideoOptions, photo:boolean) {
  const short=options.resolution,long=Math.round(short*16/9);
  const p=presets[options.quality];
  const filter=`scale=w='min(iw,if(gte(iw,ih),${long},${short}))':h='min(ih,if(gte(iw,ih),${short},${long}))':force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos,setsar=1`;
  const args=['-hide_banner','-y',...(photo?['-loop','1','-framerate','30']:[]),'-i',input,
    ...(photo?['-f','lavfi','-i','anullsrc=channel_layout=stereo:sample_rate=44100','-t',String(options.duration),'-map','0:v:0','-map','1:a:0']:['-map','0:v:0','-map','0:a:0?']),
    '-map_metadata','-1','-map_chapters','-1','-vf',filter,'-r','30','-c:v','libx264','-preset','veryfast','-crf',String(p.crf),'-maxrate',p.maxrate,'-bufsize',String(parseInt(p.maxrate)*2)+'k','-pix_fmt','yuv420p','-profile:v','high','-c:a','aac','-b:a','128k','-ar','44100','-ac','2','-threads',options.threads?'2':'1'];
  if (!photo&&options.split>0) args.push('-force_key_frames',`expr:gte(t,n_forced*${options.split})`,'-f','segment','-segment_time',String(options.split),'-segment_time_delta','0.0167','-reset_timestamps','1','-segment_format','mp4','-segment_format_options','movflags=+faststart','out-%04d.mp4');
  else args.push('-movflags','+faststart','out-0000.mp4');
  return args;
}
