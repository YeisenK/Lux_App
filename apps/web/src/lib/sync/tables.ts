/**
 * Qué se sincroniza (lista blanca del plan, docs/PLAN_WEB_MULTIUSUARIO.md §1) y cómo se identifica cada registro.
 *
 * - Cada tabla de Dexie tiene su clave primaria; esa es la clave remota.
 * - `history` y `prayerHistory` usan `++id` (autonumérico, distinto en cada dispositivo): su clave remota se
 *   deriva del CONTENIDO (`readAt|version|book|chapter` y `at|key`). Así el mismo hecho tiene la misma clave en
 *   todos los dispositivos, sin cambiar el esquema ni guardar un id extra en el registro. Dos filas idénticas
 *   colapsan en una (es lo deseado: un duplicado exacto no aporta nada).
 * - `bookFiles` (blobs de libros) NO se sincroniza. De `importedBooks` se omite `coverBlob` (no es JSON).
 * - `repositories`: solo los añadidos por la persona (los integrados no).
 * - `local`: claves de `localStorage` de la lista de usuario (ver LOCAL_KEYS).
 */
import type { AppDb } from '../db';

export const SYNC_TABLES = [
  'bookmarks', 'history', 'readingPosition', 'settings', 'repositories', 'dailyFavorites', 'dailyHistory', 'routines',
  'routineLog', 'prayerFavorites', 'novenaProgress', 'rosarySessions', 'prayerHistory', 'importedBooks', 'annotations',
  'userCollections', 'diaryEntries', 'luxFavorites', 'saintCompanions', 'memorials',
] as const;
export type SyncTable = (typeof SYNC_TABLES)[number];
export const LOCAL_TABLE = 'local';

type Row = Record<string, unknown>;

export interface TableSpec {
  name: SyncTable;
  /** Clave remota de una fila. */
  keyOf: (row: Row) => string;
  /** Forma que viaja al servidor (JSON puro). */
  toRemote: (row: Row) => unknown;
  /** Fila local a partir de lo recibido (`existing` = la fila local previa, para conservar campos no sincronizados). */
  fromRemote: (data: Row, existing?: Row) => Row;
  /** `++id`: se añade sin id y se localiza por contenido. */
  autoId?: boolean;
  /** Filas que no se sincronizan. */
  skip?: (row: Row) => boolean;
}

const same = (r: Row) => r;
const prop = (k: string) => (row: Row) => String(row[k]);

const spec = (name: SyncTable, keyOf: TableSpec['keyOf'], extra: Partial<TableSpec> = {}): TableSpec => ({ name, keyOf, toRemote: same, fromRemote: (d) => d, ...extra });

const without = (row: Row, field: string): Row => {
  const rest = { ...row };
  delete rest[field];
  return rest;
};
const stripId = (row: Row): Row => without(row, 'id');

export const SPECS: Record<SyncTable, TableSpec> = {
  bookmarks: spec('bookmarks', prop('id')),
  history: spec('history', (r) => `${r.readAt}|${r.version}|${r.book}|${r.chapter}`, { autoId: true, toRemote: stripId, fromRemote: stripId }),
  readingPosition: spec('readingPosition', prop('id')),
  settings: spec('settings', prop('key')),
  repositories: spec('repositories', prop('url'), { skip: (r) => r.builtin === true }),
  dailyFavorites: spec('dailyFavorites', prop('date')),
  dailyHistory: spec('dailyHistory', prop('date')),
  routines: spec('routines', prop('id')),
  routineLog: spec('routineLog', prop('key')),
  prayerFavorites: spec('prayerFavorites', prop('key')),
  novenaProgress: spec('novenaProgress', prop('novenaId')),
  rosarySessions: spec('rosarySessions', prop('id')),
  prayerHistory: spec('prayerHistory', (r) => `${r.at}|${r.key}`, { autoId: true, toRemote: stripId, fromRemote: stripId }),
  importedBooks: spec('importedBooks', prop('id'), {
    toRemote: (r) => without(r, 'coverBlob'),
    fromRemote: (d, existing) => ({ ...d, ...(existing?.coverBlob ? { coverBlob: existing.coverBlob } : {}) }),
  }),
  annotations: spec('annotations', prop('id')),
  userCollections: spec('userCollections', prop('id')),
  diaryEntries: spec('diaryEntries', prop('id')),
  luxFavorites: spec('luxFavorites', prop('key')),
  saintCompanions: spec('saintCompanions', prop('id')),
  memorials: spec('memorials', prop('id')),
};

/**
 * Tablas de Dexie con datos personales que se borran al cerrar sesión (incluye `bookFiles` y `saintDetails`,
 * que no se sincronizan: las fichas descargadas delatarían la elección).
 */
export const WIPE_TABLES = [...SYNC_TABLES, 'bookFiles', 'saintDetails'] as const;

export const table = (db: AppDb, name: SyncTable | 'bookFiles' | 'saintDetails') => db.table(name);

/** Claves de `localStorage` de usuario que se sincronizan: exactas o por prefijo (`*`). */
export const LOCAL_KEYS: readonly string[] = [
  'bc.settings', 'bc.lastRead', 'bc.hours.*', 'bc.adoracion.prefs.v1', 'bc.examen.nota.v1', 'lux.reader.prefs', 'lux.quoteOptions', 'bc.routines.seeded', 'lux.saints.discovery.v1',
];
export function isLocalKey(k: string): boolean {
  if (k.startsWith('lux.sync.') || k === 'bc.onboarding.v1') return false;
  return LOCAL_KEYS.some((p) => (p.endsWith('*') ? k.startsWith(p.slice(0, -1)) : k === p));
}

