/**
 * Generador del paquete `history.es` (Historia de la Iglesia).
 * Lee `tools/ingest/sources/history/` (`eras.json` y los archivos de las 8 épocas),
 * valida estructura, fechas, resúmenes y enlaces reales del repositorio,
 * construye el paquete determinista, escribe `.json.gz`, copia `.pack` a `apps/web/public/packs/`
 * y actualiza `content/catalog.json` mediante `upsertCatalogEntries`.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  HISTORY_ERAS,
  PACK_FORMAT_VERSION,
  tryParseReference,
  type CatalogEntry,
  type Council,
  type ChurchDoc,
  type HistoryEntry,
  type HistoryEra,
  type HistoryEraInfo,
  type HistoryLinkKind,
  type HistoryPack,
} from '@bc/shared';
import { readCatalog, upsertCatalogEntries, writePack } from './catalog';
import { PKG_ROOT } from './paths';
import { WEB_PACKS_DIR } from './prayers';
import { loadSaints } from './saints';

export const HISTORY_DIR = join(PKG_ROOT, 'sources', 'history');
export const HISTORY_PACK_ID = 'history.es';
export const HISTORY_VERSION = '2026.12.02';
export const HISTORY_RETRIEVED_AT = '2026-12-02T00:00:00.000Z';

export const HISTORY_TAGS = [
  'concilio',
  'papado',
  'magisterio',
  'liturgia',
  'escritura',
  'mision',
  'martirio',
  'monacato',
  'ordenes',
  'patristica',
  'teologia',
  'reforma',
  'ecumenismo',
  'doctrina-social',
  'mariano',
  'santos',
  'cultura',
  'iglesia-estado',
  'mexico',
  'america-latina',
] as const;

export type HistoryTag = (typeof HISTORY_TAGS)[number];

const TAG_SET = new Set<string>(HISTORY_TAGS);
const LINK_KINDS = new Set<HistoryLinkKind>(['council', 'saint', 'father', 'church-doc', 'shrine', 'history', 'bible', 'work']);
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const COUNTRY_RE = /^[a-z]{2}$/;
const HTTPS_URL_RE = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/\S*)?$/i;
const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export interface HistorySources {
  eras: HistoryEraInfo[];
  entries: HistoryEntry[];
}

export interface HistoryRefs {
  councilIds: Set<string>;
  churchDocIds: Set<string>;
  saintIds: Set<string>;
  workIds: Set<string>;
  /** `null` si aún no existen los archivos fuente de `fathers` */
  fatherIds: Set<string> | null;
  /** `null` si aún no existen los archivos fuente de `shrines` */
  shrineIds: Set<string> | null;
}

export interface RunHistoryOptions {
  version?: string;
  dir?: string;
  packsDir?: string;
  webDir?: string;
  catalogFile?: string;
  refsCatalogFile?: string;
  fetch?: boolean;
  councilsFile?: string;
  documentsFile?: string;
  saintsDir?: string;
  fathersDir?: string;
  shrinesDir?: string;
}

export interface RunHistoryResult {
  pack: HistoryPack;
  file: string;
  bytes: number;
  sha256: string;
  webCopy: string;
  warnings: string[];
}

const readJson = <T>(file: string): T => {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  } catch (e) {
    throw new Error(`${file}: JSON no válido (${(e as Error).message})`);
  }
};

const blank = (s: unknown): boolean => typeof s !== 'string' || s.trim() === '';

