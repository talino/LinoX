import {useCallback,useEffect,useState} from 'react';
import {linoxApi,type LinoxAuditEvent} from '../api/linox';

type Props={token:string;lang:'pt-BR'|'en-US';onError:(err:unknown)=>void};
const PAGE_SIZE=50;
const actions:Record<string,string>={
 RETENCAO_AUTOMATICA:'Limpeza automática',EXPORTACAO_EXCEL:'Exportação Excel',
 'POST /auth/login':'Login','POST /auth/logout':'Logout',
};
function readableAction(raw:string, en:boolean){
 if(en)return raw;
 if(actions[raw])return actions[raw];
 if(raw.startsWith('GET /'))return 'Consulta · '+raw.slice(4);
 if(raw.startsWith('POST /'))return 'Criação / operação · '+raw.slice(5);
 if(raw.startsWith('PUT /')||raw.startsWith('PATCH /'))return 'Edição · '+raw.replace(/^(PUT|PATCH) \//,'');
 if(raw.startsWith('DELETE /'))return 'Exclusão · '+raw.slice(7);
 return raw.replaceAll('_',' ').toLowerCase().replace(/^./,c=>c.toUpperCase());
}
function localDate(raw:string, lang:string){
 // O backend emite datas UTC com offset +00:00; preserve a interpretação UTC se vier sem offset.
 const normalized=/[zZ]$|[+-]\d\d:\d\d$/.test(raw)?raw:raw+'Z';
 const date=new Date(normalized);
 if(Number.isNaN(date.getTime()))return raw;
 return new Intl.DateTimeFormat(lang,{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(date);
}
export default function AuditPanel({token,lang,onError}:Props){
 const en=lang==='en-US';const tr=(pt:string,eng:string)=>en?eng:pt;
 const [events,setEvents]=useState<LinoxAuditEvent[]>([]);const [total,setTotal]=useState(0);
 const [actor,setActor]=useState('');const [action,setAction]=useState('');
 const [after,setAfter]=useState('');const [before,setBefore]=useState('');
 const [result,setResult]=useState('');const [offset,setOffset]=useState(0);
 const [busy,setBusy]=useState(false);
 const params=useCallback((from:number)=>{const p=new URLSearchParams({limit:String(PAGE_SIZE),offset:String(from)});
  if(actor.trim())p.set('actor',actor.trim());if(action.trim())p.set('action',action.trim());
  if(after)p.set('after',after);if(before)p.set('before',before);if(result)p.set('result',result);
  return p;
 },[actor,action,after,before,result]);
 const load=useCallback(async(from:number)=>{setBusy(true);try{
  const data=await linoxApi.auditEvents(token,params(from));setEvents(data.items);setTotal(data.total);setOffset(from);
 }catch(e){onError(e)}finally{setBusy(false)}},[token,params,onError]);
 useEffect(()=>{void load(0)},[token]);
 async function exportFile(){setBusy(true);try{await linoxApi.exportAudit(token,params(0));await load(offset)}catch(e){onError(e)}finally{setBusy(false)}}
 const clearFilters=()=>{setActor('');setAction('');setAfter('');setBefore('');setResult('');};
 return <div className="lx-audit-panel">
  <div className="lx-breadcrumb">LinoX › {tr('Auditoria','Audit')}</div>
  <div className="lx-list-title"><h1>{tr('Auditoria','Audit')}</h1><p>{tr('Eventos e alterações registrados no sistema. Acesso exclusivo para administradores.','Recorded system activity. Administrators only.')}</p></div>
  <p className="lx-admin-disclaimer">{tr('Retenção de 90 dias. Limpeza a cada 7 dias dos eventos vencidos. Registros operacionais da PoC; não substituem logs de segurança imutáveis.','90-day retention. Expired records are cleaned every 7 days. Operational PoC logs, not immutable security logs.')}</p>
  <section className="lx-document-card lx-audit-card">
   <div className="lx-audit-top"><div><h2>{tr('Eventos registrados','Recorded events')}</h2><p className="lx-audit-count" aria-live="polite">{busy?tr('Atualizando…','Updating…'):`${total.toLocaleString(lang)} ${tr('evento(s) encontrado(s)','event(s) found')}`}</p></div>
     <button className="lx-primary-button" type="button" disabled={busy} onClick={()=>void exportFile()}>▤ {tr('Exportar Excel','Export Excel')}</button></div>
   <form className="lx-audit-filters" onSubmit={e=>{e.preventDefault();void load(0)}}>
     <label>{tr('Usuário','User')}<input value={actor} onChange={e=>setActor(e.target.value)} placeholder="usuario@linox.local"/></label>
     <label>{tr('Ação (contém)','Action (contains)')}<input value={action} onChange={e=>setAction(e.target.value)} placeholder={tr('Ex.: pages, login','E.g.: pages, login')}/></label>
     <label>{tr('De (UTC)','From (UTC)')}<input type="date" value={after} onChange={e=>setAfter(e.target.value)}/></label>
     <label>{tr('Até (UTC)','To (UTC)')}<input type="date" value={before} onChange={e=>setBefore(e.target.value)}/></label>
     <label>{tr('Resultado','Result')}<select value={result} onChange={e=>setResult(e.target.value)}><option value="">{tr('Todos','All')}</option><option value="SUCESSO">{tr('Sucesso','Success')}</option><option value="NEGADO">{tr('Negado','Denied')}</option><option value="ERRO">{tr('Erro','Error')}</option></select></label>
     <div className="lx-audit-filter-buttons"><button type="submit" className="lx-secondary-button" disabled={busy}>{tr('Filtrar','Apply')}</button><button type="button" className="lx-secondary-button" disabled={busy} onClick={()=>{clearFilters();void linoxApi.auditEvents(token,new URLSearchParams({limit:String(PAGE_SIZE),offset:'0'})).then(d=>{setEvents(d.items);setTotal(d.total);setOffset(0)}).catch(onError)}}>{tr('Limpar','Clear')}</button></div>
   </form>
   <div className="lx-audit-scroll"><table className="lx-audit-table"><thead><tr><th>{tr('Brasília (BRT)','São Paulo time')}</th><th>{tr('Usuário','User')}</th><th>{tr('Ação','Action')}</th><th>{tr('Recurso','Resource')}</th><th>{tr('Resultado','Result')}</th></tr></thead>
   <tbody>{events.map(ev=><tr key={ev.id}><td className="lx-audit-date">{localDate(ev.created_at,lang)}</td><td>{ev.actor_email}</td><td title={ev.action}><strong>{readableAction(ev.action,en)}</strong>{readableAction(ev.action,en)!==ev.action&&<small className="lx-audit-raw">{ev.action}</small>}</td><td>{ev.resource}</td><td><span className={ev.result==='SUCESSO'?'lx-audit-ok':'lx-audit-bad'}>{ev.result==='SUCESSO'?tr('Sucesso','Success'):ev.result==='NEGADO'?tr('Negado','Denied'):ev.result==='ERRO'?tr('Erro','Error'):ev.result}</span></td></tr>)}{!events.length&&<tr><td colSpan={5}>{tr('Nenhum registro encontrado.','No records found.')}</td></tr>}</tbody></table></div>
   <div className="lx-audit-paging"><span>{total===0?tr('Nenhum registro','No records'):`${(offset+1).toLocaleString(lang)}–${Math.min(offset+events.length,total).toLocaleString(lang)} ${tr('de','of')} ${total.toLocaleString(lang)}`}</span><button type="button" className="lx-secondary-button" disabled={busy||offset===0} onClick={()=>void load(Math.max(0,offset-PAGE_SIZE))}>{tr('Anterior','Previous')}</button><button type="button" className="lx-secondary-button" disabled={busy||offset+PAGE_SIZE>=total} onClick={()=>void load(offset+PAGE_SIZE)}>{tr('Próxima','Next')}</button></div>
   <p className="lx-audit-footnote">{tr('Horários exibidos em Brasília (America/Sao_Paulo). Datas dos filtros e planilha seguem UTC.','Displayed times use São Paulo time. Filter dates and Excel use UTC.')}</p>
  </section>
 </div>;
}
