import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import './App.css';
import AdminPanel from './components/AdminPanel';
import { linoxApi, type LinoxUser, type LinoxSpace, type LinoxTree, type LinoxPage, type LinoxPermission, ApiError } from './api/linox';

type Language = 'pt-BR' | 'en-US';
type Theme = 'dark' | 'light';
type Screen = 'home' | 'document' | 'settings' | 'ai' | 'admin';
const THEME_KEY = 'linox-preference-theme-v1';
const LANGUAGE_KEY = 'linox-preference-language-v1';
const dictionary: Record<string, string> = {
  'Visão geral':'Overview', 'Configurações':'Settings', 'Espaços':'Spaces', 'ESPAÇOS':'SPACES',
  'Pesquisar no conhecimento...':'Search knowledge...', 'Nova página':'New page', 'Nova pasta':'New folder',
  'Criar espaço':'Create space', 'Aparência':'Appearance', 'Tema escuro':'Dark theme', 'Tema claro':'Light theme',
  'Idioma':'Language', 'Sair':'Sign out', 'Entrar':'Sign in', 'E-mail':'Email', 'Senha':'Password',
  'Sua documentação':'Your documentation', 'Escolha um espaço à esquerda para começar.':'Choose a space on the left to start.',
  'Nenhum espaço disponível para seu usuário.':'No spaces are available for your account.',
  'Sem pastas ou páginas neste espaço.':'No folders or pages in this space.',
  'Somente leitura':'Read only', 'Editar':'Edit', 'Salvar':'Save', 'Cancelar':'Cancel',
  'Somente administradores podem criar espaços.':'Only administrators can create spaces.',
  'Próximos recursos':'Coming soon', 'Recarregar':'Refresh', 'Título':'Title', 'Conteúdo':'Content',
  'Gerenciar espaços':'Manage spaces', 'Abrir espaço':'Open space', 'Novo documento':'New document',
  'Entrar no Linox':'Sign in to Linox', 'Autenticação local de avaliação':'Local evaluation authentication',
  'As páginas são carregadas do servidor conforme suas permissões.':'Pages are loaded from the server according to your permissions.',
  'Nenhuma pasta. Crie uma pasta antes de adicionar páginas.':'No folders. Create a folder before adding pages.',
  'Solicitante (ID)':'Requester (ID)', 'Chamado aprovado':'Approved ticket', 'Nome do espaço':'Space name',
  'Administração':'Administration', 'Usuários e permissões':'Users and permissions',
  'Falha na operação':'Operation failed', 'Linox AI estará disponível em uma próxima etapa.':'Linox AI will be available in a future release.',
};

