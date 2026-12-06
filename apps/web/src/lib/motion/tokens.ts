/** Lee un token de duración (`--dur-base`…) de `:root` y lo devuelve en ms. */
export function dur(token: 'press' | 'fast' | 'base' | 'slow' | 'sheet', fallback: number): number {
  if (typeof document === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(`--dur-${token}`).trim();
  const n = parseFloat(v);
  if (Number.isNaN(n)) return fallback;
  return v.endsWith('ms') ? n : n * 1000;
}

export const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const EASE_SPRING = 'cubic-bezier(0.32, 1.08, 0.48, 1)';

export const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Contenedor nativo (Capacitor): ahí Android ya trae su gesto atrás. Síncrono: Capacitor expone `window.Capacitor`. */
export function inNative(): boolean {
  const c = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return !!c?.isNativePlatform?.();
}
