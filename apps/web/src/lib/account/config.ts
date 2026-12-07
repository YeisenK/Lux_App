/**
 * Modo de cuentas (docs/CUENTAS.md). Se fija al compilar con NEXT_PUBLIC_ACCOUNTS:
 * - `off` (por defecto): sin cuentas ni llamadas a la API; la app es exactamente la de siempre (APK, e2e estáticas).
 * - `optional`: la app funciona sin cuenta y ofrece iniciar sesión para sincronizar.
 * - `required`: sin sesión, toda ruta privada lleva a /entrar/.
 * Se lee en cada llamada (no al importar) para poder probarlo; Next sustituye la variable en la compilación.
 */
export type AccountsMode = 'off' | 'optional' | 'required';

export function accountsMode(): AccountsMode {
  const v = process.env.NEXT_PUBLIC_ACCOUNTS;
  return v === 'optional' || v === 'required' ? v : 'off';
}
export const accountsEnabled = (): boolean => accountsMode() !== 'off';

/** Rutas de las pantallas de cuenta. */
export const ACCOUNT_ROUTES = {
  entrar: '/entrar/',
  registro: '/registro/',
  recuperar: '/recuperar/',
  restablecer: '/restablecer/',
  verificar: '/verificar/',
  cuenta: '/cuenta/',
} as const;

/** Rutas que se pueden ver sin sesión en modo `required`. */
export const PUBLIC_ROUTES = ['/entrar', '/registro', '/recuperar', '/restablecer', '/verificar', '/fuentes'] as const;
/** Pantallas de acceso (se muestran sin la barra de la app cuando no hay sesión). */
export const AUTH_ROUTES = ['/entrar', '/registro', '/recuperar', '/restablecer', '/verificar'] as const;

const norm = (p: string) => p.replace(/\/+$/, '') || '/';
export const isPublicRoute = (path: string): boolean => PUBLIC_ROUTES.some((r) => norm(path) === r || norm(path).startsWith(r + '/'));
export const isAuthRoute = (path: string): boolean => AUTH_ROUTES.some((r) => norm(path) === r);

/** Destino tras entrar: solo rutas internas (nada de `//otro-sitio` ni esquemas). */
export function safeNext(raw: string | null | undefined): string {
  if (!raw) return '/';
  let v = raw;
  try { v = decodeURIComponent(raw); } catch { /* se usa tal cual */ }
  if (!v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\')) return '/';
  return isAuthRoute(v.split(/[?#]/)[0] ?? v) ? '/' : v;
}
