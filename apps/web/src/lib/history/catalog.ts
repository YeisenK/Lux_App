/**
 * Historia de la Iglesia en memoria (paquete `history.es`, incluido en la app).
 * Resúmenes propios de Lux (CC BY-SA 4.0); cada entrada declara sus fuentes.
 * Filtros, búsqueda sin tildes, agrupación por épocas y «Hoy en la historia».
 */
import { historyYearLabel, tryParseReference, type HistoryEntry, type HistoryEra, type HistoryEraInfo, type HistoryLink, type HistoryPack } from '@bc/shared';
import { getDb, type AppDb } from '../db';
import { gunzipToText, parsePack, sha256Hex } from '../packs/pack';
import { entryFromPack, installPack } from '../packs/install';
import { hasInstalled } from '../packs/installed';
import { refHref } from '../links';
import { withBase } from '@/lib/base';

export const BUNDLED_HISTORY_URL = withBase('/packs/history.es.pack');
export const HISTORY_ID = 'history.es';

/** Etiquetas legibles del vocabulario cerrado de etiquetas del generador. */
export const HISTORY_TAG_LABEL: Record<string, string> = {
  concilio: 'Concilios',
  papado: 'Papado',
  magisterio: 'Magisterio',
  liturgia: 'Liturgia',
  escritura: 'Escritura',
  mision: 'Misiones',
  martirio: 'Martirio',
  monacato: 'Monacato',
  ordenes: 'Órdenes religiosas',
  patristica: 'Patrística',
  teologia: 'Teología',
  reforma: 'Reformas',
  ecumenismo: 'Ecumenismo',
  'doctrina-social': 'Doctrina social',
  mariano: 'Mariano',
  santos: 'Santos',
  cultura: 'Cultura',
  'iglesia-estado': 'Iglesia y Estado',
  mexico: 'México',
  'america-latina': 'América Latina',
};

export const tagLabel = (tag: string) => HISTORY_TAG_LABEL[tag] ?? tag;

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'] as const;

/** «12-12» → «12 de diciembre». */
export function formatMonthDay(md: string): string {
  const m = /^(\d{2})-(\d{2})$/.exec(md.trim());
  if (!m) return md;
  const month = MONTHS[Number(m[1]) - 1];
  const day = Number(m[2]);
  return month && day >= 1 && day <= 31 ? `${day} de ${month}` : md;
}

/** «2026-12-02» → «12-02». `null` si no es una fecha ISO. */
export function monthDayOf(iso: string | null | undefined): string | null {
  const m = iso ? /^\d{4}-(\d{2})-(\d{2})/.exec(iso) : null;
  return m ? `${m[1]}-${m[2]}` : null;
}

let regionNames: Intl.DisplayNames | null | undefined;
export function countryLabel(code: string): string {
  const c = code.trim().toUpperCase();
  try {
    if (regionNames === undefined) {
      regionNames = typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['es-MX', 'es'], { type: 'region' }) : null;
    }
    return regionNames?.of(c) ?? c;
  } catch {
    return c;
  }
}

export interface FilterHistoryOptions {
  era?: HistoryEra | 'all';
  tag?: string | 'all';
  query?: string;
}

export function searchableText(e: HistoryEntry): string {
  return norm([e.title, e.summary, historyYearLabel(e), String(e.year), ...e.tags.map(tagLabel), ...(e.countries ?? []).map(countryLabel)].join(' '));
}

/** Filtra por época, etiqueta y texto (todas las palabras, sin tildes ni mayúsculas). Conserva el orden de entrada. */
export function filterHistory(entries: readonly HistoryEntry[], opts: FilterHistoryOptions = {}): HistoryEntry[] {
  const era = opts.era && opts.era !== 'all' ? opts.era : null;
  const tag = opts.tag && opts.tag !== 'all' ? opts.tag : null;
  const tokens = norm(opts.query?.trim() ?? '').split(/\s+/).filter(Boolean);
  return entries.filter((e) => {
    if (era && e.era !== era) return false;
    if (tag && !e.tags.includes(tag)) return false;
    if (tokens.length > 0) {
      const hay = searchableText(e);
      if (!tokens.every((t) => hay.includes(t))) return false;
    }
    return true;
  });
}

