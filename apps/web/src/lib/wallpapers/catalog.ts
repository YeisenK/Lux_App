/**
 * Fondos de pantalla descargables (no vienen en el APK). Catálogo y archivos en `content/wallpapers/`
 * del repositorio, servidos desde GitHub como los paquetes de contenido. Ver docs/FONDOS.md.
 */
import { wallpapersBase } from '../content';
import { sha256Hex } from '../packs/pack';

export const WALLPAPERS_BASE = wallpapersBase();
export const WALLPAPERS_CATALOG_URL = WALLPAPERS_BASE + 'wallpapers.json';
const CACHE = 'lux-wallpapers-v1';
const CATALOG_KEY = 'https://lux.local/wallpapers/catalog.json';
/** Versión guardada en el dispositivo: la de celular (vertical) o, en tabletas, la apaisada (la «de computadora»). */
export type WallpaperVariant = 'phone' | 'tablet';
const fileKey = (id: string, v: WallpaperVariant = 'phone') => (v === 'tablet' ? `https://lux.local/wallpapers/tablet/${id}.jpg` : `https://lux.local/wallpapers/${id}.jpg`);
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
  /** Versión para computadora (3840 × 2160). Opcional: catálogos anteriores no la traen. */
  desktop?: WallpaperFile;
}

/** Un archivo descargable de un fondo (la versión de celular son los campos de `Wallpaper`). */
export interface WallpaperFile {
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

/** Versión para computadora del fondo, si el catálogo la trae y está bien formada (si no, null). */
export function desktopOf(w: Wallpaper): WallpaperFile | null {
  const d = w.desktop as Partial<WallpaperFile> | undefined;
  if (!d || typeof d !== 'object') return null;
  const ok =
    typeof d.file === 'string' && !!d.file && typeof d.thumb === 'string' && !!d.thumb &&
    typeof d.width === 'number' && typeof d.height === 'number' && typeof d.bytes === 'number' &&
    typeof d.sha256 === 'string' && /^[0-9a-f]{64}$/.test(d.sha256);
  return ok ? (d as WallpaperFile) : null;
}

/** Versión de celular como `WallpaperFile`. */
export const phoneOf = (w: Wallpaper): WallpaperFile => ({ file: w.file, thumb: w.thumb, width: w.width, height: w.height, bytes: w.bytes, sha256: w.sha256 });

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
export async function downloadedIds(v: WallpaperVariant = 'phone'): Promise<Set<string>> {
  const store = await cacheApi()?.open(CACHE);
  if (!store) return new Set();
  const keys = await store.keys();
  const re = v === 'tablet' ? /\/wallpapers\/tablet\/([^/]+)\.jpg$/ : /\/wallpapers\/([^/]+)\.jpg$/;
  return new Set(keys.map((k) => re.exec(k.url)?.[1]).filter((x): x is string => !!x));
}

/** Descarga un archivo de fondo (celular o computadora) con progreso y verifica su sha256. No lo guarda. */
export async function fetchWallpaperFile(f: WallpaperFile, onProgress?: (f: number) => void, fetchImpl: typeof fetch = fetch): Promise<Blob> {
  const r = await fetchWithMirror(WALLPAPERS_BASE + f.file, {}, fetchImpl, 60_000);
  if (!r.body) throw new Error(`No se pudo descargar (${r.status})`);
  const reader = r.body.getReader();
  const chunks: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onProgress?.(Math.min(1, got / (f.bytes || got)));
  }
  const buf = new Uint8Array(got);
  let off = 0;
  for (const c of chunks) {
    buf.set(c, off);
    off += c.length;
  }
  if ((await sha256Hex(buf)) !== f.sha256) throw new Error('El archivo descargado no coincide con el catálogo');
  return new Blob([buf], { type: 'image/jpeg' });
}

/** Bytes de la versión que se descargaría (la apaisada en tableta, si el catálogo la trae). */
export const variantBytes = (w: Wallpaper, v: WallpaperVariant = 'phone') => (v === 'tablet' ? desktopOf(w)?.bytes ?? w.bytes : w.bytes);

/**
 * Descarga un fondo, verifica su sha256 y lo guarda en el dispositivo: la versión de celular o, con 'tablet', la apaisada
 * 3840 × 2160 (si el catálogo no la trae, la de celular).
 */
export async function downloadWallpaper(w: Wallpaper, onProgress?: (f: number) => void, fetchImpl: typeof fetch = fetch, v: WallpaperVariant = 'phone'): Promise<Blob> {
  const d = v === 'tablet' ? desktopOf(w) : null;
  const blob = await fetchWallpaperFile(d ?? phoneOf(w), onProgress, fetchImpl);
  const store = await cacheApi()?.open(CACHE);
  await store?.put(fileKey(w.id, v), new Response(blob, { headers: { 'content-type': 'image/jpeg' } }));
  // Su miniatura (vertical) queda también en el dispositivo, para verla sin conexión.
  if (!d) void thumbFromBlob(blob).then((t) => (t ? store?.put(thumbKey(w.id), new Response(t)) : undefined)).catch(() => undefined);
  return blob;
}

export async function getWallpaperBlob(id: string, v: WallpaperVariant = 'phone'): Promise<Blob | null> {
  const store = await cacheApi()?.open(CACHE);
  const r = await store?.match(fileKey(id, v));
  return r ? r.blob() : null;
}

export async function removeWallpaper(id: string, v: WallpaperVariant = 'phone'): Promise<void> {
  const store = await cacheApi()?.open(CACHE);
  await store?.delete(fileKey(id, v));
}

export async function removeAllWallpapers(): Promise<void> {
  const store = await cacheApi()?.open(CACHE);
  if (!store) return;
  // Solo los archivos completos: el catálogo y las miniaturas se conservan (pesan poco y sirven sin conexión).
  for (const k of await store.keys()) if (/\/wallpapers\/(?:tablet\/)?[^/]+\.jpg$/.test(k.url)) await store.delete(k);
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
 * Con `desktop`, la miniatura 16:9 de la versión para computadora (null si el catálogo no la trae).
 * Null si no se puede obtener de ninguna forma.
 */
export async function localThumb(w: Wallpaper, fetchImpl: typeof fetch = fetch, desktop = false): Promise<string | null> {
  const d = desktop ? desktopOf(w) : null;
  if (desktop && !d) return null;
  const memKey = desktop ? `desktop:${w.id}` : w.id;
  const mem = thumbUrls.get(memKey);
  if (mem) return mem;
  const store = await cacheApi()?.open(CACHE);
  const key = desktop ? `https://lux.local/wallpapers/thumbs/desktop/${w.id}` : thumbKey(w.id);
  const remember = (b: Blob) => {
    const u = URL.createObjectURL(b);
    thumbUrls.set(memKey, u);
    return u;
  };
  const hit = await store?.match(key);
  if (hit) return remember(await hit.blob());
  try {
    const r = await fetchWithMirror(d ? WALLPAPERS_BASE + d.thumb : thumbUrl(w), {}, fetchImpl);
    const b = await r.blob();
    await store?.put(key, new Response(b));
    return remember(b);
  } catch {
    if (desktop) return null;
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
