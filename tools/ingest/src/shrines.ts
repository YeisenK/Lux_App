/**
 * Paquete `shrines.es`: mapa de santuarios católicos (México, América Latina, España y el mundo).
 *
 * Modo offline (por defecto): combina `sources/shrines/curated.json` y `sources/shrines/wikidata-raw.json`,
 * valida todos los campos, construye el paquete determinista `shrines.es`, lo escribe en `content/packs/`,
 * copia `.pack` a `apps/web/public/packs/` y actualiza `content/catalog.json`.
 *
 * Modo `--fetch` (`opts.fetch === true`): consulta Wikidata SPARQL y Wikimedia Commons API para poblar
 * `sources/shrines/wikidata-raw.json` con coordenadas, país, web oficial, Wikipedia y metadatos de imagen
 * verificando estrictamente licencias libres.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  PACK_FORMAT_VERSION,
  type CatalogEntry,
  type DedicationGroup,
  type Shrine,
  type ShrineImage,
  type ShrineType,
  type ShrinesPack,
  type SourceRef,
} from '@bc/shared';
import { upsertCatalogEntries, writePack } from './catalog';
import { PKG_ROOT } from './paths';
import { WEB_PACKS_DIR } from './prayers';
import { validMonthDay } from './saints';

export const SHRINES_DIR = join(PKG_ROOT, 'sources', 'shrines');
export const SHRINES_PACK_ID = 'shrines.es';
export const SHRINES_VERSION = '2026.12.02';

const USER_AGENT = 'LuxContentBot/1.0 (catalogo catolico offline; https://github.com/YeisenK/Lux_App)';
const SPARQL_ENDPOINT = 'https://query.wikidata.org/sparql';
const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
const FETCH_DELAY_MS = 1600;
const SPARQL_BATCH_SIZE = 40;
const COMMONS_BATCH_SIZE = 40;

const KEBAB_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const QID_RE = /^Q[1-9]\d*$/;
const ISO2_RE = /^[a-z]{2}$/;
const HTTP_URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
const WIKIPEDIA_URL_RE = /^https:\/\/[a-z-]+\.wikipedia\.org\/wiki\/\S+$/i;
const UPLOAD_THUMB_PREFIX = 'https://upload.wikimedia.org/';
const COMMONS_PAGE_PREFIX = 'https://commons.wikimedia.org/wiki/File:';

export const SHRINE_TYPES: ShrineType[] = [
  'basilica-mayor',
  'basilica-menor',
  'catedral',
  'santuario',
  'lugar-peregrinacion',
  'templo',
];

export const DEDICATION_GROUPS: DedicationGroup[] = ['mariana', 'cristologica', 'santo', 'otra'];

export interface ShrineCurated {
  id: string;
  name: string;
  types: ShrineType[];
  dedication?: string;
  dedicationGroup?: DedicationGroup;
  country: string;
  region?: string;
  city?: string;
  description: string;
  feast?: { label: string; date?: string };
  wikidata: string;
  /** Coordenadas de respaldo verificadas cuando el ítem en Wikidata aún carece de P625 */
  coordOverride?: [number, number];
  /** Permite conservar una URL verificada o descartar explícitamente una P856 rota/obsoleta */
  websiteOverride?: string | null;
}

export interface WikidataImageRaw {
  file: string;
  page: string;
  thumb: string;
  artist: string;
  license: string;
  licenseUrl?: string;
}

export interface WikidataShrineRaw {
  qid: string;
  lat: number;
  lon: number;
  countries: string[];
  wikipedia?: string;
  website?: string;
  image?: WikidataImageRaw;
}

export interface WikidataRawFile {
  retrievedAt: string;
  byQid: Record<string, WikidataShrineRaw>;
}

export interface ValidateShrinesOptions {
  rawByQid?: Record<string, WikidataShrineRaw>;
  requireRaw?: boolean;
  minTotal?: number;
  minMexico?: number;
}

export interface RunShrinesOpts {
  version?: string;
  dir?: string;
  packsDir?: string;
  webDir?: string;
  catalogFile?: string;
  fetch?: boolean;
  minTotal?: number;
  minMexico?: number;
}

export interface RunShrinesResult {
  pack: ShrinesPack;
  file: string;
  bytes: number;
  sha256: string;
  webCopy: string;
  warnings: string[];
}

