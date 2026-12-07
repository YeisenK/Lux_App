/**
 * Fondos de pantalla descargables (no vienen en el APK). Catálogo y archivos en `content/wallpapers/`
 * del repositorio, servidos desde GitHub como los paquetes de contenido. Ver docs/FONDOS.md.
 */
import { OFFICIAL_CATALOG_URL } from '@bc/shared';
import { sha256Hex } from '../packs/pack';

export const WALLPAPERS_BASE = new URL('wallpapers/', OFFICIAL_CATALOG_URL).toString();
export const WALLPAPERS_CATALOG_URL = WALLPAPERS_BASE + 'wallpapers.json';
const CACHE = 'lux-wallpapers-v1';
const CATALOG_KEY = 'https://lux.local/wallpapers/catalog.json';
const fileKey = (id: string) => `https://lux.local/wallpapers/${id}.jpg`;
const thumbKey = (id: string) => `https://lux.local/wallpapers/thumbs/${id}`;

/**
 * Espejo de GitHub en jsDelivr. Algunas redes y operadoras bloquean o resuelven mal `raw.githubusercontent.com`;
 * si GitHub no responde, se prueba el mismo archivo en el CDN (mismo contenido; los archivos se verifican por sha256).
 */
export function mirrorOf(url: string): string | null {
  const m = /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.*)$/.exec(url);
  return m ? `https://cdn.jsdelivr.net/gh/${m[1]}/${m[2]}@${m[3]}/${m[4]}` : null;
}

/** Pide `url` y, si falla (error de red, tiempo agotado o HTTP de error), su espejo. */
export async function fetchWithMirror(url: string, init: RequestInit = {}, fetchImpl: typeof fetch = fetch, timeoutMs = 10_000): Promise<Response> {
  const urls = [url, mirrorOf(url)].filter((u): u is string => !!u);
  let last: unknown = null;
  for (const u of urls) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const r = await fetchImpl(u, { ...init, ...(ctrl ? { signal: ctrl.signal } : {}) });
      if (r.ok) return r;
      last = new Error(`HTTP ${r.status}`);
    } catch (e) {
      last = e;
    } finally {
      if (t) clearTimeout(t);
    }
  }
  void last;
  throw new Error('No se pudo conectar con el servidor de fondos. Revisa tu conexión e inténtalo de nuevo.');
}

export interface Wallpaper {
  id: string;
  category: string;
  title: string;
  artist: string;
  year: string;
  license: string;
  sourceUrl: string;
  file: string;
  thumb: string;
  width: number;
  height: number;
  bytes: number;
  sha256: string;
}

export interface WallpaperCatalog {
  format: number;
  generatedAt: string;
  width: number;
  height: number;
  categories: { id: string; title: string }[];
  items: Wallpaper[];
}

export const thumbUrl = (w: Wallpaper) => WALLPAPERS_BASE + w.thumb;
export const fileUrl = (w: Wallpaper) => WALLPAPERS_BASE + w.file;

function cacheApi(): CacheStorage | null {
  return typeof caches === 'undefined' ? null : caches;
}

/** Catálogo: de la red (y se guarda); sin red, el último guardado. */
export async function loadWallpaperCatalog(fetchImpl: typeof fetch = fetch): Promise<{ catalog: WallpaperCatalog; offline: boolean }> {
  const store = await cacheApi()?.open(CACHE);
  try {
    const r = await fetchWithMirror(WALLPAPERS_CATALOG_URL, { cache: 'no-cache' }, fetchImpl);
    const text = await r.text();
    const catalog = JSON.parse(text) as WallpaperCatalog;
    await store?.put(CATALOG_KEY, new Response(text, { headers: { 'content-type': 'application/json' } }));
    return { catalog, offline: false };
  } catch (e) {
    const cached = await store?.match(CATALOG_KEY);
    if (cached) return { catalog: (await cached.json()) as WallpaperCatalog, offline: true };
    throw e;
  }
}

/** Ids de los fondos descargados. */
export async function downloadedIds(): Promise<Set<string>> {
  const store = await cacheApi()?.open(CACHE);
  if (!store) return new Set();
  const keys = await store.keys();
  return new Set(keys.map((k) => /\/wallpapers\/([^/]+)\.jpg$/.exec(k.url)?.[1]).filter((x): x is string => !!x));
}

