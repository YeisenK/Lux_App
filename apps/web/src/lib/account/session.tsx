'use client';
/**
 * Estado de sesión (React Query + contexto). Estados: `loading | anon | authed | expired`.
 * - `off`: no se monta nada de red; `useAccount()` devuelve siempre `anon` con `mode: 'off'`.
 * - `optional` / `required`: `me()` al arrancar; un 401 en cualquier llamada con sesión pasa a `expired`
 *   (aviso con acción «Entrar»; los cambios se guardan en local hasta volver); al estar `authed` arranca la sincronización.
 * - Sin conexión al arrancar, si hay una sesión recordada en este dispositivo se sigue como `authed` (modo sin conexión).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { toast } from '@/lib/toast';
import { SyncFirstTimeSheet } from '@/components/account/SyncFirstTimeSheet';
import { api, isApiError, onPasswordChangeRequired, onUnauthorized, type ApiUser } from './api';
import type { AccountsMode } from './config';
import { useAccountsMode } from './useAccountsMode';
import { setGuest, useGuest } from './guest';
import { ACCOUNT_CACHE_KEY, purgeLocal, signOutFlow, startSync, stopSync } from '../sync/controller';
import { withBase } from '@/lib/base';
import { hasEducatorAccess } from './roles';
import { clearEducatorCache } from '../educators/cache';

export type AccountStatus = 'loading' | 'anon' | 'authed' | 'expired';
export interface AccountCtx {
  mode: AccountsMode;
  status: AccountStatus;
  user: ApiUser | null;
  /** La sesión viene de la memoria del dispositivo porque no hay conexión. */
  offline: boolean;
  /** No se pudo preguntar al servidor y no hay sesión recordada. */
  unreachable: boolean;
  login: (email: string, password: string, remember: boolean) => Promise<ApiUser>;
  register: (email: string, password: string, name?: string) => Promise<ApiUser>;
  /** Cierra sesión; si hay cambios sin enviar y no se fuerza, devuelve `{ ok: false, pending }`. */
  logout: (opts?: { force?: boolean }) => Promise<{ ok: true } | { ok: false; pending: number }>;
  /** Tras borrar la cuenta en el servidor. */
  afterDelete: () => Promise<void>;
  setUser: (u: ApiUser) => void;
  refetch: () => void;
}

const OFF: AccountCtx = {
  mode: 'off', status: 'anon', user: null, offline: false, unreachable: false,
  login: () => Promise.reject(new Error('Las cuentas no están activadas.')),
  register: () => Promise.reject(new Error('Las cuentas no están activadas.')),
  logout: () => Promise.resolve({ ok: true }),
  afterDelete: () => Promise.resolve(),
  setUser: () => undefined,
  refetch: () => undefined,
};
const Ctx = createContext<AccountCtx>(OFF);
export const useAccount = (): AccountCtx => useContext(Ctx);

const ME_KEY = ['account', 'me'] as const;
interface MeData { user: ApiUser | null; offline: boolean }

function readCache(): ApiUser | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_CACHE_KEY);
    if (!raw) return null;
    // Solo se confía en la forma esperada y se copian únicamente los campos conocidos (nunca un token ni otra cosa).
    const o = JSON.parse(raw) as Record<string, unknown> | null;
    if (!o || typeof o !== 'object' || (typeof o.id !== 'number' && typeof o.id !== 'string') || typeof o.email !== 'string') return null;
    return {
      id: o.id, email: o.email, name: typeof o.name === 'string' ? o.name : null, verified: o.verified === true,
      createdAt: typeof o.createdAt === 'string' || typeof o.createdAt === 'number' ? o.createdAt : '',
      ...(o.mustChangePassword === true ? { mustChangePassword: true } : {}),
      ...(o.role === 'educator' || o.role === 'admin' ? { role: o.role } : {}),
    };
  } catch {
    return null;
  }
}
const writeCache = (u: ApiUser | null) => {
  try {
    if (u) localStorage.setItem(ACCOUNT_CACHE_KEY, JSON.stringify({ id: u.id, email: u.email, name: u.name, verified: u.verified, createdAt: u.createdAt, ...(u.mustChangePassword ? { mustChangePassword: true } : {}), ...(u.role && u.role !== 'user' ? { role: u.role } : {}) }));
    else localStorage.removeItem(ACCOUNT_CACHE_KEY);
  } catch { /* sin almacenamiento */ }
};

async function fetchMe(): Promise<MeData> {
  try {
    const { user } = await api.me();
    writeCache(user);
    // Sin rol de educador, la caché del catálogo se borra (el contenido es solo para educadores).
    if (!hasEducatorAccess(user)) void clearEducatorCache();
    return { user, offline: false };
  } catch (e) {
    if (isApiError(e) && e.status === 401) {
      writeCache(null);
      void clearEducatorCache();
      return { user: null, offline: false };
    }
    const cached = readCache();
    if (cached && isApiError(e) && (e.offline || e.status >= 500)) return { user: cached, offline: true };
    throw e;
  }
}

