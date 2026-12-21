import {test,expect} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
let dir:string;
test.beforeAll(()=>{
 dir=mkdtempSync(join(tmpdir(),'hd-status-'));
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x240:rate=15','-f','lavfi','-i','sine=frequency=440:sample_rate=44100','-t','1.2','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',join(dir,'video.mp4')]);
});
test.afterAll(()=>rmSync(dir,{recursive:true,force:true}));
async function png(page:any,width=400,height=300){
 return Buffer.from(await page.evaluate(({width,height}:any)=>{const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d')!;ctx.fillStyle='#32a568';ctx.fillRect(0,0,width,height);ctx.fillStyle='#f0f0f0';ctx.fillRect(0,0,width/2,height/2);return c.toDataURL('image/png').split(',')[1]},{width,height}),'base64')
}
async function download(page:any){
 const waiting=page.waitForEvent('download');await page.getByRole('button',{name:'Download',exact:true}).first().click();const dl=await waiting;const path=await dl.path();return {path,filename:dl.suggestedFilename(),data:readFileSync(path)};
}
test('photo batch produces actual JPEG, no upscaling, correct share MIME, download and mobile layout',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator,'canShare',{value:()=>true});Object.defineProperty(navigator,'share',{value:async (data:any)=>{(window as any).shared=data.files.map((f:File)=>({name:f.name,type:f.type}))}})});
 await page.goto('/');
 const image=await png(page,400,300),large=await png(page,3000,2000);
 await page.getByLabel('Select media files').setInputFiles([{name:'photo.png',mimeType:'image/png',buffer:image},{name:'large.png',mimeType:'image/png',buffer:large}]);
 await page.getByRole('button',{name:'Optimize photos (2)',exact:true}).click();
 await expect(page.getByText('2 optimized files ready.')).toBeVisible();
 await expect(page.getByText('400 × 300 · JPEG')).toBeVisible();await expect(page.getByText('1920 × 1280 · JPEG')).toBeVisible();
 await page.getByRole('button',{name:'Share all'}).click();
 expect(await page.evaluate(()=>(window as any).shared)).toEqual([{name:'photo-hd.jpg',type:'image/jpeg'},{name:'large-hd.jpg',type:'image/jpeg'}]);
 const d=await download(page);expect(d.filename).toBe('photo-hd.jpg');expect(d.data.subarray(0,3).toString('hex')).toBe('ffd8ff');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
 await page.getByRole('button',{name:'Dark theme'}).click();await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
});
test('EXIF orientation honored',async({page})=>{
 await page.goto('/');
 const b64=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=300;c.height=200;return c.toDataURL('image/jpeg').split(',')[1]});
 const jpeg=Buffer.from(b64,'base64');
 const exif=Buffer.from('ffe1002245786966000049492a0008000000010012010300010000000600000000000000','hex');
 const oriented=Buffer.concat([jpeg.subarray(0,2),exif,jpeg.subarray(2)]);
 await page.getByLabel('Select media files').setInputFiles({name:'rotated.jpg',mimeType:'image/jpeg',buffer:oriented});
 await page.getByRole('button',{name:'Optimize photos',exact:true}).click();
 await expect(page.getByText('200 × 300 · JPEG')).toBeVisible();
});
test('invalid image fails gracefully and offline shell + JPEG work',async({page,context})=>{
 await page.goto('/');
 await page.getByLabel('Select media files').setInputFiles({name:'bad.jpg',mimeType:'image/jpeg',buffer:Buffer.from('not an image')});
 await page.getByRole('button',{name:'Optimize photos',exact:true}).click();
 await expect(page.getByText('Some files need attention')).toBeVisible();
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await context.setOffline(true);await page.reload();await expect(page.getByRole('heading',{name:'Make every status look sharper.'})).toBeVisible();
 await page.getByLabel('Select media files').setInputFiles({name:'offline.png',mimeType:'image/png',buffer:await png(page)});
 await page.getByRole('button',{name:'Optimize photos',exact:true}).click();await expect(page.getByText('400 × 300 · JPEG')).toBeVisible();
});
test('video output is H.264/AAC MP4, 30 fps; photo video only explicit mode',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Video MP4 video',exact:true}).click();
 await page.getByLabel('Multi-threaded encoding when available').uncheck();
 await page.getByLabel('Select media files').setInputFiles(join(dir,'video.mp4'));
 await page.getByRole('button',{name:'Optimize video',exact:true}).click();
 await expect(page.getByText('1 optimized file ready.')).toBeVisible({timeout:140000});
 const d=await download(page);const m=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',d.path],{encoding:'utf8'}));
 expect(m.streams[0].codec_name).toBe('h264');expect(m.streams[0].r_frame_rate).toBe('30/1');expect(m.streams[1].codec_name).toBe('aac');expect(m.streams[0].width).toBe(320);expect(m.streams[0].height).toBe(240);
 await page.getByRole('button',{name:'Photo to video MP4 clip',exact:true}).click();
 await page.getByLabel('Select media files').setInputFiles({name:'motion.png',mimeType:'image/png',buffer:await png(page,180,320)});
 await page.getByRole('button',{name:'Create video',exact:true}).click();await expect(page.getByText('1 optimized file ready.')).toBeVisible({timeout:140000});
 const motion=await download(page);expect(motion.filename).toBe('motion-hd.mp4');
 const p=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',motion.path],{encoding:'utf8'}));expect(p.streams[0].codec_name).toBe('h264');expect(p.streams[0].height).toBe(320);
});
test('split video into playable parts, prefer multithreading and verify video share MIME',async({page})=>{
 const path=join(dir,'long.mp4');execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','16','-c:v','libx264','-pix_fmt','yuv420p',path]);
 const engines:string[]=[];page.on('request',r=>{if(r.url().includes('/engine/'))engines.push(r.url())});
 await page.addInitScript(()=>{Object.defineProperty(navigator,'canShare',{value:()=>true});Object.defineProperty(navigator,'share',{value:async(data:any)=>{(window as any).shared=data.files.map((f:File)=>f.type)}})});
 await page.goto('/');expect(await page.evaluate(()=>crossOriginIsolated)).toBe(true);
 await page.getByRole('button',{name:'Video MP4 video',exact:true}).click();
 await page.getByLabel('Split video').selectOption('15');await page.getByLabel('Select media files').setInputFiles(path);
 await page.getByRole('button',{name:'Optimize video',exact:true}).click();
 await expect(page.getByText('2 optimized files ready.')).toBeVisible({timeout:140000});
 expect(engines.some(s=>s.includes('/mt/'))).toBe(true);
 console.log('Video engines requested:',[...new Set(engines.map(s=>s.includes('/mt/')?'multi':'single'))].join(', '));
 await page.getByRole('button',{name:'Share all'}).click();expect(await page.evaluate(()=>(window as any).shared)).toEqual(['video/mp4','video/mp4']);
 const d=await download(page);const f=JSON.parse(execFileSync('ffprobe',['-v','error','-show_format','-of','json',d.path],{encoding:'utf8'}));
 expect(Number(f.format.duration)).toBeGreaterThan(14);expect(Number(f.format.duration)).toBeLessThan(15.2);
});
test('cancel processing and recover; unsupported sharing has download fallback',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator,'canShare',{value:()=>false})});
 await page.goto('/');await page.getByRole('button',{name:'Video MP4 video',exact:true}).click();await page.getByLabel('Select media files').setInputFiles(join(dir,'video.mp4'));
 await page.getByRole('button',{name:'Optimize video',exact:true}).click();await page.getByRole('button',{name:'Cancel processing'}).click();
 await expect(page.getByText('Cancelled. Completed files are still available.')).toBeVisible();
 await page.getByRole('button',{name:'Photo JPEG image',exact:true}).click();await page.getByLabel('Select media files').setInputFiles({name:'fallback.png',mimeType:'image/png',buffer:await png(page)});
 await page.getByRole('button',{name:'Optimize photos',exact:true}).click();await expect(page.getByText('1 optimized file ready.')).toBeVisible();
 await page.getByRole('button',{name:'Share to WhatsApp',exact:true}).click();await expect(page.getByText(/File sharing is unavailable/)).toBeVisible();
 expect((await download(page)).filename).toBe('fallback-hd.jpg');
});
test('worker decode failure retries the native image loader at maximum quality',async({page})=>{
 await page.addInitScript(()=>{
  class FailingWorker {
    onmessage:((event:{data:{error:string}})=>void)|null=null;
    postMessage(){queueMicrotask(()=>this.onmessage?.({data:{error:'The source image could not be decoded.'}}))}
    terminate(){}
  }
  Object.defineProperty(window,'Worker',{value:FailingWorker});
 });
 await page.goto('/');
 const b64=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=3000;c.height=2000;const ctx=c.getContext('2d')!;ctx.fillStyle='#3473a6';ctx.fillRect(0,0,3000,2000);return c.toDataURL('image/jpeg',.95).split(',')[1]});
 await page.getByLabel('Select media files').setInputFiles({name:'camera.jpg',mimeType:'image/jpeg',buffer:Buffer.from(b64,'base64')});
 await page.getByText('Maximum quality',{exact:true}).click();
 await page.getByRole('button',{name:'Optimize photos',exact:true}).click();
 await expect(page.getByText('2560 × 1707 · JPEG')).toBeVisible();
 expect((await download(page)).data.subarray(0,3).toString('hex')).toBe('ffd8ff');
});
test('native fallback honors EXIF when worker cannot start',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(window,'Worker',{value:class{constructor(){throw new DOMException('Worker unavailable','SecurityError')}}})});
 await page.goto('/');
 const b64=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=300;c.height=200;return c.toDataURL('image/jpeg').split(',')[1]});
 const jpeg=Buffer.from(b64,'base64');
 const exif=Buffer.from('ffe1002245786966000049492a0008000000010012010300010000000600000000000000','hex');
 const oriented=Buffer.concat([jpeg.subarray(0,2),exif,jpeg.subarray(2)]);
 await page.getByLabel('Select media files').setInputFiles({name:'rotated.jpg',mimeType:'image/jpeg',buffer:oriented});
 await page.getByRole('button',{name:'Optimize photos',exact:true}).click();
 await expect(page.getByText('200 × 300 · JPEG')).toBeVisible();
});
test('recover actual JPEG pixels when both native drawing paths fail',async({page})=>{
 await page.addInitScript(()=>{
  const RealWorker=window.Worker;
  class FailingNativeWorker {
    onmessage:((event:{data:{error:string}})=>void)|null=null;
    constructor(url:URL,options:WorkerOptions){if(String(url).includes('jpeg-software.worker'))return new RealWorker(url,options) as unknown as FailingNativeWorker}
    postMessage(){queueMicrotask(()=>this.onmessage?.({data:{error:'Native decode failed'}}))}
    terminate(){}
  }
  Object.defineProperty(window,'Worker',{value:FailingNativeWorker});
  // Simulate the affected phone's silent drawImage failure.
  Object.defineProperty(CanvasRenderingContext2D.prototype,'drawImage',{value:()=>{}});
 });
 await page.goto('/');
 const b64=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1200;c.height=800;const ctx=c.getContext('2d')!;ctx.fillStyle='#cc2222';ctx.fillRect(0,0,600,800);ctx.fillStyle='#2277cc';ctx.fillRect(600,0,600,800);return c.toDataURL('image/jpeg',.95).split(',')[1]});
 const jpeg=Buffer.from(b64,'base64');
 const exif=Buffer.from('ffe1002245786966000049492a0008000000010012010300010000000600000000000000','hex');
 const oriented=Buffer.concat([jpeg.subarray(0,2),exif,jpeg.subarray(2)]);
 await page.getByLabel('Select media files').setInputFiles({name:'camera.jpg',mimeType:'image/jpeg',buffer:oriented});
 await page.getByText('Maximum quality',{exact:true}).click();
 await page.getByRole('button',{name:'Optimize photos',exact:true}).click();
 await expect(page.getByText('800 × 1200 · JPEG')).toBeVisible({timeout:60000});
 const output=await download(page);
 const {decode}=await import('jpeg-js');const image=decode(output.data,{useTArray:true});
 const top=(200*image.width+400)*4,bottom=(1000*image.width+400)*4;
 expect(image.data[top]).toBeGreaterThan(170);expect(image.data[top+2]).toBeLessThan(80);
 expect(image.data[bottom+2]).toBeGreaterThan(170);expect(image.data[bottom]).toBeLessThan(80);
});
test('tiny white JPEG returned by a faulty worker is not passed through',async({page})=>{
 await page.addInitScript(()=>{
  class BlankWorker {
    onmessage:((event:{data:unknown})=>void)|null=null;
    postMessage(){const c=document.createElement('canvas');c.width=1600;c.height=1200;const ctx=c.getContext('2d')!;ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);c.toBlob(blob=>this.onmessage?.({data:{blob,width:c.width,height:c.height}}),'image/jpeg',.98)}
    terminate(){}
  }
  Object.defineProperty(window,'Worker',{value:BlankWorker});
 });
 await page.goto('/');
 const b64=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1600;c.height=1200;const ctx=c.getContext('2d')!;ctx.fillStyle='#2277cc';ctx.fillRect(0,0,c.width,c.height);return c.toDataURL('image/jpeg',.95).split(',')[1]});
 await page.getByLabel('Select media files').setInputFiles({name:'camera.jpg',mimeType:'image/jpeg',buffer:Buffer.from(b64,'base64')});
 await page.getByText('Maximum quality',{exact:true}).click();
 await page.getByRole('button',{name:'Optimize photos',exact:true}).click();
 await expect(page.getByText('1600 × 1200 · JPEG')).toBeVisible({timeout:60000});
 const output=await download(page);const {decode}=await import('jpeg-js');const image=decode(output.data,{useTArray:true});
 expect(image.data[0]).toBeLessThan(80);expect(image.data[2]).toBeGreaterThan(170);
});
