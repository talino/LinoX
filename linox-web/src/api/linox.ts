// O endereco do backend publicado e definido no build do Render via VITE_LINOX_API_URL.
// No localhost, o proxy /api continua funcionando normalmente.
const API_ROOT = (import.meta.env.VITE_LINOX_API_URL || '/api').replace(/\/$/, '');
const apiUrl = (path: string) => `${API_ROOT}${path}`;

export type LinoxCatalogApp = { key: string; name: string; description: string; category: string; icon: string; enabled: boolean; ready: boolean };
export type LinoxCustomTemplate = { id:number;title:string;category:'Reuniões'|'Projetos'|'Tecnologia'|'Operações'|'Pessoas';icon:string;description:string;html:string;published:boolean;updated_at:string;created_by:number;submitted_by:number|null;reviewed_by:number|null;reviewed_at:string|null;review_note:string;approval_status:'draft'|'pending'|'approved'|'rejected';custom:true };
export type LinoxCustomTemplateInput = Pick<LinoxCustomTemplate,'title'|'category'|'icon'|'description'|'html'|'published'>;
export type LinoxCalendarEvent = {id:number;space_id:number;space_name:string;title:string;description:string;starts_at:string;ends_at:string;created_by:number;all_day:boolean};
export type LinoxCalendarInput = {space_id:number;title:string;description:string;starts_at:string;ends_at:string;all_day:boolean;repeat?:'none'|'daily'|'weekly'|'monthly';repeat_until?:string|null};
export type LinoxRecentPage = {page_id:number; title:string; space_id:number; space_name:string; folder_id:number; viewed_at:string};
export type LinoxAuditEvent = {id: number;created_at: string; actor_email: string; action: string; resource: string; result: string};
export type LinoxAuditResponse = {items: LinoxAuditEvent[];total: number;limit: number;offset: number;retention_days: number;cleanup_every_days: number};
export type LinoxAttachment = { id: number; name: string; mime_type: string; size: number; uploaded_at: string; uploaded_by: number };
export type LinoxImportPreview = {filename: string; markdown: string; characters: number};
export type LinoxAISource = { page_id: number; space_id: number; title: string; excerpt: string };
export type LinoxAIResponse = { answer: string; sources: LinoxAISource[]; mode: string; generative_ai: boolean };
export type LinoxSearchItem = { kind: 'space' | 'folder' | 'page'; id: number; space_id: number; space_name: string; title: string; folder_id: number | null; excerpt: string };
export type LinoxUser = { id: number; email: string; admin: boolean };
export type LinoxSpace = { id: number; name: string; requester_id: number };
export type LinoxFolder = { id: number; name: string; parent_id: number | null };
export type LinoxPageVersion = { id:number; page_id:number; version_number:number; title:string; author:string; created_at:string; operation:'created'|'baseline'|'edited'|'restored'; content?:string };
export type LinoxPage = { id: number; folder_id: number; title: string; content: string; restricted: boolean };
export type LinoxTree = { space_id: number; folders: LinoxFolder[]; pages: LinoxPage[] };
export type LinoxTrashItem = { kind: 'space'|'folder'|'page'; id: number; name: string; space_id: number; deleted_at: string; deleted_by: number | null };
export type LinoxPermission = { space_id: number; can_view: boolean; can_edit: boolean; can_manage_restrictions: boolean; admin: boolean };

