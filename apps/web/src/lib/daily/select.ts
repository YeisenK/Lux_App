import { celebrationsOfYear, liturgicalDay, tryParseReference, type BibleRef, type DailyEntry, type LiturgyOptions } from '@bc/shared';
import { entryScheme, schemeOf, toVersion } from '../versify';
import type { AppDb } from '../db';
import { getPassage, type PassageVerse } from '../queries';
import type { BibleVersion } from '../types';
import { mmdd } from './date';

export interface Candidate {
  version: BibleVersion;
  ref: BibleRef;
}

/**
 * Biblias candidatas para mostrar la cita, en orden: la preferida y luego las demás
 * instaladas que contienen el libro. La referencia se convierte a la numeración de
 * Salmos de cada versión.
 */
export function pickCandidates(entry: Pick<DailyEntry, 'ref' | 'psalmNumbering'>, versions: BibleVersion[], preferred: string | null): Candidate[] {
  const ref = tryParseReference(entry.ref);
  if (!ref) return [];
  const ordered = [...versions].sort((a, b) => (a.code === preferred ? -1 : b.code === preferred ? 1 : a.code.localeCompare(b.code)));
  return ordered
    .filter((v) => v.books.includes(ref.book))
    .map((v) => ({ version: v, ref: toVersion(ref, entryScheme(entry.psalmNumbering), schemeOf(v.versification)) }));
}

export interface DailyVerse {
  version: BibleVersion;
  ref: BibleRef;
  verses: PassageVerse[];
  /** Se usó una versión distinta de la preferida */
  fallback: boolean;
}

/** Carga el texto del versículo del día; devuelve null si ninguna Biblia instalada lo contiene. */
export async function loadDailyVerse(db: AppDb, entry: Pick<DailyEntry, 'ref' | 'psalmNumbering'>, versions: BibleVersion[], preferred: string | null): Promise<DailyVerse | null> {
  for (const c of pickCandidates(entry, versions, preferred)) {
    const verses = await getPassage(c.version.code, c.ref, db);
    if (verses.length) return { version: c.version, ref: c.ref, verses, fallback: c.version.code !== preferred };
  }
  return null;
}

/**
 * Clave de la entrada de fiesta móvil para una fecha: `@<id>` de la celebración que se celebra ese día
 * (Miércoles de Ceniza, Semana Santa, Pascua, Pentecostés, Cristo Rey…), según el calendario elegido.
 */
export function feastKeyOf(iso: string, options: LiturgyOptions): string | null {
  try {
    const c = liturgicalDay(iso, options).celebration;
    return c ? `@${c.id}` : null;
  } catch {
    return null;
  }
}

/**
 * Fiestas de fecha fija con entrada propia en su `MM-DD` que el calendario puede trasladar
 * (Epifanía al domingo en México, Anunciación o San José en Semana Santa, Inmaculada en domingo…).
 */
export const TRANSFERABLE_FEASTS: Readonly<Record<string, string>> = {
  epiphany: '01-06',
  joseph: '03-19',
  annunciation: '03-25',
  'john-baptist': '06-24',
  'immaculate-conception': '12-08',
};

const yearCache = new Map<string, Map<string, string>>();
/** Fecha en que se celebra cada fiesta trasladable ese año: id → ISO. */
function transferredDates(year: number, options: LiturgyOptions): Map<string, string> {
  const k = `${year}|${JSON.stringify(options)}`;
  let m = yearCache.get(k);
  if (!m) {
    m = new Map();
    for (const c of celebrationsOfYear(year, options)) if (TRANSFERABLE_FEASTS[c.celebration.id]) m.set(c.celebration.id, c.date);
    if (yearCache.size > 20) yearCache.clear();
    yearCache.set(k, m);
  }
  return m;
}

/**
 * `MM-DD` cuya entrada corresponde a una fecha: la propia, salvo cuando una fiesta trasladable cambia
 * de día ese año. Entonces se intercambian: el día en que se celebra muestra la entrada de la fiesta, y el
 * de su fecha original, la que tocaba en el día al que se trasladó.
 */
export function cycleKeyOf(iso: string, options: LiturgyOptions): string {
  const year = Number(iso.slice(0, 4));
  if (!Number.isFinite(year)) return mmdd(iso);
  try {
    const dates = transferredDates(year, options);
    for (const [id, nominal] of Object.entries(TRANSFERABLE_FEASTS)) {
      const actual = dates.get(id);
      if (!actual || actual.slice(5) === nominal) continue;
      if (iso === actual) return nominal;
      if (mmdd(iso) === nominal) return mmdd(actual);
    }
  } catch {
    /* fecha fuera del calendario: la propia */
  }
  return mmdd(iso);
}

/**
 * Entrada del ciclo temático para una fecha civil. No es aleatoria: si ese día se celebra una fiesta
 * móvil con entrada propia (`@id`, p. ej. Cristo Rey o el Jueves Santo) se usa esa; si no, la de `MM-DD`
 * (que ya trae las fiestas de fecha fija: Guadalupe, Navidad…; ver `cycleKeyOf` si la fiesta se traslada).
 * Con varios paquetes, el primero instalado.
 */
export async function getDailyEntry(db: AppDb, iso: string, options: LiturgyOptions = {}): Promise<{ entry: DailyEntry; packId: string; status: 'draft' | 'reviewed'; packTitle: string } | null> {
  const metas = await db.dailyMeta.toArray();
  if (!metas.length) return null;
  const installed = await db.installedPacks.where('kind').equals('daily').sortBy('installedAt');
  const order = installed.map((p) => p.id);
  metas.sort((a, b) => order.indexOf(a.packId) - order.indexOf(b.packId));
  const feast = feastKeyOf(iso, options);
  for (const m of metas) {
    const row = (feast ? await db.dailyEntries.get([m.packId, feast]) : undefined) ?? (await db.dailyEntries.get([m.packId, cycleKeyOf(iso, options)]));
    if (row) {
      const { packId: _p, ...entry } = row;
      return { entry, packId: m.packId, status: m.status, packTitle: m.title };
    }
  }
  return null;
}

/** Texto compartible: «cita» + referencia + versión. */
export function verseText(verses: PassageVerse[]): string {
  return verses.map((v) => v.text.trim()).join(' ');
}

/** Primeras palabras del texto, cortadas en límite de palabra. */
export function firstWords(text: string, max = 90): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 20)).replace(/[\s,;:.]+$/, '')}…`;
}
