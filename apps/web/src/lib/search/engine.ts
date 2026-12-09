import MiniSearch, { type Query } from 'minisearch';
import { CANON, editDistance } from '@bc/shared';

/** words = todas las palabras · any = cualquiera · exact = frase exacta · fuzzy = aproximada */
export type SearchMode = 'words' | 'any' | 'exact' | 'fuzzy';
import { getDb, type AppDb } from '../db';
import { bibleOptions, docOptions, type IndexDoc } from './options';
import { bookInGroup } from './groups';
import { parseQuery, variantsOf, type ParsedQuery } from './query';
import { findPhraseRanges, normalize, renderSnippet, snippetFor, snippetForTerms, tokenize } from './text';

const cache = new Map<string, MiniSearch<IndexDoc>>();

async function buildJson(kind: 'bible' | 'document', docs: IndexDoc[]): Promise<string> {
  if (typeof Worker !== 'undefined') {
    try {
      return await new Promise<string>((resolve, reject) => {
        const w = new Worker(new URL('../../workers/searchIndex.worker.ts', import.meta.url));
        w.onmessage = (e: MessageEvent<string>) => (resolve(e.data), w.terminate());
        w.onerror = (e) => (reject(e), w.terminate());
        w.postMessage({ kind, docs });
      });
    } catch {
      /* cae al hilo principal */
    }
  }
  const ms = new MiniSearch<IndexDoc>(kind === 'bible' ? bibleOptions : docOptions);
  ms.addAll(docs);
  return JSON.stringify(ms);
}

/** Devuelve el índice del paquete: de memoria, de IndexedDB o reconstruido (Web Worker). */
export async function ensureIndex(packId: string, db: AppDb = getDb()): Promise<MiniSearch<IndexDoc>> {
  const hit = cache.get(packId);
  if (hit) return hit;
  const pack = await db.installedPacks.get(packId);
  if (!pack) throw new Error(`Paquete no instalado: ${packId}`);
  if (pack.kind !== 'bible' && pack.kind !== 'document') throw new Error('Este paquete no se indexa para la búsqueda general');
  const opts = pack.kind === 'bible' ? bibleOptions : docOptions;
  const stored = await db.searchIndexes.get(packId);
  if (stored && stored.version === pack.version) {
    try {
      const ms = MiniSearch.loadJSON<IndexDoc>(stored.json, opts);
      cache.set(packId, ms);
      return ms;
    } catch {
      /* índice corrupto: rehacer */
    }
  }
  const docs: IndexDoc[] =
    pack.kind === 'bible'
      ? (await db.bibleVerses.where('packId').equals(packId).toArray()).map((r) => ({ id: `${r.book}|${r.chapter}|${r.verse}`, text: r.text }))
      : (await db.documentSections.where('docId').equals(packId).toArray()).map((s) => ({ id: s.path, text: s.text, title: s.title ?? '' }));
  const json = await buildJson(pack.kind, docs);
  await db.searchIndexes.put({ packId, version: pack.version, json, builtAt: new Date().toISOString() });
  const ms = MiniSearch.loadJSON<IndexDoc>(json, opts);
  cache.set(packId, ms);
  return ms;
}

export const dropIndexCache = (packId: string) => void cache.delete(packId);

/**
 * «¿Quisiste decir…?»: corrige con el vocabulario del índice las palabras que no aparecen en ninguna de las
 * versiones elegidas ni en `known` (vocabulario normalizado de oraciones y novenas). Devuelve la consulta corregida, o null si no hay nada que corregir o ningún candidato claro.
 */
