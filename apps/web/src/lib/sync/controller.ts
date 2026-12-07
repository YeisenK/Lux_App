/**
 * Orquesta la sincronización de la sesión activa: disparadores, candado de un ciclo a la vez, estado visible,
 * «primera vez» en un dispositivo, cambio de usuario y cierre de sesión.
 *
 * Disparadores: al iniciar, al volver a la pestaña, al recuperar la conexión, cada 60 s si está visible y 2 s después
 * de escribir (hooks de Dexie solo para programar; no tocan el esquema). Un solo ciclo a la vez: en memoria (se
 * agrupan las peticiones) y entre pestañas con `navigator.locks` (y BroadcastChannel para avisar de cambios).
 */
import { api as realApi, isApiError, errorMessage, type SyncApi } from '../account/api';
import type { AppDb } from '../db';
import { getDb } from '../db';
import { countPending, runCycle } from './engine';
import { countPersonal, isQuiet, wipePersonal } from './local';
import { clearAllState, clearState, getOwner, loadState, setOwner } from './state';
import { getSyncStatus, setSyncStatus } from './status';
import { SYNC_TABLES } from './tables';

export interface SyncDeps {
  db?: AppDb;
  storage?: Storage;
  api?: SyncApi;
}
interface Active {
  userId: string;
  deps: Required<SyncDeps>;
  cycle: (post?: boolean) => Promise<void>;
  stop: () => void;
  /** Sin esto el ciclo no corre (hay que elegir entre unir o usar lo de la cuenta). */
  blocked: boolean;
}
let active: Active | null = null;

export const DEBOUNCE_MS = 2000;
export const INTERVAL_MS = 60_000;
export const ACCOUNT_CACHE_KEY = 'lux.account';

const resolve = (d: SyncDeps = {}): Required<SyncDeps> => ({ db: d.db ?? getDb(), storage: d.storage ?? localStorage, api: d.api ?? realApi });
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function withLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (locks?.request) return (await locks.request(`lux-sync-${userId}`, fn)) as T;
  return fn();
}

/** Qué hacer al empezar con este usuario según de quién sean los datos del dispositivo. */
export async function prepare(userId: string, deps: Required<SyncDeps>): Promise<'ready' | 'choice'> {
  const owner = getOwner(deps.storage);
  if (owner === userId) return 'ready';
  if (owner) {
    // Otro usuario usó este dispositivo: sus datos no se mezclan con los de este.
    await wipePersonal(deps.db, deps.storage);
    clearState(deps.storage, owner);
    clearState(deps.storage, userId);
    setOwner(deps.storage, userId);
    return 'ready';
  }
  const counts = await countPersonal(deps.db);
  if (counts.total === 0) {
    clearState(deps.storage, userId);
    setOwner(deps.storage, userId);
    return 'ready';
  }
  setSyncStatus({ phase: 'choice', choice: counts });
  return 'choice';
}

export function startSync(userId: string | number, d: SyncDeps = {}): () => void {
  const id = String(userId);
  if (active?.userId === id) return active.stop;
  active?.stop();
  const deps = resolve(d);
  const a: Active = { userId: id, deps, blocked: false, cycle: async () => undefined, stop: () => undefined };
  active = a;
  let stopped = false;
  let running: Promise<void> | null = null;
  let again = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let bc: BroadcastChannel | null = null;

  const one = async (post: boolean) => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSyncStatus({ phase: 'offline' });
      return;
    }
    setSyncStatus({ phase: 'syncing' });
    try {
      const r = await withLock(id, () => runCycle({ ...deps, userId: id }));
      if (stopped) return;
      setSyncStatus({ phase: 'idle', lastSyncAt: loadState(deps.storage, id).lastSyncAt ?? Date.now() });
      if (post && (r.pushed > 0 || r.applied > 0)) bc?.postMessage({ type: 'changed', userId: id });
    } catch (e) {
      if (stopped) return;
      if (isApiError(e) && e.offline) setSyncStatus({ phase: 'offline' });
      else if (isApiError(e) && e.status === 401) setSyncStatus({ phase: 'inactive' });
      else setSyncStatus({ phase: 'error', error: errorMessage(e) });
    }
  };
  a.cycle = (post = true) => {
    if (stopped || a.blocked) return Promise.resolve();
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      do {
        again = false;
        await one(post);
      } while (again && !stopped);
    })().finally(() => { running = null; });
    return running;
  };

  const schedule = () => {
    if (stopped || a.blocked || isQuiet()) return;
    clearTimeout(timer);
    timer = setTimeout(() => void a.cycle(), DEBOUNCE_MS);
  };
  const onVisible = () => { if (document.visibilityState === 'visible') void a.cycle(); };
  const onOnline = () => void a.cycle();
  const onOffline = () => setSyncStatus({ phase: 'offline' });
  const interval = setInterval(() => { if (document.visibilityState === 'visible') void a.cycle(); }, INTERVAL_MS);
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  // Hooks de Dexie: solo programan un ciclo (sin tocar el esquema ni los datos).
  const hookFn = () => { schedule(); };
  const hooked = SYNC_TABLES.map((n) => deps.db.table(n));
  for (const t of hooked) {
    t.hook('creating', hookFn);
    t.hook('updating', hookFn);
    t.hook('deleting', hookFn);
  }
  if (typeof BroadcastChannel !== 'undefined') {
    bc = new BroadcastChannel('lux-sync');
    bc.onmessage = (ev: MessageEvent) => { if (ev.data?.userId === id && ev.data?.type === 'changed') void a.cycle(false); };
  }

  a.stop = () => {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    clearInterval(interval);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
    for (const t of hooked) {
      t.hook('creating').unsubscribe(hookFn);
      t.hook('updating').unsubscribe(hookFn);
      t.hook('deleting').unsubscribe(hookFn);
    }
    bc?.close();
    if (active === a) active = null;
    setSyncStatus({ phase: 'inactive' });
  };

  setSyncStatus({ phase: 'idle', lastSyncAt: loadState(deps.storage, id).lastSyncAt, choice: undefined });
  a.blocked = true;
  void prepare(id, deps)
    .then((r) => {
      if (stopped) return;
      if (r === 'ready') { a.blocked = false; void a.cycle(); }
    })
    .catch((e) => { if (!stopped) setSyncStatus({ phase: 'error', error: errorMessage(e) }); });
  return a.stop;
}