/** Cajas geográficas [minLat, maxLat, minLon, maxLon] para detectar coordenadas erróneas o invertidas. */
const COUNTRY_BBOXES: Record<string, Array<[number, number, number, number]>> = {
  mx: [[14.0, 33.0, -118.5, -86.5]],
  es: [
    [35.0, 44.0, -9.5, 4.5], // Península, Baleares, Ceuta y Melilla
    [27.5, 29.5, -18.5, -13.3], // Canarias
  ],
  va: [[41.8, 42.0, 12.4, 12.6]],
  it: [[36.5, 47.2, 6.5, 18.6]],
  fr: [[41.3, 51.2, -5.2, 9.6]],
  pt: [
    [36.9, 42.2, -9.6, -6.1],
    [32.6, 39.8, -31.5, -16.2],
  ],
  pl: [[49.0, 54.9, 14.1, 24.2]],
  de: [[47.2, 55.1, 5.8, 15.1]],
  at: [[46.3, 49.1, 9.5, 17.2]],
  ie: [[51.4, 55.5, -10.6, -5.9]],
  gb: [[49.9, 60.9, -8.7, 1.8]],
  il: [[29.4, 33.4, 34.2, 35.9]],
  ps: [[31.2, 32.6, 34.2, 35.6]],
  br: [[-33.8, 5.3, -74.0, -34.7]],
  ar: [[-55.2, -21.7, -73.6, -53.6]],
  co: [[-4.3, 13.5, -81.8, -66.8]],
  pe: [[-18.4, 0.1, -81.4, -68.6]],
  cl: [[-56.0, -17.4, -75.7, -66.4]],
  ve: [[0.6, 12.3, -73.4, -59.7]],
  ec: [[-5.1, 1.5, -81.1, -75.1]],
  bo: [[-22.9, -9.6, -69.7, -57.4]],
  py: [[-27.6, -19.2, -62.7, -54.2]],
  uy: [[-35.1, -30.0, -58.5, -53.0]],
  cr: [[8.0, 11.3, -86.0, -82.5]],
  gt: [[13.7, 17.9, -92.3, -88.2]],
  sv: [[13.1, 14.5, -90.2, -87.6]],
  hn: [[12.9, 16.6, -89.4, -83.1]],
  ni: [[10.7, 15.1, -87.7, -83.1]],
  pa: [[7.1, 9.7, -83.1, -77.1]],
  cu: [[19.8, 23.3, -85.0, -74.1]],
  do: [[17.4, 20.0, -72.1, -68.3]],
  pr: [[17.8, 18.6, -67.3, -65.2]],
  us: [[24.5, 49.5, -125.0, -66.9]],
  ca: [[41.6, 70.0, -141.0, -52.6]],
  ci: [[4.3, 10.8, -8.6, -2.4]],
  in: [[6.7, 35.6, 68.1, 97.4]],
  ph: [[4.5, 21.2, 116.9, 126.6]],
  jp: [[24.0, 45.6, 122.9, 146.0]],
  kr: [[33.1, 38.7, 124.6, 131.0]],
};

/** Equivalencias explícitas entre país curado y P17 de Wikidata (p. ej. basílicas extraterritoriales o Tierra Santa). */
const COUNTRY_EQUIVALENTS: ReadonlyArray<ReadonlySet<string>> = [
  new Set(['va', 'it']),
  new Set(['il', 'ps']),
  new Set(['pr', 'us']),
];

const blank = (s: unknown): boolean => typeof s !== 'string' || s.trim() === '';
const round5 = (n: number): number => Math.round(n * 100_000) / 100_000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const readJson = <T>(file: string): T => {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  } catch (e) {
    throw new Error(`${file}: JSON no válido (${(e as Error).message})`);
  }
};

const HTML_ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  aacute: 'á',
  eacute: 'é',
  iacute: 'í',
  oacute: 'ó',
  uacute: 'ú',
  ntilde: 'ñ',
  uuml: 'ü',
  Aacute: 'Á',
  Eacute: 'É',
  Iacute: 'Í',
  Oacute: 'Ó',
  Uacute: 'Ú',
  Ntilde: 'Ñ',
  Uuml: 'Ü',
  ndash: '–',
  mdash: '—',
  laquo: '«',
  raquo: '»',
};

export function cleanHtmlText(input: string): string {
  const withoutTags = input.replace(/<[^>]*>/g, ' ');
  const decoded = withoutTags
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&([a-zA-Z]+);/g, (m, name) => HTML_ENTITIES[name] ?? m);
  return decoded.replace(/\s+/g, ' ').trim();
}

