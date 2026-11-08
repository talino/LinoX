export type LinoxUser = { id: number; email: string; admin: boolean };
export type LinoxSpace = { id: number; name: string; requester_id: number };
export type LinoxFolder = { id: number; name: string; parent_id: number | null };
export type LinoxPage = { id: number; folder_id: number; title: string; content: string; restricted: boolean };
export type LinoxTree = { space_id: number; folders: LinoxFolder[]; pages: LinoxPage[] };
export type LinoxPermission = { space_id: number; can_view: boolean; can_edit: boolean; can_manage_restrictions: boolean; admin: boolean };

export type LinoxMember = { user_id: number; email: string; level: 'view' | 'edit'; ticket: string; manager_approved: boolean };
export type DirectorySquad = { id: number; external_id: string; name: string; source: 'DEMO' | 'ENTRA'; last_synced: string; members: string[] };
export type LinoxSquad = { id: number; name: string; space_id: number; members: { user_id: number; email: string; ticket: string }[] };

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function request<T>(path: string, token?: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !(init.body instanceof URLSearchParams)) headers.set('Content-Type', 'application/json');
  let response: Response;
  try { response = await fetch(`/api${path}`, { ...init, headers, cache: 'no-store' }); }
  catch { throw new ApiError(0, 'Não foi possível conectar ao backend. Verifique a porta 8000.'); }
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = data && typeof data === 'object' && 'detail' in data ? (data as { detail: unknown }).detail : null;
    throw new ApiError(response.status, typeof detail === 'string' ? detail : `Erro HTTP ${response.status}`);
  }
  return data as T;
}
export const linoxApi = {
  login: async (username: string, password: string) => {
    const params = new URLSearchParams({ username, password, grant_type: 'password' });
    return request<{ access_token: string; token_type: string }>('/auth/login', undefined, { method: 'POST', body: params });
  },
  me: (token: string) => request<LinoxUser>('/auth/me', token),
  spaces: (token: string) => request<LinoxSpace[]>('/spaces', token),
  tree: (token: string, id: number) => request<LinoxTree>(`/spaces/${id}/tree`, token),
  permissions: (token: string, id: number) => request<LinoxPermission>(`/spaces/${id}/permissions`, token),
  page: (token: string, id: number) => request<LinoxPage>(`/pages/${id}`, token),
  createSpace: (token: string, data: { name: string; requester_id: number; ticket: string }) => request<LinoxSpace>('/admin/spaces', token, { method: 'POST', body: JSON.stringify(data) }),
  adminUsers: (token: string) => request<LinoxUser[]>('/admin/users', token),
  createUser: (token: string, data: { email: string; password: string; admin: boolean }) => request<LinoxUser>('/admin/users', token, { method: 'POST', body: JSON.stringify(data) }),
  adminMembers: (token: string, spaceId: number) => request<LinoxMember[]>(`/admin/spaces/${spaceId}/members`, token),
  grantMember: (token: string, spaceId: number, data: { user_id: number; level: 'view' | 'edit'; ticket: string; manager_approved: boolean }) => request<{ok: boolean}>(`/admin/spaces/${spaceId}/members`, token, { method: 'POST', body: JSON.stringify(data) }),
  adminSquads: (token: string, spaceId: number) => request<LinoxSquad[]>(`/admin/spaces/${spaceId}/squads`, token),
  directorySquads: (token: string) => request<DirectorySquad[]>('/admin/identity/squads', token),
  syncDirectoryDemo: (token: string) => request<{ok: boolean; count: number; synced_at: string}>('/admin/identity/sync-demo', token, {method: 'POST'}),
  createFolder: (token: string, id: number, data: { name: string; parent_id: number | null }) => request<LinoxFolder>(`/spaces/${id}/folders`, token, { method: 'POST', body: JSON.stringify(data) }),
  createPage: (token: string, id: number, data: { title: string; content: string; folder_id: number }) => request<LinoxPage>(`/spaces/${id}/pages`, token, { method: 'POST', body: JSON.stringify(data) }),
  updatePage: (token: string, id: number, data: { title: string; content: string }) => request<LinoxPage>(`/pages/${id}`, token, { method: 'PUT', body: JSON.stringify(data) }),
};
