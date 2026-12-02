import { formatReference, type BibleRef } from '@bc/shared';
import type { DailyVerse } from '../daily/select';
import { readerHref } from '../links';
import { isNative } from './platform';

/**
 * Widget Android «Versículo del día». El APK trae los 366 versículos del ciclo temático en BLL
 * (`res/raw/versiculos_dia.json`, generado con `tools/ingest/src/widget.ts`); cuando la app muestra
 * el versículo del ciclo en otra Biblia, se lo pasa al widget con el plugin nativo `LuxWidget`.
 * Mismo recorte que el generador: hasta 3 versículos y 240 caracteres.
 */
export const WIDGET_MAX_CHARS = 240;
const WIDGET_MAX_VERSES = 3;

export interface WidgetVerse {
  date: string;
  ref: string;
  text: string;
  version: string;
  /** Ruta del lector que abre el widget al tocarlo. */
  href: string;
}

export function widgetPayload(date: string, v: DailyVerse): WidgetVerse | null {
  const vs = v.verses.map((x) => ({ ...x, text: x.text.replace(/\s+/g, ' ').trim() })).filter((x) => x.text);
  if (!vs.length) return null;
  const used = [vs[0]!];
  let len = vs[0]!.text.length;
  for (const x of vs.slice(1)) {
    if (used.length >= WIDGET_MAX_VERSES || len + 1 + x.text.length > WIDGET_MAX_CHARS) break;
    used.push(x);
    len += 1 + x.text.length;
  }
  let text = used.map((x) => x.text).join(' ');
  if (text.length > WIDGET_MAX_CHARS) {
    const cut = text.slice(0, WIDGET_MAX_CHARS);
    text = `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:.]+$/, '')}…`;
  }
  const open = (text.match(/“/g) ?? []).length - (text.match(/”/g) ?? []).length;
  if (open > 0) text += '”'.repeat(open);
  // Y un diálogo que empezó en un versículo anterior deja comillas de cierre sueltas: se quitan.
  if (open < 0) for (let k = open; k < 0; k++) text = text.replace(/”(?![\s\S]*”)/, '');
  const first = used[0]!;
  const last = used[used.length - 1]!;
  const ref: BibleRef = { book: v.ref.book, chapter: first.chapter, verseStart: first.verse };
  if (last !== first) {
    ref.verseEnd = last.verse;
    if (last.chapter !== first.chapter) ref.chapterEnd = last.chapter;
  }
  const href = readerHref({ v: v.version.code, b: ref.book, c: ref.chapter, vs: ref.verseStart ?? null, ve: ref.chapterEnd ? null : (ref.verseEnd ?? null) });
  return { date, ref: formatReference(ref, { long: true }), text, version: v.version.code, href };
}

let lastSent = '';

/** Envía el versículo de hoy al widget (solo en Android; en la web no hace nada). */
export async function pushWidgetVerse(date: string, v: DailyVerse | null): Promise<void> {
  if (!v || !(await isNative())) return;
  const p = widgetPayload(date, v);
  if (!p) return;
  const key = JSON.stringify(p);
  if (key === lastSent) return;
  try {
    const { registerPlugin } = await import('@capacitor/core');
    const LuxWidget = registerPlugin<{ setToday(p: WidgetVerse): Promise<void> }>('LuxWidget');
    await LuxWidget.setToday(p);
    lastSent = key;
  } catch {
    // versión nativa sin el plugin (p. ej. iOS): se ignora
  }
}

/** Esquema con que el widget abre la app; la ruta del lector va en `?href=`. */
export const WIDGET_URL_SCHEME = 'io.github.yeisenk.lux:';

/** Ruta interna (`/leer/?…`) de un enlace del widget, o null si no es uno válido. */
export function widgetLinkPath(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== WIDGET_URL_SCHEME) return null;
    const href = u.searchParams.get('href');
    return href && /^\/leer\/\?/.test(href) ? href : null;
  } catch {
    return null;
  }
}
