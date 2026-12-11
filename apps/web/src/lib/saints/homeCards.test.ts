// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { SaintCompanionRow } from '../db';
import { pickForCard, saintsForCard } from './homeCards';

const row = (saintId: string, relation: SaintCompanionRow['relation'], extra: Partial<SaintCompanionRow> = {}): SaintCompanionRow => ({ id: `${relation}:${saintId}`, saintId, name: saintId, relation, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', ...extra });
const rows = [
  row('jose', 'year', { from: '2026-01-01', to: '2026-12-31' }), row('viejo', 'year', { from: '2025-01-01', to: '2025-12-31' }),
  row('jose', 'devotion'), row('monica', 'devotion'), row('juan', 'devotion'), row('rita', 'confirmation'),
];
const ids = (l: SaintCompanionRow[]) => l.map((r) => r.saintId);

describe('tarjetas de Inicio con mis santos', () => {
  it('cada tarjeta reúne su relación; «todos» no repite ni incluye el historial', () => {
    expect(ids(saintsForCard(rows, 'companero', '2026-12-10'))).toEqual(['jose']);
    expect(ids(saintsForCard(rows, 'santo-devocion', '2026-12-10'))).toEqual(['jose', 'monica', 'juan']);
    expect(ids(saintsForCard(rows, 'santo-bautismo', '2026-12-10'))).toEqual([]);
    expect(ids(saintsForCard(rows, 'mis-santos', '2026-12-10')).sort()).toEqual(['jose', 'juan', 'monica', 'rita']);
  });
  it('rota: en tantos días como santos salen todos, y el mismo día siempre el mismo', () => {
    const l = saintsForCard(rows, 'santo-devocion', '2026-12-10');
    const seen = ['2026-12-10', '2026-12-11', '2026-12-12'].map((d) => pickForCard(l, d)!.saintId);
    expect(new Set(seen).size).toBe(3);
    expect(pickForCard([...l].reverse(), '2026-12-10')!.saintId).toBe(seen[0]);
  });
  it('respeta el elegido; si ya no está entre sus santos, vuelve a rotar', () => {
    const l = saintsForCard(rows, 'santo-devocion', '2026-12-10');
    expect(pickForCard(l, '2026-12-10', 'monica')!.saintId).toBe('monica');
    expect(pickForCard(l, '2026-12-10', 'borrado')).not.toBeNull();
    expect(pickForCard([], '2026-12-10')).toBeNull();
  });
});
