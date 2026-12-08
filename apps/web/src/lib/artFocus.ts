/**
 * Encuadre de los cuadros por punto de interés (cara principal).
 *
 * Cada obra puede traer `poi` (punto de interés en fracciones 0..1 del WebP servido) y `ratio` (ancho/alto del WebP;
 * la HD tiene el mismo recorte). Con ellos la imagen se coloca para que ese punto quede a `--art-ay` (por defecto 40 %)
 * de la altura visible y centrado en horizontal, sin salirse nunca del cuadro: lo mismo vale para una tarjeta 4:5, una
 * 16:9, una 5:2 o una cabecera a sangre de 5:1. Sin `poi` se usa el `focus` de siempre (object-position en %).
 *
 * En CSS (globals.css, `.art-poi` dentro de un contenedor `.art-cq` con `container-type: size`) se calcula con unidades
 * de contenedor; `artObjectPosition` hace la misma cuenta en JS para lienzos (imagen para compartir).
 */
import type { CSSProperties } from 'react';

export interface ArtFraming {
  focus?: string;
  poi?: [number, number];
  ratio?: number;
}

/** Altura (fracción del área visible) a la que se coloca el punto de interés por defecto. */
export const POI_ANCHOR = 0.4;

/** Clase y variables CSS para un `<img>` con object-fit: cover dentro de un contenedor `.art-cq`. */
export function artFraming(art: ArtFraming | null | undefined): { className: string; style: CSSProperties } {
  if (art?.poi && art.ratio) {
    return {
      className: 'art-poi',
      style: { '--art-px': art.poi[0], '--art-py': art.poi[1], '--art-r': art.ratio, '--art-op': art.focus ?? 'center' } as CSSProperties,
    };
  }
  return { className: '', style: { objectPosition: art?.focus ?? 'center' } };
}

/**
 * Fracciones `{x, y}` equivalentes a object-position (0 = borde izquierdo/superior, 1 = derecho/inferior) para cubrir una
 * caja `boxW×boxH` con una imagen `imgW×imgH`. Con `poi`, coloca el punto de interés a `anchor` de la altura; sin él, el `focus`.
 */
export function artObjectPosition(art: ArtFraming | null | undefined, imgW: number, imgH: number, boxW: number, boxH: number, anchor = POI_ANCHOR): { x: number; y: number } {
  const legacy = parse(art?.focus);
  if (!art?.poi) return legacy;
  const s = Math.max(boxW / imgW, boxH / imgH);
  const dw = imgW * s, dh = imgH * s;
  const fit = (slack: number, want: number, fallback: number) => (slack > 0.5 ? Math.min(1, Math.max(0, want / slack)) : fallback);
  // Desplazamiento deseado (px desde el borde) = punto de interés − ancla; en fracción del sobrante.
  return {
    x: fit(dw - boxW, art.poi[0] * dw - boxW / 2, legacy.x),
    y: fit(dh - boxH, art.poi[1] * dh - boxH * anchor, legacy.y),
  };
}

function parse(focus?: string): { x: number; y: number } {
  const m = /(-?\d+(?:\.\d+)?)%\s+(-?\d+(?:\.\d+)?)%/.exec(focus ?? '');
  return m ? { x: Number(m[1]) / 100, y: Number(m[2]) / 100 } : { x: 0.5, y: 0.5 };
}
