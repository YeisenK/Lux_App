/**
 * Modo de cuentas (docs/CUENTAS.md). En la web se fija al compilar con NEXT_PUBLIC_ACCOUNTS:
 * - `off` (por defecto): sin cuentas ni llamadas a la API; la app es exactamente la de siempre (e2e estáticas).
 * - `optional`: la app funciona sin cuenta y ofrece iniciar sesión para sincronizar.
 * - `required`: sin sesión, toda ruta privada lleva a /entrar/.
 * En la app nativa (APK) es `optional` aunque la compilación diga otra cosa (NEXT_PUBLIC_NATIVE_ACCOUNTS=off lo apaga):
 * la app sigue funcionando sin cuenta, local primero, y se puede entrar para sincronizar con el servidor.
 * Se lee en cada llamada (no al importar) para poder probarlo; Next sustituye las variables en la compilación.
 */
export type AccountsMode = 'off' | 'optional' | 'required';

/** Modo según la compilación (lo que se ve en el HTML exportado). */
export function buildAccountsMode(): AccountsMode {
  const v = process.env.NEXT_PUBLIC_ACCOUNTS;
  return v === 'optional' || v === 'required' ? v : 'off';
}

/**
 * ¿Dentro del contenedor nativo (Capacitor)? Síncrono, a partir de lo que inyecta el puente nativo antes de cargar la
 * página (`androidBridge` en Android, el manejador `bridge` de WebKit en iOS, o una plataforma propia de Capacitor).
 */
export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean };
    CapacitorCustomPlatform?: unknown;
    androidBridge?: unknown;
    webkit?: { messageHandlers?: { bridge?: unknown } };
  };
  try {
    return !!(w.androidBridge || w.webkit?.messageHandlers?.bridge || w.CapacitorCustomPlatform || w.Capacitor?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export function accountsMode(): AccountsMode {
  if (isNativeApp()) return process.env.NEXT_PUBLIC_NATIVE_ACCOUNTS === 'off' ? 'off' : 'optional';
  return buildAccountsMode();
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

/**
 * Destino tras entrar: solo rutas internas. Se rechaza todo lo que un navegador pueda interpretar como otro sitio:
 * `//host`, `/\host`, esquemas, caracteres de control (los navegadores ignoran tabuladores y saltos de línea dentro de la
 * URL, así que `/\t/host` equivale a `//host`), barras invertidas en cualquier punto y codificaciones repetidas
 * (`%252F%252F`). Se devuelve la ruta TAL CUAL llegó (sin decodificar), ya validada en su forma decodificada.
 */
export function safeNext(raw: string | null | undefined): string {
  if (!raw || raw.length > 2000) return '/';
  let v = raw;
  // Se decodifica hasta que no cambie (máx. 3 veces): si en cualquier paso aparece algo peligroso, se descarta.
  for (let i = 0; i < 4; i++) {
    if (!v.startsWith('/') || v.startsWith('//')) return '/';
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u001f\u007f-\u009f\\\u2028\u2029\u200b-\u200f\ufeff]/.test(v)) return '/';
    let d: string;
    try { d = decodeURIComponent(v); } catch { return '/'; }
    if (d === v) break;
    v = d;
    if (i === 3) return '/';
  }
  const path = v.split(/[?#]/)[0] ?? v;
  if (isAuthRoute(path)) return '/';
  return raw;
}