function ActiveProvider({ mode, children }: { mode: AccountsMode; children: ReactNode }) {
  const qc = useQueryClient();
  const router = useRouter();
  const path = usePathname() ?? '/';
  const [expired, setExpired] = useState(false);
  const me = useQuery({ queryKey: ME_KEY, queryFn: fetchMe, retry: false, staleTime: Infinity, gcTime: Infinity, refetchOnWindowFocus: false });
  const user = me.data?.user ?? null;
  const status: AccountStatus = me.isPending ? 'loading' : user ? (expired ? 'expired' : 'authed') : 'anon';

  const setMe = useCallback((u: ApiUser | null, offline = false) => {
    writeCache(u);
    qc.setQueryData<MeData>(ME_KEY, { user: u, offline });
  }, [qc]);

  // 401 en cualquier llamada con sesión: caducada.
  useEffect(() => {
    return onUnauthorized(() => {
      const cur = qc.getQueryData<MeData>(ME_KEY);
      if (!cur?.user) return;
      setExpired(true);
      stopSync();
    });
  }, [qc]);
  // Aviso de sesión caducada con su acción.
  const [warned, setWarned] = useState(false);
  useEffect(() => {
    if (status !== 'expired') { setWarned(false); return; }
    if (warned) return;
    setWarned(true);
    toast('Tu sesión ha caducado. Tus cambios se guardan en este dispositivo.', {
      tone: 'error',
      duration: 8000,
      action: { label: 'Entrar', onClick: () => router.push(`/entrar/?next=${encodeURIComponent(path)}`) },
    });
  }, [status, warned, router, path]);

  // El servidor exige cambiar la contraseña (403 password_change_required): se relee la sesión para que la guardia lo muestre.
  useEffect(() => onPasswordChangeRequired(() => void qc.invalidateQueries({ queryKey: ME_KEY })), [qc]);

  // Sincronización mientras haya sesión (no con una contraseña temporal pendiente de cambiar: la API la rechazaría).
  const uid = user ? String(user.id) : null;
  const mustChange = !!user?.mustChangePassword;
  useEffect(() => {
    if (status !== 'authed' || !uid || mustChange) return;
    return startSync(uid);
  }, [status, uid, mustChange]);

  const login = useCallback(async (email: string, password: string, remember: boolean) => {
    const { user: u } = await api.login({ email, password, remember });
    setExpired(false);
    setMe(u);
    return u;
  }, [setMe]);
  const register = useCallback(async (email: string, password: string, name?: string) => {
    const { user: u } = await api.register({ email, password, ...(name ? { name } : {}) });
    setExpired(false);
    setMe(u);
    return u;
  }, [setMe]);
  const logout = useCallback(async (opts?: { force?: boolean }) => {
    const res = await signOutFlow({ logoutRemote: () => api.logout(), force: opts?.force, userId: qc.getQueryData<MeData>(ME_KEY)?.user?.id });
    if (!res.ok) return res;
    await clearEducatorCache();
    setMe(null);
    qc.clear();
    // Al salir deja de ser visitante (si lo fue): vuelve a Entrar y elige de nuevo.
    setGuest(false);
    // Recarga completa: nada de la sesión anterior queda en memoria.
    window.location.assign(withBase('/entrar/'));
    return res;
  }, [qc, setMe]);
  const afterDelete = useCallback(async () => {
    await purgeLocal();
    await clearEducatorCache();
    setMe(null);
    qc.clear();
    setGuest(false);
    window.location.assign(withBase(mode === 'required' ? '/entrar/' : '/'));
  }, [mode, qc, setMe]);

  const value = useMemo<AccountCtx>(() => ({
    mode, status, user, offline: !!me.data?.offline, unreachable: me.isError && !me.data,
    login, register, logout, afterDelete,
    setUser: (u) => setMe(u, false),
    refetch: () => void me.refetch(),
  }), [mode, status, user, me, login, register, logout, afterDelete, setMe]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <SyncFirstTimeSheet />
    </Ctx.Provider>
  );
}

export function AccountProvider({ children }: { children: ReactNode }) {
  // En el APK el modo pasa de `off` (HTML exportado) a `optional` justo después de hidratar.
  const built = useAccountsMode();
  // Visitante en la web con cuentas obligatorias: se comporta como `optional` (ver guest.ts).
  const guest = useGuest();
  const mode: AccountsMode = built === 'required' && guest ? 'optional' : built;
  if (mode === 'off') return <Ctx.Provider value={OFF}>{children}</Ctx.Provider>;
  return <ActiveProvider mode={mode}>{children}</ActiveProvider>;
}
