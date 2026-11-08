import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { linoxApi, type LinoxUser, type LinoxSpace, type LinoxMember, type DirectorySquad } from '../api/linox';

type Props = { token: string; user: LinoxUser; spaces: LinoxSpace[]; lang: 'pt-BR'|'en-US'; onError: (error: unknown) => void; onSpacesChanged: () => Promise<void> };
export default function AdminPanel({token, user, spaces, lang, onError, onSpacesChanged}: Props) {
  const en = lang === 'en-US';
  const [users,setUsers] = useState<LinoxUser[]>([]);
  const [spaceId,setSpaceId] = useState<number | null>(spaces[0]?.id ?? null);
  const [members,setMembers] = useState<LinoxMember[]>([]);
  const [squads,setSquads] = useState<DirectorySquad[]>([]);
  const [email,setEmail] = useState(''); const [password,setPassword] = useState('');
  const [selectedUser,setSelectedUser] = useState(''); const [level,setLevel] = useState<'view'|'edit'>('view');
  const [ticket,setTicket] = useState(''); const [approved,setApproved] = useState(false);
  const [notice,setNotice] = useState(''); const [busy,setBusy] = useState(false);
  const [tab,setTab] = useState<'users'|'permissions'|'spaces'|'squads'>('users');
  const [newSpaceName,setNewSpaceName] = useState(''); const [newSpaceRequester,setNewSpaceRequester] = useState(''); const [newSpaceTicket,setNewSpaceTicket] = useState('');
  const tr = (pt:string, english:string) => en ? english : pt;
  const loadUsers = useCallback(async () => setUsers(await linoxApi.adminUsers(token)),[token]);
  const loadSpace = useCallback(async (id:number) => {
    const newMembers = await linoxApi.adminMembers(token,id);
    setMembers(newMembers);
  },[token]);
  useEffect(() => { void loadUsers().catch(onError); },[loadUsers,onError]);
  useEffect(() => { if (spaceId !== null && !spaces.some(s=>s.id===spaceId)) setSpaceId(spaces[0]?.id ?? null); },[spaces,spaceId]);
  useEffect(() => { if (spaceId === null) {setMembers([]);return;} void loadSpace(spaceId).catch(onError); },[spaceId,loadSpace,onError]);
  useEffect(() => { void linoxApi.directorySquads(token).then(setSquads).catch(onError); },[token,onError]);
  async function submit(action:()=>Promise<void>,message:string) {
    setBusy(true);setNotice('');
    try { await action();setNotice(message); } catch(err) {onError(err);} finally {setBusy(false);}
  }
  function createUser(ev:FormEvent) {ev.preventDefault();void submit(async()=>{
    await linoxApi.createUser(token,{email:email.trim(),password,admin:false});
    setEmail('');setPassword('');await loadUsers();
  },tr('Usuário criado.','User created.'));}
  function grant(ev:FormEvent) {ev.preventDefault();if(spaceId===null||!selectedUser||!approved)return;
    void submit(async()=>{await linoxApi.grantMember(token,spaceId,{user_id:Number(selectedUser),level,ticket:ticket.trim(),manager_approved:true});
      await loadSpace(spaceId);setTicket('');setApproved(false);await onSpacesChanged();},tr('Permissão registrada.','Permission saved.'));
  }
  function syncDemo() {
    void submit(async () => {
      await linoxApi.syncDirectoryDemo(token);
      setSquads(await linoxApi.directorySquads(token));
    }, tr('Dados fictícios sincronizados. Nenhum serviço Microsoft foi acessado.', 'Mock data synced. No Microsoft service was accessed.'));
  }
  function createSpace(ev:FormEvent) {
    ev.preventDefault();
    const requester = Number(newSpaceRequester);
    if (!newSpaceName.trim() || !newSpaceTicket.trim() || !Number.isInteger(requester) || requester < 1) return;
    void submit(async()=>{
      await linoxApi.createSpace(token,{name:newSpaceName.trim(),requester_id:requester,ticket:newSpaceTicket.trim()});
      await onSpacesChanged();
      setNewSpaceName('');setNewSpaceRequester('');setNewSpaceTicket('');
    },tr('Espaço criado com sucesso.','Space created successfully.'));
  }
  const options = users.filter(u=>!u.admin);
  const admins = users.filter(u=>u.admin).length;
  const viewing = members.filter(m=>m.level==='view').length;
  const editing = members.filter(m=>m.level==='edit').length;
  const totalSquadMembers = squads.reduce((total,squad)=>total+squad.members.length,0);
  const labels = {
    users: tr('Usuários','Users'),
    permissions: tr('Permissões','Permissions'),
    spaces: tr('Espaços','Spaces'),
    squads: tr('Squads','Squads'),
  };
  return <div className="lx-admin-panel">
    <div className="lx-breadcrumb">Linox › {tr('Administração','Administration')}</div>
    <header className="lx-document-card lx-admin-hero">
      <div className="lx-admin-hero-copy">
        <span className="lx-admin-kicker">{tr('CENTRAL DE ADMINISTRAÇÃO','ADMINISTRATION CENTER')}</span>
        <h1>{tr('Administração do Linox','Linox administration')}</h1>
        <p>{tr('Gerencie cada recurso em sua própria aba, sem excesso de informações na tela.','Manage each feature in its own tab with less clutter.')}</p>
      </div>
      <div className="lx-admin-stats" aria-label={tr('Resumo','Summary')}>
        <div className="lx-admin-stat"><small>{tr('Usuários','Users')}</small><strong>{users.length}</strong></div>
        <div className="lx-admin-stat"><small>{tr('Espaços','Spaces')}</small><strong>{spaces.length}</strong></div>
        <div className="lx-admin-stat"><small>{tr('Squads','Squads')}</small><strong>{squads.length}</strong></div>
      </div>
    </header>

    <nav className="lx-admin-tabs" aria-label={tr('Seções administrativas','Administration sections')}>
      {(['users','permissions','spaces','squads'] as const).map(key=><button
        key={key} type="button" className={'lx-admin-tab'+(tab===key?' is-active':'')}
        aria-current={tab===key?'page':undefined} onClick={()=>{setTab(key);setNotice('');}}>
        {labels[key]} <span className="lx-admin-tab-count">{key==='users'?users.length:key==='permissions'?members.length:key==='spaces'?spaces.length:squads.length}</span>
      </button>)}
    </nav>

    {notice && <p className="lx-admin-success" role="status">{notice}</p>}

    {tab==='users' && <section className="lx-document-card lx-admin-card lx-admin-tab-panel">
      <div className="lx-admin-card-head"><div><span className="lx-admin-eyebrow">{tr('USUÁRIOS','USERS')}</span><h2>{tr('Contas de teste','Test accounts')}</h2><p>{tr('Gerencie contas fictícias para validar os fluxos de acesso da PoC.','Manage fake accounts to test PoC access flows.')}</p></div><span className="lx-admin-count">{users.length}</span></div>
      <div className="lx-admin-mini-stats"><div className="lx-admin-mini-stat"><small>{tr('Administradores','Administrators')}</small><strong>{admins}</strong></div><div className="lx-admin-mini-stat"><small>{tr('Usuários comuns','Standard users')}</small><strong>{users.length-admins}</strong></div></div>
      <div className="lx-admin-table-card"><div className="lx-admin-table-header"><strong>{tr('Usuários cadastrados','Registered users')}</strong></div><div className="lx-admin-table">
        {users.map(u=><div key={u.id} className="lx-admin-table-row"><div className="lx-admin-identity"><strong>{u.email}</strong><small>#{u.id}</small></div><span className={'lx-admin-badge '+(u.admin?'is-admin':'is-user')}>{u.admin?tr('Administrador','Administrator'):tr('Usuário','User')}</span></div>)}
      </div></div>
      <form onSubmit={createUser} className="lx-admin-form"><div className="lx-admin-section-head"><h3>{tr('Cadastrar usuário de teste','Create test user')}</h3><p>{tr('Apenas dados fictícios. As contas corporativas serão autenticadas via SSO.','Fictitious data only. Corporate accounts will use SSO.')}</p></div>
        <div className="lx-admin-form-grid"><label>{tr('E-mail de teste','Test email')}<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="usuario@linox.local" required autoComplete="off" /></label>
        <label>{tr('Senha (mínimo 10 caracteres)','Password (at least 10 characters)')}<input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength={10} required autoComplete="new-password" placeholder="••••••••••" /></label></div>
        <div className="lx-admin-actions"><button type="submit" disabled={busy} className="lx-primary-button">{tr('Criar usuário','Create user')}</button></div>
      </form>
    </section>}

    {tab==='permissions' && <section className="lx-document-card lx-admin-card lx-admin-tab-panel">
      <div className="lx-admin-card-head"><div><span className="lx-admin-eyebrow">{tr('PERMISSÕES','PERMISSIONS')}</span><h2>{tr('Acesso por espaço','Space access')}</h2><p>{tr('Consulte permissões e registre acesso por chamado aprovado.','Review permissions and register access by approved ticket.')}</p></div></div>
      <div className="lx-admin-form-grid is-compact"><label className="lx-admin-field">{tr('Espaço','Space')}<select value={spaceId??''} onChange={e=>setSpaceId(Number(e.target.value))}>{spaces.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <div className="lx-admin-inline-note"><small>{tr('Espaço selecionado','Selected space')}</small><strong>{spaces.find(s=>s.id===spaceId)?.name??'-'}</strong></div></div>
      <div className="lx-admin-mini-stats"><div className="lx-admin-mini-stat"><small>{tr('Visualização','View')}</small><strong>{viewing}</strong></div><div className="lx-admin-mini-stat"><small>{tr('Edição','Edit')}</small><strong>{editing}</strong></div></div>
      <div className="lx-admin-table-card"><div className="lx-admin-table-header"><strong>{tr('Permissões registradas','Saved permissions')}</strong></div><div className="lx-admin-table">{members.length===0&&<p className="lx-admin-empty-state">{tr('Nenhum usuário associado.','No assigned users.')}</p>}{members.map(m=><div className="lx-admin-table-row" key={m.user_id}><div className="lx-admin-identity"><strong>{m.email}</strong><small>{tr('Chamado','Ticket')}: {m.ticket}</small></div><span className={'lx-admin-badge '+(m.level==='edit'?'is-edit':'is-view')}>{m.level==='edit'?tr('Edição','Edit'):tr('Visualização','View')}</span></div>)}</div></div>
      <form className="lx-admin-form" onSubmit={grant}><div className="lx-admin-section-head"><h3>{tr('Conceder ou alterar acesso','Grant or update access')}</h3><p>{tr('Aprovação gerencial declarada apenas para testes locais.','Manager approval is self-declared for local tests only.')}</p></div>
        <div className="lx-admin-form-grid"><label>{tr('Usuário','User')}<select value={selectedUser} onChange={e=>setSelectedUser(e.target.value)} required><option value="">{tr('Selecione','Select')}</option>{options.map(u=><option value={u.id} key={u.id}>{u.email}</option>)}</select></label>
        <label>{tr('Nível de acesso','Access level')}<select value={level} onChange={e=>setLevel(e.target.value as 'view'|'edit')}><option value="view">{tr('Visualização','View')}</option><option value="edit">{tr('Edição','Edit')}</option></select></label>
        <label className="lx-admin-form-span">{tr('Número do chamado','Ticket number')}<input value={ticket} onChange={e=>setTicket(e.target.value)} placeholder="TESTE-LOCAL-001" required /></label></div>
        <label className="lx-admin-check"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)} /><span>{tr('Confirmo que a aprovação gerencial foi obtida (simulação local).','I confirm manager approval (local simulation).')}</span></label>
        <div className="lx-admin-actions"><button className="lx-primary-button" disabled={busy||!approved||spaceId===null} type="submit">{tr('Registrar permissão','Save permission')}</button></div>
      </form>
    </section>}

    {tab==='spaces' && <section className="lx-document-card lx-admin-card lx-admin-tab-panel">
      <div className="lx-admin-card-head"><div><span className="lx-admin-eyebrow">{tr('ESPAÇOS','SPACES')}</span><h2>{tr('Gerenciamento de espaços','Space management')}</h2><p>{tr('Criação exclusiva por administradores, mediante número de chamado.','Admin-only space creation with a ticket number.')}</p></div><span className="lx-admin-count">{spaces.length}</span></div>
      <div className="lx-admin-table-card"><div className="lx-admin-table-header"><strong>{tr('Espaços cadastrados','Registered spaces')}</strong></div><div className="lx-admin-table">{spaces.map(s=><div className="lx-admin-table-row" key={s.id}><div className="lx-admin-identity"><strong>{s.name}</strong><small>ID #{s.id}</small></div><span className="lx-admin-badge is-user">{tr('Solicitante','Requester')} #{s.requester_id}</span></div>)}{spaces.length===0&&<p className="lx-admin-empty-state">{tr('Nenhum espaço cadastrado.','No spaces created.')}</p>}</div></div>
      <form className="lx-admin-form" onSubmit={createSpace}><div className="lx-admin-section-head"><h3>{tr('Criar espaço','Create space')}</h3><p>{tr('A criação do espaço não libera acesso automaticamente aos demais usuários.','Creating a space does not automatically give access to other users.')}</p></div>
        <div className="lx-admin-form-grid"><label>{tr('Nome do espaço','Space name')}<input value={newSpaceName} onChange={e=>setNewSpaceName(e.target.value)} required placeholder={tr('Ex.: Documentação de TI','E.g. IT documentation')} /></label>
        <label>{tr('Solicitante','Requester')}<select value={newSpaceRequester} onChange={e=>setNewSpaceRequester(e.target.value)} required><option value="">{tr('Selecione um usuário','Select a user')}</option>{users.map(u=><option key={u.id} value={u.id}>{u.email}</option>)}</select></label>
        <label className="lx-admin-form-span">{tr('Número do chamado','Ticket number')}<input value={newSpaceTicket} onChange={e=>setNewSpaceTicket(e.target.value)} required placeholder="TESTE-LOCAL-002" /></label></div>
        <div className="lx-admin-actions"><button disabled={busy||!users.length} className="lx-primary-button" type="submit">{tr('Criar espaço','Create space')}</button></div>
      </form>
    </section>}

    {tab==='squads' && <section className="lx-document-card lx-admin-card lx-admin-tab-panel">
      <div className="lx-admin-card-head"><div><span className="lx-admin-eyebrow">{tr('SQUADS CORPORATIVAS','CORPORATE SQUADS')}</span><h2>{tr('Squads — somente leitura','Squads — read only')}</h2><p>{tr('Grupos e integrantes são gerenciados no diretório corporativo. Aqui usamos uma réplica fictícia.','Groups and members are managed in the corporate directory. This uses a mock replica.')}</p></div></div>
      <div className="lx-admin-mini-stats"><div className="lx-admin-mini-stat"><small>{tr('Squads sincronizadas','Synced squads')}</small><strong>{squads.length}</strong></div><div className="lx-admin-mini-stat"><small>{tr('Vínculos de membros','Memberships')}</small><strong>{totalSquadMembers}</strong></div></div>
      <div className="lx-admin-toolbar"><button className="lx-secondary-button" type="button" onClick={syncDemo} disabled={busy}>{tr('Sincronizar dados fictícios','Sync mock data')}</button></div>
      <div className="lx-admin-squad-grid">{squads.length===0&&<div className="lx-admin-empty"><strong>{tr('Nenhuma squad sincronizada','No synced squads')}</strong><p>{tr('Clique em Sincronizar dados fictícios.','Click Sync mock data.')}</p></div>}{squads.map(s=><article key={s.external_id} className="lx-admin-squad-card">
        <div className="lx-admin-squad-head"><div><strong>{s.name}</strong><small>{tr('Origem','Source')}: {s.source}</small></div><span className="lx-admin-badge is-user">{s.members.length} {tr('membro(s)','member(s)')}</span></div>
        <div className="lx-admin-squad-meta"><span><small>{tr('ID externo','External ID')}</small><strong>{s.external_id}</strong></span><span><small>{tr('Última sincronização','Last sync')}</small><strong>{s.last_synced}</strong></span></div>
        <div className="lx-admin-member-chips">{s.members.length?s.members.map(member=><span key={member} className="lx-admin-chip">{member}</span>):<span className="lx-admin-chip is-empty">{tr('Sem membros','No members')}</span>}</div>
      </article>)}</div>
      <p className="lx-admin-disclaimer">{tr('A PoC NÃO está conectada ao Microsoft Entra ID. A integração real depende de aprovação da companhia. Uma squad não concede acesso automático a espaços.','The PoC is NOT connected to Microsoft Entra ID. Real integration requires company approval. Squads do not automatically grant access to spaces.')}</p>
    </section>}

    <footer className="lx-admin-footer"><span>{tr('PoC local: login fictício e aprovação manual; uso corporativo somente após integração e validação.','Local PoC: fake login and manual approval; corporate deployment requires integration and verification.')}</span><span>{tr('Administrador:','Administrator:')} {user.email}</span></footer>
  </div>;
}
