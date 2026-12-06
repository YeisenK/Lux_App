/**
 * Degradado de lectura para texto sobre arte: varias paradas, más denso abajo, para que el título se lea
 * sobre cualquier cuadro (también sobre zonas claras) sin tapar la parte alta de la imagen.
 * Va dentro de un contenedor posicionado, entre la imagen y el texto.
 */
export const SCRIM_BACKGROUND =
  'linear-gradient(to top, rgb(0 0 0 / 0.88) 0%, rgb(0 0 0 / 0.74) 22%, rgb(0 0 0 / 0.5) 45%, rgb(0 0 0 / 0.22) 68%, rgb(0 0 0 / 0.06) 88%, rgb(0 0 0 / 0) 100%)';

export function ArtScrim({ height = '80%', className = '' }: { height?: string; className?: string }) {
  return <span className={`pointer-events-none absolute inset-x-0 bottom-0 ${className}`} style={{ height, background: SCRIM_BACKGROUND }} aria-hidden />;
}

/** Sombra de texto muy sutil para títulos sobre arte (refuerza el borde de las letras sin verse como sombra). */
export const ART_TEXT_SHADOW = '[text-shadow:0_1px_2px_rgb(0_0_0/0.4),0_0_14px_rgb(0_0_0/0.25)]';
