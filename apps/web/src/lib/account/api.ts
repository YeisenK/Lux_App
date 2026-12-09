/**
 * Cliente de la API de cuentas y sincronización (contrato en docs/PLAN_WEB_MULTIUSUARIO.md, §3).
 * - Misma procedencia que la web: `credentials: 'include'`, cabecera `X-Lux: 1` (CSRF) y JSON.
 * - Errores tipados (`ApiError`) con el `message` en español del servidor; mensajes propios para red caída y tiempo agotado.
 * - En modo `off` NO hace ninguna llamada: lanza antes de tocar la red.
 * - Un 401 en cualquier llamada (salvo credenciales incorrectas) avisa a los suscriptores (`onUnauthorized`).
 * - App nativa (APK): base NEXT_PUBLIC_NATIVE_API_BASE (por defecto https://yeisen.dev/lux/api), sin cookies
 *   (`credentials: 'omit'`), `X-Lux-Client: android` y el token de sesión como `Authorization: Bearer` (nativeAuth.ts).
 */
import { accountsEnabled, isNativeApp } from './config';
import { clearNativeToken, getNativeToken, setNativeToken } from './nativeAuth';
import { withBase } from '@/lib/base';

export interface ApiUser {
  id: number | string;
  email: string;
  name: string | null;
  verified: boolean;
  createdAt: string | number;
  /** Contraseña temporal puesta por un administrador: hay que cambiarla antes de usar la cuenta. */
  mustChangePassword?: boolean;
  /** Rol (docs/PLAN_EDUCADORES.md). Si falta, es 'user'. */
  role?: 'user' | 'educator' | 'admin';
}
export interface ApiSession {
  id: number | string;
  label: string;
  createdAt: string | number;
  lastSeenAt: string | number;
  current: boolean;
}
export interface SyncRecord {
  table: string;
  key: string;
  data: unknown;
  updatedAt: number;
  deleted: boolean;
  rev?: number;
}
export interface SyncChange {
  table: string;
  key: string;
  data: unknown;
  updatedAt: number;
  deleted: boolean;
}
export interface PullResponse { records: SyncRecord[]; rev: number; more: boolean }
export interface PushResponse { rev: number; applied: number; rejected: { table: string; key: string; reason: string }[] }

export type ApiErrorKind = 'network' | 'timeout' | 'http' | 'disabled';
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly kind: ApiErrorKind;
  /** En 422 (`validation_error`): campo con el problema. */
  field?: string;
  /** En 429 (`rate_limited`): segundos de espera. */
  retryAfter?: number;
  constructor(kind: ApiErrorKind, status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.code = code;
  }
  /** Sin conexión o servidor inalcanzable (no es un fallo de la petición). */
  get offline(): boolean { return this.kind === 'network' || this.kind === 'timeout'; }
}
export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;
/** Mensaje en español para mostrar a la persona, sea cual sea el error. */
export const errorMessage = (e: unknown): string => (e instanceof Error && e.message ? e.message : 'Algo salió mal. Inténtalo de nuevo.');

export const MSG_NETWORK = 'No hay conexión con el servidor. Comprueba tu conexión a internet e inténtalo de nuevo.';
export const MSG_TIMEOUT = 'El servidor tarda demasiado en responder. Inténtalo de nuevo en un momento.';
const STATUS_MSG: Record<number, string> = {
  400: 'La petición no es válida.',
  401: 'Tu sesión ha caducado. Vuelve a entrar.',
  403: 'No tienes permiso para hacer esto.',
  404: 'No se encontró lo que buscabas.',
  409: 'Ya existe un registro con esos datos.',
  413: 'Hay demasiados datos para enviar de una vez.',
  422: 'Revisa los datos e inténtalo de nuevo.',
  429: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
};
const msgFor = (status: number) => STATUS_MSG[status] ?? (status >= 500 ? 'El servidor tiene un problema. Inténtalo más tarde.' : 'Algo salió mal. Inténtalo de nuevo.');

export const DEFAULT_NATIVE_API_BASE = 'https://yeisen.dev/lux/api';
export const apiBase = (): string =>
  (isNativeApp() ? process.env.NEXT_PUBLIC_NATIVE_API_BASE || DEFAULT_NATIVE_API_BASE : process.env.NEXT_PUBLIC_API_BASE ?? withBase('/api')).replace(/\/+$/, '');

type Listener = () => void;
const unauthorized = new Set<Listener>();
/** Suscripción a «la sesión ya no es válida» (un 401 en una llamada con sesión). */
export function onUnauthorized(cb: Listener): () => void {
  unauthorized.add(cb);
  return () => void unauthorized.delete(cb);
}
const mustChange = new Set<Listener>();
/** Suscripción a «el servidor exige cambiar la contraseña» (403 `password_change_required`). */
export function onPasswordChangeRequired(cb: Listener): () => void {
  mustChange.add(cb);
  return () => void mustChange.delete(cb);
}

export interface RequestOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
  /** Por defecto un 401 avisa de sesión caducada; ponlo en false donde el 401 significa «credenciales incorrectas» o «sin sesión». */
  notify401?: boolean;
}

