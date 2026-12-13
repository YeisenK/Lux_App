/**
 * Lectura y escritura de los datos personales locales para la sincronización:
 * escaneo (con hash) de las tablas de Dexie y de las claves de localStorage, aplicación de lo recibido
 * (último en escribir gana) y borrado de los datos personales.
 */
import type { AppDb } from '../db';
import type { SyncRecord } from '../account/api';
import { hashOf } from './hash';
import { sanitizeRecords } from './sanitize';
import { packEntry, parseEntry, type SyncState } from './state';
import { LOCAL_TABLE, SPECS, SYNC_TABLES, WIPE_TABLES, isLocalKey, type SyncTable } from './tables';

type Row = Record<string, unknown>;

/** Mientras es > 0, los hooks de escritura no programan ciclos (son nuestras propias escrituras). */
let quietDepth = 0;
export const isQuiet = (): boolean => quietDepth > 0;
export async function quietly<T>(fn: () => Promise<T> | T): Promise<T> {
  quietDepth++;
  try {
    return await fn();
  } finally {
    quietDepth--;
  }
}

export interface LocalItem {
  table: string;
  key: string;
  hash: string;
  /** Lo que viaja al servidor. */
  remote: unknown;
  /** Fila original de Dexie (no hay en `local`). */
  row?: Row;
  /** Claves primarias locales (varias si hay duplicados exactos en una tabla `++id`). */
  pks: unknown[];
  updatedAt?: number;
}
export const mapKey = (table: string, key: string) => `${table}:${key}`;
export const splitMapKey = (mk: string): [string, string] => {
  const i = mk.indexOf(':');
  return [mk.slice(0, i), mk.slice(i + 1)];
};

function rowTime(row: Row): number | undefined {
  const u = row.updatedAt;
  if (typeof u === 'number' && Number.isFinite(u)) return u;
  if (typeof u === 'string') {
    const t = Date.parse(u);
    if (Number.isFinite(t)) return t;
  }
  return undefined;
}

/** Escanea las tablas pedidas (por defecto todas) y `local`. */
export async function scanLocal(db: AppDb, storage: Storage, only?: Set<string>): Promise<Map<string, LocalItem>> {
  const out = new Map<string, LocalItem>();
  for (const name of SYNC_TABLES) {
    if (only && !only.has(name)) continue;
    const spec = SPECS[name];
    const t = db.table(name);
    const pkPath = t.schema.primKey.keyPath;
    const rows = (await t.toArray()) as Row[];
    for (const row of rows) {
      if (spec.skip?.(row)) continue;
      const key = spec.keyOf(row);
      const mk = mapKey(name, key);
      const pk = spec.autoId ? row.id : typeof pkPath === 'string' ? row[pkPath] : key;
      const prev = out.get(mk);
      if (prev) {
        prev.pks.push(pk);
        continue;
      }
      const remote = spec.toRemote(row);
      out.set(mk, { table: name, key, hash: hashOf(remote), remote, row, pks: [pk], updatedAt: rowTime(row) });
    }
  }
  if (!only || only.has(LOCAL_TABLE)) {
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (!k || !isLocalKey(k)) continue;
      const value = storage.getItem(k);
      if (value === null) continue;
      const remote = { value };
      out.set(mapKey(LOCAL_TABLE, k), { table: LOCAL_TABLE, key: k, hash: hashOf(remote), remote, pks: [k] });
    }
  }
  return out;
}

export interface OutChange {
  table: string;
  key: string;
  data: unknown;
  updatedAt: number;
  deleted: boolean;
  /** Para actualizar el mapa tras el envío. */
  hash: string;
}

/** Diferencias locales frente al mapa: nuevos, cambiados y borrados (tombstones). */
export function diffLocal(scan: Map<string, LocalItem>, map: SyncState['map'], now: number): OutChange[] {
  const changes: OutChange[] = [];
  for (const [mk, it] of scan) {
    const prev = parseEntry(map[mk]);
    if (prev && prev.hash === it.hash) continue;
    // `updatedAt` del registro si existe y es posterior a lo ya enviado; si no, el momento en que se detecta el cambio.
    const updatedAt = it.updatedAt !== undefined && (!prev || it.updatedAt > prev.ts) ? it.updatedAt : now;
    changes.push({ table: it.table, key: it.key, data: it.remote, updatedAt, deleted: false, hash: it.hash });
  }
  for (const mk of Object.keys(map)) {
    if (scan.has(mk)) continue;
    const [table, key] = splitMapKey(mk);
    changes.push({ table, key, data: null, updatedAt: now, deleted: true, hash: '' });
  }
  return changes;
}

export interface ApplyResult { applied: number; kept: number }

/**
 * Aplica registros recibidos. Si el registro local tiene cambios sin enviar, gana el más reciente
 * (a igualdad, el servidor). Actualiza `state.map`. Los cambios se escriben con bulkPut/bulkDelete.
 */
