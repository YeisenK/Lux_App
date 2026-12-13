/**
 * Profundidad de las rutas y dirección de la transición entre pantallas (docs/DISENO.md, «Transición entre pantallas»).
 * 0 = raíz de una pestaña de la barra inferior; 1 = lista o pantalla secundaria; 2 = detalle (oración, novena, santo…).
 */
const norm = (p: string) => p.replace(/\/$/, '') || '/';

const ROOTS = new Set(['/', '/orar', '/leer', '/descubrir', '/mas']);
const DETAILS = new Set([
  '/oracion', '/novena', '/santo', '/documento', '/documento-iglesia', '/libro', '/rutina', '/rosario/historial',
  '/misa/librito', '/oraciones/santos', '/en-memoria/entender', '/en-memoria/rezar', '/examen', '/confesion', '/via-crucis', '/via-lucis', '/adoracion', '/rezar',
]);

export function routeDepth(path: string): 0 | 1 | 2 {
  const p = norm(path);
  if (ROOTS.has(p)) return 0;
  return DETAILS.has(p) ? 2 : 1;
}

export type NavKind = 'forward' | 'back' | 'fade';

/**
 * Dirección de la transición. `popped` = la navegación vino del historial (popstate: atrás del navegador o gesto).
 * Cambio de pestaña (otro destino y la nueva es una raíz) = fundido cruzado.
 */
export function navKind(prev: string, next: string, opts: { popped: boolean; tabChange: boolean }): NavKind {
  const a = routeDepth(prev);
  const b = routeDepth(next);
  if (opts.tabChange && b === 0) return 'fade';
  if (opts.popped) return b > a ? 'forward' : 'back';
  if (b > a) return 'forward';
  if (b < a) return 'back';
  return 'fade';
}

/** Listas a las que se vuelve con el scroll en el punto donde se dejó. */
const RESTORE = new Set([
  '/galeria', '/novenas', '/descubrir', '/buscar', '/oraciones', '/rutinas', '/guardados', '/marcadores', '/favoritos',
  '/santos/explorar', '/historia', '/padres', '/santuarios', '/formacion', '/orar', '/calendario', '/documentos', '/biblioteca',
]);
export const restoresScroll = (path: string) => RESTORE.has(norm(path));