export async function request<T = void>(method: string, path: string, body?: unknown, o: RequestOptions = {}): Promise<T> {
  if (!accountsEnabled()) throw new ApiError('disabled', 0, 'disabled', 'Las cuentas no están activadas en esta versión.');
  const ctrl = new AbortController();
  let timedOut = false;
  const native = isNativeApp();
  const token = native ? await getNativeToken() : null;
  const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, o.timeoutMs ?? 20_000);
  o.signal?.addEventListener('abort', () => ctrl.abort(), { once: true });
  const headers: Record<string, string> = { 'X-Lux': '1', Accept: 'application/json', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) };
  if (native) {
    headers['X-Lux-Client'] = 'android';
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  let res: Response;
  try {
    res = await fetch(`${apiBase()}${path}`, {
      method,
      // En la app nativa no hay cookies: la sesión va en el Bearer.
      credentials: native ? 'omit' : 'include',
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
      cache: 'no-store',
    });
  } catch {
    if (timedOut) throw new ApiError('timeout', 0, 'timeout', MSG_TIMEOUT);
    if (o.signal?.aborted) throw new ApiError('network', 0, 'aborted', 'Operación cancelada.');
    throw new ApiError('network', 0, 'network', MSG_NETWORK);
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 204) return undefined as T;
  let json: unknown = null;
  try { json = await res.json(); } catch { /* cuerpo vacío o no JSON */ }
  if (!res.ok) {
    const j = (json && typeof json === 'object' ? json : {}) as { error?: unknown; message?: unknown; field?: unknown; retryAfter?: unknown };
    const code = typeof j.error === 'string' ? j.error : `http_${res.status}`;
    let message = typeof j.message === 'string' && j.message ? j.message : msgFor(res.status);
    const retryAfter = typeof j.retryAfter === 'number' && j.retryAfter > 0 ? j.retryAfter : undefined;
    // 429: se muestra cuánto esperar.
    if (res.status === 429 && retryAfter) message = `${message.replace(/[.\s]+$/, '')}. Espera ${retryAfter < 90 ? `${retryAfter} s` : `${Math.ceil(retryAfter / 60)} min`}.`;
    // Un Bearer rechazado ya no vale para nada (caducado o cerrado en otro dispositivo): se olvida.
    if (res.status === 401 && token && code !== 'invalid_credentials') await clearNativeToken();
    if (res.status === 401 && o.notify401 !== false && code !== 'invalid_credentials') unauthorized.forEach((l) => l());
    if (res.status === 403 && code === 'password_change_required') mustChange.forEach((l) => l());
    const err = new ApiError('http', res.status, code, message);
    if (typeof j.field === 'string') err.field = j.field;
    err.retryAfter = retryAfter;
    throw err;
  }
  return json as T;
}

const NO401 = { notify401: false } as const;

/**
 * Entrar o registrarse. En la app nativa la respuesta trae además `token`: se guarda y NO se devuelve (no debe acabar en
 * la caché de React Query ni en ningún otro sitio). En la web la API nunca lo manda.
 */
async function withSession(p: Promise<{ user: ApiUser; token?: unknown }>): Promise<{ user: ApiUser }> {
  const { user, token } = await p;
  if (isNativeApp()) {
    if (typeof token !== 'string') throw new ApiError('http', 0, 'no_token', 'El servidor no devolvió la sesión. Inténtalo de nuevo.');
    await setNativeToken(token);
  }
  return { user };
}

/** Sin token guardado, la app nativa no tiene sesión: se responde «sin sesión» sin tocar la red (local primero). */
async function nativeAnon(): Promise<boolean> {
  return isNativeApp() && !(await getNativeToken());
}
const noSession = () => new ApiError('http', 401, 'unauthenticated', 'Necesitas iniciar sesión.');

export const api = {
  register: (b: { email: string; password: string; name?: string }) => withSession(request<{ user: ApiUser; token?: unknown }>('POST', '/auth/register', b, NO401)),
  login: (b: { email: string; password: string; remember?: boolean }) => withSession(request<{ user: ApiUser; token?: unknown }>('POST', '/auth/login', b, NO401)),
  logout: async () => {
    try {
      if (!(await nativeAnon())) await request('POST', '/auth/logout', undefined, { timeoutMs: 6000, notify401: false });
    } finally {
      if (isNativeApp()) await clearNativeToken();
    }
  },
  logoutAll: async () => {
    await request('POST', '/auth/logout-all');
    if (isNativeApp()) await clearNativeToken();
  },
  /** Estado de la sesión: un 401 aquí es «sin sesión», no «caducada». */
  me: async () => {
    if (await nativeAnon()) throw noSession();
    return request<{ user: ApiUser }>('GET', '/auth/me', undefined, { ...NO401, timeoutMs: 10_000 });
  },
  /** Cambio de contraseña obligatorio (contraseña temporal): la única escritura que la API deja hacer en ese estado. */
  changeTemporaryPassword: (current: string, password: string) => request('POST', '/auth/change-password', { current, password }),
  verify: (token: string) => request<{ user: ApiUser }>('POST', '/auth/verify', { token }, NO401),
  resendVerification: () => request('POST', '/auth/resend-verification'),
  forgot: (email: string) => request('POST', '/auth/forgot', { email }, NO401),
  reset: (token: string, password: string) => request('POST', '/auth/reset', { token, password }, NO401),
  changePassword: (current: string, password: string) => request('POST', '/account/password', { current, password }),
  sessions: () => request<{ sessions: ApiSession[] }>('GET', '/account/sessions'),
  deleteAccount: async (password: string) => {
    await request('DELETE', '/account', { password });
    if (isNativeApp()) await clearNativeToken();
  },
  syncPull: (since: number, signal?: AbortSignal) => request<PullResponse>('GET', `/sync?since=${since}`, undefined, { timeoutMs: 30_000, signal }),
  syncPush: (changes: SyncChange[], signal?: AbortSignal) => request<PushResponse>('POST', '/sync', { changes }, { timeoutMs: 40_000, signal }),
};
export type SyncApi = Pick<typeof api, 'syncPull' | 'syncPush'>;
