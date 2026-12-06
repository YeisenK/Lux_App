import { formatReference, tryParseReferences, type BibleRef } from '@bc/shared';
import { getDb, type AppDb } from '../db';
import { getPassage, type PassageVerse } from '../queries';
import { needsConversion, schemeOf, toVersion } from '../versify';

/** Pasaje de una referencia escrita en la búsqueda, en una versión concreta. */
export interface PassageResult {
  version: string;
  ref: BibleRef;
  /** «Jn 3,16-18» */
  label: string;
  verses: PassageVerse[];
  /** Hay más versículos que los mostrados (`verses` se recorta a `maxVerses`) */
  truncated: boolean;
}

export const DEFAULT_MAX_VERSES = 40;

/** ¿La consulta es solo una o varias referencias? (si no, es búsqueda por palabras). */
export const referencesIn = (q: string): BibleRef[] | null => tryParseReferences(q);

/**
 * Texto de las referencias en cada versión elegida. La referencia se interpreta en la numeración de la
 * primera versión (importa en los Salmos) y se convierte para las demás. Devuelve en orden de
 * referencia y luego de versión; omite las versiones que no tienen ese pasaje.
 */
export async function lookupPassages(refs: BibleRef[], versions: string[], maxVerses = DEFAULT_MAX_VERSES, db: AppDb = getDb()): Promise<PassageResult[]> {
  const metas = await db.bibleMeta.toArray();
  const scheme = (code: string) => schemeOf(metas.find((m) => m.code === code)?.versification);
  const base = versions[0];
  const out: PassageResult[] = [];
  for (const ref of refs) {
    for (const code of versions) {
      const local = base && needsConversion(scheme(code), scheme(base)) ? toVersion(ref, scheme(base), scheme(code)) : ref;
      const all = await getPassage(code, local, db);
      if (!all.length) continue;
      out.push({ version: code, ref: local, label: formatReference(local), verses: all.slice(0, maxVerses), truncated: all.length > maxVerses });
    }
  }
  return out;
}
