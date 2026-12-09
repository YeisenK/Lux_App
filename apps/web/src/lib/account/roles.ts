/** Roles de cuenta (docs/PLAN_EDUCADORES.md). Si la API no manda `role`, es 'user'. */
import type { ApiUser } from './api';

export type Role = 'user' | 'educator' | 'admin';

export const roleOf = (u: Pick<ApiUser, 'role'> | null | undefined): Role =>
  u?.role === 'educator' || u?.role === 'admin' ? u.role : 'user';
export const hasEducatorAccess = (u: Pick<ApiUser, 'role'> | null | undefined): boolean => roleOf(u) !== 'user';
export const isAdmin = (u: Pick<ApiUser, 'role'> | null | undefined): boolean => roleOf(u) === 'admin';
