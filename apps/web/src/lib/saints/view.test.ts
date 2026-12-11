// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { sampleSaintsPack } from '@/test/saintsFixture';
import type { SaintCompanionRow } from '../db';
import { buildLiturgicalPlan } from '../notifications/liturgical';
import { buildSaintCatalog } from './catalog';
import { activeSaintIds, canonicalSaint, celebrationLabel, feastLabel, periodLabel, romanCentury, upcomingFeasts } from './view';

const cat = buildSaintCatalog([sampleSaintsPack()]);
const row = (p: Partial<SaintCompanionRow>): SaintCompanionRow => ({ id: 'x', saintId: 'juan-diego', name: 'San Juan Diego', relation: 'devotion', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', ...p }) as SaintCompanionRow;

describe('santos activos y próximas fiestas', () => {
  it('incluye el santo del año vigente y los personales, no el historial', () => {
    const rows = [row({ id: 'a' }), row({ id: 'b', saintId: 'viejo', relation: 'year', from: '2025-01-01', to: '2025-12-31' }), row({ id: 'c', saintId: 'actual', relation: 'year', from: '2026-01-01', to: '2026-12-31' })];
    expect(activeSaintIds(rows, '2026-06-01').sort()).toEqual(['actual', 'juan-diego']);
  });
  it('encuentra la fiesta, también al cambiar de año, y no inventa otras', () => {
    expect(upcomingFeasts(cat, ['juan-diego'], '2026-12-01', { calendar: 'mx' }, 30).map((f) => f.iso)).toEqual(['2026-12-09']);
    expect(upcomingFeasts(cat, ['juan-diego'], '2026-12-10', { calendar: 'mx' }, 365).map((f) => f.iso)).toEqual(['2027-12-09']);
    expect(upcomingFeasts(cat, [], '2026-12-01', { calendar: 'mx' })).toEqual([]);
  });
  it('un santo de otro país o fuera de los calendarios conserva su día, sin celebración litúrgica aquí', () => {
    const p = sampleSaintsPack();
    const own = (id: string, calendar: string) => ({ ...p.saints[0]!, id, celebrations: [{ date: '07-04', rank: 'optional' as const, calendar, title: id, color: 'white' as const }] });
    const c = buildSaintCatalog([{ ...p, saints: [...p.saints, own('fuera', 'proper'), own('salvador', 'sv')] }]);
    const f = upcomingFeasts(c, ['fuera', 'salvador'], '2026-12-01', { calendar: 'mx' });
    expect(f.map((x) => [x.saint.id, x.iso, x.celebration.rank, x.celebrated])).toEqual([['fuera', '2027-07-04', 'none', false], ['salvador', '2027-07-04', 'none', false]]);
    expect(feastLabel(c.byId.get('fuera')!, 'mx')).toBe('4 de julio');
    expect(celebrationLabel(c.byId.get('fuera')!.celebrations[0]!)).toBe('4 de julio · Fiesta propia, fuera del calendario general');
    expect(celebrationLabel(c.byId.get('salvador')!.celebrations[0]!)).toBe('4 de julio · Memoria libre (El Salvador)');
  });
  it('el siglo va en números romanos', () => {
    expect([1, 4, 9, 15, 19, 20, 21].map(romanCentury)).toEqual(['I', 'IV', 'IX', 'XV', 'XIX', 'XX', 'XXI']);
  });
  it('un alias lleva a la ficha principal', () => {
    const p = sampleSaintsPack();
    const a = { ...p.saints[0]!, id: 'alias-x', aliasOf: p.saints[1]!.id };
    const c = buildSaintCatalog([{ ...p, saints: [...p.saints, a] }]);
    expect(canonicalSaint(c, 'alias-x')?.id).toBe(p.saints[1]!.id);
  });
  it('el periodo muestra el final real si se terminó antes', () => {
    expect(periodLabel({ from: '2026-01-01', to: '2026-12-31', endedAt: '2026-03-02' })).toMatch(/ene.*2026 – 2 mar.*2026/);
  });
});

describe('avisos «Fiestas de mis santos»', () => {
  const now = new Date('2026-12-08T06:00:00Z');
  const base = { timeZone: 'America/Mexico_City', calendar: 'mx' } as const;
  const companionFor = (iso: string) => (iso === '2026-12-09' ? [{ saintId: 'juan-diego', name: 'San Juan Diego', rankLabel: 'Memoria', celebrated: true }] : []);
  it('desactivado por defecto', async () => {
    expect(await buildLiturgicalPlan({ now, settings: base, companionFor })).toEqual([]);
  });
  it('avisa el día y, si se pide, la víspera', async () => {
    const day = await buildLiturgicalPlan({ now, days: 4, settings: { ...base, notifyCompanions: true }, companionFor });
    expect(day.map((p) => p.kind)).toEqual(['companion']);
    expect(day[0]!.title).toContain('San Juan Diego');
    const eve = await buildLiturgicalPlan({ now, days: 4, settings: { ...base, notifyCompanions: true, notifyCompanionsEve: true }, companionFor });
    expect(eve.map((p) => p.kind)).toEqual(['companionEve', 'companion']);
    expect(new Set(eve.map((p) => p.id)).size).toBe(2);
  });
  it('no repite el aviso del santo del día', async () => {
    const saintFor = async (iso: string) => (iso === '2026-12-09' ? { title: 'Hoy', body: '', path: '/santo/?id=juan-diego&from=/' } : null);
    const plan = await buildLiturgicalPlan({ now, days: 4, settings: { ...base, notifyCompanions: true, notifySaint: true }, companionFor, saintFor: saintFor as never });
    expect(plan.map((p) => p.kind)).toEqual(['companion']);
  });
});
