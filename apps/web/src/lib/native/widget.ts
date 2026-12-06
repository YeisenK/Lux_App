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

/** Rutas que pueden abrir los widgets: lector, santo, Hoy, Rosario y calendario. */
const WIDGET_PATH = /^\/(?:leer\/\?|santo\/\?id=|hoy\/?$|rosario\/?$|calendario\/?$)/;

/** Ruta interna (`/leer/?…`, `/santo/?id=…`, `/hoy/`, `/rosario/`) de un enlace del widget, o null si no es uno válido. */
export function widgetLinkPath(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== WIDGET_URL_SCHEME) return null;
    const href = u.searchParams.get('href');
    return href && WIDGET_PATH.test(href) ? href : null;
  } catch {
    return null;
  }
}

/** Estilos de los widgets (mismos ids que WidgetStyle.java; valen para los cuatro widgets). */
export const WIDGET_STYLES = [
  { id: 'negro', label: 'Negro', detail: 'Acento plata', bg: '#000000', fg: '#ececee', accent: '#d6d6da' },
  { id: 'noche', label: 'Azul noche', detail: 'Acento dorado', bg: '#0b0b12', fg: '#f3eee4', accent: '#e2b866' },
  { id: 'grafito', label: 'Grafito', detail: 'Acento bronce', bg: '#181716', fg: '#ede8e0', accent: '#c8aa78' },
  { id: 'claro', label: 'Claro', detail: 'Fondo blanco', bg: '#fbfaff', fg: '#1c1b22', accent: '#8a6420' },
  { id: 'pergamino', label: 'Pergamino', detail: 'Tono sepia', bg: '#f2e6cc', fg: '#3b2f1e', accent: '#8a5a1e' },
  { id: 'translucido', label: 'Translúcido', detail: 'Deja ver el fondo de pantalla', bg: 'rgba(0,0,0,.5)', fg: '#ffffff', accent: '#e2b866' },
  { id: 'dinamico', label: 'Dinámico', detail: 'Colores de tu fondo de pantalla (Android 12+)', bg: 'linear-gradient(135deg,#e9ddff,#d0bcff)', fg: '#1d1a24', accent: '#6750a4' },
] as const;
export type WidgetStyleId = (typeof WIDGET_STYLES)[number]['id'];

/** ¿Android nativo? (el widget solo existe allí) */
export async function isAndroidApp(): Promise<boolean> {
  try {
    const { Capacitor } = await import('@capacitor/core');
    return Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

/** Aplica el estilo a todos los widgets colocados. Devuelve cuántos hay (null si no se pudo). */
export async function setWidgetStyle(style: WidgetStyleId): Promise<number | null> {
  if (!(await isAndroidApp())) return null;
  try {
    const { registerPlugin } = await import('@capacitor/core');
    const LuxWidget = registerPlugin<{ setStyle(p: { style: string }): Promise<{ widgets: number }> }>('LuxWidget');
    return (await LuxWidget.setStyle({ style })).widgets;
  } catch {
    return null;
  }
}
