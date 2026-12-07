/**
 * Prefijo de la app cuando se publica en una subcarpeta (p. ej. `yeisen.dev/lux` → `NEXT_PUBLIC_BASE_PATH=/lux`).
 * Next añade el prefijo solo a `<Link>` y al router; las rutas a archivos de `public/` (cuadros, paquetes, PDF, iconos),
 * la API y las redirecciones con `window.location` pasan por `withBase`. Vacío en el APK y en el desarrollo normal.
 */
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/+$/, '');

/** Antepone el prefijo a una ruta absoluta del sitio (`/art/x.webp`); deja igual URLs completas, `blob:` y `//`. */
export function withBase(path: string): string {
  if (!BASE_PATH || !path.startsWith('/') || path.startsWith('//') || path === BASE_PATH || path.startsWith(BASE_PATH + '/')) return path;
  return BASE_PATH + path;
}

/** Quita el prefijo de una ruta de `window.location` (para guardarla como destino interno). */
export function stripBase(path: string): string {
  if (!BASE_PATH) return path;
  if (path === BASE_PATH) return '/';
  return path.startsWith(BASE_PATH + '/') ? path.slice(BASE_PATH.length) : path;
}