function mark(name: 'folder'|'file'|'layers'|'shield'|'settings'|'moon'|'sun'|'plus'|'logout'|'search'|'sparkles') {
  const d: Record<typeof name, string> = {
    folder:'M3 7V5h7l2 3h9v12H3z', file:'M5 2h9l5 5v15H5z M14 2v5h5', layers:'M12 2 22 8 12 14 2 8z M2 13l10 6 10-6',
    shield:'M12 2 20 6v6c0 5-3 8-8 10-5-2-8-5-8-10V6z', settings:'M12 3v3m0 12v3M3 12h3m12 0h3 M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1 M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    moon:'M20 15A8 8 0 0 1 9 4a8 8 0 1 0 11 11z', sun:'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    plus:'M12 4v16M4 12h16',logout:'M10 3H4v18h6M14 7l5 5-5 5m-9-5h14', search:'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm6-2 5 5',sparkles:'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z' };
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d[name]}/></svg>;
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark');
  const [lang, setLang] = useState<Language>(() => localStorage.getItem(LANGUAGE_KEY) === 'en-US' ? 'en-US' : 'pt-BR');
  const t = (value: string) => lang === 'en-US' ? dictionary[value] ?? value : value;
  const [token, setToken] = useState<string | null>(null); // apenas memória; nunca salvar JWT em localStorage
  const [user, setUser] = useState<LinoxUser | null>(null);
  const [spaces, setSpaces] = useState<LinoxSpace[]>([]);
  const [spaceId, setSpaceId] = useState<number | null>(null);
  const [tree, setTree] = useState<LinoxTree | null>(null);
  const [permission, setPermission] = useState<LinoxPermission | null>(null);
  const [page, setPage] = useState<LinoxPage | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [folderId, setFolderId] = useState<number | null>(null);
  const [newSpace, setNewSpace] = useState(false);
  const [spaceName, setSpaceName] = useState('');
  const [ticket, setTicket] = useState('');
  const [requesterId, setRequesterId] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => { localStorage.setItem(THEME_KEY, theme); }, [theme]);
  useEffect(() => { localStorage.setItem(LANGUAGE_KEY, lang); document.documentElement.lang = lang; }, [lang]);

  const logout = useCallback(() => {
    setToken(null); setUser(null); setSpaces([]); setSpaceId(null); setTree(null); setPermission(null);
    setPage(null); setPassword(''); setIsEditing(false); setScreen('home'); setError('');
  }, []);
  const handleError = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) { logout(); setError('Sessão expirada. Entre novamente.'); return; }
    setError(err instanceof Error ? err.message : 'Erro inesperado');
  }, [logout]);

  const refreshSpaces = useCallback(async (auth: string) => {
    const list = await linoxApi.spaces(auth);
    setSpaces(list);
    setSpaceId(prev => prev !== null && list.some(sp => sp.id === prev) ? prev : list[0]?.id ?? null);
  }, []);
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const response = await linoxApi.login(username.trim(), password);
      const profile = await linoxApi.me(response.access_token);
      await refreshSpaces(response.access_token);
      setUser(profile); setToken(response.access_token); setPassword('');
    } catch(err) { handleError(err); } finally { setBusy(false); }
  }
  useEffect(() => {
    if (!token || spaceId === null) { setTree(null); setPermission(null); setPage(null); return; }
    let active = true;
    setTree(null); setPermission(null); setPage(null); setIsEditing(false); setError(''); setScreen('home');
    Promise.all([linoxApi.tree(token, spaceId), linoxApi.permissions(token, spaceId)]).then(([data, rights]) => {
      if (active) { setTree(data); setPermission(rights); }
    }).catch(err => { if (active) handleError(err); });
    return () => { active = false; };
  }, [token, spaceId, handleError]);

  async function openPage(id: number) {
    if (!token) return;
    setError(''); setIsEditing(false);
    try { const data = await linoxApi.page(token, id); setPage(data); setScreen('document'); setMenuOpen(false); }
    catch (err) { handleError(err); }
  }
  async function refreshTree() {
    if (!token || spaceId === null) return;
    try { setTree(await linoxApi.tree(token, spaceId)); } catch (err) { handleError(err); }
  }
  async function addFolder(parentId: number | null = null) {
    if (!token || spaceId === null || !permission?.can_edit) return;
    const name = window.prompt(lang === 'en-US' ? 'Folder name:' : 'Nome da pasta:')?.trim();
    if (!name) return;
    setBusy(true); setError('');
    try { await linoxApi.createFolder(token, spaceId, { name, parent_id: parentId }); await refreshTree(); }
    catch(err) { handleError(err); } finally { setBusy(false); }
  }
  function prepareCreate() {
    if (!permission?.can_edit || !tree?.folders.length) return;
    setFolderId(tree.folders[0].id); setDraftTitle(''); setDraftContent(''); setPage(null); setIsEditing(true); setScreen('document');
  }
  function prepareEdit() {
    if (!permission?.can_edit || !page) return;
    setDraftTitle(page.title); setDraftContent(page.content); setFolderId(page.folder_id); setIsEditing(true);
  }
  async function savePage(event: FormEvent) {
    event.preventDefault();
    if (!token || spaceId === null || !permission?.can_edit || !draftTitle.trim()) return;
    setBusy(true); setError('');
    try {
      const saved = page
        ? await linoxApi.updatePage(token, page.id, { title: draftTitle.trim(), content: draftContent })
        : await linoxApi.createPage(token, spaceId, { title: draftTitle.trim(), content: draftContent, folder_id: folderId! });
      setPage(saved); setIsEditing(false); await refreshTree();
    } catch(err) { handleError(err); } finally { setBusy(false); }
  }
  async function createSpace(event: FormEvent) {
    event.preventDefault(); if (!token || !user?.admin) return;
    setBusy(true); setError('');
    try {
      const created = await linoxApi.createSpace(token, { name: spaceName.trim(), requester_id: Number(requesterId), ticket: ticket.trim() });
      const list = await linoxApi.spaces(token); setSpaces(list); setSpaceId(created.id);
      setNewSpace(false); setSpaceName(''); setTicket('');
    } catch(err) { handleError(err); } finally { setBusy(false); }
  }
  const selectedSpace = spaces.find(sp => sp.id === spaceId);
  const visibleFolders = tree?.folders ?? [];
  const visiblePages = tree?.pages ?? [];
  const displayedPages = visiblePages.filter(p => `${p.title} ${p.content}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  const pageRows = (parentId: number | null, depth = 0): ReactNode => visibleFolders.filter(f => f.parent_id === parentId).map(f => (
    <div key={f.id} className="lx-tree-group">
      <div className="lx-tree-folder" style={{ paddingLeft: `${10 + depth * 12}px` }}>{mark('folder')}<span>{f.name}</span>
        {permission?.can_edit && <button title={t('Nova pasta')} onClick={() => addFolder(f.id)} disabled={busy}>{mark('plus')}</button>}</div>
      {visiblePages.filter(p => p.folder_id === f.id).map(p => <button key={p.id} className="lx-tree-page" style={{ paddingLeft: `${22 + depth * 12}px` }} onClick={() => openPage(p.id)}>{mark('file')}<span>{p.title}</span></button>)}
      {depth < 10 && pageRows(f.id, depth + 1)}
    </div>
  ));

  return <div className="lx-shell" data-theme={theme}>
    {!user || !token ? <div className="lx-auth-layout"><form className="lx-auth-card" onSubmit={signIn}>
      <div className="lx-brand lx-auth-brand"><span className="lx-brand-symbol">L✦</span><span className="lx-brand-name">Lino<span>x</span></span><span className="lx-brand-divider"/><span className="lx-brand-caption">Knowledge</span></div>
      <h1>{t('Entrar no Linox')}</h1><p className="lx-muted">{lang === 'pt-BR' ? 'Ambiente corporativo da companhia: acesso exclusivo pelo SSO Microsoft Entra ID (implantação futura).' : 'Company corporate environment: Microsoft Entra ID SSO only (future deployment).'}</p><p className="lx-admin-disclaimer">{lang === 'pt-BR' ? 'MODO LABORATÓRIO — credenciais fictícias locais para testar a PoC. Não utilize sua conta corporativa.' : 'LAB MODE — local fake credentials for PoC testing. Do not use your company account.'}</p>
      <label>{t('E-mail')}<input type="email" value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" required placeholder="usuario@linox.local" /></label>
      <label>{t('Senha')}<input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required /></label>
      {error && <p className="lx-form-error" role="alert">{error}</p>}
      <button className="lx-primary-button" disabled={busy} type="submit">{busy ? '...' : t('Entrar')}</button>
      <p className="lx-muted lx-auth-note">PoC local. Não utilize credenciais corporativas reais.</p>
      <div className="lx-auth-preferences"><button type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{mark(theme === 'dark' ? 'sun':'moon')} {t(theme === 'dark' ? 'Tema claro':'Tema escuro')}</button><button type="button" onClick={() => setLang(lang === 'pt-BR' ? 'en-US':'pt-BR')}>{lang === 'pt-BR' ? 'EN':'PT'}</button></div>
    </form></div> : <>
      <header className="lx-topbar"><div className="lx-top-left"><button className="lx-icon-button lx-hamburger" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">☰</button><button className="lx-brand" onClick={() => setScreen('home')}><span className="lx-brand-symbol">L<span>✦</span></span><span className="lx-brand-name">Lino<span>x</span></span><span className="lx-brand-divider"/><span className="lx-brand-caption">Knowledge</span></button></div>
        <div className="lx-header-search">{mark('search')}<input value={search} onChange={e => {setSearch(e.target.value);setScreen('home');}} placeholder={t('Pesquisar no conhecimento...')} /></div>
        <div className="lx-header-actions"><span className="lx-user-email" title={user.email}>{user.email}</span><button className="lx-secondary-button" onClick={logout}>{mark('logout')}<span>{t('Sair')}</span></button></div>
      </header>
      <div className="lx-workspace">
        <aside className={`lx-sidebar ${menuOpen ? 'is-open' : ''}`}><div className="lx-sidebar-inner">
          <div className="lx-sidebar-caption">WORKSPACE</div><div className="lx-workspace-label"><span className="lx-workspace-mark">{mark('layers')}</span><div><strong>Linox Workspace</strong><small>Knowledge</small></div></div>
          <div className="lx-sidebar-group"><button className={`lx-nav-item ${screen === 'home' ? 'is-active' : ''}`} onClick={() => {setScreen('home');setMenuOpen(false);}}>{mark('layers')}<span>{t('Visão geral')}</span></button><button className={`lx-nav-item ${screen === 'ai' ? 'is-active' : ''}`} onClick={() => {setScreen('ai');setMenuOpen(false);}}>{mark('sparkles')}<span>Linox AI</span><span className="lx-mini-tag">SOON</span></button><button className={`lx-nav-item ${screen === 'settings' ? 'is-active' : ''}`} onClick={() => {setScreen('settings');setMenuOpen(false);}}>{mark('settings')}<span>{t('Configurações')}</span></button></div>
          {user.admin && <div className="lx-sidebar-group"><button className={`lx-nav-item ${screen === 'admin' ? 'is-active' : ''}`} onClick={() => {setScreen('admin');setMenuOpen(false);}}>{mark('shield')}<span>{t('Administração')}</span></button></div>}
          <div className="lx-section-title"><span>{t('ESPAÇOS')}</span>{user.admin && <button onClick={() => {setRequesterId(String(user.id));setNewSpace(true);}} title={t('Criar espaço')}>{mark('plus')}</button>}</div>
          <div className="lx-spaces-list">{spaces.map(sp => <div className="lx-space-block" key={sp.id}><button className={`lx-space-row ${spaceId === sp.id ? 'selected':''}`} onClick={() => {setSpaceId(sp.id);setScreen('home');setMenuOpen(false);}}><span className="lx-space-monogram">{sp.name.slice(0,2).toUpperCase()}</span><span className="lx-space-name">{sp.name}</span>›</button>{spaceId === sp.id && <div className="lx-space-pages">{pageRows(null)}{permission?.can_edit && <button className="lx-tree-create" disabled={busy} onClick={() => addFolder(null)}>{mark('plus')} {t('Nova pasta')}</button>}</div>}</div>)}</div>
          <div className="lx-sidebar-bottom"><div className="lx-help-card"><span className="lx-help-icon">{mark('shield')}</span><strong>{user.admin ? 'Administrador' : t('Somente leitura') === 'Read only' ? 'Authorized access' : 'Acesso autorizado'}</strong><p>{t('As páginas são carregadas do servidor conforme suas permissões.')}</p></div></div>
        </div></aside>
        <main className="lx-main"><div className="lx-main-inner">
          {error && <p className="lx-form-error" role="alert">{error}<button onClick={() => setError('')} aria-label="Fechar">×</button></p>}
          {screen === 'admin' && user.admin && token ? <AdminPanel token={token} spaces={spaces} user={user} lang={lang} onError={handleError} onSpacesChanged={() => refreshSpaces(token)} />
          : screen === 'settings' ? <><div className="lx-breadcrumb">Linox › {t('Configurações')}</div><div className="lx-list-title"><h1>{t('Configurações')}</h1></div><div className="lx-settings-card"><h2>{t('Aparência')}</h2><div className="lx-choice-row"><button className={theme === 'dark'?'selected':''} onClick={() => setTheme('dark')}>{mark('moon')} {t('Tema escuro')}</button><button className={theme === 'light'?'selected':''} onClick={() => setTheme('light')}>{mark('sun')} {t('Tema claro')}</button></div></div><div className="lx-settings-card"><h2>{t('Idioma')}</h2><div className="lx-choice-row"><button className={lang === 'pt-BR'?'selected':''} onClick={() => setLang('pt-BR')}>BR Português</button><button className={lang === 'en-US'?'selected':''} onClick={() => setLang('en-US')}>US English</button></div></div></>
          : screen === 'ai' ? <div className="lx-ai-page"><div className="lx-ai-orb">{mark('sparkles')}</div><h1>Linox <span>AI</span></h1><p>{t('Linox AI estará disponível em uma próxima etapa.')}</p></div>
          : <><div className="lx-breadcrumb">{t('Espaços')} › {selectedSpace?.name ?? 'Linox'}{page && screen === 'document' ? ` › ${page.title}`:''}</div>
            <div className="lx-document-heading"><div><div className="lx-eyebrow">{mark('layers')} DOCUMENTAÇÃO</div><h1>{screen === 'document' ? (isEditing ? (page?.title ?? t('Novo documento')) : page?.title) : (selectedSpace?.name ?? t('Sua documentação'))}</h1><p className="lx-muted">{permission?.can_edit ? t('Editar') : t('Somente leitura')}</p></div><div className="lx-document-actions">{permission?.can_edit && screen !== 'document' && <button className="lx-primary-button" onClick={prepareCreate} disabled={!visibleFolders.length}>{mark('plus')}{t('Nova página')}</button>}{permission?.can_edit && screen === 'document' && page && !isEditing && <button className="lx-primary-button" onClick={prepareEdit}>{mark('file')}{t('Editar')}</button>}<button className="lx-secondary-button" onClick={() => {void refreshTree();}}>{t('Recarregar')}</button></div></div>
            {!selectedSpace ? <div className="lx-empty-state">{t('Nenhum espaço disponível para seu usuário.')}</div>
            : screen === 'document' && isEditing ? <form className="lx-document-card lx-editor-card" onSubmit={savePage}><label>{t('Título')}<input className="lx-title-input" value={draftTitle} onChange={e => setDraftTitle(e.target.value)} required /></label>{!page && <label>{t('Nova pasta')}<select className="lx-select" value={folderId ?? ''} onChange={e => setFolderId(Number(e.target.value))}>{visibleFolders.map(folder => <option value={folder.id} key={folder.id}>{folder.name}</option>)}</select></label>}<label>{t('Conteúdo')}<textarea className="lx-editor" value={draftContent} onChange={e => setDraftContent(e.target.value)} /></label><div className="lx-editor-actions"><button type="button" className="lx-secondary-button" onClick={() => {setIsEditing(false);setScreen(page?'document':'home');}}>{t('Cancelar')}</button><button type="submit" className="lx-primary-button" disabled={busy}>{t('Salvar')}</button></div></form>
            : screen === 'document' && page ? <article className="lx-document-card"><div className="lx-document-alert">{mark('shield')} {t('As páginas são carregadas do servidor conforme suas permissões.')}</div><div className="lx-document-body">{page.content.split('\n').map((line,i) => line.startsWith('## ') ? <h2 key={i}>{line.slice(3)}</h2> : line.startsWith('- ') ? <div key={i} className="lx-bullet">{line.slice(2)}</div> : <p key={i}>{line || '\u00a0'}</p>)}</div></article>
            : <div className="lx-document-card"><p className="lx-muted">{t('As páginas são carregadas do servidor conforme suas permissões.')}</p>{!tree ? <p>Carregando...</p> : displayedPages.length === 0 ? <div className="lx-empty-state">{visibleFolders.length ? t('Sem pastas ou páginas neste espaço.') : t('Nenhuma pasta. Crie uma pasta antes de adicionar páginas.')}</div> : <div className="lx-card-list">{displayedPages.map(p => <button className="lx-page-card" key={p.id} onClick={() => openPage(p.id)}><span className="lx-page-card-icon">{mark('file')}</span><span className="lx-page-card-body"><strong>{p.title}</strong><span>{selectedSpace.name}</span></span>→</button>)}</div>}</div>}
          </>}
        </div></main>
      </div>
      {newSpace && user.admin && <div className="lx-modal-backdrop"><form className="lx-modal lx-document-card" onSubmit={createSpace}><h2>{t('Criar espaço')}</h2><label>{t('Nome do espaço')}<input required className="lx-title-input" value={spaceName} onChange={e=>setSpaceName(e.target.value)}/></label><label>{t('Solicitante (ID)')}<input required type="number" min="1" className="lx-title-input" value={requesterId} onChange={e=>setRequesterId(e.target.value)}/></label><label>{t('Chamado aprovado')}<input required className="lx-title-input" value={ticket} onChange={e=>setTicket(e.target.value)}/></label><div className="lx-editor-actions"><button type="button" className="lx-secondary-button" onClick={() => setNewSpace(false)}>{t('Cancelar')}</button><button className="lx-primary-button" type="submit" disabled={busy}>{t('Salvar')}</button></div></form></div>}
    </>}
  </div>;
}
