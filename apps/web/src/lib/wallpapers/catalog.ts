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
    const r = await fetchImpl(WALLPAPERS_CATALOG_URL, { cache: 'no-cache' });
    if (!r.ok) throw new Error(String(r.status));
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
  const r = await fetchImpl(fileUrl(w));
  if (!r.ok || !r.body) throw new Error(`No se pudo descargar (${r.status})`);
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
  for (const k of await store.keys()) if (k.url !== CATALOG_KEY) await store.delete(k);
}

export function formatMB(bytes: number): string {
  return `${(bytes / 1048576).toLocaleString('es', { maximumFractionDigits: 1 })} MB`;
}
