/**
 * Resolvedor de la búsqueda rápida (puro y síncrono): decide qué quiso decir el usuario, en este orden:
 *  1. cita bíblica («jua 3,16», «evangelio de juan 3»)
 *  2. mejor resultado (oración o novena cuyo título/alias/primera línea empieza por lo escrito)
 *  3. libro solo («juan») → tarjeta «Abrir Juan»
 *  4. texto → búsqueda normal
 */
import {
  CANON,
  detectBook,
  formatReference,
  parseReferencesDetailed,
  type BibleRef,
  type BookGuess,
  type CanonBook,
  type LooseBook,
} from '@bc/shared';
import { searchPrayers, type PrayerSearchResult, type SearchableCatalog } from '../prayers/search';
import type { Saint } from '@bc/shared';
import { normalize } from './text';
import { searchSaints } from './saints';

/** Alternativa a un libro adivinado: «Judas 3» en lugar de «Juan 3» */
export interface BookChoice {
  book: CanonBook;
  /** Consulta que la sustituye («Judas 3») */
  q: string;
}

export type Resolved =
  | { kind: 'reference'; refs: BibleRef[]; guess: BookGuess | null; alternatives: BookChoice[] }
  | { kind: 'best'; result: PrayerSearchResult }
  | { kind: 'book'; book: CanonBook; how: LooseBook['how']; alternatives: BookChoice[] }
  | { kind: 'text' };

const MAX_ALTERNATIVES = 4;

const choices = (alts: CanonBook[], rest: string): BookChoice[] =>
  alts.slice(0, MAX_ALTERNATIVES).map((book) => ({ book, q: `${book.names.es} ${rest}`.trim() }));

export function resolveQuery(q: string, catalog?: SearchableCatalog | null): Resolved {
  const s = q.trim();
  if (!s) return { kind: 'text' };
  try {
    const { refs, guesses } = parseReferencesDetailed(s);
    const guess = guesses[0] ?? null;
    return { kind: 'reference', refs, guess, alternatives: guess ? choices(guess.alternatives, guess.rest) : [] };
  } catch {
    /* no es una cita */
  }
  if (catalog) {
    const best = searchPrayers(catalog, s, { limit: 3 }).find((r) => r.lead);
    if (best) return { kind: 'best', result: best };
  }
  const book = detectBook(s);
  if (book) return { kind: 'book', book: book.book, how: book.how, alternatives: choices(book.alternatives, '') };
  return { kind: 'text' };
}

/** Referencia para «Ir a…»: una cita, o el capítulo 1 si solo se escribió un libro. Lanza si no se entiende. */
export function resolveGoTo(q: string): BibleRef {
  const s = q.trim();
  const r = resolveQuery(s);
  if (r.kind === 'reference') return r.refs[0]!;
  if (r.kind === 'book') return { book: r.book.osis, chapter: 1 };
  // Reutiliza el mensaje de error del analizador (capítulo inexistente, rango invertido…)
  return parseReferencesDetailed(s).refs[0]!;
}

export type SuggestionKind = 'book' | 'reference' | 'prayer' | 'novena' | 'saint' | 'recent';

export interface Suggestion {
  /** Estable, para `key` y `aria-activedescendant` */
  id: string;
  kind: SuggestionKind;
  label: string;
  /** Texto secundario («Libro», «Oración · Marianas»…) */
  hint: string;
  /** Si existe, se navega aquí; si no, se aplica `q` */
  href?: string;
  /** Consulta que se escribe en el campo */
  q?: string;
  /** `true` = además de escribir `q`, lanza la búsqueda */
  run?: boolean;
}

/** Libros cuyo nombre, abreviatura o alias empieza por lo escrito (≥2 letras), por orden del canon. */
export function bookSuggestions(q: string, limit = 3): CanonBook[] {
  const t = normalize(q).replace(/[\s.]+/g, '');
  if (t.length < 2 || /\d/.test(t.replace(/^\d/, ''))) return [];
  const starts = (b: CanonBook) =>
    [b.names.es, b.abbrEs, ...b.aliases].some((n) => normalize(n).replace(/[\s.()]+/g, '').startsWith(t));
  return CANON.filter(starts).slice(0, limit);
}

/**
 * Sugerencias mientras se escribe: la cita entendida, libros, oraciones/novenas, santos (máx. 2) y búsquedas recientes.
 * Sin texto escrito: solo recientes.
 */
export function suggest(q: string, catalog: SearchableCatalog | null | undefined, recents: string[], limit = 7, saints?: readonly Saint[] | null): Suggestion[] {
  const s = q.trim();
  const out: Suggestion[] = [];
  if (!s) return recents.slice(0, 5).map((r) => ({ id: `recent:${r}`, kind: 'recent', label: r, hint: 'Reciente', q: r, run: true }));

  const r = resolveQuery(s, catalog);
  if (r.kind === 'reference') {
    const label = r.refs.length === 1 ? formatReference(r.refs[0]!, { long: true }) : r.refs.map((x) => formatReference(x)).join('; ');
    out.push({ id: `ref:${s}`, kind: 'reference', label, hint: 'Ir al pasaje', q: s, run: true });
  } else {
    for (const b of bookSuggestions(s)) out.push({ id: `book:${b.osis}`, kind: 'book', label: b.names.es, hint: 'Libro de la Biblia', q: `${b.names.es} ` });
  }
  if (r.kind !== 'reference' && catalog) {
    const hits = searchPrayers(catalog, s, { limit: 6 });
    const ordered = [...hits.filter((h) => h.lead), ...hits.filter((h) => !h.lead)].slice(0, 4);
    for (const h of ordered) out.push({ id: h.key, kind: h.kind, label: h.title, hint: h.subtitle, href: h.href });
  }
  if (r.kind !== 'reference') {
    for (const h of searchSaints(saints, s, 2)) out.push({ id: `saint:${h.id}`, kind: 'saint', label: h.name, hint: h.subtitle, href: h.href });
  }
  const n = normalize(s);
  for (const rec of recents) {
    if (normalize(rec).startsWith(n) && normalize(rec) !== n) out.push({ id: `recent:${rec}`, kind: 'recent', label: rec, hint: 'Reciente', q: rec, run: true });
  }
  return out.slice(0, limit);
}

const RECENT_KEY = 'bc.search.recent';
export const MAX_RECENTS = 10;

/** Añade una consulta a la lista de recientes (la más reciente primero, sin repetidos, máx. 10). */
export function pushRecent(list: string[], q: string): string[] {
  const s = q.trim();
  if (!s) return list;
  return [s, ...list.filter((x) => normalize(x) !== normalize(s))].slice(0, MAX_RECENTS);
}

export { RECENT_KEY };