export type LinoxMember = { user_id: number; email: string; level: 'view' | 'edit'; ticket: string; manager_approved: boolean };
export type DirectorySquad = { id: number; external_id: string; name: string; source: 'DEMO' | 'ENTRA'; last_synced: string; members: string[] };
export type LinoxSquad = { id: number; name: string; space_id: number; members: { user_id: number; email: string; ticket: string }[] };

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, token?: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !(init.body instanceof URLSearchParams) && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  let response: Response;
  try { response = await fetch(apiUrl(path), { ...init, headers, cache: 'no-store', credentials: 'include' }); }
  catch { throw new ApiError(0, 'Não foi possível conectar ao backend. Confira a conexão ou aguarde o servidor gratuito despertar.'); }
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = data && typeof data === 'object' && 'detail' in data ? (data as { detail: unknown }).detail : null;
    throw new ApiError(response.status, typeof detail === 'string' ? detail : `Erro HTTP ${response.status}`);
  }
  return data as T;
}
export const linoxApi = {
  catalogApps: (token:string) => request<LinoxCatalogApp[]>('/apps/catalog', token),
  setCatalogAppEnabled: (token:string,key:string,enabled:boolean) => request<LinoxCatalogApp>(`/admin/apps/catalog/${encodeURIComponent(key)}`,token,{method:'PUT',body:JSON.stringify({enabled})}),
  customTemplates: (token:string) => request<LinoxCustomTemplate[]>('/templates/custom', token),
  createCustomTemplate: (token:string, data:LinoxCustomTemplateInput) => request<LinoxCustomTemplate>('/admin/templates/custom',token,{method:'POST',body:JSON.stringify(data)}),
  updateCustomTemplate: (token:string,id:number,data:LinoxCustomTemplateInput) => request<LinoxCustomTemplate>(`/admin/templates/custom/${id}`,token,{method:'PUT',body:JSON.stringify(data)}),
  submitCustomTemplate: (token:string,id:number) => request<LinoxCustomTemplate>(`/admin/templates/custom/${id}/submit`,token,{method:'POST'}),
  approveCustomTemplate: (token:string,id:number,note='') => request<LinoxCustomTemplate>(`/admin/templates/custom/${id}/approve`,token,{method:'POST',body:JSON.stringify({note})}),
  rejectCustomTemplate: (token:string,id:number,note:string) => request<LinoxCustomTemplate>(`/admin/templates/custom/${id}/reject`,token,{method:'POST',body:JSON.stringify({note})}),
  deleteCustomTemplate: (token:string,id:number) => request<{ok:boolean}>(`/admin/templates/custom/${id}`,token,{method:'DELETE'}),
  calendarList: (token:string,start:string,end:string,spaceId:number|null) => {
    const qs=new URLSearchParams({from_at:start,to_at:end});if(spaceId!==null)qs.set('space_id',String(spaceId));
    return request<LinoxCalendarEvent[]>(`/calendar/events?${qs}`,token);
  },
  calendarCreate: (token:string,data:LinoxCalendarInput) => request<LinoxCalendarEvent>('/calendar/events',token,{method:'POST',body:JSON.stringify(data)}),
  calendarUpdate: (token:string,id:number,data:LinoxCalendarInput) => request<LinoxCalendarEvent>(`/calendar/events/${id}`,token,{method:'PUT',body:JSON.stringify(data)}),
  calendarDelete: (token:string,id:number) => request<{ok:boolean}>(`/calendar/events/${id}`,token,{method:'DELETE'}),
  recentPages: (token: string) => request<LinoxRecentPage[]>('/me/recent-pages', token),
  auditEvents: (token:string, params: URLSearchParams) => request<LinoxAuditResponse>(`/admin/audit/events?${params.toString()}`, token),
  async exportAudit(token:string, params:URLSearchParams) {
    const response=await fetch(apiUrl(`/admin/audit/export?${params.toString()}`), {headers:{Authorization:`Bearer ${token}`},cache:'no-store'});
    if(!response.ok) throw new ApiError(response.status, `Falha na exportação (HTTP ${response.status})`);
    const blob=await response.blob();const url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download='linox_auditoria.xlsx';document.body.appendChild(a);a.click();a.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),30000);
  },
  login: async (username: string, password: string) => {
    const params = new URLSearchParams({ username, password, grant_type: 'password' });
    return request<{ access_token: string; token_type: string }>('/auth/login', undefined, { method: 'POST', body: params });
  },
  restoreSession: () => request<{ access_token: string; token_type: string }>('/auth/session', undefined, {method:'POST'}),
  logoutSession: () => request<{ok:boolean}>('/auth/logout', undefined, {method:'POST'}),
  me: (token: string) => request<LinoxUser>('/auth/me', token),
  spaces: (token: string) => request<LinoxSpace[]>('/spaces', token),
  aiAsk: (token: string, question: string, signal?: AbortSignal) => request<LinoxAIResponse>('/ai/ask', token, {method:'POST',body:JSON.stringify({question}),signal}),
  search: (token: string, query: string) => request<LinoxSearchItem[]>(`/search?q=${encodeURIComponent(query)}`, token),
  tree: (token: string, id: number) => request<LinoxTree>(`/spaces/${id}/tree`, token),
  permissions: (token: string, id: number) => request<LinoxPermission>(`/spaces/${id}/permissions`, token),
  page: (token: string, id: number) => request<LinoxPage>(`/pages/${id}`, token),
  pageVersions: (token:string,id:number) => request<LinoxPageVersion[]>(`/pages/${id}/versions`,token),
  pageVersion: (token:string,id:number,versionId:number) => request<LinoxPageVersion>(`/pages/${id}/versions/${versionId}`,token),
  restorePageVersion: (token:string,id:number,versionId:number) => request<LinoxPage>(`/pages/${id}/versions/${versionId}/restore`,token,{method:'POST'}),
  attachments: (token: string, pageId: number) => request<LinoxAttachment[]>(`/pages/${pageId}/attachments`, token),
  uploadAttachment: (token: string, pageId: number, file: File) => {
    const fd = new FormData(); fd.append('file', file);
    return request<LinoxAttachment>(`/pages/${pageId}/attachments`, token, {method:'POST',body:fd});
  },
  importPreview: (token: string, spaceId: number, file: File) => {
    const fd = new FormData(); fd.append('file', file);
    return request<LinoxImportPreview>(`/spaces/${spaceId}/import-preview`, token, {method:'POST',body:fd});
  },
  async attachmentBlob(token: string, id: number): Promise<Blob> {
    let response: Response;
    try {
      response = await fetch(apiUrl(`/attachments/${id}/download`), {
        headers: { Authorization: `Bearer ${token}` }, cache: 'no-store'
      });
    } catch { throw new ApiError(0, 'Não foi possível conectar ao backend.'); }
    if (!response.ok) throw new ApiError(response.status, `Falha ao carregar anexo (HTTP ${response.status})`);
    return response.blob();
  },
  async downloadAttachment(token: string, id: number, filename: string) {
    const response = await fetch(apiUrl(`/attachments/${id}/download`), {headers:{Authorization:`Bearer ${token}`},cache:'no-store'});
    if (!response.ok) throw new ApiError(response.status, `Falha ao baixar anexo (HTTP ${response.status})`);
    const blob = await response.blob(); const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = filename;
    document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  },
  createSpace: (token: string, data: { name: string; requester_id: number; ticket: string }) => request<LinoxSpace>('/admin/spaces', token, { method: 'POST', body: JSON.stringify(data) }),
  adminUsers: (token: string) => request<LinoxUser[]>('/admin/users', token),
  createUser: (token: string, data: { email: string; password: string; admin: boolean }) => request<LinoxUser>('/admin/users', token, { method: 'POST', body: JSON.stringify(data) }),
  adminMembers: (token: string, spaceId: number) => request<LinoxMember[]>(`/admin/spaces/${spaceId}/members`, token),
  grantMember: (token: string, spaceId: number, data: { user_id: number; level: 'view' | 'edit'; ticket: string; manager_approved: boolean }) => request<{ok: boolean}>(`/admin/spaces/${spaceId}/members`, token, { method: 'POST', body: JSON.stringify(data) }),
  adminSquads: (token: string, spaceId: number) => request<LinoxSquad[]>(`/admin/spaces/${spaceId}/squads`, token),
  directorySquads: (token: string) => request<DirectorySquad[]>('/admin/identity/squads', token),
  syncDirectoryDemo: (token: string) => request<{ok: boolean; count: number; synced_at: string}>('/admin/identity/sync-demo', token, {method: 'POST'}),
  trash: (token: string) => request<LinoxTrashItem[]>('/admin/trash', token),
  deletePage: (token: string, id: number) => request<{ok: boolean}>(`/admin/pages/${id}`, token, {method: 'DELETE'}),
  deleteFolder: (token: string, id: number) => request<{ok: boolean}>(`/admin/folders/${id}`, token, {method: 'DELETE'}),
  deleteSpace: (token: string, id: number) => request<{ok: boolean}>(`/admin/spaces/${id}`, token, {method: 'DELETE'}),
  restoreTrash: (token: string, kind: 'space'|'folder'|'page', id: number) => request<{ok: boolean}>(`/admin/trash/${kind}/${id}/restore`, token, {method: 'POST'}),
  createFolder: (token: string, id: number, data: { name: string; parent_id: number | null }) => request<LinoxFolder>(`/spaces/${id}/folders`, token, { method: 'POST', body: JSON.stringify(data) }),
  createPage: (token: string, id: number, data: { title: string; content: string; folder_id: number }) => request<LinoxPage>(`/spaces/${id}/pages`, token, { method: 'POST', body: JSON.stringify(data) }),
  updatePage: (token: string, id: number, data: { title: string; content: string }) => request<LinoxPage>(`/pages/${id}`, token, { method: 'PUT', body: JSON.stringify(data) }),
};