const UNKNOWN_ARTIST_RE = /^(?:unknown(?:\s+author)?(?:\s+unknown(?:\s+author)?)?|autor\s+desconocido|desconocido|anonymous|anon)$/i;
const MADE_BY_RE = /^this\s+(?:illustration|image|photograph|photo|file|work)\s+was\s+(?:made|created|taken)\s+by\s+([^.(]+?)(?:\s*[.(]|$)/i;
const NO_MACHINE_AUTHOR_RE = /^no\s+machine-readable\s+author\s+provided\.?\s+([^\s]+)\s+assumed\s*\([^)]*\)\.?$/i;

/** Normaliza el campo `Artist` de Wikimedia Commons eliminando HTML, duplicados y plantillas legales extensas. */
export function cleanCommonsArtist(rawArtist: string): string {
  const text = cleanHtmlText(rawArtist);
  if (!text) return '';
  if (UNKNOWN_ARTIST_RE.test(text)) return 'Autor desconocido';
  const madeBy = MADE_BY_RE.exec(text);
  if (madeBy?.[1]) return madeBy[1].trim();
  const assumed = NO_MACHINE_AUTHOR_RE.exec(text);
  if (assumed?.[1]) return assumed[1].replace(/~commonswiki$/i, '').trim();
  return text.replace(/\s*[.,;:]\s*$/, '').trim();
}

const DISALLOWED_LICENSE_RE = /\b(fair\s*use|non-?free|copyrighted|all\s+rights\s+reserved|no\s+license|restricted)\b|by-(?:nc|nd)\b/i;
const ALLOWED_LICENSE_RE = /^(?:public\s+domain|pd(?:-[a-z0-9._-]+)*|cc0(?:\s+1\.0)?|cc[\s-]+by(?:[\s-]+sa)?(?:[\s-]+\d+(?:\.\d+)?)?(?:[\s-]+[a-z]{2,3}(?:-[a-z]{2})?)?(?:\s*,\s*.*)?)$/i;
const PUBLIC_DOMAIN_OR_CC0_RE = /^(?:public\s+domain|pd(?:-[a-z0-9._-]+)*|cc0(?:\s+1\.0)?)$/i;

/** Acepta solo licencias libres verificadas: Public domain, PD-..., CC0, CC BY..., CC BY-SA... */
export function isAllowedFreeLicense(license: string): boolean {
  const norm = license.replace(/\s+/g, ' ').trim();
  if (!norm || DISALLOWED_LICENSE_RE.test(norm)) return false;
  return ALLOWED_LICENSE_RE.test(norm);
}

/** Verifica si el texto contiene horarios de misa, teléfonos, correos o palabras prohibidas. */
export function hasProhibitedContactOrSchedule(text: string): string | null {
  if (/\b(horarios?|tel[eé]fonos?|whatsapp|e-?mail|correo\s+electr[oó]nico)\b/i.test(text)) {
    return 'contiene palabra prohibida (horario/teléfono/whatsapp/correo)';
  }
  if (/\b\d{1,2}:\d{2}\b/.test(text) || /\b\d{1,2}\s*(?:a\.?\s*m\.?|p\.?\s*m\.?|hrs?)\b/i.test(text)) {
    return 'contiene patrón de horario';
  }
  if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(text)) {
    return 'contiene correo electrónico';
  }
  if (/(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\b\d{2,4}[\s.-])\d{3,4}[\s.-]?\d{3,4}\b|\b\d{7,15}\b/.test(text)) {
    return 'contiene posible número telefónico';
  }
  // «misa» solo se tolera en referencia histórica explícita («primera misa», «última misa»)
  const cleaned = text.replace(/\b(?:primera|segunda|[uú]ltima)\s+misa\b/gi, '');
  if (/\bmisas?\b/i.test(cleaned)) {
    return 'contiene referencia a «misa» o «misas» fuera de contexto histórico';
  }
  return null;
}

export function inCountryBoundingBox(country: string, lat: number, lon: number): boolean {
  const boxes = COUNTRY_BBOXES[country];
  if (!boxes) return true;
  return boxes.some(([minLat, maxLat, minLon, maxLon]) => lat >= minLat && lat <= maxLat && lon >= minLon && lon <= maxLon);
}

export function countriesCompatible(curatedCountry: string, rawCountries: string[]): boolean {
  if (rawCountries.includes(curatedCountry)) return true;
  return COUNTRY_EQUIVALENTS.some(
    (group) => group.has(curatedCountry) && rawCountries.some((c) => group.has(c)),
  );
}

