/**
 * Paquete oficial del santoral `saints.es`: lectura de `sources/saints/*.json` (un archivo por mes),
 * validación, construcción determinista y publicación (content/packs, catálogo y copia en apps/web/public/packs).
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  PACK_FORMAT_VERSION, SAINT_FACETS, type CatalogEntry, type Saint, type SaintDetail, type SaintProfile, type SaintsPack, type SaintTag,
} from '@bc/shared';
import { readCatalog, upsertCatalogEntries, writePack } from './catalog';
import { CONTENT_DIR, PKG_ROOT } from './paths';
import { WEB_PACKS_DIR, loadPrayerSources } from './prayers';

export const SAINTS_DIR = join(PKG_ROOT, 'sources', 'saints');
/** Perfiles para el descubrimiento: cada archivo es `{ "<saintId>": SaintProfile }`. */
export const SAINT_PROFILES_DIR = join(PKG_ROOT, 'sources', 'saints-profiles');
/** Fichas ampliadas: un `SaintDetail` por archivo `<id>.json`, sin `version`. */
export const SAINT_DETAIL_DIR = join(PKG_ROOT, 'sources', 'saints-detail');
/** Destino publicado de las fichas ampliadas (`content/saints/<id>.json`; las imágenes van en `img/`). */
export const CONTENT_SAINTS_DIR = join(CONTENT_DIR, 'saints');
export const SAINTS_PACK_ID = 'saints.es';
export const SAINTS_VERSION = '2026.12.11.1';

const PROFILE_FACETS = ['virtues', 'situations', 'interests', 'witness', 'spirituality'] as const;
const PROFILE_TEXT_MAX = 280;
const EVIDENCE_MAX = 220;
const REMOTE_MIN_WORDS = 80;

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RANKS = ['solemnity', 'feast', 'memorial', 'optional', 'commemoration', 'none'];
const STATUSES = ['saint', 'blessed', 'venerable', 'servant', 'mystery', 'marian'];
const COLORS = ['white', 'red', 'green', 'violet', 'rose'];
const CATEGORIES = [
  'apostle', 'evangelist', 'martyr', 'virgin', 'pastor', 'doctor', 'church_father', 'religious', 'founder', 'missionary', 'pope', 'bishop',
  'priest', 'deacon', 'lay', 'married', 'mystic', 'virgin_mary', 'angel', 'old_testament', 'blessed',
];
const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** Referencias externas contra las que se validan los vínculos. */
export interface SaintRefs {
  prayerIds: Set<string>;
  novenaIds: Set<string>;
  docIds: Set<string>;
}

const readJson = <T>(file: string): T => {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  } catch (e) {
    throw new Error(`${file}: JSON no válido (${(e as Error).message})`);
  }
};

/** Lee todos los archivos mensuales (`01.json` … `12.json`; admite otros .json). */
export function loadSaints(dir: string = SAINTS_DIR): Saint[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => {
      const v = readJson<Saint | Saint[]>(join(dir, f));
      return Array.isArray(v) ? v : [v];
    });
}

const listJson = (dir: string): string[] => readdirSync(dir).filter((f) => f.endsWith('.json')).sort();

/**
 * Lee `sources/saints-profiles/*.json` (cada archivo: `{ "<saintId>": SaintProfile }`).
 * Carpeta ausente = vacío. Error si un id de perfil se repite entre archivos.
 */
export function loadProfiles(dir: string = SAINT_PROFILES_DIR): Map<string, SaintProfile> {
  const out = new Map<string, SaintProfile>();
  if (!existsSync(dir)) return out;
  for (const f of listJson(dir)) {
    const v = readJson<Record<string, SaintProfile>>(join(dir, f));
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error(`${f}: debe ser un objeto { "<saintId>": SaintProfile }`);
    for (const [id, profile] of Object.entries(v)) {
      if (out.has(id)) throw new Error(`${f}: perfil duplicado «${id}»`);
      out.set(id, profile);
    }
  }
  return out;
}

/**
 * Lee `sources/saints-detail/<id>.json` (un `SaintDetail` por archivo, sin `version`).
 * Carpeta ausente = vacío. La clave del mapa es el nombre de archivo sin `.json`.
 */
