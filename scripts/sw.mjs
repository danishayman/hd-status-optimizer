import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const files=['/','/index.html','/manifest.webmanifest','/icon.svg','/icons/192.png','/icons/512.png',...(await readdir('dist/assets')).map(f=>'/assets/'+f)];
const hash=createHash('sha256');for(const f of files.filter(f=>f!='/'))hash.update(await readFile('dist'+f));
const prefix='hd-status-shell-',version=prefix+hash.digest('hex').slice(0,16);
const worker=`
const SHELL=${JSON.stringify(version)}, ENGINE='hd-status-engine-0.12.10';
const ASSETS=${JSON.stringify(files)};
self.addEventListener('install',event=>event.waitUntil(caches.open(SHELL).then(cache=>cache.addAll(ASSETS))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('hd-status-')&&key!==SHELL&&key!==ENGINE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||req.headers.has('range'))return;
 if(req.mode==='navigate'){event.respondWith(fetch(req).catch(()=>caches.open(SHELL).then(c=>c.match('/index.html',{ignoreVary:true}))));return;}
 const engine=url.pathname.startsWith('/engine/0.12.10/');
 if(!engine&&!ASSETS.includes(url.pathname))return;
 event.respondWith((async()=>{
  const cache=await caches.open(engine?ENGINE:SHELL);
  const cached=await cache.match(url.pathname,{ignoreVary:true}); if(cached)return cached;
  const response=await fetch(req);
  if(response.ok){try{await cache.put(req,response.clone())}catch{}}
  return response;
 })());
});
`;
await writeFile('dist/sw.js',worker);
