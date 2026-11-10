import { useCallback, useEffect, useMemo, useState } from 'react';
import { linoxApi, type LinoxCatalogApp } from '../api/linox';
import './AppsPanel.css';
import BrandAppIcon from './BrandAppIcon';

type Props = {token:string; isAdmin:boolean; lang:'pt-BR'|'en-US'; selectedAppKey:string|null; onSelectApp:(key:string|null)=>void};
export default function AppsPanel({ token, isAdmin, lang, selectedAppKey, onSelectApp }:Props) {
  const english = lang === 'en-US';
  const [apps,setApps] = useState<LinoxCatalogApp[]>([]);
  const [busy,setBusy] = useState(true);
  const [updating,setUpdating] = useState<string|null>(null);
  const [error,setError] = useState('');
  const [search,setSearch] = useState('');
  const [category,setCategory] = useState('Todos');
  const refresh = useCallback(async () => {
    setBusy(true);setError('');
    try {setApps(await linoxApi.catalogApps(token));}
    catch (err) {setError(err instanceof Error ? err.message:'Não foi possível carregar os Apps.');}
    finally {setBusy(false);}
  },[token]);
  useEffect(()=>{void refresh();},[refresh]);
  const categories = useMemo(()=>['Todos',...new Set(apps.map(item=>item.category))],[apps]);
  const filtered = useMemo(()=>apps.filter(item=>(category==='Todos'||category===item.category)&&`${item.name} ${item.description}`.toLowerCase().includes(search.toLowerCase())),[apps,category,search]);
  async function toggle(item:LinoxCatalogApp) {
    if(!isAdmin)return;
    setUpdating(item.key);setError('');
    try {
      const updated = await linoxApi.setCatalogAppEnabled(token,item.key,!item.enabled);
      setApps(previous=>previous.map(candidate=>candidate.key===updated.key?updated:candidate));
    } catch(err) {setError(err instanceof Error?err.message:'Falha ao atualizar o catálogo.');}
    finally {setUpdating(null);}
  }
  const selectedApp = selectedAppKey ? apps.find(item => item.key === selectedAppKey) : null;
  const appNames:Record<string,string> = {github:'GitHub',teams:'Microsoft Teams',onedrive:'OneDrive',powerbi:'Power BI'};
  if(selectedAppKey) return <section className="lx-apps">
    <div className="lx-apps-breadcrumb">LinoX › Apps › {selectedApp?.name ?? appNames[selectedAppKey] ?? selectedAppKey}</div>
    <button className="lx-apps-back" type="button" onClick={()=>onSelectApp(null)}>‹ {english?'All apps':'Voltar aos Apps'}</button>
    {busy?<p className="lx-apps-empty">{english?'Loading...':'Carregando aplicativo...'}</p>:error?<div className="lx-apps-error" role="alert">{error}</div>:!selectedApp?<div className="lx-apps-warning">{english?'This app is not available in the catalog.':'Este aplicativo não está disponível no catálogo.'}</div>:<>
      <header className="lx-apps-header"><div><p className="lx-apps-kicker">LINOX · APP CENTER</p><h1 className="lx-apps-detail-heading"><BrandAppIcon appKey={selectedApp.key} size="large" /> {selectedApp.name}</h1><p>{selectedApp.description}</p></div></header>
      <div className="lx-apps-detail-card">
        <span className={`lx-apps-status ${selectedApp.enabled?'is-enabled':''}`}>{selectedApp.enabled?(english?'Enabled in catalog':'Habilitado no catálogo'):(english?'Disabled in catalog':'Desabilitado no catálogo')}</span>
        <h2>{english?'Integration status':'Situação da integração'}</h2>
        <p>{english?'The external connection has not been configured yet. Enabling this app does not grant access to the external service.':'A conexão externa ainda não foi configurada. Habilitar este app não dá acesso ao serviço externo.'}</p>
        {isAdmin&&<button type="button" className={selectedApp.enabled?'lx-apps-secondary':'lx-apps-primary'} disabled={Boolean(updating)} onClick={()=>void toggle(selectedApp)}>{selectedApp.enabled?(english?'Disable in catalog':'Desabilitar no catálogo'):(english?'Enable in catalog':'Habilitar no catálogo')}</button>}
      </div>
    </>}
  </section>;
  return <section className="lx-apps">
    <div className="lx-apps-breadcrumb">LinoX › Apps</div>
    <header className="lx-apps-header"><div><p className="lx-apps-kicker">LINOX · APP CENTER</p><h1>{english?'Apps & Integrations':'Apps e Integrações'}</h1><p>{english?'Catalog of planned connectors. No external integration is active yet.':'Catálogo de integrações planejadas. Nenhuma conexão externa está ativa nesta versão.'}</p></div><span className="lx-apps-count">{apps.length} apps</span></header>
    <div className="lx-apps-warning" role="note"><strong>{english?'Proof of concept':'Ambiente de demonstração'}</strong> — {english?'Enabling an app only changes its catalog visibility. It does not connect accounts, sync data or send information.':'Habilitar um app apenas altera seu status no catálogo. Não conecta contas, sincroniza dados nem envia informações.'}</div>
    <div className="lx-apps-toolbar"><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={english?'Search apps...':'Buscar aplicativos...'} aria-label="Buscar aplicativos"/><select value={category} onChange={e=>setCategory(e.target.value)} aria-label="Categoria">{categories.map(c=><option key={c} value={c}>{c==='Todos'&&english?'All':c}</option>)}</select><button type="button" onClick={()=>void refresh()} disabled={busy}>{english?'Refresh':'Atualizar'}</button></div>
    {error&&<div role="alert" className="lx-apps-error">{error}</div>}
    {busy?<p className="lx-apps-empty">{english?'Loading...':'Carregando aplicativos...'}</p>:filtered.length===0?<p className="lx-apps-empty">{english?'No apps found.':'Nenhum aplicativo encontrado.'}</p>:<div className="lx-apps-grid">{filtered.map(item=><article className="lx-apps-card" key={item.key}><div className="lx-apps-top"><BrandAppIcon appKey={item.key} size="large" /><span className={`lx-apps-status ${item.enabled?'is-enabled':''}`}>{item.enabled?(english?'Listed':'Habilitado'):(english?'Not listed':'Desabilitado')}</span></div><p className="lx-apps-category">{item.category}</p><h2>{item.name}</h2><p className="lx-apps-description">{item.description}</p><button type="button" className="lx-apps-open" onClick={()=>onSelectApp(item.key)}>{english?"View app":"Abrir aplicativo"} ›</button><div className="lx-apps-card-footer"><span className="lx-apps-planned">{english?'Integration pending':'Integração futura'}</span>{isAdmin&&<button type="button" className={item.enabled?'lx-apps-secondary':'lx-apps-primary'} disabled={Boolean(updating)} onClick={()=>void toggle(item)}>{updating===item.key?'...':item.enabled?(english?'Disable':'Desabilitar'):(english?'Enable':'Habilitar')}</button>}</div></article>)}</div>}
  </section>;
}