export function loadDetails(dir: string = SAINT_DETAIL_DIR): Map<string, SaintDetail> {
  const out = new Map<string, SaintDetail>();
  if (!existsSync(dir)) return out;
  for (const f of listJson(dir)) out.set(f.slice(0, -'.json'.length), readJson<SaintDetail>(join(dir, f)));
  return out;
}

/** Serialización con claves ordenadas y sin espacios: misma entrada, misma salida. */
export function canonicalJson(v: unknown): string {
  const sortKeys = (x: unknown): unknown => {
    if (Array.isArray(x)) return x.map(sortKeys);
    if (x && typeof x === 'object') {
      const o = x as Record<string, unknown>;
      return Object.fromEntries(Object.keys(o).sort().map((k) => [k, sortKeys(o[k])]));
    }
    return x;
  };
  return JSON.stringify(sortKeys(v));
}

/** Referencias existentes: oraciones/novenas de las fuentes y paquetes `doc.*` del catálogo. */
export function loadSaintRefs(opts: { prayersDir?: string; catalogFile?: string } = {}): SaintRefs {
  const p = loadPrayerSources(opts.prayersDir);
  return {
    prayerIds: new Set(p.prayers.map((x) => x.id)),
    novenaIds: new Set(p.novenas.map((x) => x.id)),
    docIds: new Set(readCatalog(opts.catalogFile).packs.filter((x) => x.id.startsWith('doc.')).map((x) => x.id)),
  };
}

const blank = (s: unknown) => typeof s !== 'string' || s.trim() === '';
export const wordCount = (s: string) => (s.match(/\S+/g) ?? []).length;

