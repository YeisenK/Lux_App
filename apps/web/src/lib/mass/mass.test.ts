import { describe, expect, it } from 'vitest';
import { parseReference } from '@bc/shared';
import { MASS_PARTS, MASS_SECTIONS } from './ordinario';
import { MASS_TOPICS } from './guia';
import { splitRef } from './refs';

describe('Misa explicada', () => {
  it('cada parte pertenece a una sección y tiene id único', () => {
    const ids = new Set<string>();
    for (const p of MASS_PARTS) {
      expect(MASS_SECTIONS.some((s) => s.id === p.section)).toBe(true);
      expect(ids.has(p.id)).toBe(false);
      ids.add(p.id);
      expect(p.meaning.length).toBeGreaterThan(0);
      expect(p.bible.length).toBeGreaterThan(0);
    }
  });
  it('todas las citas bíblicas se interpretan', () => {
    const refs = [...MASS_PARTS.flatMap((p) => p.bible.map((b) => b.ref)), ...MASS_TOPICS.flatMap((t) => (t.items ?? []).flatMap((i) => i.refs ?? []))];
    for (const r of refs) for (const part of splitRef(r)) expect(() => parseReference(part), r).not.toThrow();
  });
});
