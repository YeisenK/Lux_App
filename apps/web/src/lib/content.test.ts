import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LEGACY_OFFICIAL_CATALOG_URLS, OFFICIAL_CATALOG_URL } from '@bc/shared';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('origen del contenido (NEXT_PUBLIC_CONTENT_BASE)', () => {
  it('vacía: catálogo, fondos y paquetes salen de GitHub como siempre', async () => {
    vi.stubEnv('NEXT_PUBLIC_CONTENT_BASE', '');
    const c = await import('./content');
    expect(c.contentBase()).toBe('');
    expect(c.officialCatalogUrl()).toBe(OFFICIAL_CATALOG_URL);
    const w = await import('./wallpapers/catalog');
    expect(w.WALLPAPERS_BASE).toBe(new URL('wallpapers/', OFFICIAL_CATALOG_URL).toString());
    expect(w.WALLPAPERS_CATALOG_URL).toBe(w.WALLPAPERS_BASE + 'wallpapers.json');
    const { DEFAULT_CATALOG_URL } = await import('./repositories');
    expect(DEFAULT_CATALOG_URL).toBe(OFFICIAL_CATALOG_URL);
  });

  it('definida: catálogo y fondos salen del origen propio (con o sin barra final)', async () => {
    for (const v of ['/lux/content/', '/lux/content', ' /lux/content/ ']) {
      vi.resetModules();
      vi.stubEnv('NEXT_PUBLIC_CONTENT_BASE', v);
      const c = await import('./content');
      expect(c.officialCatalogUrl()).toBe('/lux/content/catalog.json');
      const w = await import('./wallpapers/catalog');
      expect(w.WALLPAPERS_CATALOG_URL).toBe('/lux/content/wallpapers/wallpapers.json');
      expect(w.thumbUrl({ thumb: 'thumbs/a.jpg' } as never)).toBe('/lux/content/wallpapers/thumbs/a.jpg');
      expect(w.fileUrl({ file: 'a.jpg' } as never)).toBe('/lux/content/wallpapers/a.jpg');
      expect(w.mirrorOf(w.fileUrl({ file: 'a.jpg' } as never))).toBeNull(); // sin espejo de jsDelivr para el origen propio
      const { DEFAULT_CATALOG_URL } = await import('./repositories');
      expect(DEFAULT_CATALOG_URL).toBe('/lux/content/catalog.json');
    }
  });

  it('acepta una URL absoluta', async () => {
    vi.stubEnv('NEXT_PUBLIC_CONTENT_BASE', 'https://ejemplo.org/c');
    const c = await import('./content');
    expect(c.officialCatalogUrl()).toBe('https://ejemplo.org/c/catalog.json');
  });

  it('resolvePackUrl: los url relativos del catálogo se resuelven contra el catálogo (absoluto o del propio sitio)', async () => {
    const { resolvePackUrl } = await import('./packs/pack');
    expect(resolvePackUrl(OFFICIAL_CATALOG_URL, 'packs/a.json.gz')).toBe('https://raw.githubusercontent.com/YeisenK/Lux_App/main/content/packs/a.json.gz');
    expect(resolvePackUrl('/lux/content/catalog.json', 'packs/a.json.gz')).toBe(`${location.origin}/lux/content/packs/a.json.gz`);
    expect(resolvePackUrl('/lux/content/catalog.json', 'https://otro.org/x.json.gz')).toBe('https://otro.org/x.json.gz');
  });

  it('migración: quien tenía guardado el catálogo de GitHub o jsDelivr no ve duplicado el oficial', async () => {
    vi.stubEnv('NEXT_PUBLIC_CONTENT_BASE', '/lux/content/');
    const { AppDb } = await import('./db');
    const { listRepositories, DEFAULT_CATALOG_URL } = await import('./repositories');
    const db = new AppDb('test-repos-content-base');
    for (const url of [OFFICIAL_CATALOG_URL, ...LEGACY_OFFICIAL_CATALOG_URLS]) await db.repositories.put({ url, name: 'Repositorio oficial', addedAt: '2026-01-01T00:00:00Z', builtin: true });
    await db.repositories.put({ url: 'https://example.org/c.json', name: 'Otro', addedAt: '2026-02-01T00:00:00Z', builtin: false });
    const list = await listRepositories(db);
    expect(list.map((r) => r.url)).toEqual([DEFAULT_CATALOG_URL, 'https://example.org/c.json']);
    expect(DEFAULT_CATALOG_URL).toBe('/lux/content/catalog.json');
    expect((await listRepositories(db)).length).toBe(2); // idempotente
  });
});
