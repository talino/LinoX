export type LinoxRecentPage = {page_id:number; title:string; space_id:number; space_name:string; folder_id:number; viewed_at:string};
export type LinoxAuditEvent = {id: number;created_at: string; actor_email: string; action: string; resource: string; result: string};
export type LinoxAuditResponse = {items: LinoxAuditEvent[];total: number;limit: number;offset: number;retention_days: number;cleanup_every_days: number};
export type LinoxAttachment = { id: number; name: string; mime_type: string; size: number; uploaded_at: string; uploaded_by: number };
export type LinoxImportPreview = {filename: string; markdown: string; characters: number};
export type LinoxSearchItem = { kind: 'space' | 'folder' | 'page'; id: number; space_id: number; space_name: string; title: string; folder_id: number | null; excerpt: string };
export type LinoxUser = { id: number; email: string; admin: boolean };
export type LinoxSpace = { id: number; name: string; requester_id: number };
export type LinoxFolder = { id: number; name: string; parent_id: number | null };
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
  try { response = await fetch(`/api${path}`, { ...init, headers, cache: 'no-store', credentials: 'same-origin' }); }
  catch { throw new ApiError(0, 'Não foi possível conectar ao backend. Verifique a porta 8000.'); }
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = data && typeof data === 'object' && 'detail' in data ? (data as { detail: unknown }).detail : null;
    throw new ApiError(response.status, typeof detail === 'string' ? detail : `Erro HTTP ${response.status}`);
  }
  return data as T;
}
export const linoxApi = {
  recentPages: (token: string) => request<LinoxRecentPage[]>('/me/recent-pages', token),
  auditEvents: (token:string, params: URLSearchParams) => request<LinoxAuditResponse>(`/admin/audit/events?${params.toString()}`, token),
  async exportAudit(token:string, params:URLSearchParams) {
    const response=await fetch(`/api/admin/audit/export?${params.toString()}`, {headers:{Authorization:`Bearer ${token}`},cache:'no-store'});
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
  search: (token: string, query: string) => request<LinoxSearchItem[]>(`/search?q=${encodeURIComponent(query)}`, token),
  tree: (token: string, id: number) => request<LinoxTree>(`/spaces/${id}/tree`, token),
  permissions: (token: string, id: number) => request<LinoxPermission>(`/spaces/${id}/permissions`, token),
  page: (token: string, id: number) => request<LinoxPage>(`/pages/${id}`, token),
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
      response = await fetch(`/api/attachments/${id}/download`, {
        headers: { Authorization: `Bearer ${token}` }, cache: 'no-store'
      });
    } catch { throw new ApiError(0, 'Não foi possível conectar ao backend.'); }
    if (!response.ok) throw new ApiError(response.status, `Falha ao carregar anexo (HTTP ${response.status})`);
    return response.blob();
  },
  async downloadAttachment(token: string, id: number, filename: string) {
    const response = await fetch(`/api/attachments/${id}/download`, {headers:{Authorization:`Bearer ${token}`},cache:'no-store'});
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
