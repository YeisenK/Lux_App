/**
 * Ficha ampliada de un santo (`content/saints/<id>.json`, imagen en `content/saints/img/<id>.webp`).
 *
 * - El contenido remoto tiene confianza limitada: `parseSaintDetail` valida forma, formato 1 e id coincidente, y
 *   `image.file` solo puede ser `img/<kebab>.webp`. El texto se muestra siempre a través del `Markdown` de la app.
 * - Solo se guarda en el dispositivo la ficha de santos con alguna relación (historial incluido): `saintDetails`.
 *   Esa copia no se sincroniza y se borra al cerrar sesión, porque delata la elección.
 * - Un fallo de red nunca impide guardar la elección: aquí todo se tolera y se reintenta al abrir la app o recuperar la conexión.
 */
import type { SaintDetail, SaintDetailPrayer, SaintPrayerNature } from '@bc/shared';
import { getDb, type AppDb, type SaintDetailRow } from '../db';
import { saintsContentBase } from '../content';
import { fetchWithMirror } from '../wallpapers/catalog';
import { loadSaintCatalog } from './catalog';

export { saintsContentBase };

export const DETAIL_ERROR = 'No se pudo cargar la ficha ampliada. Revisa tu conexión e inténtalo de nuevo.';
const INVALID_ERROR = 'La ficha ampliada recibida no es válida.';

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const IMAGE_FILE = /^img\/[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const NATURES: readonly SaintPrayerNature[] = ['traditional', 'saint', 'contemporary', 'lux'];

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const isStr = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0;
const optStr = (x: unknown): x is string | undefined => x === undefined || typeof x === 'string';
const strList = (x: unknown): x is string[] => Array.isArray(x) && x.every(isStr);
const optList = (x: unknown): x is string[] | undefined => x === undefined || strList(x);
const isHttp = (u: unknown) => typeof u === 'string' && /^https?:\/\//i.test(u);

function sourceRef(x: unknown): { label: string; url?: string } | null {
  if (!isObj(x) || !isStr(x.label)) return null;
  if (x.url !== undefined && !isHttp(x.url)) return null;
  return { label: x.label, ...(typeof x.url === 'string' ? { url: x.url } : {}) };
}

/** Valida una ficha recibida de la red. Devuelve la ficha normalizada o null si algo no cuadra. */
export function parseSaintDetail(json: unknown, id: string): SaintDetail | null {
  if (!isObj(json) || json.format !== 1 || json.id !== id || !KEBAB.test(id) || !isStr(json.version)) return null;
  if (!optStr(json.biography) || !optStr(json.context) || !optStr(json.spirituality)) return null;

  if (!Array.isArray(json.prayers)) return null;
  const prayers: SaintDetailPrayer[] = [];
  for (const p of json.prayers) {
    if (!isObj(p) || !isStr(p.title) || !isStr(p.text) || !NATURES.includes(p.nature as SaintPrayerNature)) return null;
    const src = p.source === undefined ? undefined : sourceRef(p.source);
    if (src === null) return null;
    // Solo las composiciones de Lux pueden ir sin fuente.
    if (!src && p.nature !== 'lux') return null;
    prayers.push({ title: p.title, text: p.text, nature: p.nature as SaintPrayerNature, ...(src ? { source: src } : {}) });
  }

  if (!Array.isArray(json.reflections)) return null;
  const reflections: SaintDetail['reflections'] = [];
  for (const r of json.reflections) {
    if (!isObj(r) || !isStr(r.title) || !isStr(r.text) || !optStr(r.practice)) return null;
    reflections.push({ title: r.title, text: r.text, ...(r.practice ? { practice: r.practice } : {}) });
  }

  let quotes: SaintDetail['quotes'];
  if (json.quotes !== undefined) {
    if (!Array.isArray(json.quotes)) return null;
    quotes = [];
    for (const q of json.quotes) {
      const src = isObj(q) ? sourceRef(q.source) : null;
      if (!isObj(q) || !isStr(q.text) || !src) return null;
      quotes.push({ text: q.text, source: src });
    }
  }

  const c = json.certainty;
  if (!isObj(c) || !strList(c.documented) || !optList(c.tradition) || !optList(c.writings) || !optList(c.devotion)) return null;
  const certainty: SaintDetail['certainty'] = {
    documented: c.documented,
    ...(c.tradition ? { tradition: c.tradition } : {}),
    ...(c.writings ? { writings: c.writings } : {}),
    ...(c.devotion ? { devotion: c.devotion } : {}),
  };

  let image: SaintDetail['image'];
  if (json.image !== undefined) {
    const i = json.image;
    if (!isObj(i) || typeof i.file !== 'string' || !IMAGE_FILE.test(i.file)) return null;
    if (!isStr(i.title) || !isStr(i.artist) || !isStr(i.license) || !isHttp(i.sourceUrl) || !optStr(i.year)) return null;
    image = { file: i.file, title: i.title, artist: i.artist, license: i.license, sourceUrl: i.sourceUrl as string, ...(i.year ? { year: i.year } : {}) };
  }

  if (!Array.isArray(json.sources)) return null;
  const sources: SaintDetail['sources'] = [];
  for (const s of json.sources) {
    const r = sourceRef(s);
    if (!r) return null;
    sources.push(r);
  }

  return {
    format: 1,
    id,
    version: json.version,
    ...(json.biography ? { biography: json.biography as string } : {}),
    ...(json.context ? { context: json.context as string } : {}),
    ...(json.spirituality ? { spirituality: json.spirituality as string } : {}),
    prayers,
    reflections,
    ...(quotes ? { quotes } : {}),
    certainty,
    ...(image ? { image } : {}),
    sources,
  };
}

const online = () => typeof navigator === 'undefined' || navigator.onLine !== false;

/** Descarga y valida la ficha ampliada. Lanza `DETAIL_ERROR` si no hay red o el servidor falla. */
export async function fetchSaintDetail(id: string, fetchImpl: typeof fetch = fetch): Promise<SaintDetail> {
  if (!KEBAB.test(id)) throw new Error(DETAIL_ERROR);
  let json: unknown;
  try {
    const r = await fetchWithMirror(`${saintsContentBase()}${encodeURIComponent(id)}.json`, { cache: 'no-cache' }, fetchImpl);
    json = await r.json();
  } catch {
    throw new Error(DETAIL_ERROR);
  }
  const detail = parseSaintDetail(json, id);
  if (!detail) throw new Error(INVALID_ERROR);
  return detail;
}

/** Imagen de la ficha (ya validada su ruta). Null si no se pudo: la ficha vale igual sin ella. */
export async function fetchSaintImage(file: string, fetchImpl: typeof fetch = fetch): Promise<Blob | null> {
  if (!IMAGE_FILE.test(file)) return null;
  try {
    const r = await fetchWithMirror(saintsContentBase() + file, {}, fetchImpl, 30_000);
    const b = await r.blob();
    return b.size > 0 && b.size <= MAX_IMAGE_BYTES ? b : null;
  } catch {
    return null;
  }
}

/** Guarda (o actualiza) la copia local. Si no llega imagen nueva, conserva la anterior de la misma ruta. */
export async function saveSaintDetail(detail: SaintDetail, image?: Blob | null, db: AppDb = getDb()): Promise<void> {
  const prev = await db.saintDetails.get(detail.id);
  const keep = !image && prev?.image && prev.detail.image?.file === detail.image?.file ? prev.image : undefined;
  const blob = image ?? keep;
  const row: SaintDetailRow = { id: detail.id, detail, ...(blob ? { image: blob } : {}), savedAt: new Date().toISOString() };
  await db.saintDetails.put(row);
}

/** Copia local de la ficha, si existe. */
export async function getLocalSaintDetail(id: string, db: AppDb = getDb()): Promise<SaintDetailRow | null> {
  return (await db.saintDetails.get(id)) ?? null;
}

export interface LoadedSaintDetail {
  detail: SaintDetail;
  image?: Blob;
  /** true si viene de la copia guardada porque la red falló */
  fromLocal: boolean;
}

/** ¿El santo tiene alguna relación (historial incluido)? */
async function isChosen(id: string, db: AppDb): Promise<boolean> {
  return (await db.saintCompanions.where('saintId').equals(id).count()) > 0;
}

/**
 * Red primero si hay conexión; si falla (o no hay), la copia local. Si el santo está elegido, la copia se refresca.
 * Lanza `DETAIL_ERROR` solo si no hay ni red ni copia.
 */
export async function loadSaintDetail(id: string, db: AppDb = getDb(), fetchImpl: typeof fetch = fetch): Promise<LoadedSaintDetail> {
  const local = await getLocalSaintDetail(id, db).catch(() => null);
  if (online()) {
    try {
      const detail = await fetchSaintDetail(id, fetchImpl);
      let image: Blob | undefined;
      if (await isChosen(id, db).catch(() => false)) {
        const blob = detail.image ? await fetchSaintImage(detail.image.file, fetchImpl) : null;
        await saveSaintDetail(detail, blob, db).catch(() => undefined);
        image = blob ?? (await getLocalSaintDetail(id, db).catch(() => null))?.image;
      }
      return { detail, ...(image ? { image } : {}), fromLocal: false };
    } catch (e) {
      if (!local) throw e;
    }
  }
  if (!local) throw new Error(DETAIL_ERROR);
  return { detail: local.detail, ...(local.image ? { image: local.image } : {}), fromLocal: true };
}

const running = new WeakMap<AppDb, Promise<number>>();

/**
 * Descarga las fichas que falten de los santos con alguna relación, de una en una. Tolera fallos (se reintentará
 * al abrir la app o al volver la conexión). Devuelve cuántas guardó. No lanza nunca.
 */
export function ensureCompanionDetails(db: AppDb = getDb(), fetchImpl: typeof fetch = fetch): Promise<number> {
  const cur = running.get(db);
  if (cur) return cur;
  const p = (async () => {
    let saved = 0;
    try {
      if (!online()) return 0;
      const ids = [...new Set((await db.saintCompanions.toArray()).map((r) => r.saintId))];
      if (!ids.length) return 0;
      const have = new Set((await db.saintDetails.bulkGet(ids)).filter(Boolean).map((r) => r!.id));
      // Los santos del santoral instalado sin ficha ampliada (`detail`) no se piden; si no se puede saber, se intenta.
      const catalog = await loadSaintCatalog(db).catch(() => null);
      for (const id of ids) {
        if (have.has(id)) continue;
        const known = catalog?.byId.get(id);
        if (known && !known.detail) continue;
        try {
          const detail = await fetchSaintDetail(id, fetchImpl);
          const image = detail.image ? await fetchSaintImage(detail.image.file, fetchImpl) : null;
          await saveSaintDetail(detail, image, db);
          saved++;
        } catch {
          // sin red o ficha no válida: se reintentará más tarde
        }
      }
    } catch {
      // nunca debe romper quien lo llama
    }
    return saved;
  })().finally(() => {
    running.delete(db);
  });
  running.set(db, p);
  return p;
}

/** Borra las fichas de santos sin ninguna relación. Un santo del historial conserva la suya. Devuelve cuántas borró. */
export async function pruneSaintDetails(db: AppDb = getDb()): Promise<number> {
  const keep = new Set((await db.saintCompanions.toArray()).map((r) => r.saintId));
  const stale = (await db.saintDetails.toCollection().primaryKeys()).filter((id) => !keep.has(id));
  if (stale.length) await db.saintDetails.bulkDelete(stale);
  return stale.length;
}
