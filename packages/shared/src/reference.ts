import { CANON, CanonBook, compactBookName, normalizeBookToken, resolveBookLoose, type LooseBook } from './canon';

/**
 * Referencia bíblica normalizada. Los capítulos/versículos son 1-based.
 * `verseStart`/`verseEnd` ausentes = capítulo completo.
 * `chapterEnd` permite rangos entre capítulos (Mt 5,1-7,29).
 */
export interface BibleRef {
  book: string; // OSIS
  chapter: number;
  verseStart?: number;
  chapterEnd?: number;
  verseEnd?: number;
}

export class ReferenceParseError extends Error {}

// Libro: número opcional («1», «1.», «I », «II.»; el romano exige separador para no confundir «Is» con «I s»)
// + nombre (una o varias palabras) + resto (capítulo y versículos).
const SEG_RE = /^\s*(?:([1-3])\s*\.?\s*|(i{1,3})(?:\s+|\.\s*))?(\p{L}[\p{L}.]*(?:\s+\p{L}[\p{L}.]*)*)\s*\.?\s*(\d.*)$/iu;
const DASH = '[-–—]';
// Sufijos que no cambian el rango: «16a», «16b», «16ss», «16s», «16 sig.»
const SUFFIX_RE = /(\d)\s*(?:[a-d]|ss?|sig\.?)(?![\p{L}])/giu;
// Elemento de la lista de versículos: «16», «16-18», «1-2,3» (hasta otro capítulo)
const ITEM_RE = new RegExp(`^\\s*(\\d+)(?:\\s*${DASH}\\s*(?:(\\d+)\\s*[,:]\\s*)?(\\d+))?`, 'u');
const ROMAN: Record<string, string> = { i: '1', ii: '2', iii: '3' };

interface Item {
  vs: number;
  ce?: number;
  ve?: number;
}

function buildRefs(book: CanonBook, chapter: number, chapterEnd: number | undefined, items: Item[]): BibleRef[] {
  if (chapter < 1 || (book.vulgateChapters > 1 && chapter > book.vulgateChapters + 1)) {
    // +1 de margen: algunas versificaciones añaden un capítulo (p. ej. Mal 4 vs 3)
    throw new ReferenceParseError(`${book.names.es} no tiene capítulo ${chapter}`);
  }
  // Libros de un solo capítulo (Abd, Flm, 2-3 Jn, Jds): «Jds 9» = versículo 9; «Jds 1,9» también vale.
  if (book.vulgateChapters === 1 && !items.length) {
    const r: BibleRef = { book: book.osis, chapter: 1, verseStart: chapter };
    if (chapterEnd) r.verseEnd = chapterEnd;
    validateOrder(r);
    return [r];
  }
  if (!items.length) {
    const r: BibleRef = { book: book.osis, chapter };
    if (chapterEnd) r.chapterEnd = chapterEnd;
    validateOrder(r);
    return [r];
  }
  return items.map((it) => {
    const r: BibleRef = { book: book.osis, chapter, verseStart: it.vs };
    if (it.ve !== undefined) {
      r.verseEnd = it.ve;
      if (it.ce !== undefined) r.chapterEnd = it.ce;
    }
    validateOrder(r);
    return r;
  });
}

/** Lista de versículos tras el capítulo: «16», «16-18», «16.18-20», «1-2,3». */
function parseItems(s: string): Item[] {
  const items: Item[] = [];
  let rest = s;
  for (;;) {
    const m = ITEM_RE.exec(rest);
    if (!m) throw new ReferenceParseError(`Referencia no reconocida: "${s}"`);
    const it: Item = { vs: Number(m[1]) };
    if (m[3] !== undefined) it.ve = Number(m[3]);
    if (m[2] !== undefined) it.ce = Number(m[2]);
    items.push(it);
    rest = rest.slice(m[0].length);
    if (!rest.trim()) return items;
    const sep = /^\s*[.,]\s*(?=\d)/.exec(rest);
    if (!sep) throw new ReferenceParseError(`Referencia no reconocida: "${s}"`);
    rest = rest.slice(sep[0].length);
  }
}

/** «3», «3-5», «3,16», «3 16», «3:16-18.20», «1,1-2,3» → capítulo y versículos. */
function parseRest(rest: string): { chapter: number; chapterEnd?: number; items: Item[] } {
  const clean = rest.replace(SUFFIX_RE, '$1').trim();
  const m = /^(\d+)\s*(.*)$/u.exec(clean);
  if (!m) throw new ReferenceParseError(`Referencia no reconocida: "${rest}"`);
  const chapter = Number(m[1]);
  const r = m[2]!;
  if (!r) return { chapter, items: [] };
  const range = new RegExp(`^${DASH}\\s*(\\d+)$`, 'u').exec(r);
  if (range) return { chapter, chapterEnd: Number(range[1]), items: [] };
  return { chapter, items: parseItems(r.replace(/^[,:.]\s*/, '')) };
}