/** Detiene la sincronización activa (si la hay). */
export const stopSync = (): void => active?.stop();
export const isSyncActive = (): boolean => active !== null;

/** «Sincronizar ahora». */
export async function syncNow(): Promise<void> {
  await active?.cycle();
}

/** Resuelve la hoja de «primera vez»: unir lo de este dispositivo a la cuenta, o quedarse solo con lo de la cuenta. */
export async function resolveFirstTime(choice: 'merge' | 'remote'): Promise<void> {
  const a = active;
  if (!a) return;
  if (choice === 'remote') {
    await wipePersonal(a.deps.db, a.deps.storage);
    clearState(a.deps.storage, a.userId);
  }
  setOwner(a.deps.storage, a.userId);
  setSyncStatus({ phase: 'idle', choice: undefined });
  a.blocked = false;
  await a.cycle();
}

export interface SignOutOptions extends SyncDeps {
  /** Llamada al servidor para cerrar la sesión (se intenta, pero un fallo no impide cerrar aquí). */
  logoutRemote: () => Promise<unknown>;
  /** Cerrar aunque queden cambios sin enviar (se perderán). */
  force?: boolean;
  /** Tiempo máximo para sincronizar lo pendiente. */
  timeoutMs?: number;
  /** Usuario que cierra sesión (por si la sincronización no llegó a arrancar, p. ej. con el cambio de contraseña pendiente). */
  userId?: string | number;
}
/**
 * Cierre de sesión: 1) sincroniza lo pendiente (con tiempo máximo), 2) cierra en el servidor, 3) borra los datos
 * personales del dispositivo, 4) limpia el estado de sincronización. Si no se pudo enviar todo y no es `force`,
 * no hace nada y devuelve cuántos cambios quedan.
 */
export async function signOutFlow(o: SignOutOptions): Promise<{ ok: true } | { ok: false; pending: number }> {
  const deps = resolve(o);
  const a = active;
  if (a && !a.blocked) {
    await Promise.race([a.cycle().catch(() => undefined), sleep(o.timeoutMs ?? 8000)]);
    if (!o.force) {
      const pending = await countPending({ db: deps.db, storage: deps.storage, userId: a.userId });
      if (pending > 0 && getSyncStatus().phase !== 'idle') return { ok: false, pending };
    }
  }
  a?.stop();
  await o.logoutRemote().catch(() => undefined);
  // Si el usuario no había decidido unir los datos de este dispositivo, no son de la cuenta: no se borran.
  const uid = a?.userId ?? (o.userId !== undefined ? String(o.userId) : null);
  if (uid === null || getOwner(deps.storage) === uid) await wipePersonal(deps.db, deps.storage);
  clearAllState(deps.storage);
  deps.storage.removeItem(ACCOUNT_CACHE_KEY);
  setSyncStatus({ phase: 'inactive', lastSyncAt: null, choice: undefined, error: undefined });
  return { ok: true };
}

/** Tras borrar la cuenta: igual que cerrar sesión pero sin hablar con el servidor y siempre borrando. */
export async function purgeLocal(d: SyncDeps = {}): Promise<void> {
  const deps = resolve(d);
  active?.stop();
  await wipePersonal(deps.db, deps.storage);
  clearAllState(deps.storage);
  deps.storage.removeItem(ACCOUNT_CACHE_KEY);
  setSyncStatus({ phase: 'inactive', lastSyncAt: null, choice: undefined, error: undefined });
}
