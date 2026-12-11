/**
 * Catálogo del Mapa de Santuarios en memoria (paquete `shrines.es`, incluido en la app).
 * Datos geográficos de Wikidata (CC0), reseñas propias de Lux (CC BY-SA 4.0) y
 * miniaturas opcionales de Wikimedia Commons (solo con conexión).
 * Nunca incluye horarios de misa ni teléfonos.
 */
import type { DedicationGroup, Shrine, ShrineType, ShrinesPack } from '@bc/shared';
import { getDb, type AppDb } from '../db';
import { gunzipToText, parsePack, sha256Hex } from '../packs/pack';
import { entryFromPack, installPack } from '../packs/install';
import { hasInstalled } from '../packs/installed';
import { withBase } from '@/lib/base';

export const BUNDLED_SHRINES_URL = withBase('/packs/shrines.es.pack');
export const SHRINES_ID = 'shrines.es';

export type RegionScope = 'all' | 'mx' | 'latam' | 'es' | 'world';

export interface UserCoords {
  lat: number;
  lon: number;
}

export interface FilterShrinesOptions {
  query?: string;
  regionScope?: RegionScope;
  country?: string;
  type?: ShrineType | 'all';
  dedicationGroup?: DedicationGroup | 'all';
  userCoords?: UserCoords | null;
}

export const SHRINE_TYPE_LABEL: Record<ShrineType, string> = {
  'basilica-mayor': 'Basílica mayor',
  'basilica-menor': 'Basílica menor',
  catedral: 'Catedral',
  santuario: 'Santuario',
  'lugar-peregrinacion': 'Lugar de peregrinación',
  templo: 'Templo histórico',
};

export const DEDICATION_GROUP_LABEL: Record<DedicationGroup, string> = {
  mariana: 'Mariana',
  cristologica: 'Cristológica',
  santo: 'Santos y mártires',
  otra: 'Otra',
};

export const REGION_SCOPE_LABEL: Record<RegionScope, string> = {
  all: 'Todos',
  mx: 'México',
  latam: 'América Latina',
  es: 'España',
  world: 'Mundo',
};

export const LATAM_COUNTRIES = new Set([
  'ar', 'bo', 'br', 'cl', 'co', 'cr', 'cu', 'do', 'ec', 'gt',
  'hn', 'ni', 'pa', 'pe', 'pr', 'py', 'sv', 'uy', 've',
]);

const COUNTRY_NAMES: Record<string, string> = {
  ar: 'Argentina',
  at: 'Austria',
  bo: 'Bolivia',
  br: 'Brasil',
  ca: 'Canadá',
  ci: 'Costa de Marfil',
  cl: 'Chile',
  co: 'Colombia',
  cr: 'Costa Rica',
  cu: 'Cuba',
  de: 'Alemania',
  do: 'República Dominicana',
  ec: 'Ecuador',
  es: 'España',
  fr: 'Francia',
  gb: 'Reino Unido',
  gt: 'Guatemala',
  hn: 'Honduras',
  ie: 'Irlanda',
  il: 'Israel',
  in: 'India',
  it: 'Italia',
  jp: 'Japón',
  kr: 'Corea del Sur',
  mx: 'México',
  ni: 'Nicaragua',
  pa: 'Panamá',
  pe: 'Perú',
  ph: 'Filipinas',
  pl: 'Polonia',
  pr: 'Puerto Rico',
  ps: 'Palestina',
  pt: 'Portugal',
  py: 'Paraguay',
  sv: 'El Salvador',
  us: 'Estados Unidos',
  uy: 'Uruguay',
  va: 'Ciudad del Vaticano',
  ve: 'Venezuela',
};

let regionDisplayNames: Intl.DisplayNames | null | undefined;

export function countryName(code: string): string {
  const c = code.trim().toLowerCase();
  if (!c) return '';
  const mapped = COUNTRY_NAMES[c];
  if (mapped) return mapped;
  try {
    if (regionDisplayNames === undefined) {
      regionDisplayNames =
        typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
          ? new Intl.DisplayNames(['es-MX', 'es'], { type: 'region' })
          : null;
    }
    return regionDisplayNames?.of(c.toUpperCase()) ?? c.toUpperCase();
  } catch {
    return c.toUpperCase();
  }
}

export function regionScopeOf(country: string): Exclude<RegionScope, 'all'> {
  const c = country.trim().toLowerCase();
  if (c === 'mx') return 'mx';
  if (LATAM_COUNTRIES.has(c)) return 'latam';
  if (c === 'es') return 'es';
  return 'world';
}

const REGION_PRIORITY: Record<Exclude<RegionScope, 'all'>, number> = {
  mx: 0,
  latam: 1,
  es: 2,
  world: 3,
};

export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const EARTH_RADIUS_KM = 6371;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function formatDistanceKm(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 100) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

