/**
 * Selección determinista por fecha para «Descubrir»: el mismo día se ve lo mismo y al día siguiente cambia.
 * Sin azar ni red; solo aritmética sobre la fecha ISO (YYYY-MM-DD).
 */

/** Días transcurridos desde 1970-01-01 (UTC) de una fecha ISO; 0 si no es válida. */
export function dayNumber(iso: string): number {
  const t = Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(t) ? Math.floor(t / 86_400_000) : 0;
}

/** Hash entero estable (FNV-1a) de una cadena. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Índice en [0, n) para ese día y esa «sal» (cada sección usa la suya para no repetir el mismo reparto). Avanza de uno en uno cada día. */
export function pickIndex(iso: string, n: number, salt = ''): number {
  if (n <= 0) return -1;
  return (dayNumber(iso) + hash(salt)) % n;
}

/** Elemento del día. */
export function pickOne<T>(list: readonly T[], iso: string, salt = ''): T | undefined {
  const i = pickIndex(iso, list.length, salt);
  return i < 0 ? undefined : list[i];
}

/** `count` elementos consecutivos (sin repetir) a partir del elemento del día; la ventana se desplaza cada día. */
export function pickMany<T>(list: readonly T[], iso: string, count: number, salt = ''): T[] {
  const n = list.length;
  const start = pickIndex(iso, n, salt);
  if (start < 0) return [];
  const out: T[] = [];
  for (let k = 0; k < Math.min(count, n); k++) out.push(list[(start + k) % n]!);
  return out;
}