/** Parsea WKT GeoSPARQL `Point(lon lat)` devuelto por Wikidata. */
export function parseWktPoint(wkt: string): { lat: number; lon: number } | null {
  const m = /^Point\(\s*([-+]?\d+(?:\.\d+)?)\s+([-+]?\d+(?:\.\d+)?)\s*\)$/i.exec(wkt.trim());
  if (!m) return null;
  const lon = Number(m[1]);
  const lat = Number(m[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { lat: round5(lat), lon: round5(lon) };
}

function wikipediaSourceLabel(url: string): string {
  if (url.startsWith('https://es.wikipedia.org/')) return 'Wikipedia en español';
  if (url.startsWith('https://en.wikipedia.org/')) return 'Wikipedia en inglés';
  return 'Wikipedia';
}

export function loadCuratedShrines(file: string = join(SHRINES_DIR, 'curated.json')): ShrineCurated[] {
  return readJson<ShrineCurated[]>(file);
}

export function loadRawWikidata(file: string = join(SHRINES_DIR, 'wikidata-raw.json')): WikidataRawFile {
  return readJson<WikidataRawFile>(file);
}

export function mergeShrineSources(curated: ShrineCurated[], raw: WikidataRawFile): Shrine[] {
  return curated.map((c) => {
    const w = raw.byQid[c.wikidata];
    const lat = w ? round5(w.lat) : 0;
    const lon = w ? round5(w.lon) : 0;
    const wikipedia = w?.wikipedia;
    const website = c.websiteOverride === null ? undefined : (c.websiteOverride ?? w?.website);
    const sources: SourceRef[] = [
      { label: `Wikidata (${c.wikidata}, CC0)`, url: `https://www.wikidata.org/wiki/${c.wikidata}` },
      ...(wikipedia ? [{ label: wikipediaSourceLabel(wikipedia), url: wikipedia }] : []),
    ];
    const image: ShrineImage | undefined = w?.image
      ? {
          file: w.image.file,
          page: w.image.page,
          thumb: w.image.thumb,
          artist: w.image.artist,
          license: w.image.license,
          ...(w.image.licenseUrl ? { licenseUrl: w.image.licenseUrl } : {}),
        }
      : undefined;

    return {
      id: c.id,
      name: c.name,
      types: c.types,
      ...(c.dedication ? { dedication: c.dedication } : {}),
      ...(c.dedicationGroup ? { dedicationGroup: c.dedicationGroup } : {}),
      country: c.country,
      ...(c.region ? { region: c.region } : {}),
      ...(c.city ? { city: c.city } : {}),
      lat,
      lon,
      description: c.description,
      ...(c.feast ? { feast: c.feast } : {}),
      wikidata: c.wikidata,
      ...(wikipedia ? { wikipedia } : {}),
      ...(website ? { website } : {}),
      ...(image ? { image } : {}),
      sources,
    };
  });
}

/** Carga `curated.json` y `wikidata-raw.json` sin usar la red. */
export function loadShrinesSources(dir: string = SHRINES_DIR): Shrine[] {
  const curated = loadCuratedShrines(join(dir, 'curated.json'));
  const raw = loadRawWikidata(join(dir, 'wikidata-raw.json'));
  return mergeShrineSources(curated, raw);
}

let lastRequestAt = 0;

async function fetchJsonWithRetry(url: string, init: RequestInit = {}): Promise<any> {
  const elapsed = Date.now() - lastRequestAt;
  if (elapsed < FETCH_DELAY_MS) await sleep(FETCH_DELAY_MS - elapsed);

  for (let attempt = 0; attempt < 5; attempt++) {
    lastRequestAt = Date.now();
    const res = await fetch(url, {
      ...init,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
        ...init.headers,
      },
    });
    if (res.status === 429 || res.status >= 500) {
      const retryAfter = Number(res.headers.get('retry-after'));
      const waitMs = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : FETCH_DELAY_MS * Math.pow(2, attempt + 1);
      await sleep(waitMs);
      continue;
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} al consultar ${url}`);
    }
    return await res.json();
  }
  throw new Error(`Reintentos agotados para ${url}`);
}

interface SparqlBinding {
  [key: string]: { type: string; value: string } | undefined;
}

function buildSparqlQuery(qids: string[]): string {
  const values = qids.map((q) => `wd:${q}`).join(' ');
  return `
SELECT ?item ?coord ?iso2 ?image ?website ?eswiki ?enwiki WHERE {
  VALUES ?item { ${values} }
  OPTIONAL { ?item wdt:P625 ?coord . }
  OPTIONAL { ?item wdt:P17 ?country . ?country wdt:P297 ?iso2 . }
  OPTIONAL { ?item wdt:P18 ?image . }
  OPTIONAL { ?item wdt:P856 ?website . }
  OPTIONAL { ?eswiki schema:about ?item ; schema:isPartOf <https://es.wikipedia.org/> . }
  OPTIONAL { ?enwiki schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> . }
}`.trim();
}

function extractCommonsFileName(p18Value: string): string | null {
  const marker = '/Special:FilePath/';
  const idx = p18Value.indexOf(marker);
  if (idx < 0) return null;
  const rawName = p18Value.slice(idx + marker.length).split('?')[0] ?? '';
  try {
    return decodeURIComponent(rawName).replace(/_/g, ' ').trim() || null;
  } catch {
    return rawName.replace(/_/g, ' ').trim() || null;
  }
}

const STAGING_OR_IP_HOST_RE = /^https?:\/\/(?:\d{1,3}(?:\.\d{1,3}){3}|[^/]*\.(?:sslip|nip|xip)\.io)(?:[:/]|$)/i;

function pickBestWebsite(urls: Iterable<string>): string | undefined {
  const valid = [...urls].filter((u) => HTTP_URL_RE.test(u) && !STAGING_OR_IP_HOST_RE.test(u));
  if (!valid.length) return undefined;
  valid.sort((a, b) => {
    const aHttps = a.startsWith('https://') ? 0 : 1;
    const bHttps = b.startsWith('https://') ? 0 : 1;
    if (aHttps !== bHttps) return aHttps - bHttps;
    return a.length - b.length || a.localeCompare(b);
  });
  return valid[0];
}

function normalizeCommonsThumbUrl(rawUrl: string): string {
  const withoutUtm = rawUrl.split('?')[0] ?? rawUrl;
  return withoutUtm.replace(/^https:\/\/thumb\.wikimedia\.org\//i, UPLOAD_THUMB_PREFIX);
}

/**
 * Obtiene desde Wikidata SPARQL y Wikimedia Commons API los datos crudos de todos los QIDs
 * listados en `curated.json`, verificando licencias libres y autoría de las imágenes.
 */
export async function fetchShrinesWikidata(
  curated: ShrineCurated[] = loadCuratedShrines(),
  opts: { rawFile?: string } = {},
): Promise<WikidataRawFile> {
  const qids = [...new Set(curated.map((c) => c.wikidata))];
  const aggregated = new Map<
    string,
    {
      coords: Array<{ lat: number; lon: number }>;
      countries: Set<string>;
      images: string[];
      websites: Set<string>;
      eswiki?: string;
      enwiki?: string;
    }
  >();

  for (const qid of qids) {
    aggregated.set(qid, { coords: [], countries: new Set(), images: [], websites: new Set() });
  }

  for (let i = 0; i < qids.length; i += SPARQL_BATCH_SIZE) {
    const batch = qids.slice(i, i + SPARQL_BATCH_SIZE);
    const query = buildSparqlQuery(batch);
    const data = await fetchJsonWithRetry(SPARQL_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        Accept: 'application/sparql-results+json',
      },
      body: new URLSearchParams({ query, format: 'json' }).toString(),
    });

    const bindings: SparqlBinding[] = data?.results?.bindings ?? [];
    for (const row of bindings) {
      const itemUri = row.item?.value ?? '';
      const qid = itemUri.slice(itemUri.lastIndexOf('/') + 1);
      const entry = aggregated.get(qid);
      if (!entry) continue;

      if (row.coord?.value) {
        const pt = parseWktPoint(row.coord.value);
        if (pt && !entry.coords.some((c) => c.lat === pt.lat && c.lon === pt.lon)) {
          entry.coords.push(pt);
        }
      }
      if (row.iso2?.value) {
        entry.countries.add(row.iso2.value.toLowerCase());
      }
      if (row.image?.value) {
        const fileName = extractCommonsFileName(row.image.value);
        if (fileName && !entry.images.includes(fileName)) {
          entry.images.push(fileName);
        }
      }
      if (row.website?.value && HTTP_URL_RE.test(row.website.value)) {
        entry.websites.add(row.website.value);
      }
      if (row.eswiki?.value && !entry.eswiki) {
        entry.eswiki = row.eswiki.value;
      }
      if (row.enwiki?.value && !entry.enwiki) {
        entry.enwiki = row.enwiki.value;
      }
    }
  }

  // Consultar Wikimedia Commons para obtener thumb <= 640px, autor y licencia verificada
  const candidateFiles = [...new Set([...aggregated.values()].flatMap((e) => e.images))];
  const imageMeta = new Map<string, WikidataImageRaw>();

  for (let i = 0; i < candidateFiles.length; i += COMMONS_BATCH_SIZE) {
    const batch = candidateFiles.slice(i, i + COMMONS_BATCH_SIZE);
    const titles = batch.map((f) => `File:${f}`).join('|');
    const params = new URLSearchParams({
      action: 'query',
      titles,
      prop: 'imageinfo',
      iiprop: 'url|extmetadata',
      iiurlwidth: '500',
      format: 'json',
    });
    const data = await fetchJsonWithRetry(`${COMMONS_API}?${params.toString()}`);
    const normMap = new Map<string, string>();
    for (const n of data?.query?.normalized ?? []) normMap.set(n.from, n.to);
    const redirMap = new Map<string, string>();
    for (const r of data?.query?.redirects ?? []) redirMap.set(r.from, r.to);

    const pagesByTitle = new Map<string, any>();
    for (const p of Object.values(data?.query?.pages ?? {}) as any[]) {
      if (p?.title) pagesByTitle.set(p.title, p);
    }

    for (const file of batch) {
      let title = `File:${file}`;
      title = normMap.get(title) ?? title;
      title = redirMap.get(title) ?? title;
      const page = pagesByTitle.get(title);
      const info = page?.imageinfo?.[0];
      if (!page || page.missing !== undefined || !info) continue;

      const meta = info.extmetadata ?? {};
      const license = cleanHtmlText(String(meta.LicenseShortName?.value ?? ''));
      const artist = cleanCommonsArtist(String(meta.Artist?.value ?? ''));
      const thumb = normalizeCommonsThumbUrl(String(info.thumburl ?? ''));
      const pageUrl: string = info.descriptionurl ?? '';
      const licenseUrlRaw = cleanHtmlText(String(meta.LicenseUrl?.value ?? ''));
      const licenseUrl = HTTP_URL_RE.test(licenseUrlRaw) ? licenseUrlRaw : undefined;

      if (!isAllowedFreeLicense(license)) continue;
      if (!artist) continue;
      if (artist === 'Autor desconocido' && !PUBLIC_DOMAIN_OR_CC0_RE.test(license)) continue;
      if (!thumb.startsWith(UPLOAD_THUMB_PREFIX) || !pageUrl.startsWith(COMMONS_PAGE_PREFIX)) continue;

      imageMeta.set(file, {
        file: title.replace(/^File:/, ''),
        page: pageUrl,
        thumb,
        artist,
        license,
        ...(licenseUrl ? { licenseUrl } : {}),
      });
    }
  }

  const curatedByQid = new Map(curated.map((c) => [c.wikidata, c]));
  const byQid: Record<string, WikidataShrineRaw> = {};
  for (const qid of qids.sort()) {
    const item = aggregated.get(qid)!;
    const backup = curatedByQid.get(qid)?.coordOverride;
    const coord = item.coords[0] ?? (backup ? { lat: round5(backup[0]), lon: round5(backup[1]) } : undefined);
    if (!coord) {
      throw new Error(`Wikidata ${qid}: sin coordenadas P625`);
    }
    const wikipedia = item.eswiki ?? item.enwiki;
    const website = pickBestWebsite(item.websites);
    const chosenImage = item.images.map((f) => imageMeta.get(f)).find(Boolean);

    byQid[qid] = {
      qid,
      lat: coord.lat,
      lon: coord.lon,
      countries: [...item.countries].sort(),
      ...(wikipedia ? { wikipedia } : {}),
      ...(website ? { website } : {}),
      ...(chosenImage ? { image: chosenImage } : {}),
    };
  }

  const result: WikidataRawFile = {
    retrievedAt: new Date().toISOString(),
    byQid,
  };
  const outPath = opts.rawFile ?? join(SHRINES_DIR, 'wikidata-raw.json');
  mkdirSync(join(outPath, '..'), { recursive: true });
  writeFileSync(outPath, JSON.stringify(result, null, 2) + '\n');
  return result;
}

function defaultRawByQid(): Record<string, WikidataShrineRaw> | undefined {
  const defaultRaw = join(SHRINES_DIR, 'wikidata-raw.json');
  if (!existsSync(defaultRaw)) return undefined;
  return loadRawWikidata(defaultRaw).byQid;
}

/** Valida los santuarios y devuelve la lista de errores (vacía si todo es válido). */
export function validateShrines(shrines: Shrine[], opts: ValidateShrinesOptions = {}): string[] {
  const errs: string[] = [];
  const rawByQid = opts.rawByQid ?? defaultRawByQid();
  const minTotal = opts.minTotal ?? 160;
  const minMexico = opts.minMexico ?? 70;

  const ids = new Set<string>();
  const qids = new Set<string>();

  for (const s of shrines) {
    const w = `santuario ${s.id}`;
    const err = (m: string) => errs.push(`${w}: ${m}`);

    if (!KEBAB_RE.test(s.id ?? '')) errs.push(`santuario «${s.id}»: id no es kebab-case`);
    if (ids.has(s.id)) errs.push(`santuario duplicado: ${s.id}`);
    ids.add(s.id);

    if (blank(s.name)) err('sin nombre');

    if (!QID_RE.test(s.wikidata ?? '')) err(`wikidata no válido «${s.wikidata}»`);
    else if (qids.has(s.wikidata)) err(`wikidata duplicado «${s.wikidata}»`);
    qids.add(s.wikidata);

    if (!s.types?.length) err('debe tener al menos un tipo en types');
    for (const t of s.types ?? []) {
      if (!SHRINE_TYPES.includes(t)) err(`tipo no válido «${t}»`);
    }

    if (s.dedicationGroup !== undefined && !DEDICATION_GROUPS.includes(s.dedicationGroup)) {
      err(`dedicationGroup no válido «${s.dedicationGroup}»`);
    }

    if (!ISO2_RE.test(s.country ?? '')) err(`país no es ISO-2 en minúsculas «${s.country}»`);

    if (!Number.isFinite(s.lat) || !Number.isFinite(s.lon)) {
      err('coordenadas no numéricas');
    } else {
      if (s.lat < -90 || s.lat > 90 || s.lon < -180 || s.lon > 180) {
        err(`coordenadas fuera de rango (${s.lat}, ${s.lon})`);
      } else if (s.lat === 0 && s.lon === 0) {
        err('coordenadas en (0, 0)');
      } else if (ISO2_RE.test(s.country ?? '') && !inCountryBoundingBox(s.country, s.lat, s.lon)) {
        err(`coordenadas (${s.lat}, ${s.lon}) fuera de la caja geográfica de «${s.country}»`);
      }
      if (Math.abs(s.lat - round5(s.lat)) > 1e-9 || Math.abs(s.lon - round5(s.lon)) > 1e-9) {
        err(`coordenadas con más de 5 decimales (${s.lat}, ${s.lon})`);
      }
    }

    if (rawByQid) {
      const raw = rawByQid[s.wikidata];
      if (!raw) {
        if (opts.requireRaw) err(`QID ${s.wikidata} ausente de wikidata-raw.json`);
      } else if (raw.countries.length > 0 && !countriesCompatible(s.country, raw.countries)) {
        err(`país «${s.country}» no coincide con Wikidata [${raw.countries.join(', ')}]`);
      }
    }

    const desc = (s.description ?? '').trim();
    if (desc.length < 60 || desc.length > 450) {
      err(`descripción fuera de rango (${desc.length} caracteres; se esperan 60-450)`);
    } else {
      const bad = hasProhibitedContactOrSchedule(desc);
      if (bad) err(`descripción ${bad}`);
    }

    if (s.feast) {
      if (blank(s.feast.label)) err('feast sin label');
      if (s.feast.date !== undefined && !validMonthDay(s.feast.date)) {
        err(`feast.date no válida «${s.feast.date}» (se espera MM-DD)`);
      }
    }

    if (s.wikipedia !== undefined && !WIKIPEDIA_URL_RE.test(s.wikipedia)) {
      err(`URL de Wikipedia no válida «${s.wikipedia}»`);
    }
    if (s.website !== undefined && !HTTP_URL_RE.test(s.website)) {
      err(`URL de sitio oficial no válida «${s.website}»`);
    }

    if (s.image) {
      if (blank(s.image.file)) err('imagen sin nombre de archivo');
      if (!s.image.thumb?.startsWith(UPLOAD_THUMB_PREFIX)) {
        err(`imagen thumb debe iniciar con ${UPLOAD_THUMB_PREFIX}`);
      }
      if (!s.image.page?.startsWith(COMMONS_PAGE_PREFIX)) {
        err(`imagen page debe iniciar con ${COMMONS_PAGE_PREFIX}`);
      }
      if (blank(s.image.artist)) err('imagen sin artista');
      if (blank(s.image.license)) err('imagen sin licencia');
      else if (!isAllowedFreeLicense(s.image.license)) {
        err(`licencia de imagen no permitida «${s.image.license}»`);
      }
      if (s.image.licenseUrl !== undefined && !HTTP_URL_RE.test(s.image.licenseUrl)) {
        err(`imagen licenseUrl no válida «${s.image.licenseUrl}»`);
      }
    }

    if (!s.sources?.length) {
      err('sources vacío');
    } else {
      for (const src of s.sources) {
        if (blank(src.label)) err('fuente sin label');
        if (src.url !== undefined && !HTTP_URL_RE.test(src.url)) {
          err(`URL de fuente no válida «${src.url}»`);
        }
      }
      if (!s.sources.some((src) => src.url === `https://www.wikidata.org/wiki/${s.wikidata}`)) {
        err('sources debe incluir enlace a Wikidata');
      }
    }
  }

  if (minTotal > 0 && shrines.length < minTotal) {
    errs.push(`total insuficiente: ${shrines.length} santuarios (mínimo ${minTotal})`);
  }
  const mxCount = shrines.filter((s) => s.country === 'mx').length;
  if (minMexico > 0 && mxCount < minMexico) {
    errs.push(`México insuficiente: ${mxCount} santuarios (mínimo ${minMexico})`);
  }

  return errs;
}

