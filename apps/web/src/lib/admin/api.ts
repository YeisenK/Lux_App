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
/** Persona del registro: `null` = el servidor (línea de órdenes o instalador). */
export interface AuditWho { id: number | string; email: string | null }
/** Tal como lo envía la API: `actor`/`target` objetos, `detail` objeto JSON (o texto en registros antiguos). */
export interface AuditEntry {
  id: number | string;
  actor: AuditWho | string | null;
  action: string;
  target: AuditWho | string | null;
  detail: Record<string, unknown> | string | null;
  createdAt: string | number;
}

const ROLE_ES: Record<string, string> = { user: 'usuario', educator: 'educador', admin: 'administrador' };
const ACTION_ES: Record<string, string> = {
  user_role: 'Cambio de rol',
  user_role_cli: 'Cambio de rol (servidor)',
  user_verify: 'Correo verificado',
  user_logout_all: 'Sesiones cerradas',
  request_approve: 'Solicitud aprobada',
  request_reject: 'Solicitud rechazada',
  educator_request: 'Solicitud de educador',
};

export const auditWho = (w: AuditEntry['actor']): string =>
  w === null || w === undefined ? 'Servidor' : typeof w === 'string' ? w : w.email ?? `Cuenta ${w.id}`;
export const auditAction = (a: string): string => ACTION_ES[a] ?? a;
/** Detalle legible: «de usuario a administrador», «3 sesiones», «solicitud n.º 4»… Nunca pinta un objeto crudo. */
export function auditDetail(d: AuditEntry['detail']): string {
  if (d === null || d === undefined) return '';
  if (typeof d !== 'object') return String(d);
  const parts: string[] = [];
  const role = (v: unknown) => ROLE_ES[String(v)] ?? String(v);
  if ('from' in d || 'to' in d) parts.push(`de ${role(d.from)} a ${role(d.to)}`);
  if (typeof d.closed === 'number') parts.push(d.closed === 1 ? '1 sesión' : `${d.closed} sesiones`);
  if (d.requestId !== undefined) parts.push(`solicitud n.º ${String(d.requestId)}`);
  if (typeof d.note === 'string' && d.note) parts.push(`nota: ${d.note}`);
  for (const [k, v] of Object.entries(d)) if (!['from', 'to', 'closed', 'requestId', 'note'].includes(k)) parts.push(`${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`);
  return parts.join(' · ');
}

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
