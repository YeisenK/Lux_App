'use client';
/**
 * Imagen de arte con aparición suave. Por defecto rellena a su contenedor (posicionado y con tamaño propio:
 * el hueco lo reserva quien la usa con `aspect-*`, así que CLS 0); con `aspect` reserva su propio hueco.
 * Mientras carga se ve el fondo (color dominante o miniatura desenfocada, si se pasan) y al terminar la
 * imagen se funde de 0 a 1 de opacidad con un desenfoque inicial que baja a 0 (~400 ms; solo opacity y filter).
 * Las imágenes que ya estaban en caché del navegador, o que ya se pintaron en esta sesión, no animan.
 */
import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { artImgAttrs } from '@/lib/artHd';
import { artFraming } from '@/lib/artFocus';

/** Rutas ya pintadas en esta sesión: al volver a verlas aparecen sin animación. */
const SEEN = new Set<string>();

export interface ArtImageProps {
  src: string;
  alt?: string;
  /** `object-position` (p. ej. `'50% 30%'`); con `poi` y `ratio`, solo respaldo para navegadores sin unidades de contenedor. */
  focus?: string;
  /** Punto de interés (cara principal) en fracciones del WebP: la imagen se coloca para que se vea en cualquier proporción. */
  poi?: [number, number];
  /** Ancho/alto del WebP (necesario con `poi`). */
  ratio?: number;
  /** Color dominante (CSS) del hueco mientras carga. */
  color?: string;
  /** Miniatura pequeña: se pinta desenfocada como fondo hasta que llega la imagen. */
  thumb?: string;
  /** Proporción CSS (`'16/10'`); si se indica, la imagen reserva su propio hueco en vez de rellenar al contenedor. */
  aspect?: string;
  /**
   * Ancho que ocupa la imagen en pantalla (atributo `sizes`). Solo con él, y con la web compilada con `NEXT_PUBLIC_ART_HD=1`,
   * se ofrece también la versión HD (`srcset`); sin él (miniaturas, listas, avatares) se pide siempre la normal.
   */
  sizes?: string;
  /** `lazy` por defecto; `eager` solo para la imagen principal de la pantalla. */
  loading?: 'lazy' | 'eager';
  className?: string;
  imgClassName?: string;
  style?: CSSProperties;
}

export function ArtImage({ src, alt = '', focus, poi, ratio, color, thumb, aspect, sizes, loading = 'lazy', className = '', imgClassName = '', style }: ArtImageProps) {
  const ref = useRef<HTMLImageElement>(null);
  const [state, setState] = useState<'loading' | 'fade' | 'instant'>(() => (SEEN.has(src) ? 'instant' : 'loading'));

  const done = useCallback(
    (instant: boolean) => {
      SEEN.add(src);
      setState((s) => (s === 'loading' ? (instant ? 'instant' : 'fade') : s));
    },
    [src],
  );

  // Imagen ya completa antes de hidratar (caché): se muestra sin animar.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el?.complete && el.naturalWidth > 0) done(true);
  }, [done]);

  const box: CSSProperties = aspect ? { aspectRatio: aspect, width: '100%' } : {};
  const frame = artFraming({ focus, poi, ratio });
  return (
    <span
      className={`${aspect ? 'relative block' : 'absolute inset-0 block'} art-cq overflow-hidden bg-night ${className}`}
      style={{ ...(color ? { backgroundColor: color } : {}), ...box, ...style }}
    >
      {thumb && state === 'loading' && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumb} alt="" aria-hidden className={`absolute inset-0 h-full w-full scale-110 object-cover blur-xl ${frame.className}`} style={frame.style} />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={ref}
        src={src}
        {...artImgAttrs(src, sizes)}
        alt={alt}
        loading={loading}
        decoding="async"
        onLoad={() => done(false)}
        onError={() => done(true)}
        data-art-img={state}
        className={`art-img absolute inset-0 h-full w-full object-cover ${frame.className} ${imgClassName}`}
        style={frame.style}
      />
    </span>
  );
}
