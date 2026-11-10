import { useEffect, useState } from 'react';
import { linoxApi, type LinoxPage, type LinoxPageVersion } from '../api/linox';
import MarkdownContent from './MarkdownContent';
import './PageHistoryPanel.css';

type Props = {token:string; page:LinoxPage; canEdit:boolean; lang:'pt-BR'|'en-US'; onClose:()=>void; onRestored:()=>Promise<void>};
type DiffLine = {kind:'added'|'removed'|'unchanged';text:string};

// Exibe a diferença textual, não executa nem injeta HTML de versões antigas.
function readableLines(content:string): string[] {
  const source = content ?? '';
  let plain = source;
  if (/<\/?[a-z][\s\S]*?>/i.test(source)) {
    const document = new DOMParser().parseFromString(source, 'text/html');
    document.querySelectorAll('script,style,noscript,template').forEach(node=>node.remove());
    document.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,tr,hr,br').forEach(node=>{
      node.appendChild(document.createTextNode('\n'));
    });
    plain = document.body.textContent ?? '';
  }
  return plain.replace(/\r\n?/g,'\n').split('\n').map(line=>line.trim()).filter(Boolean);
}
function diffLines(previous:string, next:string): DiffLine[] {
  const a=readableLines(previous), b=readableLines(next);
  // Limite defensivo para páginas extensas: a prévia continua disponível sem travar o navegador.
  if(a.length>350 || b.length>350) return [{kind:'unchanged',text:'Esta página é extensa demais para a comparação linha a linha. Abra as prévias individuais.'}];
  const dp=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
  for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)
    dp[i][j]=a[i]===b[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const result:DiffLine[]=[];
  let i=0,j=0;
  while(i<a.length||j<b.length){
    if(i<a.length && j<b.length && a[i]===b[j]){result.push({kind:'unchanged',text:a[i]});i++;j++;}
    else if(j<b.length && (i===a.length || dp[i][j+1]>=dp[i+1][j])){result.push({kind:'added',text:b[j++]});}
    else{result.push({kind:'removed',text:a[i++]});}
  }
  return result;
}
function dateLabel(value:string,lang:string){const s=/[zZ]$|[+-]\d\d:\d\d$/.test(value)?value:value+'Z';const d=new Date(s);return Number.isNaN(d.getTime())?value:new Intl.DateTimeFormat(lang,{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(d);}

export default function PageHistoryPanel({token,page,canEdit,lang,onClose,onRestored}:Props){
  const [versions,setVersions]=useState<LinoxPageVersion[]>([]);
  const [selected,setSelected]=useState<LinoxPageVersion|null>(null);
  const [olderId,setOlderId]=useState('');
  const [newerId,setNewerId]=useState('');
  const [comparison,setComparison]=useState<{older:LinoxPageVersion;newer:LinoxPageVersion;lines:DiffLine[]}|null>(null);
  const [mode,setMode]=useState<'preview'|'compare'>('preview');
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const pt=lang==='pt-BR';
  useEffect(()=>{let active=true;linoxApi.pageVersions(token,page.id).then(data=>{if(active){
    const sorted=[...data].sort((a,b)=>a.version_number-b.version_number);
    setVersions(sorted);
    if(sorted.length>1){setOlderId(String(sorted[sorted.length-2].id));setNewerId(String(sorted[sorted.length-1].id));}
    setLoading(false);
  }}).catch(e=>{if(active){setError(String(e));setLoading(false);}});return()=>{active=false;};},[token,page.id]);
  async function view(v:LinoxPageVersion){setError('');setBusy(true);setMode('preview');try{setSelected(await linoxApi.pageVersion(token,page.id,v.id));}catch(e){setError(String(e));}finally{setBusy(false);}}
  async function compare(){
    if(!olderId||!newerId||olderId===newerId){setError(pt?'Selecione duas versões diferentes.':'Choose two different versions.');return;}
    setError('');setBusy(true);
    try{
      const [first,second]=await Promise.all([linoxApi.pageVersion(token,page.id,Number(olderId)),linoxApi.pageVersion(token,page.id,Number(newerId))]);
      const [older,newer]=first.version_number<second.version_number?[first,second]:[second,first];
      setComparison({older,newer,lines:diffLines(older.content??'',newer.content??'')});setMode('compare');
    }catch(e){setError(String(e));}finally{setBusy(false);}
  }
  async function restore(){if(!selected||!canEdit)return;if(!window.confirm(pt?`Restaurar a versão ${selected.version_number}? Uma nova versão será criada.`:`Restore version ${selected.version_number}? A new version will be saved.`))return;
    setBusy(true);setError('');try{await linoxApi.restorePageVersion(token,page.id,selected.id);await onRestored();}catch(e){setError(String(e));setBusy(false);}}
  const added=comparison?.lines.filter(v=>v.kind==='added').length??0;
  const removed=comparison?.lines.filter(v=>v.kind==='removed').length??0;
  return <div className="lx-history-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}} role="presentation">
    <section className="lx-history-dialog" role="dialog" aria-modal="true" aria-label={pt?'Histórico de versões':'Version history'}>
      <header className="lx-history-header"><div><small>{pt?'HISTÓRICO DE VERSÕES':'VERSION HISTORY'}</small><h2>{page.title}</h2></div><button type="button" className="lx-secondary-button" onClick={onClose} aria-label={pt?'Fechar':'Close'}>✕</button></header>
      {error&&<p role="alert" className="lx-history-error">{error}</p>}
      <div className="lx-history-layout"><div className="lx-history-list">
        <h3>{pt?'Versões salvas':'Saved versions'}</h3>
        {loading?<p>{pt?'Carregando...':'Loading...'}</p>:versions.length===0?<p>{pt?'Esta página ainda não possui histórico. A próxima edição criará o registro inicial.':'No history yet. The next edit will record the original content.'}</p>:versions.map(v=><button type="button" key={v.id} className={`lx-history-version ${selected?.id===v.id&&mode==='preview'?'is-selected':''}`} onClick={()=>void view(v)} disabled={busy}>
          <strong>v{v.version_number} — {v.title}</strong><span>{dateLabel(v.created_at,lang)}</span><small>{v.author}</small><small>{v.operation==='restored'?(pt?'Restaurada':'Restored'):v.operation==='baseline'?(pt?'Registro inicial':'Baseline'):v.operation==='created'?(pt?'Criada':'Created'):(pt?'Editada':'Edited')}</small>
        </button>)}
      </div><div className="lx-history-preview">
        <div className="lx-history-tabs"><button type="button" className={mode==='preview'?'is-active':''} onClick={()=>setMode('preview')}>{pt?'Visualizar versão':'View version'}</button><button type="button" className={mode==='compare'?'is-active':''} onClick={()=>setMode('compare')}>{pt?'Comparar versões':'Compare versions'}</button></div>
        {mode==='preview'?<><h3>{selected?(pt?`Prévia da versão ${selected.version_number}`:`Version ${selected.version_number} preview`):(pt?'Selecione uma versão à esquerda':'Choose a version on the left')}</h3>
          {selected&&<><h4>{selected.title}</h4><div className="lx-history-content lx-markdown-rendered"><MarkdownContent content={selected.content??''}/></div></>}</>
        :<><h3>{pt?'Comparação de alterações':'Changes comparison'}</h3>
          <div className="lx-history-compare-controls"><label>{pt?'Versão anterior':'Older version'}<select value={olderId} onChange={e=>{setOlderId(e.target.value);setComparison(null);}}><option value="">{pt?'Selecionar':'Select'}</option>{versions.map(v=><option key={v.id} value={v.id}>v{v.version_number} — {v.title}</option>)}</select></label>
          <label>{pt?'Versão posterior':'Newer version'}<select value={newerId} onChange={e=>{setNewerId(e.target.value);setComparison(null);}}><option value="">{pt?'Selecionar':'Select'}</option>{versions.map(v=><option key={v.id} value={v.id}>v{v.version_number} — {v.title}</option>)}</select></label>
          <button type="button" className="lx-primary-button" onClick={()=>void compare()} disabled={busy||versions.length<2}>{busy?(pt?'Comparando...':'Comparing...'):(pt?'Comparar':'Compare')}</button></div>
          {versions.length<2&&<p className="lx-history-help">{pt?'Salve pelo menos duas versões para comparar.':'Save at least two versions to compare.'}</p>}
          {comparison&&<><div className="lx-history-summary"><strong>v{comparison.older.version_number} → v{comparison.newer.version_number}</strong><span className="lx-history-added">+ {added} {pt?'adicionadas':'added'}</span><span className="lx-history-removed">− {removed} {pt?'removidas':'removed'}</span></div>
            {comparison.older.title!==comparison.newer.title&&<p className="lx-history-title-diff">{pt?'Título alterado:':'Title changed:'} <del>{comparison.older.title}</del> → <ins>{comparison.newer.title}</ins></p>}
            <div className="lx-history-diff" aria-label={pt?'Diferenças de texto':'Text differences'}>{comparison.lines.length?comparison.lines.map((line,i)=><div key={i} className={`lx-history-diff-line is-${line.kind}`}><span aria-hidden="true">{line.kind==='added'?'+':line.kind==='removed'?'−':' '}</span><span>{line.text}</span></div>):<p>{pt?'Nenhuma alteração de texto.':'No text changes.'}</p>}</div>
            <p className="lx-history-help">{pt?'Comparação textual: estilos, tabelas e anexos não são comparados.':'Text comparison only: formatting, tables and attachments are not compared.'}</p></>}
        </>}
      </div></div>
      <footer className="lx-history-footer"><span>{pt?'Restaurações criam uma nova versão; nenhuma versão é sobrescrita.':'Restoring creates a new version.'}</span><button type="button" className="lx-secondary-button" onClick={onClose}>{pt?'Fechar':'Close'}</button>{canEdit&&selected&&mode==='preview'&&<button type="button" className="lx-primary-button" onClick={()=>void restore()} disabled={busy}>{pt?'Restaurar esta versão':'Restore this version'}</button>}</footer>
    </section>
  </div>;
}
