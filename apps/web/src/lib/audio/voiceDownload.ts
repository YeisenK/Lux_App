/**
 * Descarga de la voz incluida (Fraile) la primera vez que se usa en la web. En Android ya viene instalada.
 * El manifiesto dice qué oraciones tienen audio, así que el botón se ofrece antes de descargar nada.
 */
import { getDb, type AppDb } from '../db';
import { BUNDLED_MANIFEST_URL, installBundledItem, setBundledDismissed, type BundledItem, type BundledManifest } from '../packs/bundled';

export interface VoiceState {
  phase: 'idle' | 'downloading' | 'error';
  progress: number;
  error?: 'offline' | 'failed';
}
let state: VoiceState = { phase: 'idle', progress: 0 };
const listeners = new Set<() => void>();
export const getVoiceState = () => state;
export function subscribeVoice(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
const set = (s: VoiceState) => { state = s; listeners.forEach((l) => l()); };

let manifest: Promise<BundledManifest | null> | null = null;
async function loadManifest(fetcher: typeof fetch): Promise<BundledManifest | null> {
  manifest ??= fetcher(BUNDLED_MANIFEST_URL).then((r) => (r.ok ? (r.json() as Promise<BundledManifest>) : null)).catch(() => null);
  const m = await manifest;
  if (!m) manifest = null; // sin red: se vuelve a intentar la próxima vez
  return m;
}

/** La voz pedida, si se puede descargar y todavía no está instalada. */
export async function downloadableVoice(packId: string | null | undefined, db: AppDb = getDb(), fetcher: typeof fetch = (...a) => fetch(...a)): Promise<BundledItem | null> {
  if (!packId || (await db.installedPacks.get(packId))) return null;
  const m = await loadManifest(fetcher);
  return m?.packs.find((p) => p.id === packId && p.group === 'voice') ?? null;
}

let running: Promise<boolean> | null = null;
/** Descarga, verifica e instala la voz. Una sola a la vez; devuelve si quedó lista. */
export function downloadVoice(item: BundledItem, db: AppDb = getDb(), fetcher: typeof fetch = (...a) => fetch(...a)): Promise<boolean> {
  running ??= (async () => {
    set({ phase: 'downloading', progress: 0 });
    try {
      await installBundledItem(item, { db, fetcher: withProgress(fetcher, item.bytes, (f) => set({ phase: 'downloading', progress: f * 0.8 })) }, (f) => {
        if (f > 0.2) set({ phase: 'downloading', progress: 0.8 + 0.2 * f });
      });
      setBundledDismissed(item.id, false);
      set({ phase: 'idle', progress: 1 });
      return true;
    } catch {
      set({ phase: 'error', progress: 0, error: typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'failed' });
      return false;
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Lee la respuesta por trozos para informar del avance real de la descarga. */
function withProgress(fetcher: typeof fetch, total: number, onProgress: (f: number) => void): typeof fetch {
  return async (...a) => {
    const res = await fetcher(...a);
    if (!res.ok || !res.body) return res;
    let got = 0;
    const counted = res.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, c) {
        got += chunk.byteLength;
        onProgress(Math.min(1, got / total));
        c.enqueue(chunk);
      },
    }));
    return new Response(counted, { status: res.status });
  };
}

/** Solo para pruebas. */
export function resetVoiceDownload() {
  manifest = null;
  running = null;
  state = { phase: 'idle', progress: 0 };
}
