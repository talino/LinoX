import { useCallback, useEffect, useState, useRef, type FormEvent, type ReactNode } from 'react';
import './App.css';
import AdminPanel from './components/AdminPanel';
import TrashPanel from './components/TrashPanel';
import AuditPanel from './components/AuditPanel';
import CalendarPanel from './components/CalendarPanel';
import TemplatesPanel, { type LinoxTemplate } from './components/TemplatesPanel';
import AppsPanel from './components/AppsPanel';
import LinoxAIPanel from './components/LinoxAIPanel';
import BrandAppIcon from './components/BrandAppIcon';
import './components/AppsSidebar.css';
import MarkdownContent from './components/MarkdownContent';
import VisualEditor from './components/VisualEditor';
import { initialEditorHtml } from './components/LinoxRichContent';
import { RICH_PREFIX } from './components/RichHtml';
import AttachmentsPanel from './components/AttachmentsPanel';
import PageHistoryPanel from './components/PageHistoryPanel';
import { linoxApi, type LinoxUser, type LinoxSpace, type LinoxTree, type LinoxPage, type LinoxPermission, type LinoxSearchItem, type LinoxRecentPage, type LinoxAISource, ApiError } from './api/linox';

type Language = 'pt-BR' | 'en-US';
type Theme = 'dark' | 'light';
type Screen = 'home' | 'overview' | 'spaces' | 'document' | 'settings' | 'ai' | 'admin' | 'trash' | 'audit' | 'recent' | 'calendar' | 'templates' | 'apps';
const THEME_KEY = 'linox-preference-theme-v1';
const LANGUAGE_KEY = 'linox-preference-language-v1';
// Guarda apenas identificadores da navegação (nunca tokens ou credenciais).
const NAV_KEY = 'linox-last-view-v1';
type SavedNavigation = { userId: number; screen: Screen; spaceId: number | null; pageId: number | null; folderId: number | null };
function readSavedNavigation(): SavedNavigation | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(NAV_KEY) ?? 'null') as SavedNavigation | null;
    const screens: Screen[] = ['home','overview','spaces','document','settings','ai','admin','trash','audit','recent','calendar','templates','apps'];
    if (!data || !Number.isInteger(data.userId) || !screens.includes(data.screen)) return null;
    if (data.spaceId !== null && !Number.isInteger(data.spaceId)) return null;
    if (data.pageId !== null && !Number.isInteger(data.pageId)) return null;
    if (data.folderId !== null && !Number.isInteger(data.folderId)) return null;
    return data;
  } catch { return null; }
}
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