/** Descarga un fondo, verifica su sha256 y lo guarda en el dispositivo. */
export async function downloadWallpaper(w: Wallpaper, onProgress?: (f: number) => void, fetchImpl: typeof fetch = fetch): Promise<Blob> {
  const r = await fetchWithMirror(fileUrl(w), {}, fetchImpl, 60_000);
  if (!r.body) throw new Error(`No se pudo descargar (${r.status})`);
  const reader = r.body.getReader();
  const chunks: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onProgress?.(Math.min(1, got / (w.bytes || got)));
  }
  const buf = new Uint8Array(got);
  let off = 0;
  for (const c of chunks) {
    buf.set(c, off);
    off += c.length;
  }
  if ((await sha256Hex(buf)) !== w.sha256) throw new Error('El archivo descargado no coincide con el catálogo');
  const blob = new Blob([buf], { type: 'image/jpeg' });
  const store = await cacheApi()?.open(CACHE);
  await store?.put(fileKey(w.id), new Response(blob, { headers: { 'content-type': 'image/jpeg' } }));
  // Su miniatura queda también en el dispositivo, para verla sin conexión.
  void thumbFromBlob(blob).then((t) => (t ? store?.put(thumbKey(w.id), new Response(t)) : undefined)).catch(() => undefined);
  return blob;
}

export async function getWallpaperBlob(id: string): Promise<Blob | null> {
  const store = await cacheApi()?.open(CACHE);
  const r = await store?.match(fileKey(id));
  return r ? r.blob() : null;
}

export async function removeWallpaper(id: string): Promise<void> {
  const store = await cacheApi()?.open(CACHE);
  await store?.delete(fileKey(id));
}

export async function removeAllWallpapers(): Promise<void> {
  const store = await cacheApi()?.open(CACHE);
  if (!store) return;
  // Solo los archivos completos: el catálogo y las miniaturas se conservan (pesan poco y sirven sin conexión).
  for (const k of await store.keys()) if (/\/wallpapers\/[^/]+\.jpg$/.test(k.url)) await store.delete(k);
}

/** Reduce una imagen a miniatura (240 px de ancho, JPEG). Null si el navegador no puede. */
async function thumbFromBlob(blob: Blob): Promise<Blob | null> {
  if (typeof createImageBitmap === 'undefined' || typeof document === 'undefined') return null;
  const bmp = await createImageBitmap(blob);
  const w = 240;
  const h = Math.round((bmp.height / bmp.width) * w);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')?.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  return new Promise((res) => c.toBlob((b) => res(b), 'image/jpeg', 0.82));
}

const thumbUrls = new Map<string, string>();

/**
 * URL local (blob:) de la miniatura de un fondo, guardada en el dispositivo: primero la del caché, luego la red
 * (GitHub o su espejo, y se guarda) y, si no hay red pero el fondo está descargado, la genera desde el archivo.
 * Null si no se puede obtener de ninguna forma.
 */
export async function localThumb(w: Wallpaper, fetchImpl: typeof fetch = fetch): Promise<string | null> {
  const mem = thumbUrls.get(w.id);
  if (mem) return mem;
  const store = await cacheApi()?.open(CACHE);
  const remember = (b: Blob) => {
    const u = URL.createObjectURL(b);
    thumbUrls.set(w.id, u);
    return u;
  };
  const hit = await store?.match(thumbKey(w.id));
  if (hit) return remember(await hit.blob());
  try {
    const r = await fetchWithMirror(thumbUrl(w), {}, fetchImpl);
    const b = await r.blob();
    await store?.put(thumbKey(w.id), new Response(b));
    return remember(b);
  } catch {
    const full = await store?.match(fileKey(w.id));
    if (!full) return null;
    const t = await thumbFromBlob(await full.blob()).catch(() => null);
    if (!t) return remember(await full.blob());
    await store?.put(thumbKey(w.id), new Response(t));
    return remember(t);
  }
}

export function formatMB(bytes: number): string {
  return `${(bytes / 1048576).toLocaleString('es', { maximumFractionDigits: 1 })} MB`;
}
