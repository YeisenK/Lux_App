// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { WALLPAPERS_BASE, WALLPAPERS_CATALOG_URL, desktopOf, downloadWallpaper, downloadedIds, fetchWallpaperFile, getWallpaperBlob, phoneOf, removeAllWallpapers, variantBytes } from './catalog';

const dir = path.resolve(__dirname, '../../../../../content/wallpapers');

describe('fondos de pantalla', () => {
  it('se sirven junto al catálogo oficial de contenido', () => {
    expect(WALLPAPERS_CATALOG_URL).toBe(WALLPAPERS_BASE + 'wallpapers.json');
    expect(WALLPAPERS_BASE).toMatch(/\/content\/wallpapers\/$/);
  });
  it.skipIf(!existsSync(path.join(dir, 'wallpapers.json')))('catálogo coherente: licencias libres, 1440×3120 y 3840×2160, archivos presentes', () => {
    const cat = JSON.parse(readFileSync(path.join(dir, 'wallpapers.json'), 'utf8'));
    const cats = new Set(cat.categories.map((c: { id: string }) => c.id));
    const ids = new Set<string>();
    for (const w of cat.items) {
      expect(ids.has(w.id)).toBe(false);
      ids.add(w.id);
      expect(cats.has(w.category)).toBe(true);
      expect(w.license).toMatch(/^(Public domain|CC0)/);
      expect([w.width, w.height]).toEqual([1440, 3120]);
      expect(statSync(path.join(dir, w.file)).size).toBe(w.bytes);
      expect(existsSync(path.join(dir, w.thumb))).toBe(true);
      expect(w.sha256).toMatch(/^[0-9a-f]{64}$/);
      // Versión para computadora: 3840×2160, archivo y miniatura presentes, sha256 del archivo.
      const d = w.desktop;
      expect([d.width, d.height]).toEqual([3840, 2160]);
      const buf = readFileSync(path.join(dir, d.file));
      expect(buf.length).toBe(d.bytes);
      expect(createHash('sha256').update(buf).digest('hex')).toBe(d.sha256);
      expect(existsSync(path.join(dir, d.thumb))).toBe(true);
      expect(desktopOf(w)).toEqual(d);
    }
  });
  it('desktopOf: tolera catálogos sin versión para computadora o mal formados', () => {
    const base = { id: 'x', category: 'santos', title: 'X', artist: 'Y', year: '1600', license: 'Public domain', sourceUrl: 'https://commons.wikimedia.org/', file: 'x.jpg', thumb: 'thumbs/x.webp', width: 1440, height: 3120, bytes: 1, sha256: 'a'.repeat(64) };
    expect(desktopOf(base)).toBeNull();
    expect(desktopOf({ ...base, desktop: { file: 'desktop/x.jpg' } as never })).toBeNull();
    const d = { file: 'desktop/x.jpg', thumb: 'desktop/thumbs/x.webp', width: 3840, height: 2160, bytes: 2, sha256: 'b'.repeat(64) };
    expect(desktopOf({ ...base, desktop: d })).toEqual(d);
    expect(phoneOf(base)).toEqual({ file: 'x.jpg', thumb: 'thumbs/x.webp', width: 1440, height: 3120, bytes: 1, sha256: 'a'.repeat(64) });
  });
  it('descarga verificada de la versión para computadora (sha256) sin guardarla', async () => {
    const body = new TextEncoder().encode('jpeg');
    const sha = createHash('sha256').update(body).digest('hex');
    const seen: string[] = [];
    const f = (async (u: string) => {
      seen.push(u);
      return new Response(body);
    }) as unknown as typeof fetch;
    const blob = await fetchWallpaperFile({ file: 'desktop/x.jpg', thumb: '', width: 3840, height: 2160, bytes: body.length, sha256: sha }, undefined, f);
    expect(blob.size).toBe(body.length);
    expect(seen[0]).toBe(WALLPAPERS_BASE + 'desktop/x.jpg');
    await expect(fetchWallpaperFile({ file: 'desktop/x.jpg', thumb: '', width: 3840, height: 2160, bytes: 4, sha256: 'c'.repeat(64) }, undefined, f)).rejects.toThrow(/no coincide/);
  });
  it('tableta: guarda la versión apaisada aparte de la de celular', async () => {
    const store = new Map<string, Response>();
    const cache = {
      put: async (k: string, r: Response) => void store.set(k, r),
      match: async (k: string) => store.get(k)?.clone(),
      delete: async (k: string | Request) => store.delete(typeof k === 'string' ? k : k.url),
      keys: async () => [...store.keys()].map((url) => ({ url }) as Request),
    };
    (globalThis as { caches?: unknown }).caches = { open: async () => cache };
    try {
      const phone = new TextEncoder().encode('vertical');
      const wide = new TextEncoder().encode('apaisada!');
      const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
      const w = { id: 'x', category: 'santos', title: 'X', artist: 'Y', year: '1600', license: 'Public domain', sourceUrl: 'https://commons.wikimedia.org/', file: 'x.jpg', thumb: 'thumbs/x.webp', width: 1440, height: 3120, bytes: phone.length, sha256: sha(phone), desktop: { file: 'desktop/x.jpg', thumb: 'desktop/thumbs/x.webp', width: 3840, height: 2160, bytes: wide.length, sha256: sha(wide) } };
      const f = (async (u: string) => new Response(u.includes('desktop/') ? wide : phone)) as unknown as typeof fetch;
      expect(variantBytes(w, 'tablet')).toBe(wide.length);
      await downloadWallpaper(w, undefined, f, 'tablet');
      expect([...(await downloadedIds('tablet'))]).toEqual(['x']);
      expect([...(await downloadedIds())]).toEqual([]);
      expect((await getWallpaperBlob('x', 'tablet'))?.size).toBe(wide.length);
      await downloadWallpaper(w, undefined, f);
      expect((await getWallpaperBlob('x'))?.size).toBe(phone.length);
      await removeAllWallpapers();
      expect((await downloadedIds('tablet')).size + (await downloadedIds()).size).toBe(0);
    } finally {
      delete (globalThis as { caches?: unknown }).caches;
    }
  });
  it('los fondos no se copian a la app (public/)', () => {
    expect(existsSync(path.resolve(__dirname, '../../../public/wallpapers'))).toBe(false);
  });
});