function mark(name: 'folder'|'file'|'layers'|'shield'|'settings'|'moon'|'sun'|'plus'|'logout'|'search'|'sparkles'|'calendar'|'clock'|'apps'|'template'|'audit'|'trash') {
  const d: Record<typeof name, string> = {
    folder:'M3 7V5h7l2 3h9v12H3z', file:'M5 2h9l5 5v15H5z M14 2v5h5', layers:'M12 2 22 8 12 14 2 8z M2 13l10 6 10-6',
    shield:'M12 2 20 6v6c0 5-3 8-8 10-5-2-8-5-8-10V6z', settings:'M12 3v3m0 12v3M3 12h3m12 0h3 M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1 M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    moon:'M20 15A8 8 0 0 1 9 4a8 8 0 1 0 11 11z', sun:'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    calendar:'M7 2v4M17 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', clock:'M12 7v5l3 2M3 12a9 9 0 1 0 3-6.7M3 4v5h5', apps:'M3 3h8v8H3z M13 3h8v8h-8z M3 13h8v8H3z M13 13h8v8h-8z', template:'M5 3h14v18H5z M9 7h6M9 11h6M9 15h3', audit:'M12 2l9 4v6c0 5-3.5 8-9 10-5.5-2-9-5-9-10V6z M9 12l2 2 4-4', trash:'M4 7h16M10 11v7M14 11v7M6 7l1 14h10l1-14M9 7V4h6v3', plus:'M12 4v16M4 12h16',logout:'M10 3H4v18h6M14 7l5 5-5 5m-9-5h14', search:'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm6-2 5 5',sparkles:'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z' };
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d[name]}/></svg>;
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark');
  const [lang, setLang] = useState<Language>(() => localStorage.getItem(LANGUAGE_KEY) === 'en-US' ? 'en-US' : 'pt-BR');
  const t = (value: string) => lang === 'en-US' ? dictionary[value] ?? value : value;
  const [token, setToken] = useState<string | null>(null); // apenas memória; nunca salvar JWT em localStorage
  const [restoringSession, setRestoringSession] = useState(true);
  const [user, setUser] = useState<LinoxUser | null>(null);
  const [spaces, setSpaces] = useState<LinoxSpace[]>([]);
  const [spaceId, setSpaceId] = useState<number | null>(null);
  const [tree, setTree] = useState<LinoxTree | null>(null);
  const [permission, setPermission] = useState<LinoxPermission | null>(null);
  const [page, setPage] = useState<LinoxPage | null>(null);
  const [historyOpen,setHistoryOpen] = useState(false);
  const [screen, setScreen] = useState<Screen>('overview');
  const [appsExpanded, setAppsExpanded] = useState(false);
  const [selectedAppKey, setSelectedAppKey] = useState<string | null>(null);
  const [recentPages, setRecentPages] = useState<LinoxRecentPage[]>([]);
  const [recentBusy, setRecentBusy] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saveNotice, setSaveNotice] = useState('');
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState<LinoxSearchItem[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchError, setSearchError] = useState('');
  const pendingSearch = useRef<LinoxSearchItem | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [folderId, setFolderId] = useState<number | null>(null);
  const [selectedFolderId, setSelectedFolderId] = useState<number | null>(null);
  const [expandedFolderIds, setExpandedFolderIds] = useState<number[]>([]);
  const [newSpace, setNewSpace] = useState(false);
  const [spaceName, setSpaceName] = useState('');
  const [ticket, setTicket] = useState('');
  const [requesterId, setRequesterId] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const pendingNavigation = useRef<SavedNavigation | null>(readSavedNavigation());
  const firstAuthorizedSpaceLoad = useRef(true);
  // Salvar somente a localização da página depois que a sessão estiver pronta.
  useEffect(() => {
    if (!token || !user || restoringSession || pendingNavigation.current) return;
    const safeScreen = screen === 'document' && !page ? 'home' : screen;
    const location: SavedNavigation = {
      userId: user.id, screen: safeScreen, spaceId,
      pageId: safeScreen === 'document' ? page?.id ?? null : null,
      folderId: selectedFolderId,
    };
    sessionStorage.setItem(NAV_KEY, JSON.stringify(location));
  }, [token, user, restoringSession, screen, spaceId, page?.id, selectedFolderId]);

  useEffect(() => { localStorage.setItem(THEME_KEY, theme); }, [theme]);
  useEffect(() => { localStorage.setItem(LANGUAGE_KEY, lang); document.documentElement.lang = lang; }, [lang]);

  // Restaurar a sessão do cookie HttpOnly antes de exibir o formulário de login.
  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const session = await linoxApi.restoreSession();
        const [profile, list] = await Promise.all([
          linoxApi.me(session.access_token), linoxApi.spaces(session.access_token)
        ]);
        if (!active) return;
        setSpaces(list);
        const saved = pendingNavigation.current;
        if (saved && saved.userId !== profile.id) {
          pendingNavigation.current = null;
          sessionStorage.removeItem(NAV_KEY);
        }
        const requestedSpace = pendingNavigation.current?.spaceId;
        setSpaceId(list.some(sp => sp.id === requestedSpace) ? requestedSpace! : list[0]?.id ?? null);
        setUser(profile);
        setToken(session.access_token);
        if (list.length === 0) {
          const noSpaceView = pendingNavigation.current;
          pendingNavigation.current = null;
          if (noSpaceView?.screen === 'settings' || noSpaceView?.screen === 'ai' ||
              (profile.admin && (noSpaceView?.screen === 'admin' || noSpaceView?.screen === 'trash'))) {
            setScreen(noSpaceView.screen);
          }
        }
      } catch {
        // Se a sessão terminou, não transportar navegação para um próximo login.
        pendingNavigation.current = null;
        sessionStorage.removeItem(NAV_KEY);
      }
      finally { if (active) setRestoringSession(false); }
    }
    void restore();
    return () => { active = false; };
  }, []);

  const logout = useCallback(() => {
    void linoxApi.logoutSession().catch(() => { /* reset local mesmo offline */ });
    setToken(null); setUser(null); setSpaces([]); setSpaceId(null); setTree(null); setPermission(null);
    setPage(null); setPassword(''); setIsEditing(false); setScreen('overview'); setError(''); setSearch('');setSearchOpen(false);pendingSearch.current=null;
    setSelectedFolderId(null); setExpandedFolderIds([]);
    pendingNavigation.current = null;
    sessionStorage.removeItem(NAV_KEY);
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
      pendingNavigation.current = null;
      sessionStorage.removeItem(NAV_KEY);
      await refreshSpaces(response.access_token);
      setUser(profile); setToken(response.access_token); setPassword('');
    } catch(err) { handleError(err); } finally { setBusy(false); }
  }
  useEffect(() => {
    if (!token || spaceId === null) { setTree(null); setPermission(null); setPage(null); return; }
    let active = true;
    setTree(null); setPermission(null); setPage(null); setIsEditing(false); setError(''); setScreen(firstAuthorizedSpaceLoad.current ? 'overview' : 'home'); firstAuthorizedSpaceLoad.current = false;
    setSelectedFolderId(null); setExpandedFolderIds([]);
    Promise.all([linoxApi.tree(token, spaceId), linoxApi.permissions(token, spaceId)]).then(([data, rights]) => {
      if (active) {
          setTree(data); setPermission(rights);
          const result = pendingSearch.current;
          if (result && result.space_id === spaceId) {
            pendingSearch.current = null;
            if (result.kind === 'page') { void openPage(result.id); }
            else if (result.kind === 'folder') {
              setSelectedFolderId(result.id);setScreen('home');setExpandedFolderIds([result.id]);
            } else {setSelectedFolderId(null);setScreen('home');}
          }
          // Depois de buscar as permissões, restaurar a última tela se autorizada.
          const saved = pendingNavigation.current;
          if (saved) {
            pendingNavigation.current = null;
            const allowed = saved.spaceId === spaceId;
            if (saved.screen === 'admin' || saved.screen === 'trash') {
              if (rights.admin) setScreen(saved.screen);
            } else if (saved.screen === 'overview' || saved.screen === 'spaces' || saved.screen === 'settings' || saved.screen === 'ai' || saved.screen === 'recent' || saved.screen === 'calendar' || saved.screen === 'templates') {
              setScreen(saved.screen);
            } else if (allowed && saved.screen === 'home' && saved.folderId === null) {
              setScreen('home');
            } else if (allowed && saved.screen === 'document' && saved.pageId !== null &&
                       data.pages.some(p => p.id === saved.pageId)) {
              setSelectedFolderId(data.pages.find(p => p.id === saved.pageId)?.folder_id ?? null);
              void openPage(saved.pageId);
            } else if (allowed && saved.folderId !== null && data.folders.some(f => f.id === saved.folderId)) {
              setSelectedFolderId(saved.folderId);
              setExpandedFolderIds([saved.folderId]);
              setScreen('home');
            }
          }
        }
    }).catch(err => { if (active) handleError(err); });
    return () => { active = false; };
  }, [token, spaceId, handleError]);

  useEffect(() => {
    if (!token || screen !== 'recent') return;
    let active = true;
    setRecentBusy(true);
    linoxApi.recentPages(token).then(items => {if (active) setRecentPages(items);})
      .catch(err => {if (active) handleError(err);})
      .finally(() => {if (active) setRecentBusy(false);});
    return () => {active = false;};
  }, [token, screen, handleError]);

  function openRecentPage(item: LinoxRecentPage) {
    setSelectedFolderId(item.folder_id);
    setExpandedFolderIds(previous => [...new Set([...previous, item.folder_id])]);
    if (spaceId === item.space_id) {
      void openPage(item.page_id);
    } else {
      // Reutiliza navegação segura da busca: aguarda carregar permissões do destino.
      pendingSearch.current = {kind:'page', id:item.page_id, space_id:item.space_id,
        space_name:item.space_name, title:item.title, folder_id:item.folder_id, excerpt:''};
      setSpaceId(item.space_id);
    }
  }

  async function openPage(id: number) {
    setHistoryOpen(false);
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
    try {
      const created = await linoxApi.createFolder(token, spaceId, { name, parent_id: parentId });
      await refreshTree();
      setSelectedFolderId(created.id);
      setExpandedFolderIds(previous => [...new Set([...previous, created.id, ...(parentId !== null ? [parentId] : [])])]);
      setScreen('home');
    }
    catch(err) { handleError(err); } finally { setBusy(false); }
  }
  function prepareCreate(targetFolderId?: number) {
    const destination = targetFolderId ?? selectedFolderId;
    if (!permission?.can_edit || destination === null || !tree?.folders.some(f => f.id === destination)) return;
    setFolderId(destination); setDraftTitle(''); setDraftContent(''); setPage(null);
    setIsEditing(true); setScreen('document');
  }
  function createFromTemplate(template: LinoxTemplate, destinationFolder: number) {
    if (!permission?.can_edit || !tree?.folders.some(f => f.id === destinationFolder)) {
      setError(lang === 'pt-BR' ? 'Você precisa de permissão de edição e uma pasta válida para criar esta página.' : 'You need edit access and a valid folder to create this page.');
      return;
    }
    setFolderId(destinationFolder);
    setSelectedFolderId(destinationFolder);
    setDraftTitle(template.title);
    setDraftContent(RICH_PREFIX + template.html);
    setPage(null);
    setIsEditing(true);
    setScreen('document');
    setExpandedFolderIds(previous => previous.includes(destinationFolder) ? previous : [...previous, destinationFolder]);
    setMenuOpen(false);
  }
  function openFolder(id: number) {
    setSelectedFolderId(id); setPage(null); setIsEditing(false); setScreen('home');
    setExpandedFolderIds(previous => previous.includes(id) ? previous : [...previous, id]);
    setMenuOpen(false);
  }
  function toggleFolder(id: number) {
    setExpandedFolderIds(previous => previous.includes(id) ? previous.filter(item => item !== id) : [...previous, id]);
  }
  function prepareEdit() {
    if (!permission?.can_edit || !page) return;
    setDraftTitle(page.title); setDraftContent(page.content); setFolderId(page.folder_id); setIsEditing(true);
  }
  async function importDocument(file: File | undefined) {
    if (!file || !token || spaceId === null || !permission?.can_edit) return;
    setBusy(true); setError('');
    try {
      const result = await linoxApi.importPreview(token, spaceId, file);
      if (result.markdown) {
        setDraftContent(current => current.startsWith(RICH_PREFIX) ? current + initialEditorHtml(result.markdown) : current + (current.trim() ? '\n\n' : '') + result.markdown);
        setSaveNotice(lang === 'pt-BR' ? `Conteúdo importado de ${result.filename}. Clique em Salvar para gravar a página.` : `Imported from ${result.filename}. Click Save to persist.`);
      } else { setSaveNotice(lang === 'pt-BR' ? 'O documento não contém texto importável.' : 'No importable text found.'); }
    } catch (err) { handleError(err); } finally { setBusy(false); }
  }
  async function savePage(event: FormEvent) {
    event.preventDefault();
    if (!token || spaceId === null || !permission?.can_edit || !draftTitle.trim()) return;
    setBusy(true); setError(''); setSaveNotice('');
    try {
      const expectedTitle = draftTitle.trim();
      const expectedContent = draftContent;
      const saved = page
        ? await linoxApi.updatePage(token, page.id, { title: expectedTitle, content: expectedContent })
        : await linoxApi.createPage(token, spaceId, { title: expectedTitle, content: expectedContent, folder_id: folderId! });
      // Confirma no backend que a persistência ocorreu, em vez de confiar apenas no retorno do PUT.
      const persisted = await linoxApi.page(token, saved.id);
      if (persisted.title !== expectedTitle || persisted.content !== expectedContent) {
        throw new Error('O servidor não confirmou o conteúdo salvo. Mantenha o editor aberto e tente novamente.');
      }
      setPage(persisted);
      await refreshTree();
      setIsEditing(false);
      setSaveNotice(lang === 'en-US' ? 'Page saved and verified on the server.' : 'Página salva e confirmada no servidor.');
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
  async function moveToTrash(kind: 'space' | 'folder' | 'page', id: number, name: string) {
    if (!token || !user?.admin || busy) return;
    const kindName = kind === 'space' ? (lang === 'pt-BR' ? 'espaço' : 'space') : kind === 'folder' ? (lang === 'pt-BR' ? 'pasta' : 'folder') : (lang === 'pt-BR' ? 'página' : 'page');
    if (!window.confirm(lang === 'pt-BR' ? `Mover ${kindName} "${name}" para a lixeira? Você poderá restaurar depois.` : `Move ${kindName} "${name}" to Trash? You can restore it later.`)) return;
    setBusy(true); setError('');
    try {
      if (kind === 'space') {
        await linoxApi.deleteSpace(token, id);
        setPage(null); setSelectedFolderId(null); setScreen('home');
        await refreshSpaces(token);
      } else if (kind === 'folder') {
        await linoxApi.deleteFolder(token, id);
        setPage(null); setSelectedFolderId(null); setScreen('home');
        await refreshTree();
      } else {
        await linoxApi.deletePage(token, id);
        setPage(null); setScreen('home');
        await refreshTree();
      }
      setSaveNotice(lang === 'pt-BR' ? 'Item enviado à lixeira. O administrador poderá restaurá-lo.' : 'Item moved to Trash. An administrator can restore it.');
    } catch(err) { handleError(err); } finally { setBusy(false); }
  }
  useEffect(() => {
    if (!token || search.trim().length < 2) { setSearchResults([]); setSearchBusy(false); setSearchError(''); return; }
    let cancelled = false;
    setSearchBusy(true);setSearchError('');
    const timer = window.setTimeout(() => {
      linoxApi.search(token, search.trim()).then(results => {
        if (!cancelled) { setSearchResults(results); setSearchBusy(false); }
      }).catch(err => {
        if (!cancelled) { setSearchError(err instanceof Error ? err.message : 'Erro na pesquisa');setSearchBusy(false); }
      });
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [token, search]);
  function chooseSearchResult(item: LinoxSearchItem) {
    setSearch('');setSearchResults([]);setSearchOpen(false);
    if (item.space_id !== spaceId) {
      pendingSearch.current = item;
      setSpaceId(item.space_id);
    } else if (item.kind === 'page') {
      void openPage(item.id);
    } else if (item.kind === 'folder') {
      openFolder(item.id);
    } else {
      setSelectedFolderId(null);setPage(null);setIsEditing(false);setScreen('home');
    }
  }
  const selectedSpace = spaces.find(sp => sp.id === spaceId);
  const visibleFolders = tree?.folders ?? [];
  const visiblePages = tree?.pages ?? [];
  const selectedFolder = visibleFolders.find(f => f.id === selectedFolderId) ?? null;
  const displayedPages = visiblePages.filter(p => selectedFolderId === null || p.folder_id === selectedFolderId);
  const pageRows = (parentId: number | null, depth = 0): ReactNode => visibleFolders.filter(f => f.parent_id === parentId).map(f => {
    const expanded = expandedFolderIds.includes(f.id);
    const folderPages = visiblePages.filter(p => p.folder_id === f.id);
    const nestedFolders = visibleFolders.some(item => item.parent_id === f.id);
    return <div key={f.id} className="lx-tree-group">
      <div className={`lx-folder-node ${selectedFolderId === f.id ? 'is-selected' : ''}`} style={{ paddingLeft: `${4 + depth * 12}px` }}>
        <button type="button" className="lx-folder-chevron" onClick={() => toggleFolder(f.id)} aria-label={expanded ? 'Recolher pasta' : 'Expandir pasta'} aria-expanded={expanded}>{expanded ? '▾' : '▸'}</button>
        <button type="button" className="lx-folder-name" onClick={() => openFolder(f.id)} title={f.name}>{mark('folder')}<span>{f.name}</span></button>
        <span className="lx-folder-count">{folderPages.length}</span>
      </div>
      {expanded && <div className="lx-folder-children">
        {folderPages.map(p => <button key={p.id} className={`lx-tree-page ${page?.id === p.id ? 'selected' : ''}`} style={{ paddingLeft: `${24 + depth * 12}px` }} onClick={() => openPage(p.id)}>{mark('file')}<span>{p.title}</span></button>)}
        {depth < 10 && nestedFolders && pageRows(f.id, depth + 1)}
      </div>}
    </div>;
  });

  return <div className="lx-shell" data-theme={theme}>
    {restoringSession ? <div className="lx-auth-layout"><div className="lx-auth-card" role="status">Restaurando sessão do Linox...</div></div> : !user || !token ? <div className="lx-auth-layout"><form className="lx-auth-card" onSubmit={signIn}>
      <div className="lx-brand lx-auth-brand"><span className="lx-brand-symbol">L✦</span><span className="lx-brand-name">Lino<span>X</span></span></div>
      <h1>{t('Entrar no Linox')}</h1><p className="lx-muted">{lang === 'pt-BR' ? 'Ambiente corporativo da companhia: acesso exclusivo pelo SSO Microsoft Entra ID (implantação futura).' : 'Company corporate environment: Microsoft Entra ID SSO only (future deployment).'}</p><p className="lx-admin-disclaimer">{lang === 'pt-BR' ? 'MODO LABORATÓRIO — credenciais fictícias locais para testar a PoC. Não utilize sua conta corporativa.' : 'LAB MODE — local fake credentials for PoC testing. Do not use your company account.'}</p>
      <label>{t('E-mail')}<input type="email" value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" required placeholder="usuario@linox.local" /></label>
      <label>{t('Senha')}<input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required /></label>
      {error && <p className="lx-form-error" role="alert">{error}</p>}
      <button className="lx-primary-button" disabled={busy} type="submit">{busy ? '...' : t('Entrar')}</button>
      <p className="lx-muted lx-auth-note">PoC local. Não utilize credenciais corporativas reais.</p>
      <div className="lx-auth-preferences"><button type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{mark(theme === 'dark' ? 'sun':'moon')} {t(theme === 'dark' ? 'Tema claro':'Tema escuro')}</button><button type="button" onClick={() => setLang(lang === 'pt-BR' ? 'en-US':'pt-BR')}>{lang === 'pt-BR' ? 'EN':'PT'}</button></div>
    </form></div> : <>
      <header className="lx-topbar"><div className="lx-top-left"><button className="lx-icon-button lx-hamburger" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">☰</button><button className="lx-brand" onClick={() => setScreen('overview')}><span className="lx-brand-symbol">L<span>✦</span></span><span className="lx-brand-name">Lino<span>X</span></span></button></div>
        <div className="lx-header-search lx-search-root">{mark('search')}<input value={search} onChange={e => {setSearch(e.target.value);setSearchOpen(true);}} onFocus={() => setSearchOpen(true)} onKeyDown={e => { if(e.key==='Escape')setSearchOpen(false);if(e.key==='Enter' && searchResults.length)chooseSearchResult(searchResults[0]); }} placeholder={t('Pesquisar no conhecimento...')} aria-label={t('Pesquisar no conhecimento...')} />{search && <button type="button" className="lx-search-clear" onClick={()=>{setSearch('');setSearchOpen(false);}}>×</button>}
        {searchOpen && search.trim().length >= 2 && <div className="lx-search-dropdown" role="listbox">
          <div className="lx-search-top">{lang==='pt-BR'?'Resultados autorizados':'Authorized results'}<button type="button" onClick={()=>setSearchOpen(false)} aria-label="Fechar">×</button></div>
          {searchBusy ? <p className="lx-search-empty">{lang==='pt-BR'?'Pesquisando...':'Searching...'}</p> : searchError ? <p className="lx-search-empty">{searchError}</p> : searchResults.length === 0 ? <p className="lx-search-empty">{lang==='pt-BR'?'Nenhum resultado encontrado.':'No results found.'}</p> : searchResults.map(item=><button type="button" role="option" aria-selected={false} className="lx-search-result" key={`${item.kind}-${item.id}`} onClick={()=>chooseSearchResult(item)}><span className="lx-search-icon">{mark(item.kind==='space'?'layers':item.kind==='folder'?'folder':'file')}</span><span className="lx-search-content"><strong>{item.title}</strong><small>{item.kind==='space'?'Espaço':item.kind==='folder'?'Pasta':'Página'} · {item.space_name}</small>{item.excerpt && <small className="lx-search-excerpt">{item.excerpt}</small>}</span></button>)}
        </div>}</div>
        <div className="lx-header-actions"><span className="lx-user-email" title={user.email}>{user.email}</span><button className="lx-secondary-button" onClick={logout}>{mark('logout')}<span>{t('Sair')}</span></button></div>
      </header>
      <div className="lx-workspace">
        <aside className={`lx-sidebar ${menuOpen ? 'is-open' : ''}`}><div className="lx-sidebar-inner">
          <div className="lx-sidebar-caption">WORKSPACE</div><div className="lx-workspace-label"><span className="lx-workspace-mark">{mark('layers')}</span><div><strong>Linox Workspace</strong></div></div>
          <div className="lx-sidebar-group"><button className={`lx-nav-item ${screen === 'overview' ? 'is-active' : ''}`} onClick={() => {setScreen('overview');setMenuOpen(false);}}>{mark('layers')}<span>{t('Visão geral')}</span></button><button className={`lx-nav-item ${screen === 'spaces' ? 'is-active' : ''}`} onClick={() => {setScreen('spaces');setMenuOpen(false);}}>{mark('apps')}<span>{t('Espaços')}</span></button><button className={`lx-nav-item ${screen === 'ai' ? 'is-active' : ''}`} onClick={() => {setScreen('ai');setMenuOpen(false);}}>{mark('sparkles')}<span>LinoX AI</span></button><button className={`lx-nav-item ${screen === 'settings' ? 'is-active' : ''}`} onClick={() => {setScreen('settings');setMenuOpen(false);}}>{mark('settings')}<span>{t('Configurações')}</span></button></div>
          <div className="lx-sidebar-group">
            <button type="button" className={`lx-nav-item ${screen === 'recent' ? 'is-active' : ''}`} onClick={() => {setScreen('recent');setMenuOpen(false);}}>{mark('clock')}<span>{lang === 'pt-BR' ? 'Páginas Recentes' : 'Recent Pages'}</span></button>
            <button type="button" className={`lx-nav-item ${screen === 'calendar' ? 'is-active' : ''}`} onClick={() => {setScreen('calendar');setMenuOpen(false);}}>{mark('calendar')}<span>{lang === 'pt-BR' ? 'Calendário' : 'Calendar'}</span></button>
            <button type="button" aria-expanded={appsExpanded} aria-controls="lx-apps-submenu" className={`lx-nav-item lx-apps-parent ${screen === 'apps' ? 'is-active' : ''}`} onClick={() => {setAppsExpanded(previous => !previous);setSelectedAppKey(null);setScreen('apps');}}>{mark('apps')}<span>Apps</span><span className={`lx-apps-chevron ${appsExpanded ? 'is-open' : ''}`} aria-hidden="true">›</span></button>
            {appsExpanded && <div id="lx-apps-submenu" className="lx-apps-submenu" aria-label={lang === 'pt-BR' ? 'Aplicativos' : 'Applications'}>
              {([['github','GitHub'],['teams','Microsoft Teams'],['onedrive','OneDrive'],['powerbi','Power BI']] as const).map(([key,name]) => <button key={key} type="button" className={`lx-apps-subitem ${screen === 'apps' && selectedAppKey === key ? 'is-selected' : ''}`} onClick={() => {setSelectedAppKey(key);setScreen('apps');setMenuOpen(false);}}><BrandAppIcon appKey={key} /><span>{name}</span></button>)}
            </div>}
            <button type="button" className={`lx-nav-item ${screen === 'templates' ? 'is-active' : ''}`} onClick={() => {setScreen('templates');setMenuOpen(false);}}>{mark('template')}<span>Templates</span></button>
          </div>
          <div className="lx-section-title"><span>{t('ESPAÇOS')}</span>{user.admin && <button onClick={() => {setRequesterId(String(user.id));setNewSpace(true);}} title={t('Criar espaço')}>{mark('plus')}</button>}</div>
          <div className="lx-spaces-list">{spaces.map(sp => <div className="lx-space-block" key={sp.id}><button className={`lx-space-row ${spaceId === sp.id ? 'selected':''}`} onClick={() => {setSpaceId(sp.id);setSelectedFolderId(null);setScreen('home');setMenuOpen(false);}}><span className="lx-space-monogram">{sp.name.slice(0,2).toUpperCase()}</span><span className="lx-space-name">{sp.name}</span>›</button>{spaceId === sp.id && <div className="lx-space-pages">{pageRows(null)}{visibleFolders.length === 0 && <p className="lx-tree-helper">{lang === 'pt-BR' ? 'Crie a primeira pasta deste espaço.' : 'Create the first folder in this space.'}</p>}</div>}</div>)}</div>
          {user.admin && <div className="lx-sidebar-group lx-admin-nav-group">
            <button type="button" className={`lx-nav-item ${screen === 'admin' ? 'is-active' : ''}`} onClick={() => {setScreen('admin');setMenuOpen(false);}}>{mark('settings')}<span>{t('Administração')}</span></button>
            <button type="button" className={`lx-nav-item ${screen === 'audit' ? 'is-active' : ''}`} onClick={() => {setScreen('audit');setMenuOpen(false);}}>{mark('audit')}<span>{lang === 'pt-BR' ? 'Auditoria' : 'Audit'}</span></button>
            <button type="button" className={`lx-nav-item ${screen === 'trash' ? 'is-active' : ''}`} onClick={() => {setScreen('trash');setMenuOpen(false);}}>{mark('trash')}<span>{lang === 'pt-BR' ? 'Lixeira' : 'Trash'}</span></button>
          </div>}
          <div className="lx-sidebar-bottom"><div className="lx-help-card"><span className="lx-help-icon">{mark('shield')}</span><strong>{user.admin ? 'Administrador' : t('Somente leitura') === 'Read only' ? 'Authorized access' : 'Acesso autorizado'}</strong><p>{t('As páginas são carregadas do servidor conforme suas permissões.')}</p></div></div>
        </div></aside>
        <main className="lx-main"><div className="lx-main-inner">
          {error && <p className="lx-form-error" role="alert">{error}<button onClick={() => setError('')} aria-label="Fechar">×</button></p>}
          {saveNotice && <p role="status" className="lx-admin-success">{saveNotice}<button type="button" onClick={() => setSaveNotice('')} style={{float:'right',border:0,background:'transparent',color:'inherit',cursor:'pointer'}} aria-label="Fechar aviso">×</button></p>}
          {screen === 'overview' ? <section className="lx-premium-view" aria-label={lang === 'pt-BR' ? 'Visão geral' : 'Overview'}>
            <div className="lx-premium-kicker">{lang === 'pt-BR' ? 'CONHECIMENTO DA ORGANIZAÇÃO' : 'ORGANIZATION KNOWLEDGE'}</div>
            <div className="lx-premium-head"><div><h1>{lang === 'pt-BR' ? 'Bem-vindo ao LinoX' : 'Welcome to LinoX'}</h1><p>{lang === 'pt-BR' ? 'Acesse seus espaços e continue de onde parou.' : 'Access your spaces and pick up where you left off.'}</p></div>{user.admin && <button type="button" className="lx-primary-button" onClick={() => {setRequesterId(String(user.id));setNewSpace(true);}}>{mark('plus')}{t('Criar espaço')}</button>}</div>
            <div className="lx-premium-stats"><div><span>{mark('layers')}</span><small>{lang==='pt-BR'?'Espaços acessíveis':'Accessible spaces'}</small><strong>{spaces.length}</strong></div><div><span>{mark('folder')}</span><small>{lang==='pt-BR'?'Pastas do espaço atual':'Current space folders'}</small><strong>{tree?.folders.length ?? '—'}</strong></div><div><span>{mark('file')}</span><small>{lang==='pt-BR'?'Páginas visíveis no espaço':'Visible pages in space'}</small><strong>{tree?.pages.length ?? '—'}</strong></div></div>
            <div className="lx-premium-section-head"><div><h2>{lang==='pt-BR'?'Seus espaços':'Your spaces'}</h2><p>{lang==='pt-BR'?'Somente espaços autorizados para sua conta.':'Only spaces authorized for your account.'}</p></div><button className="lx-text-action" onClick={()=>setScreen('spaces')}>{lang==='pt-BR'?'Ver todos':'View all'} →</button></div>
            <div className="lx-premium-space-grid">{spaces.slice(0,6).map((sp, index)=><button type="button" key={sp.id} className="lx-premium-space-card" onClick={()=>{setSpaceId(sp.id);setSelectedFolderId(null);setScreen('home');}}><span className={`lx-premium-space-icon lx-premium-variant-${index%4}`}>{sp.name.trim().slice(0,2).toUpperCase()}</span><strong>{sp.name}</strong><small>{lang==='pt-BR'?'Abrir documentação deste espaço':'Open this space documentation'}</small><span className="lx-premium-card-footer">{mark('folder')} {lang==='pt-BR'?'Explorar espaço':'Explore space'} <span aria-hidden="true">→</span></span></button>)}{spaces.length===0 && <div className="lx-empty-state">{t('Nenhum espaço disponível para seu usuário.')}</div>}</div>
            <div className="lx-premium-section-head"><div><h2>{lang==='pt-BR'?'Continuar trabalhando':'Continue working'}</h2><p>{lang==='pt-BR'?'Abra a documentação do espaço selecionado.':'Open the selected space documentation.'}</p></div></div>
            {selectedSpace ? <button className="lx-premium-continue" onClick={()=>setScreen('home')}><span className="lx-premium-space-icon">{mark('file')}</span><span><strong>{selectedSpace.name}</strong><small>{lang==='pt-BR'?'Documentação e pastas':'Documentation and folders'}</small></span><span aria-hidden="true">→</span></button> : <div className="lx-empty-state">{t('Nenhum espaço disponível para seu usuário.')}</div>}
          </section>
          : screen === 'spaces' ? <section className="lx-premium-view" aria-label={t('Espaços')}>
            <div className="lx-premium-kicker">{lang === 'pt-BR' ? 'CONHECIMENTO DA ORGANIZAÇÃO' : 'ORGANIZATION KNOWLEDGE'}</div>
            <div className="lx-premium-head"><div><h1>{t('Espaços')}</h1><p>{lang === 'pt-BR' ? 'Encontre e organize o conhecimento que você pode acessar.' : 'Find and organize knowledge you can access.'}</p></div>{user.admin && <button type="button" className="lx-primary-button" onClick={() => {setRequesterId(String(user.id));setNewSpace(true);}}>{mark('plus')}{t('Criar espaço')}</button>}</div>
            <div className="lx-premium-space-grid">{spaces.map((sp,index)=><button type="button" className="lx-premium-space-card" key={sp.id} onClick={()=>{setSpaceId(sp.id);setSelectedFolderId(null);setScreen('home');}}><span className={`lx-premium-space-icon lx-premium-variant-${index%4}`}>{sp.name.trim().slice(0,2).toUpperCase()}</span><strong>{sp.name}</strong><small>{lang==='pt-BR'?'Documentação do espaço • acesso autorizado':'Space documentation • authorized access'}</small><span className="lx-premium-card-footer">{mark('folder')} {lang==='pt-BR'?'Abrir espaço':'Open space'} <span aria-hidden="true">→</span></span></button>)}{spaces.length===0 && <div className="lx-empty-state">{t('Nenhum espaço disponível para seu usuário.')}</div>}</div>
          </section>
          : screen === 'apps' && token ? <AppsPanel token={token} isAdmin={Boolean(user.admin)} lang={lang} selectedAppKey={selectedAppKey} onSelectApp={setSelectedAppKey} />
          : screen === 'templates' ? <TemplatesPanel lang={lang} token={token ?? ''} isAdmin={Boolean(user.admin)} spaceName={selectedSpace?.name ?? ''} folders={visibleFolders.map(f => ({ id: f.id, name: f.name, parentId: f.parent_id }))} canEdit={Boolean(permission?.can_edit)} onUse={createFromTemplate} />
          : screen === 'calendar' && token ? <CalendarPanel token={token} spaces={spaces} lang={lang} onError={handleError}/>
          : screen === 'recent' ? <section className="lx-recent-view">
            <div className="lx-breadcrumb">LinoX › {lang === 'pt-BR' ? 'Páginas Recentes' : 'Recent Pages'}</div>
            <div className="lx-recent-header"><div><h1>{lang === 'pt-BR' ? 'Páginas Recentes' : 'Recent Pages'}</h1><p className="lx-muted">{lang === 'pt-BR' ? 'As últimas 20 páginas que você abriu, respeitando suas permissões atuais.' : 'Your last 20 visited pages, filtered by your current permissions.'}</p></div><button type="button" className="lx-secondary-button" onClick={() => {if (!token) return;setRecentBusy(true);linoxApi.recentPages(token).then(setRecentPages).catch(handleError).finally(()=>setRecentBusy(false));}}>{lang === 'pt-BR' ? 'Atualizar' : 'Refresh'}</button></div>
            {recentBusy ? <div className="lx-empty-state">{lang === 'pt-BR' ? 'Carregando...' : 'Loading...'}</div>
            : recentPages.length === 0 ? <div className="lx-empty-state">{lang === 'pt-BR' ? 'Nenhuma página recente. Abra uma página para começar seu histórico.' : 'No recently visited pages. Open a page to start your history.'}</div>
            : <div className="lx-recent-list">{recentPages.map(item => <button type="button" className="lx-recent-entry" key={item.page_id} onClick={() => openRecentPage(item)}><span className="lx-recent-icon">{mark('file')}</span><span className="lx-recent-info"><strong>{item.title}</strong><small>{item.space_name}</small></span><time dateTime={item.viewed_at} title={item.viewed_at}>{new Intl.DateTimeFormat(lang,{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(new Date(/[zZ]$|[+-]\d\d:\d\d$/.test(item.viewed_at)?item.viewed_at:item.viewed_at+'Z'))}</time><span aria-hidden="true">›</span></button>)}</div>}
          </section>
          : screen === 'audit' && user.admin && token ? <AuditPanel token={token} lang={lang} onError={handleError}/>
          : screen === 'trash' && user.admin && token ? <TrashPanel token={token} lang={lang} onError={handleError} onRestored={async () => {await refreshSpaces(token); await refreshTree();}} />
          : screen === 'admin' && user.admin && token ? <AdminPanel token={token} spaces={spaces} user={user} lang={lang} onError={handleError} onSpacesChanged={() => refreshSpaces(token)} />
          : screen === 'settings' ? <><div className="lx-breadcrumb">Linox › {t('Configurações')}</div><div className="lx-list-title"><h1>{t('Configurações')}</h1></div><div className="lx-settings-card"><h2>{t('Aparência')}</h2><div className="lx-choice-row"><button className={theme === 'dark'?'selected':''} onClick={() => setTheme('dark')}>{mark('moon')} {t('Tema escuro')}</button><button className={theme === 'light'?'selected':''} onClick={() => setTheme('light')}>{mark('sun')} {t('Tema claro')}</button></div></div><div className="lx-settings-card"><h2>{t('Idioma')}</h2><div className="lx-choice-row"><button className={lang === 'pt-BR'?'selected':''} onClick={() => setLang('pt-BR')}>BR Português</button><button className={lang === 'en-US'?'selected':''} onClick={() => setLang('en-US')}>US English</button></div></div></>
          : screen === 'ai' && token ? <LinoxAIPanel token={token} lang={lang} onOpenPage={(source: LinoxAISource) => chooseSearchResult({kind:'page',id:source.page_id,space_id:source.space_id,space_name:'',title:source.title,folder_id:null,excerpt:source.excerpt})} />
          : <><div className="lx-breadcrumb">{t('Espaços')} › {selectedSpace?.name ?? 'Linox'}{page && screen === 'document' ? ` › ${page.title}`:''}</div>
            <div className="lx-document-heading"><div><div className="lx-eyebrow">{mark('layers')} DOCUMENTAÇÃO</div><h1>{screen === 'document' ? (isEditing ? (page?.title ?? t('Novo documento')) : page?.title) : (selectedFolder?.name ?? selectedSpace?.name ?? t('Sua documentação'))}</h1><p className="lx-muted">{permission?.can_edit ? t('Editar') : t('Somente leitura')}</p></div><div className="lx-document-actions">{permission?.can_edit && screen !== 'document' && <button className="lx-primary-button" onClick={() => selectedFolderId === null ? void addFolder(null) : prepareCreate(selectedFolderId)} disabled={busy}>{mark('plus')}{selectedFolderId === null ? t('Nova pasta') : t('Nova página')}</button>}{screen === 'document' && page && !isEditing && <button type="button" className="lx-secondary-button" onClick={()=>setHistoryOpen(true)}>{mark('clock')}{lang === 'pt-BR' ? 'Histórico' : 'History'}</button>}{permission?.can_edit && screen === 'document' && page && !isEditing && <button className="lx-primary-button" onClick={prepareEdit}>{mark('file')}{t('Editar')}</button>}{user.admin && screen === 'document' && page && !isEditing && <button type="button" className="lx-danger-button" onClick={() => void moveToTrash('page',page.id,page.title)} disabled={busy}>{lang === 'pt-BR' ? 'Excluir página' : 'Delete page'}</button>}{user.admin && screen === 'home' && selectedFolder && <button type="button" className="lx-danger-button" disabled={busy} onClick={() => void moveToTrash('folder', selectedFolder.id, selectedFolder.name)}>{lang === 'pt-BR' ? 'Excluir pasta' : 'Delete folder'}</button>}{user.admin && screen === 'home' && selectedSpace && selectedFolderId === null && <button type="button" className="lx-danger-button" disabled={busy} onClick={() => void moveToTrash('space', selectedSpace.id, selectedSpace.name)}>{lang === 'pt-BR' ? 'Excluir espaço' : 'Delete space'}</button>}<button className="lx-secondary-button" onClick={() => {void refreshTree();}}>{t('Recarregar')}</button></div></div>
            {!selectedSpace ? <div className="lx-empty-state">{t('Nenhum espaço disponível para seu usuário.')}</div>
            : screen === 'document' && isEditing ? <form className="lx-document-card lx-editor-card" onSubmit={savePage}><label>{t('Título')}<input className="lx-title-input" value={draftTitle} onChange={e => setDraftTitle(e.target.value)} required /></label>{!page && <label>{t('Nova pasta')}<select className="lx-select" value={folderId ?? ''} onChange={e => setFolderId(Number(e.target.value))}>{visibleFolders.map(folder => <option value={folder.id} key={folder.id}>{folder.name}</option>)}</select></label>}<div className="lx-import-bar"><div><strong>📥 {lang === 'pt-BR' ? 'Importar Word ou Excel' : 'Import Word or Excel'}</strong><small>{lang === 'pt-BR' ? 'Converte texto e tabelas em Markdown; revise antes de salvar. Não preserva fórmulas ou macros.' : 'Converts text and tables to Markdown; review before saving. Formulas and macros are not preserved.'}</small></div><label className="lx-secondary-button lx-upload-button">{busy ? '...' : lang === 'pt-BR' ? 'Escolher DOCX / XLSX / TXT' : 'Choose DOCX / XLSX / TXT'}<input type="file" accept=".docx,.xlsx,.txt" disabled={busy} onChange={e => {void importDocument(e.target.files?.[0]);e.target.value='';}}/></label></div>{page && token && <AttachmentsPanel token={token} pageId={page.id} canEdit={!!permission?.can_edit} lang={lang} onError={handleError} />}<div className="lx-editor-section">
              <div className="lx-editor-heading"><strong>{t('Conteúdo')}</strong><span>{lang === 'pt-BR' ? 'LINOX • EDITOR DE CONHECIMENTO' : 'LINOX • KNOWLEDGE EDITOR'}</span></div>
              <VisualEditor key={`${page?.id ?? 'new'}-${spaceId}`} value={draftContent} onChange={setDraftContent} lang={lang} />
              <div className="lx-editor-footnote">{lang === 'pt-BR' ? 'A formatação é aplicada imediatamente ao texto. Clique em Salvar para registrar no servidor.' : 'Formatting is applied immediately. Click Save to store on the server.'}</div>
            </div><div className="lx-editor-actions lx-editor-fixed-actions"><span className="lx-editor-save-hint">{lang === 'pt-BR' ? 'Alterações salvas somente ao confirmar' : 'Changes are saved only on confirmation'}</span><button type="button" className="lx-secondary-button" onClick={() => {setIsEditing(false);setScreen(page?'document':'home');}}>{t('Cancelar')}</button><button type="submit" className="lx-primary-button" disabled={busy}>{t('Salvar')}</button></div></form>
            : screen === 'document' && page ? <article className="lx-document-card"><div className="lx-document-alert">{mark('shield')} {t('As páginas são carregadas do servidor conforme suas permissões.')}</div><div className="lx-document-body lx-markdown-rendered"><MarkdownContent content={page.content} /></div>{token && <AttachmentsPanel token={token} pageId={page.id} canEdit={!!permission?.can_edit} lang={lang} onError={handleError} />}</article>
            : <div className="lx-document-card"><p className="lx-muted">{t('As páginas são carregadas do servidor conforme suas permissões.')}</p>{!tree ? <p>Carregando...</p> : selectedFolderId === null ? <>
              <div className="lx-tree-content-intro">{lang === 'pt-BR' ? 'Entre em uma pasta para acessar suas páginas ou criar novas. As pastas organizam o conteúdo deste espaço.' : 'Open a folder to view its pages or create new ones.'}</div>
              {visibleFolders.filter(f => f.parent_id === null).length === 0 ? <div className="lx-empty-state">{t('Nenhuma pasta. Crie uma pasta antes de adicionar páginas.')}</div> : <div className="lx-card-list">{visibleFolders.filter(f => f.parent_id === null).map(f => <button key={f.id} className="lx-page-card" onClick={() => openFolder(f.id)}><span className="lx-page-card-icon">{mark('folder')}</span><span className="lx-page-card-body"><strong>{f.name}</strong><span>{lang === 'pt-BR' ? `${visiblePages.filter(p => p.folder_id === f.id).length} páginas` : `${visiblePages.filter(p => p.folder_id === f.id).length} pages`}</span></span>→</button>)}</div>}
            </> : <>
              <div className="lx-tree-content-intro">{lang === 'pt-BR' ? `Pasta: ${selectedFolder?.name ?? ''}. Crie quantas páginas quiser nesta pasta.` : `Folder: ${selectedFolder?.name ?? ''}. Create as many pages as you need.`}</div>
              {displayedPages.length === 0 ? <div className="lx-empty-state">{lang === 'pt-BR' ? 'Esta pasta ainda não tem páginas. Clique em Nova página para começar.' : 'This folder has no pages yet. Click New page to begin.'}</div> : <div className="lx-card-list">{displayedPages.map(p => <button className="lx-page-card" key={p.id} onClick={() => openPage(p.id)}><span className="lx-page-card-icon">{mark('file')}</span><span className="lx-page-card-body"><strong>{p.title}</strong><span>{selectedFolder?.name ?? selectedSpace.name}</span></span>→</button>)}</div>}
            </>}</div>}
          </>}
        </div></main>
      </div>

      {historyOpen && page && token && <PageHistoryPanel token={token} page={page} canEdit={!!permission?.can_edit} lang={lang} onClose={()=>setHistoryOpen(false)} onRestored={async()=>{ const updated = await linoxApi.page(token,page.id);setPage(updated);await refreshTree();setHistoryOpen(false);setSaveNotice('Versão restaurada com sucesso.');}} />}
      {newSpace && user.admin && <div className="lx-modal-backdrop"><form className="lx-modal lx-document-card" onSubmit={createSpace}><h2>{t('Criar espaço')}</h2><label>{t('Nome do espaço')}<input required className="lx-title-input" value={spaceName} onChange={e=>setSpaceName(e.target.value)}/></label><label>{t('Solicitante (ID)')}<input required type="number" min="1" className="lx-title-input" value={requesterId} onChange={e=>setRequesterId(e.target.value)}/></label><label>{t('Chamado aprovado')}<input required className="lx-title-input" value={ticket} onChange={e=>setTicket(e.target.value)}/></label><div className="lx-editor-actions"><button type="button" className="lx-secondary-button" onClick={() => setNewSpace(false)}>{t('Cancelar')}</button><button className="lx-primary-button" type="submit" disabled={busy}>{t('Salvar')}</button></div></form></div>}
    </>}
  </div>;
}
