/** Restaurar el scroll al volver a una lista: se guarda por ruta + query en sessionStorage. */
const KEY = 'bc.scroll.v1';
const norm = (p: string) => p.replace(/\/$/, '') || '/';

export const scrollKey = (path: string, search = '') => `${norm(path)}${search}`;

function read(): Record<string, number> {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Record<string, number>; } catch { return {}; }
}

export function saveScroll(key: string, y: number) {
  try {
    const all = read();
    all[key] = Math.round(y);
    sessionStorage.setItem(KEY, JSON.stringify(all));
  } catch { /* sin almacenamiento: no se restaura */ }
}

export const loadScroll = (key: string): number => read()[key] ?? 0;

/**
 * Lleva el scroll a `y`. Si el contenido aún no es lo bastante alto (datos asíncronos), reintenta cuadro a cuadro
 * hasta ~700 ms. Cancela si el usuario toca o rueda. Devuelve la función de cancelación.
 */
export function restoreScroll(y: number): () => void {
  if (y <= 0) return () => undefined;
  let alive = true;
  const t0 = performance.now();
  const stop = () => { alive = false; };
  window.addEventListener('wheel', stop, { once: true, passive: true });
  window.addEventListener('touchstart', stop, { once: true, passive: true });
  const to = (top: number) => window.scrollTo({ top, behavior: 'instant' as ScrollBehavior });
  const step = () => {
    if (!alive) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (max >= y - 1 || performance.now() - t0 > 700) { to(Math.min(y, Math.max(0, max))); return; }
    requestAnimationFrame(step);
  };
  // Primer intento síncrono (sin parpadeo si el contenido ya está montado).
  if (document.documentElement.scrollHeight - window.innerHeight >= y - 1) to(y);
  else requestAnimationFrame(step);
  return () => { alive = false; window.removeEventListener('wheel', stop); window.removeEventListener('touchstart', stop); };
}
