/**
 * Estado de sincronización por usuario, en localStorage (sin tocar el esquema de Dexie):
 * `lux.sync.<userId>` = `{ rev, map, lastSyncAt }`, con `map` = `tabla:clave → "hash|updatedAt"`.
 * El hash es el del registro tal y como viajó la última vez; compararlo con el hash actual dice si cambió.
 * `lux.sync.owner` guarda de qué usuario son los datos personales de este dispositivo.
 */
export interface SyncState {
  /** Último `rev` del servidor ya aplicado. */
  rev: number;
  /** `tabla:clave → "hash|updatedAt"` de lo que el servidor ya conoce. */
  map: Record<string, string>;
  lastSyncAt: number | null;
}

export const STATE_PREFIX = 'lux.sync.';
export const OWNER_KEY = 'lux.sync.owner';
const stateKey = (userId: string | number) => `${STATE_PREFIX}${userId}`;

export const emptyState = (): SyncState => ({ rev: 0, map: {}, lastSyncAt: null });

export function loadState(storage: Storage, userId: string | number): SyncState {
  try {
    const raw = storage.getItem(stateKey(userId));
    if (!raw) return emptyState();
    const s = JSON.parse(raw) as Partial<SyncState>;
    return { rev: typeof s.rev === 'number' ? s.rev : 0, map: s.map && typeof s.map === 'object' ? s.map : {}, lastSyncAt: typeof s.lastSyncAt === 'number' ? s.lastSyncAt : null };
  } catch {
    return emptyState();
  }
}
export function saveState(storage: Storage, userId: string | number, s: SyncState): void {
  storage.setItem(stateKey(userId), JSON.stringify(s));
}
export function clearState(storage: Storage, userId: string | number): void {
  storage.removeItem(stateKey(userId));
}
/** Borra todo el estado de sincronización (de cualquier usuario) y el propietario. */
export function clearAllState(storage: Storage): void {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && k.startsWith(STATE_PREFIX)) keys.push(k);
  }
  keys.forEach((k) => storage.removeItem(k));
}

export const getOwner = (storage: Storage): string | null => storage.getItem(OWNER_KEY);
export const setOwner = (storage: Storage, userId: string | number): void => storage.setItem(OWNER_KEY, String(userId));

export const packEntry = (hash: string, ts: number): string => `${hash}|${ts}`;
export function parseEntry(e: string | undefined): { hash: string; ts: number } | undefined {
  if (!e) return undefined;
  const i = e.lastIndexOf('|');
  return { hash: e.slice(0, i), ts: Number(e.slice(i + 1)) || 0 };
}
