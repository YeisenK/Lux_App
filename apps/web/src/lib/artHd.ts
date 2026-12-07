/**
 * Versiones de alta resolución de los cuadros, solo en la web de escritorio (`NEXT_PUBLIC_ART_HD=1` al compilar).
 * Con la variable, `scripts/copy-art-hd.mjs` copia `public-hd/` a `out/art-hd/` y `out/portraits-hd/`, y las imágenes
 * que declaran `sizes` ofrecen al navegador la normal (ancho real) y la HD (`srcset` con descriptores de ancho); el
 * `src` sigue siendo la normal. Sin la variable (APK, desarrollo) no se genera ningún `srcset`.
 */
import { withBase } from '@/lib/base';
import { ART_HD, PORTRAIT_HD } from '@/lib/artHd.generated';

export function artHdEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ART_HD === '1';
}

const RE = /\/(art|portraits)\/([^/?#]+)\.webp$/;

/** `srcset` (normal + HD) de una ruta de cuadro o retrato, o `null` si no hay HD o la función está desactivada. */
export function artSrcSet(src: string): string | null {
  if (!artHdEnabled()) return null;
  const m = RE.exec(src);
  if (!m) return null;
  const [, kind, name] = m;
  const widths = (kind === 'art' ? ART_HD : PORTRAIT_HD)[name!];
  if (!widths) return null;
  return `${src} ${widths[0]}w, ${withBase(`/${kind}-hd/${name}.webp`)} ${widths[1]}w`;
}

/** Atributos `srcSet`/`sizes` de un `<img>`: vacíos si no hay HD o no se declara `sizes` (las miniaturas no piden HD). */
export function artImgAttrs(src: string, sizes?: string): { srcSet?: string; sizes?: string } {
  if (!sizes) return {};
  const srcSet = artSrcSet(src);
  return srcSet ? { srcSet, sizes } : {};
}