interface Prev {
  book: CanonBook;
  chapter: number;
  hadVerses: boolean;
}

/** Libro elegido por prefijo o con falta de ortografía; si es ambiguo, trae las alternativas. */
export interface BookGuess {
  /** Lo que escribió el usuario como nombre («jua», «evangelio de juan») */
  token: string;
  /** Lo que sigue al nombre («3,16») */
  rest: string;
  chosen: CanonBook;
  alternatives: CanonBook[];
  how: LooseBook['how'];
}

function parseSegment(seg: string, prev?: Prev, guesses?: BookGuess[]): { refs: BibleRef[]; prev: Prev } {
  const m = SEG_RE.exec(seg);
  if (m) {
    const [, num, roman, name, rest] = m;
    const n = num ?? (roman ? ROMAN[roman.toLowerCase()]! : '');
    const label = `${n} ${name}`.trim();
    const loose = resolveBookLoose(label);
    if (!loose) throw new ReferenceParseError(`Libro no reconocido: "${label}"`);
    const book = loose.book;
    if (loose.how !== 'exact') guesses?.push({ token: label, rest: rest!, chosen: book, alternatives: loose.alternatives, how: loose.how });
    const p = parseRest(rest!);
    const refs = buildRefs(book, p.chapter, p.chapterEnd, p.items);
    return { refs, prev: { book, chapter: refs[refs.length - 1]!.chapter, hadVerses: refs[0]!.verseStart !== undefined } };
  }
  // Sin libro: continúa el anterior («Jn 3,16; 4,1» o «Jn 3,16; 18»)
  const clean = seg.replace(SUFFIX_RE, '$1').trim();
  if (prev && /^\d/.test(clean)) {
    if (prev.hadVerses && !/[,:]/.test(clean)) {
      const refs = buildRefs(prev.book, prev.chapter, undefined, parseItems(clean));
      return { refs, prev };
    }
    const p = parseRest(clean);
    const refs = buildRefs(prev.book, p.chapter, p.chapterEnd, p.items);
    return { refs, prev: { ...prev, chapter: refs[refs.length - 1]!.chapter, hadVerses: refs[0]!.verseStart !== undefined } };
  }
  throw new ReferenceParseError(`Referencia no reconocida: "${seg}"`);
}

/**
 * Referencias en cualquier forma habitual: «Jn 3,16», «juan 3:16», «Juan 3 16», «1co 13,4-7»,
 * «Gn 1,1-2,3», «Sal 23», «Jn 3,16.18-20» (lista), y varias separadas por «;», coma o salto
 * de línea («Rom 8,28; Jn 3,16», «Jn 3,16; 4,1»). Lanza `ReferenceParseError` si algo no se entiende.
 */
export function parseReferences(input: string): BibleRef[] {
  return parseReferencesDetailed(input).refs;
}

/** Como `parseReferences`, pero indica qué libros se adivinaron (prefijo o falta) y sus alternativas. */
export function parseReferencesDetailed(input: string): { refs: BibleRef[]; guesses: BookGuess[] } {
  const segs = input
    .split(/;|\n|,\s*(?=(?:[1-3]|i{1,3}\s)?\s*\.?\s*\p{L})/iu)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!segs.length) throw new ReferenceParseError(`Referencia no reconocida: "${input}"`);
  const out: BibleRef[] = [];
  const guesses: BookGuess[] = [];
  let prev: Prev | undefined;
  for (const seg of segs) {
    const r = parseSegment(seg, prev, guesses);
    out.push(...r.refs);
    prev = r.prev;
  }
  return { refs: out, guesses };
}

/**
 * ¿La consulta es solo el nombre de un libro («juan», «evangelio de san juan», «1 corintios», «romanos»)?
 * No es una cita (`tryParseReferences` sigue dando null); sirve para la tarjeta «Abrir libro».
 * Más estricto que en las citas: prefijo de ≥3 letras y faltas solo en nombres de ≥5.
 */
