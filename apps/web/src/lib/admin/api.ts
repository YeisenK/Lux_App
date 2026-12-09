/** Cliente del panel de administración (contrato en docs/PLAN_EDUCADORES.md, E1). Nunca pide ni muestra datos sincronizados. */
import { request } from '../account/api';

export interface AdminStats {
  users: number; verified: number; educators: number; admins: number; pendingRequests: number; active30d: number;
  signupsByWeek: { week: string; count: number }[];
}
export type AdminRole = 'user' | 'educator' | 'admin';
export interface AdminUserRow {
  id: number | string; email: string; name: string | null; role: AdminRole; verified: boolean;
  createdAt: string | number; lastSeenAt: string | number | null; sessions: number;
}
export interface AdminUsersPage { total: number; page: number; pageSize: number; users: AdminUserRow[] }
export interface AdminSession { id: number | string; label: string; userAgent: string | null; ip: string | null; lastSeenAt: string | number; createdAt: string | number }
export interface AdminRequest {
  id: number | string;
  user: { id: number | string; email: string; name: string | null };
  institution: string; level: string; reason: string;
  status: 'pending' | 'approved' | 'rejected'; createdAt: string | number;
}
export interface AdminUserDetail { user: AdminUserRow; sessions: AdminSession[]; requests: AdminRequest[] }
export interface AuditEntry { id: number | string; actor: string; action: string; target: string | null; detail: string | null; createdAt: string | number }

export interface UsersQuery { q?: string; role?: AdminRole | ''; verified?: 'yes' | 'no' | ''; page?: number }

function qs(o: Record<string, string | number | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
}

export const adminApi = {
  stats: () => request<AdminStats>('GET', '/admin/stats'),
  users: (q: UsersQuery) => request<AdminUsersPage>('GET', `/admin/users${qs({ q: q.q, role: q.role, verified: q.verified === 'yes' ? '1' : q.verified === 'no' ? '0' : undefined, page: q.page })}`),
  user: (id: number | string) => request<AdminUserDetail>('GET', `/admin/user${qs({ id: String(id) })}`),
  setRole: (id: number | string, role: 'user' | 'educator', password: string) => request('POST', '/admin/user/role', { id, role, password }),
  verify: (id: number | string, password: string) => request('POST', '/admin/user/verify', { id, password }),
  logoutAll: (id: number | string, password: string) => request('POST', '/admin/user/logout-all', { id, password }),
  requests: (status = 'pending') => request<{ requests: AdminRequest[] }>('GET', `/admin/requests${qs({ status })}`),
  decide: (id: number | string, approve: boolean, note: string, password: string) =>
    request('POST', '/admin/request/decide', { id, approve, ...(note ? { note } : {}), password }),
  audit: (page = 1) => request<{ entries: AuditEntry[] }>('GET', `/admin/audit${qs({ page })}`),
};
