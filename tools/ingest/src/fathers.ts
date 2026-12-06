/**
 * Paquete `fathers.es`: los 38 Doctores de la Iglesia y los principales Padres apostólicos,
 * griegos, latinos y sirios. Lee `tools/ingest/sources/fathers/`, valida fichas,
 * órdenes de proclamación (1-38), referencias al santoral y al catálogo, construye el paquete
 * determinista por `(century, id)` y lo publica en `content/packs`, `apps/web/public/packs` y `catalog.json`.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  PACK_FORMAT_VERSION,
  assertPack,
  type CatalogEntry,
  type Father,
  type FatherGroup,
  type FatherPortrait,
  type FathersPack,
} from '@bc/shared';
import { readCatalog, upsertCatalogEntries, writePack } from './catalog';
import { PKG_ROOT } from './paths';
import { WEB_PACKS_DIR } from './prayers';
import { loadSaints } from './saints';

export const FATHERS_DIR = join(PKG_ROOT, 'sources', 'fathers');
export const FATHERS_PACK_ID = 'fathers.es';
export const FATHERS_VERSION = '2026.12.06';
export const FATHERS_RETRIEVED_AT = '2026-12-02T00:00:00.000Z';
export const DOCTORS_COUNT = 38;
/** Retratos de dominio público fuera del santoral (los escribe `node tools/art/fetch-portraits.mjs`). */
export const PORTRAITS_FILE = join(PKG_ROOT, 'sources', 'portraits', 'fathers.json');

export const FATHER_GROUPS: FatherGroup[] = ['apostolico', 'griego', 'latino', 'sirio', 'doctor'];
const GROUP_SET = new Set<string>(FATHER_GROUPS);
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const URL_RE = /^https?:\/\/\S+$/i;
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export interface FatherRefs {
  saintIds: Set<string>;
  docIds: Set<string>;
}

export interface RunFathersOptions {
  version?: string;
  dir?: string;
  packsDir?: string;
  webDir?: string;
  catalogFile?: string;
  refsCatalogFile?: string;
  saintsDir?: string;
  portraitsFile?: string;
  fetch?: boolean;
}

export interface RunFathersResult {
  pack: FathersPack;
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
const cmpStr = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Comprueba una fecha 'YYYY-MM-DD' real (respetando bisiestos). */
export function isValidIsoDate(s: string): boolean {
  const m = ISO_DATE.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12) return false;
  const max = mo === 2 && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 28 : DAYS_IN_MONTH[mo - 1]!;
  return d >= 1 && d <= max;
}