export async function applyRecords(db: AppDb, storage: Storage, incoming: SyncRecord[], state: SyncState, now: number): Promise<ApplyResult> {
  // Nada de lo recibido se escribe sin validar (ver sanitize.ts): tablas permitidas, forma, clave y claves envenenadas.
  const records = sanitizeRecords(incoming);
  const known = records.filter((r) => r.table === LOCAL_TABLE ? isLocalKey(r.key) : (SYNC_TABLES as readonly string[]).includes(r.table));
  if (!known.length) return { applied: 0, kept: 0 };
  const scan = await scanLocal(db, storage, new Set(known.map((r) => r.table)));
  const puts = new Map<SyncTable, Row[]>();
  const dels = new Map<SyncTable, unknown[]>();
  const localSets: [string, string | null][] = [];
  let applied = 0;
  let kept = 0;

  for (const rec of known) {
    const mk = mapKey(rec.table, rec.key);
    const cur = scan.get(mk);
    const prev = parseEntry(state.map[mk]);
    const dirty = cur ? cur.hash !== prev?.hash : prev !== undefined;
    if (dirty) {
      const localT = cur?.updatedAt ?? now;
      if (localT > rec.updatedAt) { kept++; continue; }
    }
    if (rec.deleted) {
      if (cur) {
        if (rec.table === LOCAL_TABLE) localSets.push([rec.key, null]);
        else dels.set(rec.table as SyncTable, [...(dels.get(rec.table as SyncTable) ?? []), ...cur.pks]);
      }
      delete state.map[mk];
      applied++;
      continue;
    }
    const data = rec.data;
    const h = hashOf(data);
    if (cur && cur.hash === h) {
      state.map[mk] = packEntry(h, rec.updatedAt);
      continue;
    }
    if (rec.table === LOCAL_TABLE) {
      const v = (data as { value?: unknown } | null)?.value;
      if (typeof v !== 'string') continue;
      localSets.push([rec.key, v]);
    } else {
      if (!data || typeof data !== 'object') continue;
      const spec = SPECS[rec.table as SyncTable];
      const row = spec.fromRemote(data as Row, cur?.row);
      // En tablas `++id` la fila se añade nueva (el mismo contenido ya no existe aquí); el resto se sobrescribe por clave.
      puts.set(rec.table as SyncTable, [...(puts.get(rec.table as SyncTable) ?? []), row]);
    }
    state.map[mk] = packEntry(h, rec.updatedAt);
    applied++;
  }

  await quietly(async () => {
    const names = new Set<string>([...puts.keys(), ...dels.keys()]);
    if (names.size) {
      await db.transaction('rw', [...names].map((n) => db.table(n)), async () => {
        for (const [name, pks] of dels) await db.table(name).bulkDelete(pks as never[]);
        for (const [name, rows] of puts) {
          if (SPECS[name].autoId) await db.table(name).bulkAdd(rows);
          else await db.table(name).bulkPut(rows);
        }
      });
    }
    for (const [k, v] of localSets) {
      if (v === null) storage.removeItem(k);
      else storage.setItem(k, v);
    }
  });
  if (localSets.length && typeof window !== 'undefined') for (const [k] of localSets) window.dispatchEvent(new StorageEvent('storage', { key: k }));
  return { applied, kept };
}

/** Cuántos datos personales hay en el dispositivo (para la hoja de «primera vez»). */
export interface LocalCounts {
  favorites: number;
  bookmarks: number;
  notes: number;
  diary: number;
  routines: number;
  novenas: number;
  saints: number;
  memorials: number;
  rosaries: number;
  books: number;
  history: number;
  total: number;
}
export async function countPersonal(db: AppDb): Promise<LocalCounts> {
  const c = async (n: SyncTable) => db.table(n).count();
  const [pf, lf, df, bookmarks, annotations, diary, routines, novenas, rosaries, books, history, prayerHistory, routineLog, collections, dailyHistory, saints, memorials] = await Promise.all([
    c('prayerFavorites'), c('luxFavorites'), c('dailyFavorites'), c('bookmarks'), c('annotations'), c('diaryEntries'), c('routines'), c('novenaProgress'), c('rosarySessions'), c('importedBooks'), c('history'), c('prayerHistory'), c('routineLog'), c('userCollections'), c('dailyHistory'), c('saintCompanions'), c('memorials'),
  ]);
  const favorites = pf + lf + df;
  const total = favorites + bookmarks + annotations + diary + routines + novenas + rosaries + books + history + prayerHistory + routineLog + collections + dailyHistory + saints + memorials;
  return { favorites, bookmarks, notes: annotations, diary, routines, novenas, saints, memorials, rosaries, books, history: history + prayerHistory, total };
}

/** Claves de localStorage con rastro personal que no se sincronizan pero también se borran al cerrar sesión. */
const EXTRA_WIPE = ['bc.rezar.', 'lux.quoteImage', 'lux.prayer.groupMode', 'lux.widget.'];

/** Borra los datos personales del dispositivo: tablas de la lista (y `bookFiles`) y claves de usuario de localStorage. No toca contenido ni paquetes. */
export async function wipePersonal(db: AppDb, storage: Storage): Promise<void> {
  await quietly(async () => {
    await db.transaction('rw', WIPE_TABLES.map((n) => db.table(n)), async () => {
      for (const n of WIPE_TABLES) {
        if (n === 'repositories') await db.table(n).filter((r: Row) => r.builtin !== true).delete();
        else await db.table(n).clear();
      }
    });
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && (isLocalKey(k) || EXTRA_WIPE.some((p) => k.startsWith(p)))) keys.push(k);
    }
    keys.forEach((k) => storage.removeItem(k));
  });
}
