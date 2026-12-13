/**
 * Datos del widget Android «Versículo del día»: un versículo corto por fecha civil (MM-DD, 366),
 * sacado de las citas del ciclo temático y del texto de la Biblia incluida en la app (BLL).
 *
 * El widget los lleva dentro del APK (`res/raw/versiculos_dia.json`), así funciona aunque la app
 * no se haya abierto nunca. Cuando la app se abre, sustituye el del día por el que muestra «Hoy»
 * (Evangelio o ciclo, en la versión preferida) mediante el plugin nativo `LuxWidget`.
 *
 * Uso: pnpm --filter @bc/ingest exec tsx src/widget.ts   (determinista; el resultado se versiona)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { formatReference, parseReference, type BibleRef } from '@bc/shared';
import { DAILY_ID } from './daily';
import { PACKS_DIR, PKG_ROOT } from './paths';

export const WIDGET_OUT = join(PKG_ROOT, '..', '..', 'apps', 'mobile', 'android', 'app', 'src', 'main', 'res', 'raw', 'versiculos_dia.json');
const BIBLE = 'BLL';

/** Máximo de caracteres del texto del widget: cabe en un widget 4×2 con letra legible. */
export const MAX_CHARS = 240;
const MAX_VERSES = 3;

type Chapters = Record<string, [number, string][]>;

export interface WidgetVerse { ref: string; text: string; href: string }

/** Ruta del lector de la app para lo mostrado (mismo formato que `readerHref` de apps/web/src/lib/links.ts). */
export function readerPath(version: string, r: BibleRef): string {
  const q = new URLSearchParams({ v: version, b: r.book, c: String(r.chapter) });
  if (r.verseStart) q.set('vs', String(r.verseStart));
  if (r.verseStart && r.verseEnd && !r.chapterEnd && r.verseEnd > r.verseStart) q.set('ve', String(r.verseEnd));
  return `/leer/?${q.toString()}`;
}

const readGz = (p: string) => JSON.parse(gunzipSync(readFileSync(p)).toString('utf8'));

/** Versículos de la cita en orden (respeta rangos que cruzan capítulo). */
export function passage(books: Record<string, Chapters>, r: BibleRef): { chapter: number; verse: number; text: string }[] {
  const chs = books[r.book];
  if (!chs) return [];
  const out: { chapter: number; verse: number; text: string }[] = [];
  const endCh = r.chapterEnd ?? r.chapter;
  for (let c = r.chapter; c <= endCh; c++) {
    for (const [v, text] of chs[String(c)] ?? []) {
      if (c === r.chapter && r.verseStart && v < r.verseStart) continue;
      if (c === endCh && r.verseEnd && v > r.verseEnd) continue;
      if (c === endCh && r.verseStart && !r.verseEnd && c === r.chapter && v !== r.verseStart) continue;
      out.push({ chapter: c, verse: v, text: text.replace(/\s+/g, ' ').trim() });
    }
  }
  return out;
}

/**
 * Toma los primeros versículos del pasaje hasta un máximo de caracteres y versículos; la referencia
 * corresponde exactamente a lo mostrado. Si el primero ya excede el límite, se corta en una palabra con «…».
 */
export function shorten(books: Record<string, Chapters>, refStr: string): WidgetVerse | null {
  const r = parseReference(refStr);
  const vs = passage(books, r);
  if (!vs.length) return null;
  const used = [vs[0]!];
  let len = vs[0]!.text.length;
  for (const v of vs.slice(1)) {
    if (used.length >= MAX_VERSES || len + 1 + v.text.length > MAX_CHARS) break;
    used.push(v);
    len += 1 + v.text.length;
  }
  let text = used.map((v) => v.text).join(' ');
  if (text.length > MAX_CHARS) {
    const cut = text.slice(0, MAX_CHARS);
    text = `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:.]+$/, '')}…`;
  }
  // Un diálogo que sigue en el versículo siguiente deja comillas abiertas: se cierran.
  const open = (text.match(/“/g) ?? []).length - (text.match(/”/g) ?? []).length;
  if (open > 0) text += '”'.repeat(open);
  // Y un diálogo que empezó en un versículo anterior deja comillas de cierre sueltas: se quitan.
  if (open < 0) for (let k = open; k < 0; k++) text = text.replace(/”(?![\s\S]*”)/, '');
  const first = used[0]!;
  const last = used[used.length - 1]!;
  const shown: BibleRef = { book: r.book, chapter: first.chapter, verseStart: first.verse };
  if (last !== first) {
    shown.verseEnd = last.verse;
    if (last.chapter !== first.chapter) shown.chapterEnd = last.chapter;
  }
  return { ref: formatReference(shown, { long: true }), text, href: readerPath(BIBLE, shown) };
}

export function buildWidgetVerses(): { version: string; source: string; days: Record<string, WidgetVerse> } {
  const daily = readGz(join(PACKS_DIR, `${DAILY_ID}.json.gz`)) as { entries: { date: string; ref: string }[] };
  const bible = readGz(join(PACKS_DIR, `bible.${BIBLE}.json.gz`)) as { books: Record<string, Chapters> };
  const days: Record<string, WidgetVerse> = {};
  // Las fiestas móviles («@id») no van en el widget: la app envía el versículo del día al abrirse.
  for (const e of daily.entries) {
    if (e.date.startsWith('@')) continue;
    const v = shorten(bible.books, e.ref);
    if (!v) throw new Error(`${e.date}: ${e.ref} no está en ${BIBLE}`);
    days[e.date] = v;
  }
  if (Object.keys(days).length !== 366) throw new Error(`Se esperaban 366 días, hay ${Object.keys(days).length}`);
  return { version: BIBLE, source: DAILY_ID, days };
}

if (require.main === module) {
  const data = buildWidgetVerses();
  mkdirSync(dirname(WIDGET_OUT), { recursive: true });
  writeFileSync(WIDGET_OUT, `${JSON.stringify(data)}\n`);
  console.log(`${WIDGET_OUT}: ${Object.keys(data.days).length} días, ${(JSON.stringify(data).length / 1024).toFixed(0)} KB`);
}
