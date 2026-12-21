import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Image,Film,Clapperboard,Sparkles,Sun,Moon,UploadCloud,Plus,X,ShieldCheck,Share2,Download,CheckCircle2,Info,ChevronDown,WifiOff,Smartphone,Settings2,TriangleAlert} from 'lucide-react';
import {isPhoto,isVideo,maxInput,presets,size,type Mode,type Quality,type Result} from './settings';
import {optimizeImage} from './image';
import {shareFiles,downloadFile} from './share';
import './style.css';
type Picked={id:string;file:File};
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
const modes=[{id:'photo',label:'Photo',Icon:Image,detail:'JPEG image'},{id:'video',label:'Video',Icon:Film,detail:'MP4 video'},{id:'motion',label:'Photo to video',Icon:Clapperboard,detail:'MP4 clip'}] as const;
function Preview({file,large=false}:{file:File;large?:boolean}){
  const [url,setUrl]=useState('');
  useEffect(()=>{const u=URL.createObjectURL(file);setUrl(u);return()=>URL.revokeObjectURL(u)},[file]);
  if(!url)return null;
  return <div className={large?'preview large':'preview'}>{isPhoto(file)?<img src={url} alt={file.name}/>:<video src={url} preload="metadata" controls={large} muted={!large} playsInline />}</div>;
}
function App(){
  const [mode,setMode]=useState<Mode>('photo');
  const [quality,setQuality]=useState<Quality>('hd');
  const [resolution,setResolution]=useState<720|1080>(1080);
  const [split,setSplit]=useState(0);
  const [duration,setDuration]=useState(5);
  const [fast,setFast]=useState(true);
  const [files,setFiles]=useState<Picked[]>([]);
  const [outputs,setOutputs]=useState<Result[]>([]);
  const [errors,setErrors]=useState<string[]>([]);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [progress,setProgress]=useState(0);
  const [step,setStep]=useState('');
  const [drag,setDrag]=useState(false);
  const [dark,setDark]=useState(()=>{try{return localStorage.getItem('theme')==='dark'||(!localStorage.getItem('theme')&&matchMedia('(prefers-color-scheme: dark)').matches)}catch{return false}});
  const [install,setInstall]=useState<InstallEvent|null>(null);
  const [online,setOnline]=useState(navigator.onLine);
  const [ready,setReady]=useState(false);
  const [hw,setHw]=useState<string>('');
  const input=useRef<HTMLInputElement>(null),controller=useRef<AbortController|null>(null);
  const resultRef=useRef<HTMLElement>(null);
  useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';try{localStorage.setItem('theme',dark?'dark':'light')}catch{};document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#111815':'#f5f8f4')},[dark]);
  useEffect(()=>{
    const onInstall=(e:Event)=>{e.preventDefault();setInstall(e as InstallEvent)};
    const installed=()=>setInstall(null);
    const network=()=>setOnline(navigator.onLine);
    window.addEventListener('beforeinstallprompt',onInstall);window.addEventListener('appinstalled',installed);window.addEventListener('online',network);window.addEventListener('offline',network);
    if('serviceWorker'in navigator&&import.meta.env.PROD){navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready).then(()=>setReady(true)).catch(()=>{})}
    return()=>{window.removeEventListener('beforeinstallprompt',onInstall);window.removeEventListener('appinstalled',installed);window.removeEventListener('online',network);window.removeEventListener('offline',network);controller.current?.abort()};
  },[]);
  function selectMode(next:Mode){if(next===mode||busy)return;setMode(next);setFiles(old=>old.filter(f=>next==='video'?isVideo(f.file):isPhoto(f.file)));setOutputs([]);setErrors([]);setNotice('')}
  function addFiles(incoming:FileList|File[]){
    if(busy)return;const accepted:Picked[]=[],rejected:string[]=[];
    for(const file of Array.from(incoming)){
      const photo=mode!=='video';
      if(!(photo?isPhoto(file):isVideo(file))) {rejected.push(file.name+': select a supported '+(photo?'image':'video')+'.');continue}
      if(!file.size||file.size>(photo?maxInput.image:maxInput.video)){rejected.push(file.name+': empty or too large for safe browser processing.');continue}
      accepted.push({id:crypto.randomUUID(),file});
    }
    setFiles(old=>[...old,...accepted]);setErrors(rejected);setOutputs([]);setNotice('');
  }
  async function process(){
    if(!files.length||busy||controller.current)return;
    const abort=new AbortController();controller.current=abort;
    setBusy(true);setOutputs([]);setErrors([]);setNotice('');setProgress(0);
    let produced=0;let outputBytes=0;
    try{
      for(let i=0;i<files.length;i++){
        if(abort.signal.aborted)break;
        const file=files[i].file;
        setStep(`File ${i+1} of ${files.length} · Preparing…`);
        try{
          const result=mode==='photo'?[await optimizeImage(file,quality,abort.signal)]:await (await import('./video')).optimizeVideo(file,{resolution,quality,split:mode==='video'?split:0,duration,threads:fast},mode==='motion',abort.signal,(v,label)=>{setStep(`File ${i+1} of ${files.length} · ${label}`);setProgress((i+v)/files.length)});
          if(abort.signal.aborted)break;
          const nextBytes=result.reduce((s,r)=>s+r.file.size,0);
          if(outputBytes+nextBytes>350*1024**2)throw Error('Results exceed the safe memory limit. Download the completed files and process the rest separately.');
          outputBytes+=nextBytes;produced+=result.length;setOutputs(old=>[...old,...result]);
        }catch(error){if(abort.signal.aborted)break;setErrors(old=>[...old,`${file.name}: ${error instanceof Error?error.message:String(error)}`])}
        setProgress((i+1)/files.length);
      }
      setNotice(abort.signal.aborted?'Cancelled. Completed files are still available.':produced?`${produced} optimized ${produced===1?'file':'files'} ready.`:'No files were produced. Check the errors below.');
    }finally{controller.current=null;setBusy(false);setStep('');if(produced)requestAnimationFrame(()=>resultRef.current?.scrollIntoView({behavior:'smooth',block:'start'}))}
  }
  async function share(selected:Result[]){
    const status=await shareFiles(selected.map(r=>r.file));
    if(status==='unsupported')setNotice('File sharing is unavailable. Use Download, then open WhatsApp and attach the saved file.');
    else if(status==='shared')setNotice('Shared with your chosen app. Confirm the recipient and send from WhatsApp.');
  }
  async function installApp(){if(install){await install.prompt();await install.userChoice;setInstall(null)}}
  return <div className="app">
    <header className="topbar"><div className="brand"><div className="brand-icon"><Sparkles size={24}/></div><div><strong>HD Status</strong><small>Optimizer</small></div></div><div className="toolbar">{install&&<button className="icon-button" onClick={installApp} title="Install app" aria-label="Install app"><Smartphone size={21}/></button>}<button className="icon-button" onClick={()=>setDark(!dark)} aria-label={dark?'Light theme':'Dark theme'} title="Switch theme">{dark?<Sun size={21}/>:<Moon size={21}/>}</button></div></header>
    <main className="main">
      <section className="hero"><div className="eyebrow"><ShieldCheck size={16}/> On-device processing</div><h1>Make every status<br className="hero-break"/> look sharper.</h1><p>Optimize your photos and videos without uploading them. Photos stay photos.</p></section>
      {!online&&<div className="inline-info"><WifiOff size={18}/> Offline · Photo optimization works if the app is cached. Video needs its engine cached first.</div>}
      <div className="workspace">
      <div className="left-col">
        <section className="panel mode-panel"><h2>Media type</h2><div className="modes" role="group" aria-label="Optimization mode">{modes.map(({id,label,detail,Icon})=><button key={id} className={'mode '+(mode===id?'selected':'')} aria-pressed={mode===id} disabled={busy} onClick={()=>selectMode(id)}><Icon size={25}/><strong>{label}</strong><small>{detail}</small></button>)}</div></section>
        <section className="panel"><div className="section-heading"><h2>{mode==='video'?'Your videos':'Your photos'}</h2>{files.length>0&&<button className="text-btn" disabled={busy} onClick={()=>{setFiles([]);setOutputs([]);setErrors([])}}>Clear all</button>}</div>
          <input ref={input} className="sr-only" aria-label="Select media files" type="file" multiple accept={mode==='video'?'video/*,.mkv,.avi,.mov,.mts':'image/*,.heic,.heif,.avif'} disabled={busy} onChange={e=>{if(e.target.files)addFiles(e.target.files);e.target.value=''}}/>
          <button type="button" className={'dropzone '+(drag?'drag':'')} disabled={busy} onClick={()=>input.current?.click()} onDragOver={e=>{e.preventDefault();if(!busy)setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);addFiles(e.dataTransfer.files)}}>
            <span className="upload-icon">{files.length?<Plus size={27}/>:<UploadCloud size={30}/>}</span><strong>{files.length?'Add more files':mode==='video'?'Choose videos':'Choose photos'}</strong><span>{mode==='video'?'MP4, MOV, WebM and more':'JPEG, PNG, WebP and more'}</span><small>{files.length?'Batch processing supported':'Tap to select or drag files here'}</small>
          </button>
          {files.length>0&&<div className="queue"><div className="queue-total">{files.length} selected <span>{size(files.reduce((s,f)=>s+f.file.size,0))}</span></div>{files.map(({id,file})=><div className="queued" key={id}><Preview file={file}/><div className="file-text"><strong>{file.name}</strong><small>{size(file.size)}</small></div><button className="icon-button remove" aria-label={'Remove '+file.name} disabled={busy} onClick={()=>{setFiles(old=>old.filter(f=>f.id!==id));setOutputs([])}}><X size={18}/></button></div>)}</div>}
        </section>
      </div>
      <section className="panel settings"><div className="section-heading"><h2><Settings2 size={20}/> Quality settings</h2><span className="format-label">{mode==='photo'?'JPEG':'MP4'}</span></div>
        <div className="quality-list" role="group" aria-label="Quality preset">{(Object.keys(presets) as Quality[]).map(q=><button key={q} disabled={busy} aria-pressed={quality===q} onClick={()=>setQuality(q)} className={'quality '+(quality===q?'active':'')}><span className="radio-dot"/><span><strong>{presets[q].label}</strong><small>{mode==='photo'?`Up to ${presets[q].edge} px · ${Math.round(presets[q].jpeg*100)}% JPEG`:q==='balanced'?'Smaller files':q==='hd'?'Best balance of quality and size':'More detail, larger files'}</small></span>{q==='hd'&&<span className="recommended">Default</span>}</button>)}</div>
        {mode!=='photo'&&<div className="video-controls"><label>Resolution</label><div className="segments">{([720,1080] as const).map(r=><button disabled={busy} key={r} aria-pressed={resolution===r} onClick={()=>setResolution(r)}>{r}p</button>)}</div><div className="control-row"><label htmlFor="duration">{mode==='motion'?'Clip duration':'Split video'}</label>{mode==='motion'?<select id="duration" value={duration} disabled={busy} onChange={e=>setDuration(+e.target.value)}>{[3,5,10,15].map(n=><option key={n} value={n}>{n} seconds</option>)}</select>:<select id="duration" value={split} disabled={busy} onChange={e=>setSplit(+e.target.value)}>{[0,15,30,60,90].map(n=><option key={n} value={n}>{n?n+' sec per clip':'No splitting'}</option>)}</select>}</div><label className="switch-row"><input type="checkbox" checked={fast} disabled={busy} onChange={e=>setFast(e.target.checked)}/> Multi-threaded encoding when available</label><small className="muted">H.264 · AAC audio · 30 FPS · Aspect preserved. Initial engine download is about 32 MB.</small><button className="text-btn" disabled={busy} onClick={async()=>{const {hardwareSupport}=await import('./video');setHw(await hardwareSupport()?'Browser reports AVC encoding support. This release uses FFmpeg for reliable audio and MP4 muxing.':'WebCodecs AVC support was not detected. FFmpeg is available as the software path.')}}>Check hardware support</button>{hw&&<small className="muted">{hw}</small>}</div>}
        <div className="format-note"><Info size={18}/><span>{mode==='photo'?'Aspect ratio and orientation preserved. No upscaling or cropping.':mode==='motion'?'Only this mode converts a photo to a short video. Audio is silent.':'Output is fitted inside the selected resolution without cropping.'}</span></div>
        {busy?<div className="progress-box" role="status"><div className="progress-top"><span>{step}</span><strong>{Math.round(progress*100)}%</strong></div><progress value={progress} max={1}/><button className="secondary full" onClick={()=>{controller.current?.abort();setStep('Cancelling…')}}>Cancel processing</button></div>:<button className="primary full optimize" onClick={process} disabled={!files.length}><Sparkles size={21}/> {mode==='motion'?'Create video':mode==='video'?'Optimize video':'Optimize photos'}{files.length>1?` (${files.length})`:''}</button>}
      </section>
      </div>
      {notice&&<div className="notice" role="status"><Info size={20}/><span>{notice}</span><button className="icon-button" aria-label="Dismiss message" onClick={()=>setNotice('')}><X size={17}/></button></div>}
      {errors.length>0&&<section className="error-panel" role="alert"><TriangleAlert size={20}/><div><strong>Some files need attention</strong><ul>{errors.map((e,i)=><li key={i}>{e}</li>)}</ul></div></section>}
      {outputs.length>0&&<section ref={resultRef} className="panel results"><div className="section-heading"><h2><CheckCircle2 size={22}/> Optimized media <span className="muted">({outputs.length})</span></h2>{outputs.length>1&&<button className="secondary" onClick={()=>share(outputs)}><Share2 size={17}/> Share all</button>}</div><div className="result-grid">{outputs.map((r,i)=><article className="result-card" key={i+'-'+r.file.name}><Preview file={r.file} large/><div className="result-body"><strong className="file-name">{r.file.name}</strong><div className="stats"><div><small>Original file</small><strong>{size(r.originalBytes)}</strong></div><div><small>Output file</small><strong>{size(r.file.size)}</strong></div></div><p className="meta">{r.width} × {r.height} · {r.file.type==='image/jpeg'?'JPEG':'MP4'}{r.duration&&Number.isFinite(r.duration)?' · '+r.duration.toFixed(1)+'s':''}</p><button className="primary full" onClick={()=>share([r])}><Share2 size={18}/> Share to WhatsApp</button><button className="secondary full" onClick={()=>downloadFile(r.file)}><Download size={18}/> Download</button></div></article>)}</div></section>}
      <details className="panel guide"><summary><span><Info size={19}/> Posting to WhatsApp</span><ChevronDown size={20}/></summary><ol><li>Tap Share to WhatsApp and choose WhatsApp in Android's share sheet.</li><li>Select your own chat and send the optimized file. If My Status appears, you can select it instead.</li><li>For the self-chat workflow, select HD in the preview where offered. Forward the sent media to My Status, or save it and resend from Gallery in HD before forwarding.</li><li>In WhatsApp, check Settings → Storage and data → Media upload quality → HD quality, if available.</li></ol><p>WhatsApp may recompress files on any path. HD settings and sharing options depend on the app version. Photos remain JPEG files, so photo zoom is available where WhatsApp supports it.</p></details>
      <details className="panel guide"><summary><span><Smartphone size={19}/> Install & use offline</span><ChevronDown size={20}/></summary><p>In Chrome on Android, open the menu (⋮), then select Install app or Add to Home screen. {install&&<button onClick={installApp} className="text-btn">Install now</button>}</p><p>{ready?'Application shell cached.':'Open the app online once to cache the application.'} Run a short video while online to cache the selected video engine. Browsers may evict cached assets.</p></details>
      <footer><ShieldCheck size={17}/> No accounts, ads, uploads or watermarks. <a href="https://github.com/danishayman/hd-status-optimizer" target="_blank" rel="noreferrer">Source code</a> · <a href="/THIRD_PARTY_NOTICES.md" target="_blank" rel="noreferrer">Licenses</a></footer>
    </main></div>
}
createRoot(document.getElementById('root')!).render(<App/>);