export function detectBook(q: string): LooseBook | null {
  const s = q.trim();
  if (!s || s.length > 40 || /\d\s*$/.test(s.replace(/^\s*(?:[1-3]|i{1,3})[\s.]/i, ''))) return null;
  // Sin capítulo la consulta puede ser una palabra corriente («amo», «mi»), un nombre («Michael») o un santo
  // («san Judas», «Juan Pablo»): solo vale el nombre completo del libro, sin prefijos ni faltas de ortografía.
  const direct = FULL_NAMES.get(normalizeBookToken(s));
  if (direct) return { book: direct, alternatives: [], how: 'exact' };
  // Con relleno, solo las formas que nombran un libro sin duda: «evangelio de (san) juan», «carta a los romanos»,
  // «libro del génesis», «profeta isaías», «primera de juan». «San Judas» o «san Pablo» a secas son santos.
  if (/^(?:evangelio|carta|ep[ií]stola|libro|profeta|primera|primer|segunda|tercera|[1-3]\.?\s*(?:ª|a\b)?)/i.test(s)) {
    const key = compactBookName(s);
    const book = key ? FULL_NAMES.get(key) : undefined;
    if (book) return { book, alternatives: [], how: 'exact' };
  }
  return null;
}

/** Nombres completos (es/en/la) y alias largos (≥5 letras, p. ej. «salmo»), normalizados. */
const FULL_NAMES: Map<string, CanonBook> = (() => {
  const m = new Map<string, CanonBook>();
  for (const b of CANON) {
    for (const k of [b.names.es, b.names.en, b.names.la, ...b.aliases.filter((a) => a.replace(/^\d\s*/, '').length >= 5)]) {
      const n = normalizeBookToken(k);
      if (!m.has(n)) m.set(n, b);
    }
  }
  return m;
})();

export function tryParseReferences(input: string): BibleRef[] | null {
  try {
    return parseReferences(input);
  } catch {
    return null;
  }
}

/** Una sola referencia (la primera si la entrada trae varias). */
export function parseReference(input: string): BibleRef {
  return parseReferences(input)[0]!;
}

export function tryParseReference(input: string): BibleRef | null {
  try {
    return parseReference(input);
  } catch {
    return null;
  }
}

function validateOrder(r: BibleRef) {
  const ce = r.chapterEnd ?? r.chapter;
  if (ce < r.chapter) throw new ReferenceParseError('Rango de capítulos invertido');
  if (ce === r.chapter && r.verseStart && r.verseEnd && r.verseEnd < r.verseStart)
    throw new ReferenceParseError('Rango de versículos invertido');
}

/** Formatea en estilo español ("Jn 3,16-18"). */
export function formatReference(r: BibleRef, opts: { long?: boolean } = {}): string {
  const book = CANON.find((b) => b.osis === r.book) as CanonBook | undefined;
  const name = book ? (opts.long ? book.names.es : book.abbrEs) : r.book;
  let s = `${name} ${r.chapter}`;
  if (r.verseStart) {
    s += `,${r.verseStart}`;
    if (r.verseEnd) {
      s += r.chapterEnd && r.chapterEnd !== r.chapter ? `-${r.chapterEnd},${r.verseEnd}` : `-${r.verseEnd}`;
    }
  } else if (r.chapterEnd && r.chapterEnd !== r.chapter) {
    s += `-${r.chapterEnd}`;
  }
  return s;
}

/**
 * Lista de versículos de un mismo capítulo en estilo español: «Jn 3,16-18», «Jn 3,16.18», «Jn 3,16-18.20».
 * Ordena, quita duplicados y agrupa consecutivos (dos seguidos también se escriben «16-17»).
 */
export function formatVerseList(book: string, chapter: number, verses: number[], opts: { long?: boolean } = {}): string {
  const sorted = [...new Set(verses)].filter((v) => v > 0).sort((a, b) => a - b);
  if (!sorted.length) return formatReference({ book, chapter }, opts);
  const groups: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j]! + 1) j++;
    groups.push(j > i ? `${sorted[i]}-${sorted[j]}` : String(sorted[i]));
    i = j + 1;
  }
  const head = formatReference({ book, chapter }, opts);
  return `${head},${groups.join('.')}`;
}

/** Clave canónica estable "John.3.16" usada para enlazar versículos entre versiones. */
export function verseKey(book: string, chapter: number, verse: number): string {
  return `${book}.${chapter}.${verse}`;
}

export function parseVerseKey(key: string): { book: string; chapter: number; verse: number } {
  const [book, c, v] = key.split('.');
  const chapter = Number(c);
  const verse = Number(v);
  if (!book || !Number.isInteger(chapter) || !Number.isInteger(verse))
    throw new ReferenceParseError(`Clave inválida: ${key}`);
  return { book, chapter, verse };
}