/** Fecha MM-DD real (29-02 admitida). */
export function validMonthDay(s: string): boolean {
  const m = /^(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const mo = Number(m[1]);
  const d = Number(m[2]);
  return mo >= 1 && mo <= 12 && d >= 1 && d <= DAYS[mo - 1]!;
}

/** Valida; devuelve los errores (vacía si todo es correcto). Los avisos de longitud van aparte (`saintWarnings`). */
export function validateSaints(saints: Saint[], refs: SaintRefs): string[] {
  const errs: string[] = [];
  const ids = new Set<string>();
  const byId = new Map(saints.map((s) => [s.id, s]));
  for (const s of saints) {
    const w = `santo ${s.id}`;
    const err = (m: string) => errs.push(`${w}: ${m}`);
    if (!KEBAB.test(s.id ?? '')) errs.push(`santo «${s.id}»: id no es kebab-case`);
    if (ids.has(s.id)) errs.push(`santo duplicado: ${s.id}`);
    ids.add(s.id);
    if (blank(s.name)) err('sin nombre');
    if (!STATUSES.includes(s.status)) err(`status no válido «${s.status}»`);
    if (blank(s.summary)) err('sin resumen');
    if (blank(s.biography)) err('sin biografía');
    else if (s.remote) {
      // La biografía completa vive en la ficha ampliada; aquí solo se repite el resumen.
      if (s.biography !== s.summary) err('con remote, la biografía debe ser igual a summary');
    } else if (wordCount(s.biography) < REMOTE_MIN_WORDS) err(`biografía demasiado corta (<${REMOTE_MIN_WORDS} palabras)`);
    if (s.aliasOf !== undefined) {
      const target = byId.get(s.aliasOf);
      if (s.aliasOf === s.id) err('aliasOf apunta a sí mismo');
      else if (!target) err(`aliasOf apunta a un santo inexistente «${s.aliasOf}»`);
      else if (target.aliasOf !== undefined) err(`aliasOf apunta a otro alias «${s.aliasOf}»`);
    }
    if (!s.categories?.length && s.status !== 'mystery') err('sin categorías');
    for (const c of s.categories ?? []) if (!CATEGORIES.includes(c)) err(`categoría no válida «${c}»`);
    if (!s.celebrations?.length) err('sin celebraciones');
    const seen = new Set<string>();
    for (const c of s.celebrations ?? []) {
      if (!validMonthDay(c.date)) err(`fecha no válida «${c.date}» (se espera MM-DD)`);
      if (!RANKS.includes(c.rank)) err(`rango no válido «${c.rank}»`);
      if (blank(c.calendar)) err('celebración sin calendario');
      if (blank(c.title)) err('celebración sin título');
      if (c.color && !COLORS.includes(c.color)) err(`color no válido «${c.color}»`);
      const k = `${c.calendar}|${c.date}`;
      if (seen.has(k)) err(`celebración repetida ${k}`);
      seen.add(k);
    }
    if (s.century !== undefined && !(Number.isInteger(s.century) && s.century >= 1 && s.century <= 21)) err(`siglo no válido ${s.century}`);
    if (!s.sources?.length) err('sources vacío');
    for (const r of s.sources ?? []) {
      if (blank(r.label)) err('fuente sin etiqueta');
      if (r.url !== undefined && !/^https?:\/\/\S+$/.test(r.url)) err(`URL de fuente no válida «${r.url}»`);
    }
    if (s.patronages?.length && !(s.sources ?? []).length) err('patronazgos sin fuentes');
    for (const p of s.prayers ?? []) if (!refs.prayerIds.has(p)) err(`oración inexistente «${p}»`);
    for (const n of s.novenas ?? []) if (!refs.novenaIds.has(n)) err(`novena inexistente «${n}»`);
    for (const x of s.works ?? []) {
      if (blank(x.title)) err('obra sin título');
      if (x.docId !== undefined && !refs.docIds.has(x.docId)) err(`docId inexistente «${x.docId}»`);
    }
    if (s.unverified !== undefined && typeof s.unverified !== 'boolean') err('unverified debe ser booleano');
  }
  return errs;
}

/** Avisos no bloqueantes: biografías fuera del rango 300-900 palabras. */
export function saintWarnings(saints: Saint[]): string[] {
  const out: string[] = [];
  for (const s of saints) {
    if (s.remote) continue; // su biografía completa está en la ficha ampliada
    const n = wordCount(s.biography ?? '');
    if (n < 300) out.push(`${s.id}: biografía de ${n} palabras (<300)`);
    else if (n > 900) out.push(`${s.id}: biografía de ${n} palabras (>900)`);
  }
  return out;
}

const isHttpUrl = (u: unknown) => typeof u === 'string' && /^https?:\/\/\S+$/.test(u);

/** Valida los perfiles: santo existente, vocabularios cerrados, evidencia por etiqueta y enseñanza. */
export function validateProfiles(profiles: Map<string, SaintProfile>, saintIds: Set<string>): string[] {
  const errs: string[] = [];
  for (const [id, p] of profiles) {
    const w = `perfil ${id}`;
    const err = (m: string) => errs.push(`${w}: ${m}`);
    if (!saintIds.has(id)) err('el santo no existe');
    if (!p || typeof p !== 'object') {
      err('perfil no válido');
      continue;
    }
    const labels = new Set<SaintTag>();
    for (const facet of PROFILE_FACETS) {
      const values = p[facet];
      if (!Array.isArray(values)) {
        err(`${facet} debe ser una lista (vacía si no hay ninguna)`);
        continue;
      }
      const vocab = SAINT_FACETS[facet] as Record<string, string>;
      const seen = new Set<string>();
      for (const x of values) {
        if (!Object.prototype.hasOwnProperty.call(vocab, x)) err(`${facet}: id fuera del vocabulario «${x}»`);
        if (seen.has(x)) err(`${facet}: id repetido «${x}»`);
        seen.add(x);
        labels.add(`${facet}:${x}` as SaintTag);
      }
    }
    if ((p.virtues ?? []).length < 2) err('se exigen al menos 2 virtudes');
    if (blank(p.teaching)) err('sin enseñanza');
    else if (p.teaching.length > PROFILE_TEXT_MAX) err(`enseñanza de más de ${PROFILE_TEXT_MAX} caracteres (${p.teaching.length})`);
    const evidence: Partial<Record<string, string>> = p.evidence ?? {};
    for (const tag of labels) {
      const e = evidence[tag];
      if (blank(e)) err(`etiqueta «${tag}» sin evidence`);
      else if (e!.length > EVIDENCE_MAX) err(`evidence de «${tag}» de más de ${EVIDENCE_MAX} caracteres`);
    }
    for (const tag of Object.keys(evidence)) if (!labels.has(tag as SaintTag)) err(`evidence de una etiqueta ausente «${tag}»`);
  }
  return errs;
}

/**
 * Valida las fichas ampliadas (clave = nombre de archivo) contra el santoral.
 * Comprueba también que todo santo `remote` tenga ficha con biografía completa.
 * `contentSaintsDir` es donde debe estar la imagen (`img/<id>.webp`).
 */
export function validateDetails(details: Map<string, SaintDetail>, saints: Saint[], opts: { contentSaintsDir?: string } = {}): string[] {
  const errs: string[] = [];
  const contentDir = opts.contentSaintsDir ?? CONTENT_SAINTS_DIR;
  const byId = new Map(saints.map((s) => [s.id, s]));
  const detailIds = new Set<string>();
  for (const [stem, d] of details) {
    const w = `ficha ${stem}`;
    const err = (m: string) => errs.push(`${w}: ${m}`);
    if (d.id !== stem) err(`el id «${d.id}» no coincide con el nombre de archivo`);
    detailIds.add(d.id);
    if (d.format !== 1) err('format debe ser 1');
    const saint = byId.get(d.id);
    if (!saint) err('el santo no existe');
    if (!d.prayers?.length) err('sin oraciones');
    if (!d.reflections?.length) err('sin reflexiones');
    const urlOf = (where: string, u: unknown) => {
      if (u !== undefined && !isHttpUrl(u)) err(`URL no válida en ${where} «${String(u)}»`);
    };
    for (const p of d.prayers ?? []) {
      if (p.nature !== 'lux' && blank(p.source?.label)) err(`oración «${p.title}» sin fuente con etiqueta (nature ${p.nature})`);
      urlOf(`oración «${p.title}»`, p.source?.url);
    }
    for (const q of d.quotes ?? []) {
      if (blank(q.source?.label)) err(`cita sin fuente con etiqueta «${q.text?.slice(0, 40)}»`);
      urlOf('cita', q.source?.url);
    }
    if (!d.certainty?.documented?.length) err('certainty.documented vacío');
    if (!d.sources?.length) err('sources vacío');
    for (const r of d.sources ?? []) urlOf(`fuente «${r.label}»`, r.url);
    if (d.image) {
      if (d.image.file !== `img/${d.id}.webp`) err(`image.file debe ser «img/${d.id}.webp» (es «${d.image.file}»)`);
      else if (!existsSync(join(contentDir, d.image.file))) err(`imagen inexistente en content/saints/${d.image.file}`);
      urlOf('image.sourceUrl', d.image.sourceUrl);
    }
    if (saint) {
      if (saint.remote) {
        if (wordCount(d.biography ?? '') < REMOTE_MIN_WORDS) err(`biografía de ${REMOTE_MIN_WORDS} palabras o más (santo remote)`);
      } else if (d.biography !== undefined) err('biography solo puede venir si el santo es remote');
    }
  }
  for (const s of saints) if (s.remote && !detailIds.has(s.id)) errs.push(`santo ${s.id}: remote sin ficha ampliada`);
  return errs;
}

/** Orden determinista por id. Incorpora perfiles y marca `detail` en los santos con ficha. */
export function buildSaintsPack(
  saints: Saint[],
  version: string = SAINTS_VERSION,
  retrievedAt = `${version.replace(/\./g, '-')}T00:00:00.000Z`,
  extras: { profiles?: Map<string, SaintProfile>; details?: Map<string, SaintDetail> } = {},
) {
  const detailIds = new Set([...(extras.details?.values() ?? [])].map((d) => d.id));
  const withExtras = saints.map((s): Saint => {
    const out: Saint = { ...s };
    delete out.profile;
    delete out.detail;
    const profile = extras.profiles?.get(s.id) ?? s.profile;
    if (profile) out.profile = profile;
    if (detailIds.has(s.id)) out.detail = true;
    return out;
  });
  const sorted = withExtras.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return {
    format: PACK_FORMAT_VERSION,
    kind: 'saints' as const,
    id: SAINTS_PACK_ID,
    version,
    language: 'es',
    meta: {
      title: 'Santoral',
      description: 'Santos del Calendario Romano General, del Propio de México y santos hispanos y latinoamericanos, con biografías y fuentes, en español.',
      license: 'CC BY-SA 4.0 (textos propios)',
      attribution: 'Libre Biblia — redacción propia a partir de fuentes citadas en cada ficha.',
      authority: 'devotional',
      language: 'es',
      source: {
        name: 'Libre Biblia — santoral (textos propios con fuentes citadas)',
        license: 'CC BY-SA 4.0 (textos propios); datos históricos de dominio público o de fuentes citadas en cada ficha.',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.es',
        provenanceUrl: 'https://github.com/YeisenK/Lux_App/tree/main/tools/ingest/sources/saints',
        retrievedAt,
        notes: 'Biografías redactadas a partir de las fuentes de cada santo; las fichas con unverified muestran un aviso. No es texto litúrgico oficial.',
      },
    },
    saints: sorted,
  } satisfies SaintsPack & { format: number };
}

export interface SaintsBuildResult {
  pack: ReturnType<typeof buildSaintsPack>;
  file: string;
  bytes: number;
  sha256: string;
  webCopy: string;
  warnings: string[];
  /** Fichas ampliadas publicadas en content/saints/ y las que se borraron por no tener fuente. */
  details: string[];
  removed: string[];
}

export interface SaintsRunOptions {
  version?: string;
  dir?: string;
  packsDir?: string;
  webDir?: string;
  catalogFile?: string;
  prayersDir?: string;
  profilesDir?: string;
  detailsDir?: string;
  contentSaintsDir?: string;
}

/**
 * Lee, valida, escribe el paquete, actualiza el catálogo, copia el archivo a la app web
 * y publica las fichas ampliadas en content/saints/ (borrando las que ya no tengan fuente; nunca toca img/).
 */
export function runSaints(opts: SaintsRunOptions = {}): SaintsBuildResult {
  const saints = loadSaints(opts.dir);
  const profiles = loadProfiles(opts.profilesDir);
  const details = loadDetails(opts.detailsDir);
  const contentSaintsDir = opts.contentSaintsDir ?? CONTENT_SAINTS_DIR;
  const errors = [
    ...validateSaints(saints, loadSaintRefs({ prayersDir: opts.prayersDir, catalogFile: opts.catalogFile })),
    ...validateProfiles(profiles, new Set(saints.map((s) => s.id))),
    ...validateDetails(details, saints, { contentSaintsDir }),
  ];
  if (errors.length) throw new Error(`Fuentes del santoral no válidas (${errors.length}):\n- ${errors.join('\n- ')}`);
  const pack = buildSaintsPack(saints, opts.version, undefined, { profiles, details });
  const w = writePack(SAINTS_PACK_ID, pack, opts.packsDir);
  const webDir = opts.webDir ?? WEB_PACKS_DIR;
  mkdirSync(webDir, { recursive: true });
  const webCopy = join(webDir, w.file.replace(/\.json\.gz$/, '.pack'));
  copyFileSync(w.path, webCopy);
  const entry: CatalogEntry = {
    id: SAINTS_PACK_ID,
    kind: 'saints' as never, // PackKind lo amplía L2; hasta entonces se fuerza el tipo
    version: pack.version,
    title: pack.meta.title,
    description: pack.meta.description,
    language: 'es',
    url: `packs/${w.file}`,
    bytes: w.bytes,
    sha256: w.sha256,
    authority: 'devotional',
    collection: 'Santoral',
    source: pack.meta.source,
  };
  upsertCatalogEntries([entry], opts.catalogFile);

  // Fichas ampliadas: content/saints/<id>.json (compacto, determinista) y limpieza de las que ya no tienen fuente.
  const published: string[] = [];
  const removed: string[] = [];
  const keep = new Set<string>();
  for (const d of details.values()) {
    const name = `${d.id}.json`;
    keep.add(name);
    mkdirSync(contentSaintsDir, { recursive: true });
    const file = join(contentSaintsDir, name);
    writeFileSync(file, canonicalJson({ ...d, version: pack.version }));
    published.push(file);
  }
  if (existsSync(contentSaintsDir)) {
    // Solo archivos .json de primer nivel: img/ y el resto quedan intactos.
    for (const f of listJson(contentSaintsDir)) {
      if (keep.has(f)) continue;
      rmSync(join(contentSaintsDir, f));
      removed.push(join(contentSaintsDir, f));
    }
  }
  return { pack, file: w.path, bytes: w.bytes, sha256: w.sha256, webCopy, warnings: saintWarnings(saints), details: published, removed };
}