export async function didYouMean(q: string, versions: string[], db: AppDb = getDb(), known?: ReadonlySet<string>): Promise<string | null> {
  const words = tokenize(normalize(q.replace(/["“”«»]/g, ' ')));
  if (!words.length) return null;
  const indexes: MiniSearch<IndexDoc>[] = [];
  for (const code of versions) {
    const meta = await db.bibleMeta.where('code').equals(code).first();
    if (meta) indexes.push(await ensureIndex(meta.packId, db));
  }
  if (!indexes.length) return null;
  let changed = false;
  const fixed = words.map((w) => {
    if (w.length < 4) return w;
    // Palabras de otras secciones (oraciones, latín…): «regina» no está en la Biblia, pero no es una errata.
    if (known?.has(w)) return w;
    // ¿La palabra (o un prefijo suyo) existe en el vocabulario?
    if (indexes.some((ms) => ms.search(w, { prefix: true }).length > 0)) return w;
    const tol = w.length >= 7 ? 2 : 1;
    const votes = new Map<string, number>();
    for (const ms of indexes) {
      for (const r of ms.search(w, { fuzzy: 0.25, prefix: false }).slice(0, 40)) {
        for (const t of r.terms) if (editDistance(w, t, tol) <= tol) votes.set(t, (votes.get(t) ?? 0) + 1);
      }
    }
    const best = [...votes].sort((a, b) => editDistance(w, a[0], tol) - editDistance(w, b[0], tol) || b[1] - a[1])[0];
    if (!best) return w;
    changed = true;
    return best[0];
  });
  return changed ? fixed.join(' ') : null;
}

export interface BibleHit {
  version: string;
  book: string;
  chapter: number;
  verse: number;
  text: string;
  snippet: string;
}
export interface BibleSearchResult {
  total: number;
  byBook: { book: string; count: number }[];
  hits: BibleHit[];
}
export interface SearchParams {
  q: string;
  mode: SearchMode;
  page?: number;
  pageSize?: number;
}

function queryOptions(mode: SearchMode) {
  if (mode === 'fuzzy') return { prefix: true, fuzzy: 0.2, combineWith: 'AND' as const };
  if (mode === 'any') return { prefix: true, combineWith: 'OR' as const };
  if (mode === 'words') return { prefix: true, combineWith: 'AND' as const };
  return { combineWith: 'AND' as const };
}

const bookOf = (osis: string) => CANON.find((b) => b.osis === osis);
const bookOrder = (osis: string) => bookOf(osis)?.order ?? 999;

/**
 * Consulta de MiniSearch para la búsqueda en la Biblia. Palabras sueltas combinadas según el modo
 * (todas / cualquiera), con variantes de singular/plural opcionales; las frases (entre comillas o
 * modo «frase exacta») exigen todas sus palabras y se comprueban después sobre el texto.
 */
export function buildBibleQuery(parsed: ParsedQuery, mode: SearchMode, variants: boolean): Query {
  const base = queryOptions(mode);
  const leaf = (t: string): Query => {
    const vs = variants && mode !== 'fuzzy' && mode !== 'exact' ? variantsOf(t) : [];
    return vs.length ? { queries: [t, ...vs.map((v) => ({ queries: [v], prefix: false }))], combineWith: 'OR' } : t;
  };
  const groups: Query[] = [];
  if (parsed.words.length) groups.push({ queries: parsed.words.map(leaf), ...base });
  const phraseTokens = parsed.phrases.flatMap((p) => tokenize(p));
  if (phraseTokens.length) groups.push({ queries: phraseTokens, combineWith: 'AND', prefix: false });
  return groups.length === 1 ? groups[0]! : { queries: groups, combineWith: 'AND' };
}

export interface BibleSearchParams extends SearchParams {
  versions: string[];
  testament?: 'OT' | 'NT' | '';
  /** Grupo de libros (ver `SEARCH_GROUPS`) */
  group?: string;
  book?: string;
  /** Singular/plural básico (por defecto, sí) */
  variants?: boolean;
  /** Orden canónico (por defecto) o por relevancia */
  order?: 'canon' | 'relevance';
}

export async function searchBible(p: BibleSearchParams, db: AppDb = getDb()): Promise<BibleSearchResult> {
  const { q, mode, page = 1, pageSize = 25, variants = true, order = 'canon' } = p;
  const parsed = parseQuery(q, mode === 'exact');
  if (!parsed.words.length && !parsed.phrases.length) return { total: 0, byBook: [], hits: [] };
  const query = buildBibleQuery(parsed, mode, variants);
  const allowed = new Map<string, boolean>();
  const allow = (osis: string) => {
    let ok = allowed.get(osis);
    if (ok === undefined) {
      ok = (!p.testament || bookOf(osis)?.testament === p.testament) && (!p.group || bookInGroup(osis, p.group));
      allowed.set(osis, ok);
    }
    return ok;
  };
  const found: { code: string; vIdx: number; packId: string; id: string; score: number; terms: string[] }[] = [];
  for (const [vIdx, code] of p.versions.entries()) {
    const meta = await db.bibleMeta.where('code').equals(code).first();
    if (!meta) continue;
    const ms = await ensureIndex(meta.packId, db);
    const res = ms.search(query, { filter: (r) => allow(String(r.id).split('|')[0]!) });
    for (const r of res) found.push({ code, vIdx, packId: meta.packId, id: String(r.id), score: r.score, terms: r.terms });
  }

  let kept = found;
  const textOf = new Map<string, string>();
  const keyOf = (f: { packId: string; id: string }) => `${f.packId}#${f.id}`;
  const fetchTexts = async (items: typeof found) => {
    const need = items.filter((f) => !textOf.has(keyOf(f)));
    const rows = await db.bibleVerses.bulkGet(need.map((f) => { const [b, c, v] = f.id.split('|'); return [f.packId, b!, Number(c), Number(v)] as [string, string, number, number]; }));
    need.forEach((f, i) => textOf.set(keyOf(f), rows[i]?.text ?? ''));
  };
  if (parsed.phrases.length) {
    await fetchTexts(found);
    kept = found.filter((f) => parsed.phrases.every((ph) => findPhraseRanges(textOf.get(keyOf(f)) ?? '', ph).length > 0));
  }

  // Recuento por libro con los filtros de testamento/grupo pero SIN el de libro, para poder cambiar de libro tocando la lista.
  const counts = new Map<string, number>();
  for (const f of kept) {
    const b = f.id.split('|')[0]!;
    counts.set(b, (counts.get(b) ?? 0) + 1);
  }
  const byBook = [...counts].map(([book, count]) => ({ book, count })).sort((a, b) => bookOrder(a.book) - bookOrder(b.book));
  if (p.book) kept = kept.filter((f) => f.id.startsWith(`${p.book}|`));

  const pos = (f: { id: string }) => f.id.split('|');
  kept.sort((a, b) => {
    if (order === 'relevance' && b.score !== a.score) return b.score - a.score;
    const [ab, ac, av] = pos(a);
    const [bb, bc, bv] = pos(b);
    return bookOrder(ab!) - bookOrder(bb!) || Number(ac) - Number(bc) || Number(av) - Number(bv) || a.vIdx - b.vIdx;
  });

  const slice = kept.slice((page - 1) * pageSize, page * pageSize);
  await fetchTexts(slice);
  // Las palabras que solo pertenecen a una frase se resaltan como frase, no sueltas.
  const wordSet = new Set(parsed.words.map(normalize));
  const phraseOnly = new Set(parsed.phrases.flatMap((ph) => tokenize(normalize(ph))).filter((t) => !wordSet.has(t)));
  const hits = slice.map<BibleHit>((f) => {
    const [book, c, v] = f.id.split('|');
    const text = textOf.get(keyOf(f)) ?? '';
    const terms = f.terms.filter((t) => !phraseOnly.has(t));
    return { version: f.code, book: book!, chapter: Number(c), verse: Number(v), text, snippet: snippetFor(text, terms, parsed.phrases) };
  });
  return { total: kept.length, byBook, hits };
}

export interface DocHit {
  docId: string;
  docTitle: string;
  path: string;
  sectionTitle: string | null;
  snippet: string;
}
export interface DocSearchResult {
  total: number;
  byDoc: { docId: string; title: string; count: number }[];
  hits: DocHit[];
}

export async function searchDocuments(p: SearchParams & { docId?: string }, db: AppDb = getDb()): Promise<DocSearchResult> {
  const { q, mode, page = 1, pageSize = 25 } = p;
  const docs = (await db.documents.toArray()).filter((d) => !p.docId || d.id === p.docId);
  const all: { docId: string; title: string; path: string; score: number; terms: string[] }[] = [];
  for (const d of docs) {
    const ms = await ensureIndex(d.id, db);
    for (const r of ms.search(q, queryOptions(mode))) all.push({ docId: d.id, title: d.title, path: String(r.id), score: r.score, terms: r.terms });
  }
  const secs = new Map<string, { text: string; title?: string }>();
  const load = async (items: typeof all) => {
    const need = items.filter((f) => !secs.has(`${f.docId}#${f.path}`));
    const rows = await db.documentSections.bulkGet(need.map((f) => [f.docId, f.path] as [string, string]));
    need.forEach((f, i) => secs.set(`${f.docId}#${f.path}`, { text: rows[i]?.text ?? '', ...(rows[i]?.title ? { title: rows[i]!.title } : {}) }));
  };
  let kept = all;
  if (mode === 'exact') {
    await load(all);
    kept = all.filter((f) => findPhraseRanges(secs.get(`${f.docId}#${f.path}`)?.text ?? '', q).length > 0);
  }
  kept.sort((a, b) => b.score - a.score);
  const counts = new Map<string, { title: string; count: number }>();
  for (const f of kept) counts.set(f.docId, { title: f.title, count: (counts.get(f.docId)?.count ?? 0) + 1 });
  const slice = kept.slice((page - 1) * pageSize, page * pageSize);
  await load(slice);
  const hits = slice.map<DocHit>((f) => {
    const s = secs.get(`${f.docId}#${f.path}`)!;
    return { docId: f.docId, docTitle: f.title, path: f.path, sectionTitle: s.title ?? null, snippet: mode === 'exact' ? renderSnippet(s.text, findPhraseRanges(s.text, q)) : snippetForTerms(s.text, f.terms) };
  });
  return { total: kept.length, byDoc: [...counts].map(([docId, v]) => ({ docId, ...v })), hits };
}

export { normalize, tokenize };