/** Avisos no bloqueantes (imágenes omitidas, falta de web oficial). */
export function shrineWarnings(shrines: Shrine[]): string[] {
  const withoutImg = shrines.filter((s) => !s.image).map((s) => s.id);
  const warnings: string[] = [];
  if (withoutImg.length) {
    warnings.push(`${withoutImg.length} santuarios sin imagen libre en Commons: ${withoutImg.slice(0, 10).join(', ')}${withoutImg.length > 10 ? '…' : ''}`);
  }
  return warnings;
}

/** Construye el paquete `shrines.es` con orden determinista por `country`, `name`, `id`. */
export function buildShrinesPack(
  shrines: Shrine[],
  version: string = SHRINES_VERSION,
  retrievedAt: string = `${version.replace(/\./g, '-')}T00:00:00.000Z`,
): ShrinesPack {
  const sorted = [...shrines]
    .map((s) => ({ ...s, lat: round5(s.lat), lon: round5(s.lon) }))
    .sort(
      (a, b) =>
        a.country.localeCompare(b.country, 'en') ||
        a.name.localeCompare(b.name, 'es') ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );

  return {
    format: PACK_FORMAT_VERSION,
    kind: 'shrines',
    id: SHRINES_PACK_ID,
    version,
    meta: {
      title: 'Mapa de santuarios',
      description:
        'Basílicas, catedrales y santuarios católicos de México, América Latina, España y el mundo, con ubicación geográfica, advocación, fiestas y enlaces de referencia.',
      authority: 'reference',
      language: 'es',
      source: {
        name: 'Lux — mapa de santuarios (Wikidata, Wikimedia Commons y reseñas propias)',
        license:
          'Coordenadas y enlaces: Wikidata (CC0 1.0). Reseñas curadas: CC BY-SA 4.0 (redacción propia). Imágenes opcionales: Wikimedia Commons con autor y licencia en cada santuario.',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.es',
        provenanceUrl: 'https://www.wikidata.org/',
        retrievedAt,
        notes:
          'Datos geográficos y metadatos de Commons obtenidos con tools/ingest/src/shrines.ts --fetch. Sin horarios de misa ni teléfonos.',
      },
    },
    shrines: sorted,
  };
}

