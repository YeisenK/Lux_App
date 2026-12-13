import { beforeEach, describe, expect, it } from 'vitest';
import { AppDb, type MemorialRow } from '../db';
import {
  addMemorial, anniversariesOn, anniversaryIn, formatMemorialDate, isMemorialDate, isSoulsSeason, joinNames, parseMemorialRow, removeMemorial,
  upcomingAnniversaries, updateMemorial, validateMemorial, whenLabel, yearsLabel,
} from './memorials';

const T = '2026-01-01T00:00:00.000Z';
const m = (id: string, extra: Partial<MemorialRow> = {}): MemorialRow => ({ id, name: id, createdAt: T, updatedAt: T, ...extra });

describe('fechas', () => {
  it('acepta fecha completa o solo día y mes', () => {
    expect(isMemorialDate('2019-03-12')).toBe(true);
    expect(isMemorialDate('--03-12')).toBe(true);
    expect(isMemorialDate('--02-29')).toBe(true);
    expect(isMemorialDate('2023-02-29')).toBe(false);
    expect(isMemorialDate('2024-02-29')).toBe(true);
    expect(isMemorialDate('2019-13-01')).toBe(false);
    expect(isMemorialDate('1700-01-01')).toBe(false);
    expect(isMemorialDate('12/03/2019')).toBe(false);
    expect(isMemorialDate(undefined)).toBe(false);
  });
  it('el 29 de febrero se recuerda el 28 en años no bisiestos', () => {
    expect(anniversaryIn('2020-02-29', 2027)).toBe('2027-02-28');
    expect(anniversaryIn('2020-02-29', 2028)).toBe('2028-02-29');
    expect(anniversaryIn('--07-05', 2026)).toBe('2026-07-05');
  });
  it('formatea en español', () => {
    expect(formatMemorialDate('2019-03-12')).toBe('12 de marzo de 2019');
    expect(formatMemorialDate('--11-02')).toBe('2 de noviembre');
  });
});

describe('aniversarios', () => {
  const rows = [m('Rosa', { date: '2019-03-12' }), m('Juan', { date: '--03-10' }), m('Pedro'), m('Ana', { date: '2026-03-01' }), m('Luis', { date: '2020-02-29' })];

  it('ordena los próximos, con años y días que faltan', () => {
    const up = upcomingAnniversaries(rows, '2026-03-10', 30);
    expect(up.map((a) => [a.row.name, a.inDays, a.years])).toEqual([['Juan', 0, null], ['Rosa', 2, 7]]);
  });
  it('el año del fallecimiento no es aniversario; al año siguiente sí', () => {
    expect(upcomingAnniversaries(rows, '2026-02-01', 40).map((a) => a.row.name)).not.toContain('Ana');
    const next = upcomingAnniversaries(rows, '2026-12-01', 365).find((a) => a.row.name === 'Ana');
    expect(next).toMatchObject({ iso: '2027-03-01', years: 1 });
  });
  it('pasa al año siguiente cuando ya ha pasado', () => {
    expect(upcomingAnniversaries(rows, '2026-12-30', 65).map((a) => a.iso)).toEqual(['2027-02-28', '2027-03-01']);
  });
  it('29 de febrero en año no bisiesto', () => {
    expect(anniversariesOn(rows, '2027-02-28').map((a) => [a.row.name, a.years])).toEqual([['Luis', 7]]);
    expect(anniversariesOn(rows, '2028-02-29').map((a) => a.row.name)).toEqual(['Luis']);
    expect(anniversariesOn(rows, '2028-02-28')).toEqual([]);
  });
  it('etiquetas', () => {
    expect([whenLabel(0), whenLabel(1), whenLabel(5)]).toEqual(['Hoy', 'Mañana', 'En 5 días']);
    expect([yearsLabel(1), yearsLabel(3), yearsLabel(null)]).toEqual(['1 año', '3 años', '']);
    expect(joinNames(['Rosa'])).toBe('Rosa');
    expect(joinNames(['Rosa', 'Juan', 'Pedro'])).toBe('Rosa, Juan y Pedro');
  });
  it('noviembre', () => {
    expect(isSoulsSeason('2026-11-02')).toBe(true);
    expect(isSoulsSeason('2026-10-25')).toBe(true);
    expect(isSoulsSeason('2026-11-09')).toBe(false);
    expect(isSoulsSeason('2026-06-01')).toBe(false);
  });
});

describe('validación', () => {
  it('parseMemorialRow normaliza y descarta lo mal formado', () => {
    expect(parseMemorialRow({ id: 'a', name: '  Rosa ', relation: ' ', note: 'x', date: '--01-02', createdAt: T })).toEqual({ id: 'a', name: 'Rosa', date: '--01-02', note: 'x', createdAt: T, updatedAt: T });
    expect(parseMemorialRow({ id: 'a', name: '', createdAt: T })).toBeNull();
    expect(parseMemorialRow({ id: 'a', name: 'R', createdAt: 'ayer' })).toBeNull();
    expect(parseMemorialRow({ id: 'a', name: 'R', date: '2023-02-29', createdAt: T })).toBeNull();
    expect(parseMemorialRow({ id: 5, name: 'R', createdAt: T })).toBeNull();
    expect(parseMemorialRow('x')).toBeNull();
    expect(parseMemorialRow({ id: 'a', name: 'x'.repeat(121), createdAt: T })).toBeNull();
  });
  it('validateMemorial', () => {
    expect(validateMemorial({ name: ' ' }, '2026-12-12')).toMatch(/nombre/);
    expect(validateMemorial({ name: 'Rosa', date: '2027-01-01' }, '2026-12-12')).toMatch(/posterior/);
    expect(validateMemorial({ name: 'Rosa', date: '--12-31' }, '2026-12-12')).toBeNull();
    expect(validateMemorial({ name: 'Rosa', date: null }, '2026-12-12')).toBeNull();
  });
});

describe('base local', () => {
  let db: AppDb;
  beforeEach(async () => {
    db = new AppDb(`mem-${Math.random()}`);
    await db.open();
  });
  it('añade, edita y quita', async () => {
    const r = await addMemorial({ name: ' Rosa ', relation: 'mi abuela', date: '2019-03-12' }, db, T);
    expect(r).toMatchObject({ name: 'Rosa', relation: 'mi abuela', date: '2019-03-12', createdAt: T, updatedAt: T });
    const u = await updateMemorial(r.id, { name: 'Rosa María', date: null, note: '' }, db, '2026-02-01T00:00:00.000Z');
    expect(u).toEqual({ id: r.id, name: 'Rosa María', createdAt: T, updatedAt: '2026-02-01T00:00:00.000Z' });
    expect(await updateMemorial('no', { name: 'x' }, db)).toBeNull();
    await removeMemorial(r.id, db);
    expect(await db.memorials.count()).toBe(0);
  });
});
