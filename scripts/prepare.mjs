import {mkdir,copyFile,writeFile} from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
for(const [pkg,variant] of [['core','st'],['core-mt','mt']]){
  const dst='public/engine/0.12.10/'+variant;
  await mkdir(dst,{recursive:true});
  for(const file of ['ffmpeg-core.js','ffmpeg-core.wasm',...(variant==='mt'?['ffmpeg-core.worker.js']:[])])await copyFile('node_modules/@ffmpeg/'+pkg+'/dist/esm/'+file,dst+'/'+file);
}
await mkdir('public/icons',{recursive:true});
await copyFile('LICENSE','public/LICENSE.txt');
await copyFile('THIRD_PARTY_NOTICES.md','public/THIRD_PARTY_NOTICES.md');
function crc32(b){let c=-1;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^-1)>>>0}
function chunk(type,data){const n=Buffer.alloc(4),c=Buffer.alloc(4),payload=Buffer.concat([Buffer.from(type),data]);n.writeUInt32BE(data.length);c.writeUInt32BE(crc32(payload));return Buffer.concat([n,payload,c])}
for(const s of [192,512]){
  const raw=Buffer.alloc((s*3+1)*s),head=Buffer.alloc(13);head.writeUInt32BE(s,0);head.writeUInt32BE(s,4);head[8]=8;head[9]=2;
  for(let y=0;y<s;y++)for(let x=0;x<s;x++){
    const u=x/s*512,v=y/s*512,dx=Math.abs(u-256),dy=Math.abs(v-256);
    const star=(dx/82+dy/21<=1)||(dx/21+dy/82<=1)||((dx/70)**.55+(dy/70)**.55<1);
    const corner=(Math.abs(u-158)<9||Math.abs(u-354)<9)&&((v>146&&v<181)||(v>331&&v<366))||(Math.abs(v-146)<9||Math.abs(v-366)<9)&&((u>158&&u<193)||(u>319&&u<354));
    const color=star?[255,255,255]:corner?[198,246,220]:[23,108,76];const i=y*(s*3+1)+1+x*3;raw.set(color,i);
  }
  const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);await writeFile('public/icons/'+s+'.png',png);
}
