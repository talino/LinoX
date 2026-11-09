import {useCallback, useEffect, useRef, useState} from 'react';
import {linoxApi, type LinoxAttachment} from '../api/linox';

type Props={token:string;pageId:number;canEdit:boolean;lang:'pt-BR'|'en-US';onError:(err:unknown)=>void};
type Preview={item:LinoxAttachment;url?:string;text?:string;kind:'image'|'pdf'|'text'};
const previewKind=(item:LinoxAttachment): Preview['kind']|null=>{
 const ext=item.name.toLowerCase().split('.').pop();
 if(ext==='png'||ext==='jpg'||ext==='jpeg')return 'image';
 if(ext==='pdf')return 'pdf';
 if(ext==='txt')return 'text';
 return null;
};
export default function AttachmentsPanel({token,pageId,canEdit,lang,onError}:Props){
 const en=lang==='en-US';
 const [items,setItems]=useState<LinoxAttachment[]>([]);
 const [busy,setBusy]=useState(false);
 const [info,setInfo]=useState('');
 const [preview,setPreview]=useState<Preview|null>(null);
 const previewUrl=useRef<string|null>(null);
 const serial=useRef(0);
 const reload=useCallback(async()=>setItems(await linoxApi.attachments(token,pageId)),[token,pageId]);
 useEffect(()=>{void reload().catch(onError)},[reload,onError]);
 const closePreview=useCallback(()=>{
   serial.current++;
   if(previewUrl.current){URL.revokeObjectURL(previewUrl.current);previewUrl.current=null;}
   setPreview(null);
 },[]);
 useEffect(()=>()=>{
   serial.current++;
   if(previewUrl.current){URL.revokeObjectURL(previewUrl.current);previewUrl.current=null;}
 },[token,pageId]);
 useEffect(()=>{
   if(!preview)return;
   function onKey(e:KeyboardEvent){if(e.key==='Escape')closePreview();}
   window.addEventListener('keydown',onKey);
   return ()=>window.removeEventListener('keydown',onKey);
 },[preview,closePreview]);
 async function openPreview(item:LinoxAttachment){
   const kind=previewKind(item);
   if(!kind)return;
   closePreview();
   const mySerial=serial.current;
   setBusy(true);setInfo('');
   try{
     const raw=await linoxApi.attachmentBlob(token,item.id);
     if(serial.current!==mySerial)return;
     if(kind==='text'){
       const text=await raw.text();
       if(serial.current!==mySerial)return;
       setPreview({item,kind,text});
     }else{
       const mime=kind==='pdf'?'application/pdf':item.name.toLowerCase().endsWith('.png')?'image/png':'image/jpeg';
       const url=URL.createObjectURL(new Blob([raw],{type:mime}));
       previewUrl.current=url;
       setPreview({item,kind,url});
     }
   }catch(err){if(serial.current===mySerial)onError(err)}
   finally{if(serial.current===mySerial)setBusy(false)}
 }
 async function upload(file:File|undefined){if(!file)return;setBusy(true);setInfo('');try{
   await linoxApi.uploadAttachment(token,pageId,file);await reload();setInfo(en?'Attachment saved.':'Anexo salvo com sucesso.');
 }catch(err){onError(err)}finally{setBusy(false)}}
 return <section className="lx-attachments" aria-label={en?'Attachments':'Anexos'}>
 <div className="lx-attachments-head"><div><strong>📎 {en?'Attachments':'Anexos'}</strong><p>{en?'Files follow this page’s access permissions.':'Os arquivos seguem as permissões desta página.'}</p></div>
 {canEdit&&<label className="lx-secondary-button lx-upload-button">{busy?'...':en?'+ Attach file':'+ Anexar arquivo'}<input type="file" accept=".docx,.xlsx,.pdf,.txt,.png,.jpg,.jpeg" disabled={busy} onChange={e=>{void upload(e.target.files?.[0]);e.target.value=''}} /></label>}</div>
 {info&&<p className="lx-attachment-success" role="status">{info}</p>}
 {!items.length?<p className="lx-muted">{en?'No attachments on this page.':'Nenhum anexo nesta página.'}</p>:<div className="lx-attachment-list">{items.map(item=><div className="lx-attachment-row" key={item.id}>
 <div><strong>{item.name}</strong><small>{(item.size/1024).toFixed(1)} KB · {item.uploaded_at.slice(0,10)}</small></div>
 <div className="lx-attachment-actions">{previewKind(item)&&<button type="button" className="lx-secondary-button" disabled={busy} onClick={()=>void openPreview(item)}>{en?'Preview':'Visualizar'}</button>}<button type="button" className="lx-secondary-button" disabled={busy} onClick={()=>void linoxApi.downloadAttachment(token,item.id,item.name).catch(onError)}>{en?'Download':'Baixar'}</button></div></div>)}</div>}
 <small className="lx-muted">{en?'Preview: images, PDF and TXT. Word/Excel: download or import their contents in the editor.':'Prévia: imagens, PDF e TXT. Word/Excel: baixar ou importar conteúdo no editor.'}</small>
 {preview&&<div className="lx-attachment-overlay" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)closePreview()}}>
  <div className="lx-attachment-dialog" role="dialog" aria-modal="true" aria-label={preview.item.name}>
   <div className="lx-attachment-dialog-head"><div><strong>{preview.item.name}</strong><small>{(preview.item.size/1024).toFixed(1)} KB</small></div>
    <div className="lx-attachment-actions"><button type="button" className="lx-secondary-button" onClick={()=>void linoxApi.downloadAttachment(token,preview.item.id,preview.item.name).catch(onError)}>{en?'Download':'Baixar'}</button><button type="button" className="lx-secondary-button" onClick={closePreview}>{en?'Close':'Fechar'} ✕</button></div></div>
   <div className="lx-attachment-dialog-body">
    {preview.kind==='image'&&<img src={preview.url} alt={preview.item.name}/>}
    {preview.kind==='pdf'&&<iframe title={preview.item.name} src={preview.url} sandbox="" />}
    {preview.kind==='text'&&<pre>{preview.text}</pre>}
   </div>
  </div>
 </div>}
 </section>
}