export const compareEntries = (a: HistoryEntry, b: HistoryEntry) => a.year - b.year || (a.date ?? '').localeCompare(b.date ?? '') || a.title.localeCompare(b.title, 'es');

export interface EraGroup {
  era: HistoryEraInfo;
  entries: HistoryEntry[];
}

/** Agrupa por época (en el orden de `eras`), cada grupo cronológico. Omite las épocas vacías. */
export function groupByEra(entries: readonly HistoryEntry[], eras: readonly HistoryEraInfo[]): EraGroup[] {
  return eras
    .map((era) => ({ era, entries: entries.filter((e) => e.era === era.id).sort(compareEntries) }))
    .filter((g) => g.entries.length > 0);
}

/** Etiquetas que usan las entradas, de la más frecuente a la menos. */
export function tagsInUse(entries: readonly HistoryEntry[]): string[] {
  const n = new Map<string, number>();
  for (const e of entries) for (const t of e.tags) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1] || tagLabel(a[0]).localeCompare(tagLabel(b[0]), 'es')).map(([t]) => t);
}

/** Efemérides de un día `MM-DD` (más recientes primero; el mes-día del 29 de febrero solo sale en bisiestos si se pide). */
export function entriesForDate(entries: readonly HistoryEntry[], md: string | null): HistoryEntry[] {
  if (!md) return [];
  return entries.filter((e) => e.date === md).sort((a, b) => b.year - a.year || a.title.localeCompare(b.title, 'es'));
}

/** Efemérides de una fecha ISO. */
export const entriesForIso = (entries: readonly HistoryEntry[], iso: string | null) => entriesForDate(entries, monthDayOf(iso));

export const historyHref = (id: string, from?: string | null) => `/historia/?id=${encodeURIComponent(id)}${from ? `&from=${encodeURIComponent(from)}` : ''}`;

/** Solo rutas internas relativas (evita redirecciones a otros sitios desde `?from=`). */
export function safeBack(raw: string | null | undefined, fallback = '/historia/'): string {
  return raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : fallback;
}

export interface LinkNames {
  saints?: ReadonlyMap<string, { name: string }>;
  councils?: ReadonlyMap<string, { name: string }>;
  churchDocs?: ReadonlyMap<string, { titleEs: string; titleLa: string }>;
  fathers?: ReadonlyMap<string, { name: string }>;
  shrines?: ReadonlyMap<string, { name: string }>;
  works?: ReadonlyMap<string, string>;
  history?: ReadonlyMap<string, { title: string }>;
}

/** Rutas internas que ya existen en la app (las demás se muestran como texto). */
export interface LinkRoutes {
  fathers: boolean;
  shrines: boolean;
}

export interface ResolvedLink {
  kind: HistoryLink['kind'];
  label: string;
  /** null si el destino aún no existe: se muestra como texto */
  href: string | null;
}

