import type { Art } from './art';
import { layoutMetrics, type ImageFormat, type ImageStyle } from './shareStyles';

/** Margen de sobremuestreo respecto del área que ocupa el cuadro en la imagen. */
export const HD_FACTOR = 2;
export const HD_MIN_WIDTH = 900;
export const HD_MAX_WIDTH = 2400;
export const HD_TIMEOUT_MS = 8000;

/** «File:Nombre.jpg» de una página de Commons; null si el cuadro no viene de Commons. */
export function commonsTitle(art: Pick<Art, 'sourceUrl'>): string | null {
  const m = /^https:\/\/commons\.wikimedia\.org\/wiki\/(File:.+)$/.exec(art.sourceUrl);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]!).replace(/_/g, ' ');
  } catch {
    return null;
  }
}

/** Área (px de la imagen final) que ocupa el cuadro; null si el estilo no gana nada con alta resolución (fondo difuminado). */
export function artBox(style: ImageStyle, format: ImageFormat, W = 1080): { w: number; h: number } | null {
  const m = layoutMetrics(format);
  if (style === 'estampa') return m.medallion;
  if (style === 'retablo') return { w: W, h: m.retabloArt };
  if (style === 'velado') return null;
  return { w: W - 192, h: m.thumb };
}

/** Ancho de miniatura que pide el recorte `cover` de `box` con sobremuestreo ×2, acotado. `aspect` = ancho/alto del cuadro. */
export function hdWidth(box: { w: number; h: number }, aspect: number): number {
  const need = Math.max(box.w, box.h * (aspect > 0 ? aspect : 1)) * HD_FACTOR;
  return Math.min(HD_MAX_WIDTH, Math.max(HD_MIN_WIDTH, Math.ceil(need / 100) * 100));
}

/** Consulta imageinfo de Commons (CORS abierto con origin=*) que devuelve la URL de la miniatura del ancho pedido. */
export function imageInfoUrl(title: string, width: number): string {
  const p = new URLSearchParams({ action: 'query', format: 'json', origin: '*', prop: 'imageinfo', iiprop: 'url|size', iiurlwidth: String(width), titles: title });
  return `https://commons.wikimedia.org/w/api.php?${p}`;
}

export interface HdInfo {
  url: string;
  width: number;
  height: number;
}

/** Extrae la miniatura de la respuesta; sin sobrepasar el original (Commons ya devuelve el original si es menor). */
export function parseImageInfo(json: unknown): HdInfo | null {
  const pages = (json as { query?: { pages?: Record<string, { imageinfo?: { thumburl?: string; url?: string; thumbwidth?: number; thumbheight?: number; width?: number; height?: number }[] }> } })?.query?.pages;
  const info = pages && Object.values(pages)[0]?.imageinfo?.[0];
  if (!info) return null;
  const url = info.thumburl ?? info.url;
  if (!url || !/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(url)) return null;
  return { url, width: info.thumbwidth ?? info.width ?? 0, height: info.thumbheight ?? info.height ?? 0 };
}

export type HdResult = { ok: true; blob: Blob; width: number } | { ok: false; reason: 'offline' | 'timeout' | 'error' | 'unsupported' };

/** Descarga la miniatura en alta calidad solo en memoria (sin caché HTTP ni de la app). Cae con un motivo si falla o tarda más de `timeoutMs`. */
export async function fetchHdArt(
  art: Pick<Art, 'sourceUrl'>,
  width: number,
  o: { fetchImpl?: typeof fetch; timeoutMs?: number; online?: boolean; signal?: AbortSignal } = {},
): Promise<HdResult> {
  const title = commonsTitle(art);
  if (!title) return { ok: false, reason: 'unsupported' };
  if (o.online === false) return { ok: false, reason: 'offline' };
  const f = o.fetchImpl ?? fetch;
  const ctl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctl.abort(); }, o.timeoutMs ?? HD_TIMEOUT_MS);
  const onAbort = () => ctl.abort();
  o.signal?.addEventListener('abort', onAbort);
  const opts: RequestInit = { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ctl.signal };
  try {
    const r1 = await f(imageInfoUrl(title, width), opts);
    if (!r1.ok) return { ok: false, reason: 'error' };
    const info = parseImageInfo(await r1.json());
    if (!info) return { ok: false, reason: 'error' };
    const r2 = await f(info.url, opts);
    if (!r2.ok) return { ok: false, reason: 'error' };
    const blob = await r2.blob();
    if (!blob.size || !/^image\//.test(blob.type)) return { ok: false, reason: 'error' };
    return { ok: true, blob, width: info.width };
  } catch {
    return { ok: false, reason: timedOut ? 'timeout' : 'error' };
  } finally {
    clearTimeout(timer);
    o.signal?.removeEventListener('abort', onAbort);
  }
}

export const HD_FALLBACK_NOTICE = 'Sin conexión: cuadro en calidad reducida';
