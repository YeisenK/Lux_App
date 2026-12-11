/**
 * Precarga de todo el contenido del catálogo oficial (solo web, con NEXT_PUBLIC_PRELOAD_ALL=1).
 *
 * Al abrir la web instala en segundo plano, de uno en uno, los paquetes que faltan o están desactualizados:
 * primero los de texto y al final los de audio. El estado de «hecho» es el propio `installedPacks` de IndexedDB,
 * así que cerrar la pestaña y volver a abrirla continúa donde se quedó sin repetir nada. Cada paquete se reintenta
 * con espera creciente; si sigue fallando se salta y se vuelve a intentar al recuperar la conexión o en la próxima visita.
 * Los paquetes son contenido común (no datos personales): cerrar sesión no los borra (`wipePersonal` no toca `installedPacks`).
 */
import type { Catalog, CatalogEntry } from '@bc/shared';
import { getDb, type AppDb } from '../db';
import { isNative } from '../native/platform';
import { DEFAULT_CATALOG_URL, fetchCatalog } from '../repositories';
import { dismissedBundled, compareVersions } from './bundled';
import { installFromCatalog } from './service';

export const isPreloadEnabled = (): boolean => process.env.NEXT_PUBLIC_PRELOAD_ALL === '1';

export type PreloadPhase = 'idle' | 'running' | 'done' | 'error' | 'paused';
export interface PreloadStatus {
  phase: PreloadPhase;
  /** Paquetes que había que instalar al empezar */
  total: number;
  /** Instalados en esta pasada */
  done: number;
  /** Se rindieron tras los reintentos */
  failed: number;
  /** Título del paquete en curso */
  current: string | null;
  /** 0..1 ponderado por tamaño */
  progress: number;
  /** Motivo de `paused`/`error` */
  reason?: 'saveData' | 'storage' | 'catalog' | 'packs';
}

const IDLE: PreloadStatus = { phase: 'idle', total: 0, done: 0, failed: 0, current: null, progress: 0 };
let status: PreloadStatus = IDLE;
const listeners = new Set<() => void>();
let running: Promise<PreloadStatus> | null = null;

export const getPreloadStatus = () => status;
export function subscribePreload(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
function set(next: Partial<PreloadStatus>) {
  status = { ...status, ...next };
  listeners.forEach((l) => l());
}

/** Paquetes a instalar: los que faltan o tienen una versión anterior; texto primero y audio al final (orden del catálogo dentro de cada grupo). */
/** Las voces no se precargan: pesan mucho y se descargan al usarlas. Las ya instaladas sí se actualizan. */
export function planPreload(catalog: Catalog, installed: Map<string, string>, dismissed: ReadonlySet<string> = new Set()): CatalogEntry[] {
  const seen = new Set<string>();
  const need = catalog.packs.filter((e) => {
    if (seen.has(e.id)) return false;
    seen.add(e.id);
    if (dismissed.has(e.id)) return false;
    const v = installed.get(e.id);
    if (v === undefined && e.kind === 'audio') return false;
    return v === undefined || compareVersions(v, e.version) < 0;
  });
  return [...need.filter((e) => e.kind !== 'audio'), ...need.filter((e) => e.kind === 'audio')];
}

export interface PreloadOptions {
  db?: AppDb;
  catalogUrl?: string;
  fetchCatalogImpl?: (url: string) => Promise<Catalog>;
  install?: (entry: CatalogEntry, catalogUrl: string, onProgress: (f: number) => void) => Promise<unknown>;
  /** Tras instalar cada paquete (invalidar consultas) */
  onInstalled?: (entry: CatalogEntry) => void;
  sleep?: (ms: number) => Promise<void>;
  /** Intentos por paquete (por defecto 3) */
  attempts?: number;
  /** Espera antes del reintento n (1…): por defecto 1 s, 4 s, 9 s… */
  backoff?: (n: number) => number;
  /** Para pruebas: ignora saveData y el chequeo de espacio */
  skipEnvChecks?: boolean;
  /** ¿Se puede seguir? (p. ej. la pestaña sigue abierta); false detiene la cola tras el paquete en curso */
  shouldContinue?: () => boolean;
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Hueco que se exige antes de instalar un paquete: su tamaño descomprimido (≈ 10×) más un margen. */
export const spaceNeeded = (entry: CatalogEntry) => Math.max(50 * 1024 * 1024, entry.bytes * 10);

async function enoughSpace(entry: CatalogEntry): Promise<boolean> {
  try {
    const est = await navigator.storage?.estimate?.();
    if (!est || est.quota === undefined || est.usage === undefined) return true;
    return est.quota - est.usage >= spaceNeeded(entry);
  } catch {
    return true;
  }
}

async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    /* opcional */
  }
}