const prettify = (id: string) => id.replace(/^doc\./, '').replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** Traduce un enlace interno de una entrada a su ruta y su etiqueta. */
export function resolveLink(link: HistoryLink, names: LinkNames = {}, routes: LinkRoutes = { fathers: true, shrines: true }, from?: string | null): ResolvedLink {
  const id = encodeURIComponent(link.ref);
  switch (link.kind) {
    case 'history':
      return { kind: link.kind, label: link.label ?? names.history?.get(link.ref)?.title ?? prettify(link.ref), href: historyHref(link.ref, from) };
    case 'saint':
      return { kind: link.kind, label: link.label ?? names.saints?.get(link.ref)?.name ?? prettify(link.ref), href: `/santo/?id=${id}&from=${encodeURIComponent(from ?? '/historia/')}` };
    case 'council': {
      const c = names.councils?.get(link.ref);
      return { kind: link.kind, label: link.label ?? c?.name ?? prettify(link.ref), href: '/documentos/' };
    }
    case 'church-doc': {
      const d = names.churchDocs?.get(link.ref);
      return { kind: link.kind, label: link.label ?? (d ? `${d.titleLa}` : prettify(link.ref)), href: `/documento-iglesia/?id=${id}` };
    }
    case 'work':
      return { kind: link.kind, label: link.label ?? names.works?.get(link.ref) ?? prettify(link.ref), href: `/documento/?id=${id}` };
    case 'father':
      return { kind: link.kind, label: link.label ?? names.fathers?.get(link.ref)?.name ?? prettify(link.ref), href: routes.fathers ? `/padres/?id=${id}` : null };
    case 'shrine':
      return { kind: link.kind, label: link.label ?? names.shrines?.get(link.ref)?.name ?? prettify(link.ref), href: routes.shrines ? `/santuarios/?id=${id}&from=${encodeURIComponent(from ?? '/historia/')}` : null };
    case 'bible': {
      const p = tryParseReference(link.ref);
      return { kind: link.kind, label: link.label ?? link.ref, href: p ? refHref(p) : null };
    }
  }
}

export const LINK_KIND_LABEL: Record<HistoryLink['kind'], string> = {
  history: 'Relacionado en la historia',
  saint: 'Santos',
  council: 'Concilios',
  'church-doc': 'Documentos de la Iglesia',
  work: 'Biblioteca',
  father: 'Padres de la Iglesia',
  shrine: 'Santuarios',
  bible: 'Escritura',
};

export const LINK_KIND_ORDER: HistoryLink['kind'][] = ['bible', 'council', 'church-doc', 'saint', 'father', 'shrine', 'work', 'history'];

/** Enlaces agrupados por tipo, en un orden estable. */
export function groupLinks(links: readonly HistoryLink[]): { kind: HistoryLink['kind']; links: HistoryLink[] }[] {
  return LINK_KIND_ORDER.map((kind) => ({ kind, links: links.filter((l) => l.kind === kind) })).filter((g) => g.links.length > 0);
}

// ── Carga del paquete ────────────────────────────────────────────────────

export async function loadHistory(db: AppDb = getDb()): Promise<HistoryPack | null> {
  const row = await db.prayerPacks.get(HISTORY_ID);
  const p = row?.pack as unknown as HistoryPack | undefined;
  return p && p.kind === 'history' ? p : null;
}

/** Instala o actualiza el paquete incluido (`/packs/history.es.pack`), sin red externa. */
export async function ensureBundledHistory(db: AppDb = getDb(), fetcher: typeof fetch = fetch): Promise<boolean> {
  let res: Response;
  try {
    res = await fetcher(BUNDLED_HISTORY_URL, { cache: 'no-cache' });
  } catch {
    return false;
  }
  if (!res.ok) return false;
  const data = await res.arrayBuffer();
  const pack = parsePack(await gunzipToText(data));
  if (pack.kind !== 'history') return false;
  const cur = await db.installedPacks.get(pack.id);
  if (cur && cur.version.localeCompare(pack.version, 'en', { numeric: true }) >= 0) return false;
  const entry = { ...entryFromPack(pack, data.byteLength, await sha256Hex(data)), collection: 'Historia de la Iglesia' };
  await installPack(db, pack, entry, { catalogUrl: null });
  return true;
}

export async function loadHistoryEnsured(db: AppDb = getDb(), fetcher: typeof fetch = fetch): Promise<HistoryPack | null> {
  // Ya instalado: se lee del dispositivo sin tocar la red; `installBundled` lo actualiza en segundo plano.
  if (!(await hasInstalled(db, 'history'))) await ensureBundledHistory(db, fetcher).catch(() => false);
  return loadHistory(db);
}