describe('espejo de GitHub (jsDelivr)', () => {
  it('traduce raw.githubusercontent.com al CDN y deja otras URLs', async () => {
    const { mirrorOf } = await import('./catalog');
    expect(mirrorOf('https://raw.githubusercontent.com/YeisenK/Lux_App/main/content/wallpapers/wallpapers.json')).toBe(
      'https://cdn.jsdelivr.net/gh/YeisenK/Lux_App@main/content/wallpapers/wallpapers.json',
    );
    expect(mirrorOf('https://example.org/x.json')).toBeNull();
  });
  it('si GitHub falla, pide el espejo; si los dos fallan, lanza', async () => {
    const { fetchWithMirror } = await import('./catalog');
    const seen: string[] = [];
    const f = (async (u: string) => {
      seen.push(u);
      if (u.includes('raw.githubusercontent')) throw new TypeError('Failed to fetch');
      return new Response('ok');
    }) as unknown as typeof fetch;
    const r = await fetchWithMirror('https://raw.githubusercontent.com/a/b/main/c.json', {}, f);
    expect(await r.text()).toBe('ok');
    expect(seen).toHaveLength(2);
    const down = (async () => new Response('', { status: 503 })) as unknown as typeof fetch;
    await expect(fetchWithMirror('https://raw.githubusercontent.com/a/b/main/c.json', {}, down)).rejects.toThrow();
  });
});
