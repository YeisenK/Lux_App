import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { WALLPAPERS_BASE, WALLPAPERS_CATALOG_URL } from './catalog';

const dir = path.resolve(__dirname, '../../../../../content/wallpapers');

describe('fondos de pantalla', () => {
  it('se sirven junto al catálogo oficial de contenido', () => {
    expect(WALLPAPERS_CATALOG_URL).toBe(WALLPAPERS_BASE + 'wallpapers.json');
    expect(WALLPAPERS_BASE).toMatch(/\/content\/wallpapers\/$/);
  });
  it.skipIf(!existsSync(path.join(dir, 'wallpapers.json')))('catálogo coherente: licencias libres, 1440×3120, archivos presentes', () => {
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
    }
  });
  it('los fondos no se copian a la app (public/)', () => {
    expect(existsSync(path.resolve(__dirname, '../../../public/wallpapers'))).toBe(false);
  });
});