/** Fecha MM-DD real (29-02 admitida). */
export function validMonthDay(s: string): boolean {
  const m = /^(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const mo = Number(m[1]);
  const d = Number(m[2]);
  return mo >= 1 && mo <= 12 && d >= 1 && d <= DAYS[mo - 1]!;
}

/** Cuenta oraciones terminadas en puntuación final (ignorando abreviaturas habituales). */
export function countSentences(text: string): number {
  const cleaned = text
    .trim()
    .replace(/\.\.\./g, '…')
    .replace(/(^|[\s(«"'])(?:d|a)\.?\s*C\./g, '$1dC')
    .replace(/(^|[\s(«"'])(p\.?\s*ej|c|s|cf|v|núm|art|cap|vol|ed|etc)\./gi, '$1$2');
  const matches = cleaned.match(/[^.!?]+[.!?]+(?:[»"')]*)/g);
  return matches ? matches.length : 0;
}

/** Carga `eras.json` y los archivos `<era>.json` presentes en el directorio de fuentes. */
export function loadHistorySources(dir: string = HISTORY_DIR): HistorySources {
  const erasFile = join(dir, 'eras.json');
  if (!existsSync(erasFile)) throw new Error(`Falta ${erasFile}`);
  const eras = readJson<HistoryEraInfo[]>(erasFile);
  if (!Array.isArray(eras)) throw new Error(`${erasFile}: debe ser un arreglo`);
  const entries: HistoryEntry[] = [];
  for (const era of HISTORY_ERAS) {
    const f = join(dir, `${era}.json`);
    if (!existsSync(f)) continue;
    const raw = readJson<HistoryEntry[]>(f);
    if (!Array.isArray(raw)) throw new Error(`${f}: debe ser un arreglo`);
    entries.push(...raw);
  }
  return { eras, entries };
}

function loadOptionalIds(dir: string, arrayKey: string, ignore: Set<string> = new Set()): Set<string> | null {
  if (!existsSync(dir)) return null;
  const files = readdirSync(dir).filter((f) => f.endsWith('.json') && !ignore.has(f)).sort();
  if (!files.length) return null;
  const ids = new Set<string>();
  for (const f of files) {
    const raw = readJson<unknown>(join(dir, f));
    const list = Array.isArray(raw)
      ? raw
      : raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>)[arrayKey])
        ? ((raw as Record<string, unknown>)[arrayKey] as unknown[])
        : [];
    for (const item of list) {
      if (item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string') {
        ids.add((item as { id: string }).id);
      }
    }
  }
  return ids;
}

/** Carga los identificadores reales del repositorio para validar los enlaces internos. */
export function loadHistoryRefs(opts: {
  councilsFile?: string;
  documentsFile?: string;
  saintsDir?: string;
  catalogFile?: string;
  fathersDir?: string;
  shrinesDir?: string;
} = {}): HistoryRefs {
  const councilsPath = opts.councilsFile ?? join(PKG_ROOT, 'sources', 'formation', 'councils.json');
  const docsPath = opts.documentsFile ?? join(PKG_ROOT, 'sources', 'formation', 'documents.json');
  const councils = readJson<Council[]>(councilsPath);
  const docs = readJson<ChurchDoc[]>(docsPath);
  const saints = loadSaints(opts.saintsDir);
  const catalog = readCatalog(opts.catalogFile);
  const workIds = new Set(catalog.packs.filter((p) => p.id.startsWith('doc.')).map((p) => p.id));
  const fatherIds = loadOptionalIds(opts.fathersDir ?? join(PKG_ROOT, 'sources', 'fathers'), 'fathers');
  const shrineIds = loadOptionalIds(
    opts.shrinesDir ?? join(PKG_ROOT, 'sources', 'shrines'),
    'shrines',
    new Set(['wikidata-raw.json']),
  );
  return {
    councilIds: new Set(councils.map((c) => c.id)),
    churchDocIds: new Set(docs.map((d) => d.id)),
    saintIds: new Set(saints.map((s) => s.id)),
    workIds,
    fatherIds,
    shrineIds,
  };
}

/** Valida fuentes de historia; devuelve lista de errores (vacía si todo es válido). */
export function validateHistory(
  sources: HistorySources,
  refs: HistoryRefs,
  opts: { checkCounts?: boolean } = {},
): string[] {
  const errs: string[] = [];
  const checkCounts = opts.checkCounts ?? true;

  const eraMap = new Map<HistoryEra, HistoryEraInfo>();
  const seenEras = new Set<string>();
  for (const eraInfo of sources.eras) {
    if (!HISTORY_ERAS.includes(eraInfo.id)) {
      errs.push(`época desconocida «${eraInfo.id}»`);
      continue;
    }
    if (seenEras.has(eraInfo.id)) errs.push(`época duplicada «${eraInfo.id}»`);
    seenEras.add(eraInfo.id);
    eraMap.set(eraInfo.id, eraInfo);
    if (blank(eraInfo.title)) errs.push(`época ${eraInfo.id}: sin título`);
    if (!Number.isInteger(eraInfo.from) || !Number.isInteger(eraInfo.to) || eraInfo.from > eraInfo.to) {
      errs.push(`época ${eraInfo.id}: rango ${eraInfo.from}-${eraInfo.to} no válido`);
    }
    const intro = (eraInfo.intro ?? '').trim();
    if (!intro) errs.push(`época ${eraInfo.id}: sin introducción`);
    else {
      const sc = countSentences(intro);
      if (sc < 2 || sc > 4) errs.push(`época ${eraInfo.id}: la introducción debe tener 2-4 frases (tiene ${sc})`);
    }
  }
  for (const expected of HISTORY_ERAS) {
    if (!eraMap.has(expected)) errs.push(`falta la época «${expected}» en eras.json`);
  }
  if (sources.eras.length === HISTORY_ERAS.length && !sources.eras.every((e, i) => e.id === HISTORY_ERAS[i])) {
    errs.push('eras.json debe respetar el orden oficial de HISTORY_ERAS');
  }

  const ids = new Set<string>();
  const eraCounts = new Map<HistoryEra, number>();
  for (const e of sources.entries) {
    const w = `entrada ${e.id || '(sin id)'}`;
    const err = (m: string) => errs.push(`${w}: ${m}`);

    if (!KEBAB.test(e.id ?? '')) errs.push(`entrada «${e.id}»: id no es kebab-case`);
    if (ids.has(e.id)) errs.push(`entrada duplicada: ${e.id}`);
    ids.add(e.id);

    if (!HISTORY_ERAS.includes(e.era)) err(`época no válida «${String(e.era)}»`);
    else eraCounts.set(e.era, (eraCounts.get(e.era) ?? 0) + 1);

    if (!Number.isInteger(e.year) || e.year < 28 || e.year > 2026) {
      err(`año fuera de rango 28-2026 (${String(e.year)})`);
    } else {
      const ei = eraMap.get(e.era);
      if (ei && (e.year < ei.from - 5 || e.year > ei.to + 5)) {
        err(`año ${e.year} incoherente con época ${e.era} (${ei.from}-${ei.to})`);
      }
    }
    if (e.yearEnd !== undefined) {
      if (!Number.isInteger(e.yearEnd) || e.yearEnd < e.year || e.yearEnd > 2026) {
        err(`yearEnd no válido (${String(e.yearEnd)} para año ${String(e.year)})`);
      }
    }
    if (e.approx !== undefined && typeof e.approx !== 'boolean') err('approx debe ser booleano');
    if (e.date !== undefined && !validMonthDay(e.date)) err(`fecha no válida «${e.date}» (se espera MM-DD)`);
    if (blank(e.title)) err('sin título');

    const sum = (e.summary ?? '').trim();
    if (!sum) err('sin resumen');
    else {
      if (sum.length < 120 || sum.length > 900) err(`resumen de ${sum.length} caracteres (se esperan 120-900)`);
      const sc = countSentences(sum);
      if (sc < 2 || sc > 5 || !/\.(?:[»"')]*)$/.test(sum)) {
        err(`resumen debe tener entre 2 y 5 oraciones terminadas en punto (tiene ${sc})`);
      }
    }

    if (!Array.isArray(e.tags) || e.tags.length < 1) err('sin etiquetas');
    else {
      const seenTags = new Set<string>();
      for (const t of e.tags) {
        if (!TAG_SET.has(t)) err(`etiqueta fuera de HISTORY_TAGS «${t}»`);
        if (seenTags.has(t)) err(`etiqueta duplicada «${t}»`);
        seenTags.add(t);
      }
    }

    if (e.countries !== undefined) {
      if (!Array.isArray(e.countries)) err('countries debe ser un arreglo');
      else {
        const seenCountries = new Set<string>();
        for (const c of e.countries) {
          if (!COUNTRY_RE.test(c)) err(`código de país no válido «${c}»`);
          if (seenCountries.has(c)) err(`país duplicado «${c}»`);
          seenCountries.add(c);
        }
      }
    }

    if (!Array.isArray(e.sources) || e.sources.length < 1) err('sources vacío');
    else {
      for (const r of e.sources) {
        if (blank(r?.label)) err('fuente sin etiqueta');
        if (r?.url !== undefined && !HTTPS_URL_RE.test(r.url)) err(`URL de fuente no válida «${r.url}»`);
      }
    }
  }

  for (const e of sources.entries) {
    const w = `entrada ${e.id || '(sin id)'}`;
    const err = (m: string) => errs.push(`${w}: ${m}`);
    if (!Array.isArray(e.links)) {
      err('links debe ser un arreglo');
      continue;
    }
    const seenLinks = new Set<string>();
    for (const l of e.links) {
      if (!l || typeof l !== 'object') {
        err('enlace mal formado');
        continue;
      }
      if (!LINK_KINDS.has(l.kind)) {
        err(`tipo de enlace no válido «${String(l.kind)}»`);
        continue;
      }
      if (blank(l.ref)) {
        err(`enlace ${l.kind} sin ref`);
        continue;
      }
      const key = `${l.kind}|${l.ref}`;
      if (seenLinks.has(key)) err(`enlace duplicado ${key}`);
      seenLinks.add(key);

      if (l.kind === 'council' && !refs.councilIds.has(l.ref)) err(`concilio inexistente «${l.ref}»`);
      else if (l.kind === 'church-doc' && !refs.churchDocIds.has(l.ref)) err(`documento inexistente «${l.ref}»`);
      else if (l.kind === 'saint' && !refs.saintIds.has(l.ref)) err(`santo inexistente «${l.ref}»`);
      else if (l.kind === 'work' && !refs.workIds.has(l.ref)) err(`obra inexistente «${l.ref}»`);
      else if (l.kind === 'bible' && !tryParseReference(l.ref)) err(`referencia bíblica no válida «${l.ref}»`);
      else if (l.kind === 'history') {
        if (l.ref === e.id) err(`enlace histórico apunta a sí mismo «${l.ref}»`);
        else if (!ids.has(l.ref)) err(`entrada histórica inexistente «${l.ref}»`);
      } else if (l.kind === 'father') {
        if (!KEBAB.test(l.ref)) err(`padre «${l.ref}» no es kebab-case`);
        else if (refs.fatherIds !== null && !refs.fatherIds.has(l.ref)) err(`padre inexistente «${l.ref}»`);
      } else if (l.kind === 'shrine') {
        if (!KEBAB.test(l.ref)) err(`santuario «${l.ref}» no es kebab-case`);
        else if (refs.shrineIds !== null && !refs.shrineIds.has(l.ref)) err(`santuario inexistente «${l.ref}»`);
      }
    }
  }

  if (checkCounts) {
    if (sources.entries.length < 200 || sources.entries.length > 300) {
      errs.push(`total de entradas debe estar entre 200 y 300 (hay ${sources.entries.length})`);
    }
    for (const era of HISTORY_ERAS) {
      const n = eraCounts.get(era) ?? 0;
      if (n < 15) errs.push(`época ${era}: debe tener al menos 15 entradas (hay ${n})`);
    }
  }

  return errs;
}

/** Avisos no bloqueantes (enlaces a módulos aún no generados o pocas fechas exactas). */
export function historyWarnings(sources: HistorySources, refs: HistoryRefs): string[] {
  const out: string[] = [];
  if (refs.fatherIds === null) {
    const n = sources.entries.flatMap((e) => e.links).filter((l) => l.kind === 'father').length;
    if (n > 0) out.push(`hay ${n} enlace(s) de tipo 'father' sin validar porque aún no existen fuentes en sources/fathers/`);
  }
  if (refs.shrineIds === null) {
    const n = sources.entries.flatMap((e) => e.links).filter((l) => l.kind === 'shrine').length;
    if (n > 0) out.push(`hay ${n} enlace(s) de tipo 'shrine' sin validar porque aún no existen fuentes en sources/shrines/`);
  }
  const dated = sources.entries.filter((e) => e.date).length;
  if (dated < 90) out.push(`solo ${dated} entradas tienen fecha MM-DD documentada (meta recomendada: >= 90)`);
  return out;
}

const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Construye el paquete `history.es` con orden determinista de épocas y entradas. */
export function buildHistoryPack(
  sources: HistorySources,
  version: string = HISTORY_VERSION,
  retrievedAt: string = HISTORY_RETRIEVED_AT,
): HistoryPack {
  const eraOrder = new Map(HISTORY_ERAS.map((e, i) => [e, i]));
  const eras = [...sources.eras].sort((a, b) => (eraOrder.get(a.id) ?? 99) - (eraOrder.get(b.id) ?? 99));
  const entries = [...sources.entries].sort(
    (a, b) => a.year - b.year || cmpStr(a.date ?? '99-99', b.date ?? '99-99') || cmpStr(a.id, b.id),
  );
  return {
    format: PACK_FORMAT_VERSION,
    kind: 'history',
    id: HISTORY_PACK_ID,
    version,
    meta: {
      title: 'Historia de la Iglesia',
      description: 'Cronología católica desde Pentecostés hasta nuestros días, con atención especial a América Latina y México.',
      authority: 'reference',
      language: 'es',
      source: {
        name: 'Lux — Historia de la Iglesia (redacción propia con fuentes citadas)',
        license: 'Textos y resúmenes propios de Lux bajo CC BY-SA 4.0; fechas y hechos históricos de dominio público documentados en las fuentes de cada entrada.',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.es',
        provenanceUrl: 'https://github.com/YeisenK/Lux_App',
        retrievedAt,
        notes: 'Resúmenes de redacción propia, neutrales y fieles al Magisterio, con fuentes verificables en cada entrada.',
      },
    },
    eras,
    entries,
  };
}

/** Lee, valida, escribe el paquete `.json.gz`, copia `.pack` a la web y actualiza el catálogo. */
export async function runHistory(opts: RunHistoryOptions = {}): Promise<RunHistoryResult> {
  const sources = loadHistorySources(opts.dir);
  const refs = loadHistoryRefs({
    councilsFile: opts.councilsFile,
    documentsFile: opts.documentsFile,
    saintsDir: opts.saintsDir,
    catalogFile: opts.refsCatalogFile,
    fathersDir: opts.fathersDir,
    shrinesDir: opts.shrinesDir,
  });
  const errors = validateHistory(sources, refs);
  if (errors.length) throw new Error(`Fuentes de historia no válidas (${errors.length}):\n- ${errors.join('\n- ')}`);
  const warnings = historyWarnings(sources, refs);
  const pack = buildHistoryPack(sources, opts.version);
  const w = writePack(HISTORY_PACK_ID, pack, opts.packsDir);
  const webDir = opts.webDir ?? WEB_PACKS_DIR;
  mkdirSync(webDir, { recursive: true });
  const webCopy = join(webDir, w.file.replace(/\.json\.gz$/, '.pack'));
  copyFileSync(w.path, webCopy);
  const entry: CatalogEntry = {
    id: HISTORY_PACK_ID,
    kind: 'history',
    version: pack.version,
    title: pack.meta.title,
    description: pack.meta.description,
    language: 'es',
    url: `packs/${w.file}`,
    bytes: w.bytes,
    sha256: w.sha256,
    authority: 'reference',
    collection: 'Historia de la Iglesia',
    source: pack.meta.source,
  };
  upsertCatalogEntries([entry], opts.catalogFile);
  return { pack, file: w.path, bytes: w.bytes, sha256: w.sha256, webCopy, warnings };
}