/** Cuenta oraciones terminadas en puntuación final (ignorando abreviaturas habituales, con soporte Unicode). */
export function countSentences(text: string): number {
  const cleaned = text
    .trim()
    .replace(/\.\.\./g, '…')
    .replace(/(?<![\p{L}\p{N}])n\.º/giu, 'nº')
    .replace(/(?<![\p{L}\p{N}])(?:d|a)\.?\s*C\./gu, 'dC')
    .replace(/(?<![\p{L}\p{N}])(?:p\.?\s*ej|c|ca|s|ss|cf|v|núm|art|cap|vol|ed|etc|op|cit|fol|ms)\./giu, '$1');
  const matches = cleaned.match(/[^.!?]+[.!?]+(?:[»"')]*)/g);
  return matches ? matches.length : 0;
}

/** Carga todos los archivos .json de `dir` (por defecto `tools/ingest/sources/fathers/`). */
export function loadFathersSources(dir: string = FATHERS_DIR): Father[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => {
      const raw = readJson<unknown>(join(dir, f));
      if (Array.isArray(raw)) return raw as Father[];
      if (raw && typeof raw === 'object' && Array.isArray((raw as { fathers?: unknown }).fathers)) {
        return (raw as { fathers: Father[] }).fathers;
      }
      throw new Error(`${f}: se esperaba un arreglo de fichas o { fathers: [...] }`);
    });
}

/** Fusiona los retratos de `sources/portraits/fathers.json` en las fichas que no traen uno propio. */
export function applyPortraits(fathers: Father[], file: string = PORTRAITS_FILE): Father[] {
  if (!existsSync(file)) return fathers;
  const data = readJson<Record<string, FatherPortrait>>(file);
  return fathers.map((f) => (f.portrait || !data[f.id] ? f : { ...f, portrait: data[f.id] }));
}

/** Carga los ids del santoral (`saints.es`) y documentos (`doc.*`) del catálogo. */
export function loadFatherRefs(opts: { saintsDir?: string; catalogFile?: string } = {}): FatherRefs {
  const saints = loadSaints(opts.saintsDir);
  const catalog = readCatalog(opts.catalogFile);
  return {
    saintIds: new Set(saints.map((s) => s.id)),
    docIds: new Set(catalog.packs.filter((p) => p.id.startsWith('doc.')).map((p) => p.id)),
  };
}

/** Valida una lista de fichas de Padres y Doctores; devuelve los errores encontrados. */
export function validateFathers(
  fathers: Father[],
  refs: FatherRefs,
  opts: { checkDoctorCount?: boolean } = {},
): string[] {
  const errs: string[] = [];
  const checkDoctorCount = opts.checkDoctorCount ?? true;
  const ids = new Set<string>();
  const doctorOrders = new Map<number, string>();
  let doctorCount = 0;

  for (const f of fathers) {
    const w = `padre ${f.id || '(sin id)'}`;
    const err = (m: string) => errs.push(`${w}: ${m}`);

    if (!KEBAB.test(f.id ?? '')) errs.push(`padre «${f.id}»: id no es kebab-case`);
    if (ids.has(f.id)) errs.push(`padre duplicado: ${f.id}`);
    ids.add(f.id);

    if (blank(f.name)) err('sin nombre');
    if (!Number.isInteger(f.century) || f.century < 1 || f.century > 20) {
      err(`siglo no válido (${String(f.century)}; se espera entero 1-20)`);
    }

    if (!Array.isArray(f.groups) || f.groups.length === 0) {
      err('sin grupos en groups');
    } else {
      const seenGroups = new Set<string>();
      for (const g of f.groups) {
        if (!GROUP_SET.has(g)) err(`grupo no válido «${String(g)}»`);
        if (seenGroups.has(g)) err(`grupo duplicado «${g}»`);
        seenGroups.add(g);
      }
    }

    const hasDoctorGroup = Array.isArray(f.groups) && f.groups.includes('doctor');
    if (hasDoctorGroup && !f.doctor) err('tiene grupo «doctor» pero falta el objeto doctor');
    if (!hasDoctorGroup && f.doctor) err('tiene objeto doctor pero falta «doctor» en groups');

    if (f.doctor) {
      doctorCount++;
      const d = f.doctor;
      if (!Number.isInteger(d.order) || d.order < 1 || d.order > DOCTORS_COUNT) {
        err(`orden de doctor fuera de rango 1-${DOCTORS_COUNT} (${String(d.order)})`);
      } else if (doctorOrders.has(d.order)) {
        err(`orden de doctor duplicado ${d.order} (ya asignado a ${doctorOrders.get(d.order)})`);
      } else {
        doctorOrders.set(d.order, f.id);
      }
      if (!Number.isInteger(d.year) || d.year < 1000 || d.year > 2026) {
        err(`año de proclamación no válido (${String(d.year)})`);
      }
      if (d.date !== undefined && !isValidIsoDate(d.date)) {
        err(`fecha de proclamación no válida «${d.date}» (se espera YYYY-MM-DD)`);
      }
      if (blank(d.pope)) err('doctor sin papa que lo proclamó');
      if (!d.source || blank(d.source.label)) err('doctor sin source.label');
      if (d.source?.url !== undefined && !URL_RE.test(d.source.url)) {
        err(`URL de doctor.source no válida «${d.source.url}»`);
      }
    }

    const bio = (f.bio ?? '').trim();
    if (!bio) {
      err('sin biografía');
    } else {
      const sc = countSentences(bio);
      if (sc < 5 || sc > 8) err(`biografía debe tener 5-8 frases (tiene ${sc})`);
    }

    if (!Array.isArray(f.ideas) || f.ideas.length < 3) {
      err(`ideas insuficientes (${Array.isArray(f.ideas) ? f.ideas.length : 0}; mínimo 3)`);
    } else {
      for (const idea of f.ideas) if (blank(idea)) err('idea vacía en ideas');
    }

    if (!Array.isArray(f.works) || f.works.length < 1) {
      err('works vacío (mínimo 1 obra)');
    } else {
      for (const wk of f.works) {
        if (!wk || blank(wk.title)) err('obra sin título');
        if (wk?.docId !== undefined && !refs.docIds.has(wk.docId)) {
          err(`docId inexistente en el catálogo «${wk.docId}»`);
        }
      }
    }

    if (!Array.isArray(f.quotes)) {
      err('quotes debe ser un arreglo de 0-4 citas');
    } else {
      if (f.quotes.length > 4) {
        err(`quotes debe tener 0-4 citas verificadas (tiene ${f.quotes.length})`);
      }
      for (const q of f.quotes) {
        if (!q || blank(q.text)) err('cita sin texto');
        if (!q || blank(q.work)) err('cita sin obra (work)');
        if (!q || blank(q.ref)) err('cita sin referencia exacta (ref)');
        if (!q || blank(q.translation)) err('cita sin declaración de traducción (translation)');
        if (q?.url !== undefined && !URL_RE.test(q.url)) err(`URL de cita no válida «${q.url}»`);
      }
    }

    if (f.saintId !== undefined && !refs.saintIds.has(f.saintId)) {
      err(`saintId inexistente en saints.es «${f.saintId}»`);
    }

    if (!Array.isArray(f.sources) || f.sources.length < 1) {
      err('sources vacío');
    } else {
      for (const r of f.sources) {
        if (!r || blank(r.label)) err('fuente sin etiqueta');
        if (r?.url !== undefined && !URL_RE.test(r.url)) err(`URL de fuente no válida «${r.url}»`);
      }
    }

    if (f.portrait !== undefined) {
      const p = f.portrait;
      if (blank(p.src) || blank(p.file) || blank(p.artist) || blank(p.license) || !URL_RE.test(p.sourceUrl ?? '')) {
        err('portrait incompleto');
      }
    }

    if (f.unverified !== undefined && typeof f.unverified !== 'boolean') {
      err('unverified debe ser booleano');
    }
  }

  if (checkDoctorCount) {
    if (doctorCount !== DOCTORS_COUNT) {
      errs.push(`doctores: deben ser exactamente ${DOCTORS_COUNT} (hay ${doctorCount})`);
    }
    for (let o = 1; o <= DOCTORS_COUNT; o++) {
      if (!doctorOrders.has(o)) errs.push(`doctores: falta el orden de proclamación ${o}`);
    }
  }

  return errs;
}

/** Avisos editoriales no bloqueantes (longitud de biografía fuera de 300-950 caracteres). */
export function fatherWarnings(fathers: Father[]): string[] {
  const out: string[] = [];
  for (const f of fathers) {
    const len = (f.bio ?? '').trim().length;
    if (len < 300) out.push(`${f.id}: biografía breve (${len} caracteres; recomendado >= 300)`);
    else if (len > 950) out.push(`${f.id}: biografía extensa (${len} caracteres; recomendado <= 950)`);
  }
  return out;
}

/** Construye el paquete `fathers.es` ordenado de forma determinista por `(century, id)`. */
export function buildFathersPack(
  fathers: Father[],
  version: string = FATHERS_VERSION,
  retrievedAt: string = FATHERS_RETRIEVED_AT,
): FathersPack {
  const sorted = [...fathers].sort((a, b) => a.century - b.century || cmpStr(a.id, b.id));
  return {
    format: PACK_FORMAT_VERSION,
    kind: 'fathers',
    id: FATHERS_PACK_ID,
    version,
    meta: {
      title: 'Padres y Doctores de la Iglesia',
      description: 'Los 38 Doctores de la Iglesia y los principales Padres apostólicos, griegos, latinos y sirios, con biografías, ideas clave, obras y citas verificadas.',
      authority: 'patristic',
      language: 'es',
      source: {
        name: 'Lux — Padres y Doctores de la Iglesia (redacción propia y citas en dominio público)',
        license: 'Biografías e ideas clave de redacción propia bajo CC BY-SA 4.0; textos originales y citas patrísticas en dominio público con traducción declarada en cada ficha.',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.es',
        provenanceUrl: 'https://github.com/YeisenK/Lux_App',
        retrievedAt,
        notes: 'Datos históricos contrastados con documentos pontificios (vatican.va) y la Catholic Encyclopedia; citas verificadas con obra y sección exactas.',
      },
    },
    fathers: sorted,
  };
}

/** Lee, valida, construye, escribe `.json.gz`, copia `.pack` a la web y actualiza el catálogo. */
export async function runFathers(opts: RunFathersOptions = {}): Promise<RunFathersResult> {
  const fathers = applyPortraits(loadFathersSources(opts.dir), opts.portraitsFile);
  const refs = loadFatherRefs({ saintsDir: opts.saintsDir, catalogFile: opts.refsCatalogFile });
  const errors = validateFathers(fathers, refs);
  if (errors.length) throw new Error(`Fuentes de Padres no válidas (${errors.length}):\n- ${errors.join('\n- ')}`);
  const warnings = fatherWarnings(fathers);
  const pack = buildFathersPack(fathers, opts.version);
  assertPack(JSON.parse(JSON.stringify(pack)));
  const w = writePack(FATHERS_PACK_ID, pack, opts.packsDir);
  const webDir = opts.webDir ?? WEB_PACKS_DIR;
  mkdirSync(webDir, { recursive: true });
  const webCopy = join(webDir, w.file.replace(/\.json\.gz$/, '.pack'));
  copyFileSync(w.path, webCopy);
  const entry: CatalogEntry = {
    id: FATHERS_PACK_ID,
    kind: 'fathers',
    version: pack.version,
    title: pack.meta.title,
    description: pack.meta.description,
    language: 'es',
    url: `packs/${w.file}`,
    bytes: w.bytes,
    sha256: w.sha256,
    authority: 'patristic',
    collection: 'Padres de la Iglesia',
    source: pack.meta.source,
  };
  upsertCatalogEntries([entry], opts.catalogFile);
  return { pack, file: w.path, bytes: w.bytes, sha256: w.sha256, webCopy, warnings };
}
