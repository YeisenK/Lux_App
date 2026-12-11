/**
 * Catálogo de Padres y Doctores de la Iglesia en memoria (paquete `fathers.es`, incluido en la app).
 * Biografías e ideas de redacción propia (CC BY-SA 4.0); citas con obra, referencia y traducción declaradas.
 */
import type { Father, FatherGroup, FathersPack } from '@bc/shared';
import { getDb, type AppDb } from '../db';
import { safeHttpUrl } from '../safeUrl';
import { gunzipToText, parsePack, sha256Hex } from '../packs/pack';
import { entryFromPack, installPack } from '../packs/install';
import { hasInstalled } from '../packs/installed';
import { withBase } from '@/lib/base';

export const BUNDLED_FATHERS_URL = withBase('/packs/fathers.es.pack');
export const FATHERS_ID = 'fathers.es';

export const GROUP_ORDER: FatherGroup[] = ['apostolico', 'griego', 'latino', 'sirio', 'doctor'];

export const GROUP_LABEL: Record<FatherGroup, string> = {
  apostolico: 'Padres apostólicos',
  griego: 'Padres griegos',
  latino: 'Padres latinos',
  sirio: 'Padres sirios',
  doctor: 'Doctores de la Iglesia',
};

/** Etiqueta corta para los filtros. */
export const GROUP_SHORT: Record<FatherGroup, string> = {
  apostolico: 'Apostólicos',
  griego: 'Griegos',
  latino: 'Latinos',
  sirio: 'Sirios',
  doctor: 'Doctores',
};

export type GroupFilter = FatherGroup | 'all';

/** Quita tildes y pasa a minúsculas (búsqueda sin acentos). */
export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
] as const;

/** «1568-07-09» → «9 de julio de 1568». */
export function formatIsoDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return iso;
  const month = MONTHS[Number(m[2]) - 1];
  if (!month) return iso;
  return `${Number(m[3])} de ${month} de ${m[1]}`;
}

/** Año aproximado de muerte (o de nacimiento / siglo) para ordenar cronológicamente. */
export function sortYear(f: Pick<Father, 'died' | 'born' | 'century'>): number {
  const pick = (s?: string): number | null => {
    if (!s) return null;
    const all = [...s.matchAll(/\d{2,4}/g)].map((x) => Number(x[0]));
    const year = all.filter((n) => n >= 30).pop();
    return year ?? null;
  };
  return pick(f.died?.date) ?? pick(f.born?.date) ?? f.century * 100 - 50;
}

export function compareFathers(a: Father, b: Father): number {
  return sortYear(a) - sortYear(b) || a.name.localeCompare(b.name, 'es');
}

/** Sección principal de un padre en la lista: su primer grupo patrístico; solo-Doctor, «doctor». */
export function primaryGroup(f: Pick<Father, 'groups'>): FatherGroup {
  return GROUP_ORDER.find((g) => g !== 'doctor' && f.groups.includes(g)) ?? 'doctor';
}

export interface FatherSection {
  group: FatherGroup;
  label: string;
  fathers: Father[];
}

export interface FilterFathersOptions {
  query?: string;
  group?: GroupFilter;
}

/** Texto en el que busca el filtro. */
function haystack(f: Father): string {
  return norm([f.name, f.fullName ?? '', f.title ?? '', f.born?.place ?? '', f.died?.place ?? ''].join(' '));
}

export function filterFathers(fathers: readonly Father[], opts: FilterFathersOptions = {}): Father[] {
  const group = opts.group && opts.group !== 'all' ? opts.group : null;
  const tokens = norm(opts.query?.trim() ?? '').split(/\s+/).filter(Boolean);
  return fathers
    .filter((f) => {
      if (group && !f.groups.includes(group)) return false;
      if (tokens.length > 0) {
        const h = haystack(f);
        if (!tokens.every((t) => h.includes(t))) return false;
      }
      return true;
    })
    .sort(compareFathers);
}

/**
 * Agrupa para la lista: con filtro de grupo, una sola sección (todos los de ese grupo);
 * sin filtro, una sección por grupo principal (cada padre aparece una vez), en orden cronológico.
 */
export function groupFathers(fathers: readonly Father[], group: GroupFilter = 'all'): FatherSection[] {
  if (group !== 'all') {
    const list = fathers.filter((f) => f.groups.includes(group)).sort(compareFathers);
    return list.length ? [{ group, label: GROUP_LABEL[group], fathers: list }] : [];
  }
  return GROUP_ORDER.map((g) => ({
    group: g,
    label: GROUP_LABEL[g],
    fathers: fathers.filter((f) => primaryGroup(f) === g).sort(compareFathers),
  })).filter((s) => s.fathers.length > 0);
}

/** «Doctor de la Iglesia desde 1568 (San Pío V, 9 de julio de 1568)». */
export function proclamationLabel(d: NonNullable<Father['doctor']>): string {
  const when = d.date ? formatIsoDate(d.date) : String(d.year);
  return `Proclamado Doctor de la Iglesia el ${when} por ${d.pope}`;
}

export function lifeLabel(f: Pick<Father, 'born' | 'died'>): string {
  const b = f.born?.date;
  const d = f.died?.date;
  if (b && d) return `${b} – ${d}`;
  if (d) return `† ${d}`;
  if (b) return `n. ${b}`;
  return '';
}

export function centuryLabel(century: number): string {
  const R = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
  return `siglo ${R[century] ?? century}`;
}

export function isSafeUrl(raw?: string): string | null {
  return safeHttpUrl(raw) ? raw! : null;
}

export async function loadFathers(db: AppDb = getDb()): Promise<FathersPack | null> {
  const row = await db.prayerPacks.get(FATHERS_ID);
  const p = row?.pack as unknown as FathersPack | undefined;
  return p && p.kind === 'fathers' ? p : null;
}

/** Instala o actualiza el paquete incluido (sin red externa). Devuelve true si escribió. */
export async function ensureBundledFathers(db: AppDb = getDb(), fetcher: typeof fetch = fetch): Promise<boolean> {
  let res: Response;
  try {
    res = await fetcher(BUNDLED_FATHERS_URL, { cache: 'no-cache' });
  } catch {
    return false;
  }
  if (!res.ok) return false;
  const data = await res.arrayBuffer();
  const pack = parsePack(await gunzipToText(data));
  if (pack.kind !== 'fathers') return false;
  const cur = await db.installedPacks.get(pack.id);
  if (cur && cur.version.localeCompare(pack.version, 'en', { numeric: true }) >= 0) return false;
  const entry = { ...entryFromPack(pack, data.byteLength, await sha256Hex(data)), collection: 'Padres de la Iglesia' };
  await installPack(db, pack, entry, { catalogUrl: null });
  return true;
}

export async function loadFathersEnsured(db: AppDb = getDb(), fetcher: typeof fetch = fetch): Promise<FathersPack | null> {
  // Ya instalado: se lee del dispositivo sin tocar la red; `installBundled` lo actualiza en segundo plano.
  if (!(await hasInstalled(db, 'fathers'))) await ensureBundledFathers(db, fetcher).catch(() => false);
  return loadFathers(db);
}
