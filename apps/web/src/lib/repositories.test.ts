import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { LEGACY_OFFICIAL_CATALOG_URLS } from '@bc/shared';
import { AppDb } from './db';
import { DEFAULT_CATALOG_URL, listRepositories } from './repositories';

describe('listRepositories', () => {
  it('sustituye el repositorio oficial antiguo (Libre_Biblia) por el nuevo sin duplicarlo', async () => {
    const db = new AppDb('test-repos-legacy');
    const old = LEGACY_OFFICIAL_CATALOG_URLS[0]!;
    await db.repositories.put({ url: old, name: 'Repositorio oficial', addedAt: '2026-01-01T00:00:00Z', builtin: true });
    await db.repositories.put({ url: 'https://example.org/c.json', name: 'Otro', addedAt: '2026-02-01T00:00:00Z', builtin: false });
    const list = await listRepositories(db);
    expect(list.map((r) => r.url)).toEqual([DEFAULT_CATALOG_URL, 'https://example.org/c.json']);
    expect(DEFAULT_CATALOG_URL).not.toBe(old);
  });
});
