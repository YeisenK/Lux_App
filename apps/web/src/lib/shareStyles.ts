import type { LiturgicalColor } from '@bc/shared';

export type ImageFormat = 'square' | 'portrait' | 'story';
export type ImageStyle = 'misal' | 'estampa' | 'monastico' | 'retablo' | 'velado' | 'nocturno';

/** `required`: el estilo es un cuadro; `optional`: el usuario puede añadir uno; `none`: sin cuadro. */
export type ArtUse = 'required' | 'optional';

export const STYLES: { id: ImageStyle; label: string; art: ArtUse; hint: string }[] = [
  { id: 'misal', label: 'Misal', art: 'optional', hint: 'Crema, capitular y rúbrica roja' },
  { id: 'estampa', label: 'Estampa', art: 'required', hint: 'Estampita con marco dorado y medallón' },
  { id: 'monastico', label: 'Monástico', art: 'optional', hint: 'Blanco o negro, texto grande y ligero' },
  { id: 'retablo', label: 'Retablo', art: 'required', hint: 'Cuadro arriba con fundido y oro' },
  { id: 'velado', label: 'Cuadro velado', art: 'required', hint: 'Cuadro difuminado a pantalla completa' },
  { id: 'nocturno', label: 'Nocturno', art: 'optional', hint: 'Negro con el color litúrgico del día' },
];

export interface ImageState {
  format: ImageFormat;
  style: ImageStyle;
  /** Variante negra del estilo Monástico */
  dark: boolean;
  /** Añadir cuadro en los estilos donde es opcional */
  useArt: boolean;
  /** `src` del cuadro elegido a mano (null = el sugerido) */
  artSrc: string | null;
  /** Desplazamiento de «Cambiar cuadro» sobre el sugerido */
  artOffset: number;
}

export const DEFAULT_IMAGE_STATE: ImageState = { format: 'story', style: 'misal', dark: false, useArt: false, artSrc: null, artOffset: 0 };

/** Lo que se recuerda entre sesiones. */
export const persistedImageState = (s: ImageState) => ({ format: s.format, style: s.style, dark: s.dark, useArt: s.useArt });

const FORMAT_IDS: ImageFormat[] = ['square', 'portrait', 'story'];
const STYLE_IDS = STYLES.map((s) => s.id);

/** Reconstruye el estado guardado; admite los valores antiguos (`theme`: claro/oscuro/cuadro). */
export function restoreImageState(raw: unknown): ImageState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: ImageState = { ...DEFAULT_IMAGE_STATE };
  if (FORMAT_IDS.includes(r.format as ImageFormat)) out.format = r.format as ImageFormat;
  if (STYLE_IDS.includes(r.style as ImageStyle)) {
    out.style = r.style as ImageStyle;
    out.dark = r.dark === true;
    out.useArt = r.useArt === true;
  } else if (r.theme === 'light' || r.theme === 'dark') {
    out.style = 'monastico';
    out.dark = r.theme === 'dark';
  } else if (r.theme === 'art') out.style = 'velado';
  return out;
}

export const styleNeedsArt = (style: ImageStyle) => STYLES.find((s) => s.id === style)?.art === 'required';
export const styleAllowsArt = (style: ImageStyle) => STYLES.find((s) => s.id === style)?.art === 'optional';
/** ¿Hay que dibujar un cuadro con este estado? */
export const wantsArt = (s: Pick<ImageState, 'style' | 'useArt'>) => styleNeedsArt(s.style) || (styleAllowsArt(s.style) && s.useArt);

/** Color litúrgico del día → color del filete de «Nocturno». */
export const LITURGICAL_RULE: Record<LiturgicalColor, string> = {
  violet: '#7b5ea7',
  green: '#3f7d4e',
  red: '#b23a3a',
  white: '#d8c48a',
  rose: '#d98aa5',
};
export const liturgicalRuleColor = (c?: LiturgicalColor | null) => LITURGICAL_RULE[c ?? 'violet'] ?? LITURGICAL_RULE.violet;

/** Factor vertical respecto de Historia (los diseños están a 360×640 = 1080×1920 / 3). */
export const VERTICAL: Record<ImageFormat, number> = { story: 1, portrait: 0.72, square: 0.46 };

/** Medidas (px a 1080 de ancho) que dependen del formato. */
export function layoutMetrics(format: ImageFormat) {
  const v = VERTICAL[format];
  return {
    v,
    /** Altura del cuadro de «Retablo» (~47 % en Historia) */
    retabloArt: Math.round({ story: 900, portrait: 600, square: 440 }[format]),
    /** Medallón ovalado de «Estampa» */
    medallion: { w: { story: 396, portrait: 330, square: 250 }[format], h: { story: 510, portrait: 425, square: 322 }[format] },
    /** Cuadro opcional en estilos claros/oscuros */
    thumb: { story: 420, portrait: 300, square: 210 }[format],
  };
}

/** «Pr 3,5» → versículo inicial; sirve para el superíndice de «Nocturno». */
export function firstVerseNumber(body: string): number | null {
  const m = /^[«“"]?\s*([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/.exec(body);
  return m ? Number([...m[1]!].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('')) : null;
}

/** Quita las comillas envolventes (los estilos sin comillas en el diseño). */
export const stripQuotes = (s: string) => s.replace(/^[«“"]\s*/, '').replace(/\s*[»”"]$/, '');

export function creditLine(art: { title: string; artist: string; year?: string | undefined; license?: string | undefined }): string {
  // Dominio público/CC0 no exigen atribución; las licencias CC BY(-SA) sí: se añade al crédito.
  const lic = art.license && /^CC BY/i.test(art.license) ? art.license : undefined;
  return [art.title, art.artist, art.year, lic].filter(Boolean).join(', ');
}

/** Foco `object-position` «x% y%» → fracciones 0..1. */
export function parseFocus(focus?: string): { x: number; y: number } {
  const m = /(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%/.exec(focus ?? '');
  return m ? { x: Number(m[1]) / 100, y: Number(m[2]) / 100 } : { x: 0.5, y: 0.5 };
}

/** Rectángulo de origen (en px de la imagen) para cubrir `dw×dh` con enfoque `focus`. */
export function coverRect(iw: number, ih: number, dw: number, dh: number, focus = { x: 0.5, y: 0.5 }) {
  const s = Math.max(dw / iw, dh / ih);
  const sw = dw / s, sh = dh / s;
  return { sx: (iw - sw) * Math.min(1, Math.max(0, focus.x)), sy: (ih - sh) * Math.min(1, Math.max(0, focus.y)), sw, sh };
}
