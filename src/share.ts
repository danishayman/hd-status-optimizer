export async function shareFiles(files:File[]):Promise<'shared'|'unsupported'|'cancelled'>{
  if(!files.length||!navigator.share||!navigator.canShare)return 'unsupported';
  try{
    if(!navigator.canShare({files}))return 'unsupported';
    await navigator.share({files});return 'shared';
  }catch(error){if(error instanceof DOMException&&error.name==='AbortError')return 'cancelled';return 'unsupported'}
}
export function downloadFile(file:File){
  const url=URL.createObjectURL(file);
  const a=document.createElement('a');a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