export function filterShrines(shrines: readonly Shrine[], opts: FilterShrinesOptions = {}): Shrine[] {
  const scope = opts.regionScope ?? 'all';
  const country = opts.country && opts.country !== 'all' ? opts.country.trim().toLowerCase() : null;
  const type = opts.type && opts.type !== 'all' ? opts.type : null;
  const dedicationGroup = opts.dedicationGroup && opts.dedicationGroup !== 'all' ? opts.dedicationGroup : null;
  const tokens = norm(opts.query?.trim() ?? '')
    .split(/\s+/)
    .filter(Boolean);

  const filtered = shrines.filter((s) => {
    const sCountry = s.country.trim().toLowerCase();
    if (scope !== 'all' && regionScopeOf(sCountry) !== scope) return false;
    if (country && sCountry !== country) return false;
    if (type && !s.types.includes(type)) return false;
    if (dedicationGroup && s.dedicationGroup !== dedicationGroup) return false;
    if (tokens.length > 0) {
      const haystack = norm(
        [
          s.name,
          s.dedication ?? '',
          s.city ?? '',
          s.region ?? '',
          countryName(sCountry),
          s.description,
        ].join(' '),
      );
      if (!tokens.every((t) => haystack.includes(t))) return false;
    }
    return true;
  });

  if (opts.userCoords) {
    const { lat, lon } = opts.userCoords;
    return filtered
      .map((shrine) => ({ shrine, dist: haversineKm(lat, lon, shrine.lat, shrine.lon) }))
      .sort((a, b) => a.dist - b.dist || a.shrine.name.localeCompare(b.shrine.name, 'es'))
      .map((item) => item.shrine);
  }

  return [...filtered].sort((a, b) => {
    const ra = REGION_PRIORITY[regionScopeOf(a.country)];
    const rb = REGION_PRIORITY[regionScopeOf(b.country)];
    if (ra !== rb) return ra - rb;
    return a.name.localeCompare(b.name, 'es');
  });
}

export function directionsUrl(shrine: Pick<Shrine, 'lat' | 'lon' | 'name'>, native: boolean): string {
  if (native) {
    return `geo:${shrine.lat},${shrine.lon}?q=${shrine.lat},${shrine.lon}(${encodeURIComponent(shrine.name)})`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${shrine.lat},${shrine.lon}`;
}

const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
] as const;

/** Formatea una fecha fija `MM-DD` en español («12 de diciembre»). */
export function formatFeastDate(md: string): string {
  const match = /^(\d{2})-(\d{2})$/.exec(md.trim());
  if (!match) return md;
  const month = MONTHS[Number(match[1]) - 1];
  const day = Number(match[2]);
  if (!month || !Number.isFinite(day) || day < 1 || day > 31) return md;
  return `${day} de ${month}`;
}

export function formatShrineLocation(shrine: Pick<Shrine, 'city' | 'region' | 'country'>): string {
  const parts: string[] = [];
  if (shrine.city) parts.push(shrine.city);
  if (shrine.region && shrine.region !== shrine.city) parts.push(shrine.region);
  const country = countryName(shrine.country);
  if (country) parts.push(country);
  return parts.join(', ');
}

export async function loadShrines(db: AppDb = getDb()): Promise<ShrinesPack | null> {
  const row = await db.prayerPacks.get(SHRINES_ID);
  const p = row?.pack as unknown as ShrinesPack | undefined;
  return p && p.kind === 'shrines' ? p : null;
}

/** Instala o actualiza el paquete incluido (sin red externa). */
export async function ensureBundledShrines(db: AppDb = getDb(), fetcher: typeof fetch = fetch): Promise<boolean> {
  let res: Response;
  try {
    res = await fetcher(BUNDLED_SHRINES_URL, { cache: 'no-cache' });
  } catch {
    return false;
  }
  if (!res.ok) return false;
  const data = await res.arrayBuffer();
  const pack = parsePack(await gunzipToText(data));
  if (pack.kind !== 'shrines') return false;
  const cur = await db.installedPacks.get(pack.id);
  if (cur && cur.version.localeCompare(pack.version, 'en', { numeric: true }) >= 0) return false;
  const entry = { ...entryFromPack(pack, data.byteLength, await sha256Hex(data)), collection: 'Santuarios' };
  await installPack(db, pack, entry, { catalogUrl: null });
  return true;
}

export async function loadShrinesEnsured(db: AppDb = getDb(), fetcher: typeof fetch = fetch): Promise<ShrinesPack | null> {
  // Ya instalado: se lee del dispositivo sin tocar la red; `installBundled` lo actualiza en segundo plano.
  if (!(await hasInstalled(db, 'shrines'))) await ensureBundledShrines(db, fetcher).catch(() => false);
  return loadShrines(db);
}

// ── Favoritos (locales, en db.luxFavorites) ────────────────────────────────

export const shrineFavoriteKey = (id: string) => `shrine:${id}`;

export async function isShrineFavorite(id: string, db: AppDb = getDb()): Promise<boolean> {
  return !!(await db.luxFavorites.get(shrineFavoriteKey(id)));
}

export async function toggleShrineFavorite(id: string, title: string, db: AppDb = getDb()): Promise<boolean> {
  const key = shrineFavoriteKey(id);
  if (await db.luxFavorites.get(key)) {
    await db.luxFavorites.delete(key);
    return false;
  }
  await db.luxFavorites.put({ key, title, savedAt: new Date().toISOString() });
  return true;
}

export async function listShrineFavoriteIds(db: AppDb = getDb()): Promise<Set<string>> {
  const rows = await db.luxFavorites.where('key').startsWith('shrine:').toArray();
  return new Set(rows.map((r) => r.key.slice('shrine:'.length)));
}