/** Ejecuta el flujo completo de `shrines.es`: opcionalmente `--fetch`, valida, empaqueta y publica. */
export async function runShrines(opts: RunShrinesOpts = {}): Promise<RunShrinesResult> {
  const dir = opts.dir ?? SHRINES_DIR;
  const curatedFile = join(dir, 'curated.json');
  const rawFile = join(dir, 'wikidata-raw.json');

  const curated = loadCuratedShrines(curatedFile);
  if (opts.fetch) {
    await fetchShrinesWikidata(curated, { rawFile });
  }

  const raw = loadRawWikidata(rawFile);
  const shrines = mergeShrineSources(curated, raw);
  const errors = validateShrines(shrines, {
    rawByQid: raw.byQid,
    requireRaw: true,
    minTotal: opts.minTotal,
    minMexico: opts.minMexico,
  });
  if (errors.length) {
    throw new Error(`Fuentes de santuarios no válidas (${errors.length}):\n- ${errors.join('\n- ')}`);
  }

  const pack = buildShrinesPack(shrines, opts.version ?? SHRINES_VERSION, raw.retrievedAt);
  const w = writePack(SHRINES_PACK_ID, pack, opts.packsDir);
  const webDir = opts.webDir ?? WEB_PACKS_DIR;
  mkdirSync(webDir, { recursive: true });
  const webCopy = join(webDir, w.file.replace(/\.json\.gz$/, '.pack'));
  copyFileSync(w.path, webCopy);

  const entry: CatalogEntry = {
    id: SHRINES_PACK_ID,
    kind: 'shrines',
    version: pack.version,
    title: pack.meta.title,
    description: pack.meta.description,
    language: 'es',
    url: `packs/${w.file}`,
    bytes: w.bytes,
    sha256: w.sha256,
    authority: 'reference',
    collection: 'Santuarios',
    source: pack.meta.source,
  };
  upsertCatalogEntries([entry], opts.catalogFile);

  return {
    pack,
    file: w.path,
    bytes: w.bytes,
    sha256: w.sha256,
    webCopy,
    warnings: shrineWarnings(shrines),
  };
}
