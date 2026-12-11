/**
 * Un ciclo de sincronización (local primero):
 *  1. pull desde `rev` (aplica con bulkPut/bulkDelete y actualiza el mapa);
 *  2. diferencias locales frente al mapa (nuevos, cambiados y borrados = tombstones);
 *  3. push por lotes;
 *  4. actualiza el mapa y guarda el estado.
 * No sabe nada de React ni de disparadores: es una función pura sobre (db, storage, api).
 */
import type { AppDb } from '../db';
import type { SyncApi, SyncChange } from '../account/api';
import { applyRecords, diffLocal, mapKey, scanLocal, type OutChange } from './local';
import { loadState, packEntry, saveState, type SyncState } from './state';

export interface CycleDeps {
  db: AppDb;
  storage: Storage;
  api: SyncApi;
  userId: string | number;
  now?: () => number;
  signal?: AbortSignal;
}
export interface CycleResult {
  pulled: number;
  applied: number;
  /** Registros locales que ganaron frente a los recibidos (se enviarán). */
  kept: number;
  pushed: number;
  rejected: number;
  rev: number;
}

const MAX_BATCH = 300;
const MAX_BYTES = 1_200_000;
const MAX_RECORD_BYTES = 256 * 1024;
const MAX_PAGES = 400;

export async function runCycle(d: CycleDeps): Promise<CycleResult> {
  const now = d.now ?? Date.now;
  const state = loadState(d.storage, d.userId);
  const res: CycleResult = { pulled: 0, applied: 0, kept: 0, pushed: 0, rejected: 0, rev: state.rev };

  // 1. Pull (paginado). `from` permite releer desde 0 tras un rechazo `stale`.
  const pull = async (from?: number) => {
    if (from !== undefined) state.rev = from;
    for (let page = 0; page < MAX_PAGES; page++) {
      const r = await d.api.syncPull(state.rev, d.signal);
      const a = await applyRecords(d.db, d.storage, r.records, state, now());
      res.pulled += r.records.length;
      res.applied += a.applied;
      res.kept += a.kept;
      const maxRev = r.records.reduce((m, x) => (typeof x.rev === 'number' && x.rev > m ? x.rev : m), 0);
      const next = r.more && maxRev > 0 ? maxRev : r.rev;
      state.rev = Math.max(state.rev, next);
      saveState(d.storage, d.userId, state);
      if (!r.more) break;
    }
  };
  await pull();
  res.rev = state.rev;
  let stale = false;
  let pushRev = 0;

  // 2. Diferencias locales
  const scan = await scanLocal(d.db, d.storage);
  const changes = diffLocal(scan, state.map, now());

  // 3. Push por lotes
  let batch: OutChange[] = [];
  let bytes = 0;
  const flush = async () => {
    if (!batch.length) return;
    const wire: SyncChange[] = batch.map(({ table, key, data, updatedAt, deleted }) => ({ table, key, data, updatedAt, deleted }));
    const r = await d.api.syncPush(wire, d.signal);
    const rejected = new Set(r.rejected.map((x) => mapKey(x.table, x.key)));
    // `stale`: el servidor tiene algo más reciente; se acepta su versión en el pull siguiente.
    if (r.rejected.some((x) => x.reason === 'stale')) stale = true;
    pushRev = Math.max(pushRev, r.rev);
    // Un servidor antiguo que aún no conoce una tabla (`table_not_allowed`) no «recibe» nada: se deja el mapa
    // como estaba para reintentarlo más adelante (ni se marca como enviado ni se pierde el dato local).
    const retry = new Set(r.rejected.filter((x) => x.reason === 'table_not_allowed').map((x) => mapKey(x.table, x.key)));
    for (const c of batch) {
      const mk = mapKey(c.table, c.key);
      if (retry.has(mk)) continue;
      // 4. Mapa: lo enviado queda como «conocido por el servidor» (también lo rechazado, para no reintentar sin fin).
      if (c.deleted) delete state.map[mk];
      else state.map[mk] = packEntry(c.hash, c.updatedAt);
    }
    res.pushed += batch.length - rejected.size;
    res.rejected += rejected.size;
    saveState(d.storage, d.userId, state);
    batch = [];
    bytes = 0;
  };
  for (const c of changes) {
    const size = JSON.stringify(c.data ?? null).length + c.key.length + 80;
    if (size > MAX_RECORD_BYTES) {
      // Demasiado grande para el servidor: se da por enviado para no reintentarlo cada ciclo.
      if (!c.deleted) state.map[mapKey(c.table, c.key)] = packEntry(c.hash, c.updatedAt);
      res.rejected++;
      continue;
    }
    if (batch.length >= MAX_BATCH || bytes + size > MAX_BYTES) await flush();
    batch.push(c);
    bytes += size;
  }
  await flush();

  // El `rev` del POST no se usa como `since` sin haber hecho pull: si hubo `stale` (releer todo, aplica lo del servidor)
  // o el servidor avanzó más que nuestros propios cambios (otro dispositivo), se hace otro pull.
  if (stale) await pull(0);
  else if (pushRev > state.rev + res.pushed) await pull();
  res.rev = state.rev;

  state.lastSyncAt = now();
  saveState(d.storage, d.userId, state);
  return res;
}

/** Cambios locales aún sin enviar (para avisar antes de cerrar sesión). */
export async function countPending(d: Pick<CycleDeps, 'db' | 'storage' | 'userId'>): Promise<number> {
  const state: SyncState = loadState(d.storage, d.userId);
  return diffLocal(await scanLocal(d.db, d.storage), state.map, Date.now()).length;
}
