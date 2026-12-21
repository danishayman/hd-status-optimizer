import test from 'node:test';
import assert from 'node:assert/strict';
import {fit,outputName,isPhoto,isVideo,presets,videoArgs} from '../src/settings.ts';
test('fits portrait and landscape without cropping or enlargement',()=>{
 assert.deepEqual(fit(3000,4000,1920),{width:1440,height:1920});
 assert.deepEqual(fit(4000,3000,1920),{width:1920,height:1440});
 assert.deepEqual(fit(320,160,1920),{width:320,height:160});
 assert.deepEqual(fit(3000,2000,1280,720),{width:1080,height:720});
 assert.throws(()=>fit(0,1,1920));
});
test('presets ascend in quality',()=>{assert.ok(presets.balanced.edge<presets.hd.edge&&presets.hd.jpeg<presets.max.jpeg)});
test('native file classification including extension fallback',()=>{
 assert.ok(isPhoto({name:'pic.webp',type:''}));assert.ok(isVideo({name:'clip.mov',type:''}));
 assert.equal(isPhoto({name:'clip.mp4',type:'video/mp4'}),false);
 assert.equal(outputName('hello.png','jpg'),'hello-hd.jpg');
 assert.equal(outputName('a.mov','mp4',0),'a-hd-01.mp4');
});
test('video args support correct codecs, frame rate, split and explicit photo mode',()=>{
 const opts={resolution:1080 as const,quality:'hd' as const,split:30,duration:5,threads:false};
 const args=videoArgs('input.mov',opts,false);
 for(const x of ['libx264','aac','30','segment','out-%04d.mp4','yuv420p']) assert.ok(args.includes(x));
 assert.ok(!args.includes('-loop'));
 const photo=videoArgs('input.jpg',opts,true);assert.ok(photo.includes('-loop'));assert.ok(photo.includes('anullsrc=channel_layout=stereo:sample_rate=44100'));assert.ok(!photo.includes('segment'));
});