async function run(o: PreloadOptions): Promise<PreloadStatus> {
  const db = o.db ?? getDb();
  const catalogUrl = o.catalogUrl ?? DEFAULT_CATALOG_URL;
  const sleep = o.sleep ?? defaultSleep;
  const attempts = o.attempts ?? 3;
  const backoff = o.backoff ?? ((n: number) => n * n * 1000);
  const install = o.install ?? ((e, u, cb) => installFromCatalog(e, u, (f) => cb(f)));

  if (!o.skipEnvChecks) {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) {
      set({ ...IDLE, phase: 'paused', reason: 'saveData' });
      return status;
    }
  }

  let catalog: Catalog;
  try {
    catalog = await (o.fetchCatalogImpl ?? ((u) => fetchCatalog(u)))(catalogUrl);
  } catch {
    set({ ...IDLE, phase: 'error', reason: 'catalog' });
    return status;
  }
  const installed = new Map((await db.installedPacks.toArray()).map((p) => [p.id, p.version]));
  const plan = planPreload(catalog, installed, new Set(dismissedBundled()));
  if (plan.length === 0) {
    set({ ...IDLE, phase: 'done' });
    return status;
  }
  if (!o.skipEnvChecks) await requestPersistence();

  const totalBytes = plan.reduce((s, e) => s + e.bytes, 0) || 1;
  let doneBytes = 0;
  let done = 0;
  let failed = 0;
  set({ ...IDLE, phase: 'running', total: plan.length });

  for (const entry of plan) {
    if (o.shouldContinue && !o.shouldContinue()) {
      set({ phase: 'paused', current: null });
      return status;
    }
    if (!o.skipEnvChecks && !(await enoughSpace(entry))) {
      set({ phase: 'paused', reason: 'storage', current: null, done, failed });
      return status;
    }
    set({ current: entry.title });
    let ok = false;
    for (let n = 1; n <= attempts && !ok; n++) {
      try {
        await install(entry, catalogUrl, (f) => set({ progress: Math.min(1, (doneBytes + entry.bytes * f) / totalBytes) }));
        ok = true;
      } catch {
        if (n < attempts) await sleep(backoff(n));
      }
    }
    doneBytes += entry.bytes;
    if (ok) {
      done++;
      o.onInstalled?.(entry);
    } else failed++;
    set({ done, failed, progress: Math.min(1, doneBytes / totalBytes) });
    await sleep(0); // cede el hilo entre paquetes
  }
  set({ phase: failed ? 'error' : 'done', reason: failed ? 'packs' : undefined, current: null, progress: failed ? status.progress : 1 });
  return status;
}

/** Lanza la precarga. Idempotente: una sola pasada a la vez (y, entre pestañas, un solo candado). */
export function preloadAll(o: PreloadOptions = {}): Promise<PreloadStatus> {
  running ??= (async () => {
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    if (!locks?.request) return run(o);
    // Otra pestaña ya lo está haciendo: esta no repite el trabajo (la otra deja los paquetes en IndexedDB, compartido).
    const res = await locks.request('lux-preload-all', { ifAvailable: true }, async (lock) => (lock ? run(o) : status));
    return res;
  })().finally(() => {
    running = null;
  });
  return running;
}

/** ¿Debe precargar este dispositivo? Solo la web (no el contenedor nativo) y con la variable activa. */
export async function shouldPreload(): Promise<boolean> {
  return isPreloadEnabled() && typeof window !== 'undefined' && !(await isNative());
}

/** Solo para pruebas. */
export function resetPreloadStatus() {
  status = IDLE;
  running = null;
  listeners.forEach((l) => l());
}
