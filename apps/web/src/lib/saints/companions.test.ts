import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDb, type SaintCompanionRow } from '../db';

vi.mock('./detail', () => ({ ensureCompanionDetails: vi.fn(async () => 0), pruneSaintDetails: vi.fn(async () => 0) }));

import { ensureCompanionDetails, pruneSaintDetails } from './detail';
import {
  RELATION_LABEL, addRelation, calendarYearPeriod, chooseYearSaint, clearSacramentSaint, currentYearSaint, customPeriod, deleteHistoryEntry,
  endYearSaint, isExpired, listCompanions, parseCompanionRow, relationsOf, removeRelation, renewYearSaint, renewalNotice, setBaptismSaint,
  setConfirmationSaint, twelveMonthsPeriod, updateReason, yearHistory,
} from './companions';

let n = 0;
let db: AppDb;
beforeEach(() => {
  db = new AppDb(`companions-${++n}`);
  vi.clearAllMocks();
});

const row = (id: string, extra: Partial<SaintCompanionRow> = {}): SaintCompanionRow => ({
  id, saintId: 'san-jose', name: 'San José', relation: 'year', from: '2026-01-01', to: '2026-12-31',
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', ...extra,
});
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe('periodos', () => {
  it('año natural', () => {
    expect(calendarYearPeriod('2026-07-15')).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });
  it('doce meses desde hoy, ambos días incluidos', () => {
    expect(twelveMonthsPeriod('2026-03-05')).toEqual({ from: '2026-03-05', to: '2027-03-04' });
    expect(twelveMonthsPeriod('2026-01-01')).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });
  it('29 de febrero: llega al 28 de febrero siguiente', () => {
    expect(twelveMonthsPeriod('2028-02-29')).toEqual({ from: '2028-02-29', to: '2029-02-28' });
    expect(twelveMonthsPeriod('2027-03-01')).toEqual({ from: '2027-03-01', to: '2028-02-29' });
  });
  it('fechas propias validadas', () => {
    expect(customPeriod('2026-02-01', '2026-02-01')).toEqual({ from: '2026-02-01', to: '2026-02-01' });
    expect(() => customPeriod('2026-02-30', '2026-03-01')).toThrow();
    expect(() => customPeriod('2026-05-02', '2026-05-01')).toThrow();
    expect(() => customPeriod('hoy', '2026-05-01')).toThrow();
  });
});

describe('consultas puras', () => {
  it('vigente: from y to incluidos; gana la más reciente', () => {
    const a = row('a', { from: '2026-03-01', to: '2026-03-31' });
    expect(currentYearSaint([a], '2026-03-01')?.id).toBe('a');
    expect(currentYearSaint([a], '2026-03-31')?.id).toBe('a');
    expect(currentYearSaint([a], '2026-04-01')).toBeNull();
    expect(currentYearSaint([a], '2026-02-28')).toBeNull();
    const b = row('b', { createdAt: '2026-02-01T00:00:00.000Z' });
    expect(currentYearSaint([row('a'), b], '2026-06-01')?.id).toBe('b');
  });
  it('ignora cerradas y otras relaciones', () => {
    expect(currentYearSaint([row('a', { endedAt: '2026-02-01' }), row('d', { relation: 'devotion' })], '2026-06-01')).toBeNull();
  });
  it('historial: cerradas, vencidas y desplazadas, de más nueva a más antigua; no la vigente ni las futuras', () => {
    const rows = [
      row('closed', { endedAt: '2026-02-01', createdAt: '2026-01-02T00:00:00.000Z' }),
      row('expired', { from: '2025-01-01', to: '2025-12-31', createdAt: '2025-01-01T00:00:00.000Z' }),
      row('displaced', { createdAt: '2026-01-03T00:00:00.000Z' }),
      row('cur', { createdAt: '2026-01-04T00:00:00.000Z' }),
      row('future', { from: '2027-01-01', to: '2027-12-31', createdAt: '2026-01-05T00:00:00.000Z' }),
      row('dev', { relation: 'devotion' }),
    ];
    expect(currentYearSaint(rows, '2026-06-01')?.id).toBe('cur');
    expect(yearHistory(rows, '2026-06-01').map((r) => r.id)).toEqual(['displaced', 'closed', 'expired']);
  });
  it('vencida y aviso de renovación', () => {
    const a = row('a', { to: '2026-05-31' });
    expect(isExpired(a, '2026-05-31')).toBe(false);
    expect(isExpired(a, '2026-06-01')).toBe(true);
    expect(renewalNotice([a], '2026-06-01')?.id).toBe('a');
    expect(renewalNotice([a], '2026-05-01')).toBeNull();
    expect(renewalNotice([row('a', { to: '2026-05-31', endedAt: '2026-04-01' })], '2026-06-01')).toBeNull();
    expect(renewalNotice([a, row('b', { from: '2026-06-01', to: '2027-05-31', createdAt: '2026-06-01T00:00:00.000Z' })], '2026-06-01')).toBeNull();
    expect(renewalNotice([], '2026-06-01')).toBeNull();
  });
  it('etiquetas en español', () => {
    expect(RELATION_LABEL.year).toBe('Santo del año');
    expect(RELATION_LABEL.intention).toBe('Para una intención particular');
    expect(Object.keys(RELATION_LABEL)).toHaveLength(7);
  });
});

describe('santo del año', () => {
  const today = '2026-06-10';
  it('elegir crea la fila y lanza la descarga sin esperar', async () => {
    const r = await chooseYearSaint({ saintId: 'san-jose', name: 'San José', period: calendarYearPeriod(today), reason: ' trabajo ' }, db, today);
    expect(r).toMatchObject({ relation: 'year', from: '2026-01-01', to: '2026-12-31', reason: 'trabajo' });
    expect(r.createdAt).toMatch(ISO);
    expect(r.updatedAt).toMatch(ISO);
    expect(ensureCompanionDetails).toHaveBeenCalled();
  });
  it('cambiar de santo cierra el vigente con endedAt = hoy y no toca confirmación ni bautismo', async () => {
    await setConfirmationSaint({ saintId: 'san-pablo', name: 'San Pablo' }, db);
    await setBaptismSaint({ saintId: 'san-juan', name: 'San Juan' }, db);
    const before = await db.saintCompanions.bulkGet(['confirmation', 'baptism']);
    const a = await chooseYearSaint({ saintId: 'san-jose', name: 'San José', period: calendarYearPeriod(today) }, db, today);
    const b = await chooseYearSaint({ saintId: 'santa-teresa', name: 'Santa Teresa', period: twelveMonthsPeriod(today) }, db, today);
    const rows = await listCompanions(db);
    expect(rows.find((x) => x.id === a.id)?.endedAt).toBe(today);
    expect(currentYearSaint(rows, today)?.id).toBe(b.id);
    expect(yearHistory(rows, today).map((x) => x.id)).toEqual([a.id]);
    expect(await db.saintCompanions.bulkGet(['confirmation', 'baptism'])).toEqual(before);
  });
  it('elegir otra vez el mismo santo solo actualiza periodo o motivo', async () => {
    const a = await chooseYearSaint({ saintId: 'san-jose', name: 'San José', period: calendarYearPeriod(today), reason: 'uno' }, db, today);
    const b = await chooseYearSaint({ saintId: 'san-jose', name: 'San José', period: twelveMonthsPeriod(today) }, db, today);
    expect(await db.saintCompanions.count()).toBe(1);
    expect(b).toMatchObject({ id: a.id, from: today, reason: 'uno', createdAt: a.createdAt });
    expect(b.endedAt).toBeUndefined();
    const c = await chooseYearSaint({ saintId: 'san-jose', name: 'San José', period: twelveMonthsPeriod(today), reason: '' }, db, today);
    expect(c.reason).toBeUndefined();
    expect(Date.parse(c.updatedAt)).toBeGreaterThan(Date.parse(a.updatedAt));
  });
  it('rechaza un periodo inválido sin guardar nada', async () => {
    await expect(chooseYearSaint({ saintId: 'x', name: 'X', period: { from: '2026-02-30', to: '2026-03-01' } }, db, today)).rejects.toThrow();
    expect(await db.saintCompanions.count()).toBe(0);
  });
  it('renovar crea una fila nueva y conserva la anterior', async () => {
    const a = await chooseYearSaint({ saintId: 'san-jose', name: 'San José', period: { from: '2025-01-01', to: '2025-12-31' }, reason: 'por él' }, db, '2025-06-01');
    expect(renewalNotice(await listCompanions(db), today)?.id).toBe(a.id);
    const b = await renewYearSaint(a.id, calendarYearPeriod(today), db);
    expect(b).toMatchObject({ saintId: 'san-jose', reason: 'por él', from: '2026-01-01' });
    expect(b!.id).not.toBe(a.id);
    const rows = await listCompanions(db);
    expect(rows).toHaveLength(2);
    expect(currentYearSaint(rows, today)?.id).toBe(b!.id);
    expect(yearHistory(rows, today).map((x) => x.id)).toEqual([a.id]);
    expect(await renewYearSaint('nada', calendarYearPeriod(today), db)).toBeNull();
  });
  it('terminar lo pasa al historial; borrar solo del historial', async () => {
    const a = await chooseYearSaint({ saintId: 'san-jose', name: 'San José', period: calendarYearPeriod(today) }, db, today);
    expect(await deleteHistoryEntry(a.id, db, today)).toBe(false);
    expect(await endYearSaint(a.id, db, today)).toBe(true);
    expect(await endYearSaint(a.id, db, today)).toBe(false);
    expect(currentYearSaint(await listCompanions(db), today)).toBeNull();
    expect(renewalNotice(await listCompanions(db), today)).toBeNull();
    expect(await deleteHistoryEntry(a.id, db, today)).toBe(true);
    expect(await db.saintCompanions.count()).toBe(0);
    expect(pruneSaintDetails).toHaveBeenCalled();
  });
  it('dos dispositivos: gana la más reciente y la otra queda en el historial', () => {
    const rows = [row('y-a', { saintId: 'a', createdAt: '2026-05-01T10:00:00.000Z' }), row('y-b', { saintId: 'b', createdAt: '2026-05-01T10:00:05.000Z' })];
    expect(currentYearSaint(rows, '2026-06-01')?.id).toBe('y-b');
    expect(yearHistory(rows, '2026-06-01').map((r) => r.id)).toEqual(['y-a']);
  });
});

describe('confirmación y bautismo', () => {
  it('una fila cada una; cambiar la elección conserva createdAt', async () => {
    const a = await setConfirmationSaint({ saintId: 'san-pablo', name: 'San Pablo', reason: 'mi padrino' }, db);
    const b = await setConfirmationSaint({ saintId: 'san-pedro', name: 'San Pedro' }, db);
    expect(a.id).toBe('confirmation');
    expect(b).toMatchObject({ id: 'confirmation', saintId: 'san-pedro', reason: 'mi padrino', createdAt: a.createdAt });
    await setBaptismSaint({ saintId: 'san-juan', name: 'San Juan' }, db);
    expect(await db.saintCompanions.count()).toBe(2);
    await clearSacramentSaint('confirmation', db);
    expect(await db.saintCompanions.get('confirmation')).toBeUndefined();
    expect(await db.saintCompanions.get('baptism')).toBeTruthy();
  });
});

describe('otras relaciones', () => {
  it('varias por santo, sin duplicar la misma pareja', async () => {
    const a = await addRelation({ saintId: 'san-jose', name: 'San José', relation: 'devotion' }, db);
    const b = await addRelation({ saintId: 'san-jose', name: 'San José', relation: 'inspires', reason: 'humildad' }, db);
    const c = await addRelation({ saintId: 'san-jose', name: 'San José', relation: 'devotion', reason: 'mi familia' }, db);
    expect(c.id).toBe(a.id);
    expect(c.reason).toBe('mi familia');
    expect(c.createdAt).toBe(a.createdAt);
    const rows = await listCompanions(db);
    expect(rows).toHaveLength(2);
    expect(relationsOf(rows, 'san-jose').map((r) => r.id).sort()).toEqual([a.id, b.id].sort());
    expect(relationsOf(rows, 'otro')).toEqual([]);
  });
  it('rechaza relaciones que no son libres', async () => {
    await expect(addRelation({ saintId: 'x', name: 'X', relation: 'year' as never }, db)).rejects.toThrow();
  });
  it('editar motivo y quitar; quitar la última relación pide limpiar fichas', async () => {
    const a = await addRelation({ saintId: 'san-jose', name: 'San José', relation: 'stage', reason: 'x' }, db);
    expect(await updateReason(a.id, ' nuevo ', db)).toBe(true);
    const e = (await db.saintCompanions.get(a.id))!;
    expect(e.reason).toBe('nuevo');
    expect(Date.parse(e.updatedAt)).toBeGreaterThan(Date.parse(a.updatedAt));
    expect(await updateReason(a.id, '', db)).toBe(true);
    expect((await db.saintCompanions.get(a.id))!.reason).toBeUndefined();
    expect(await removeRelation(a.id, db)).toBe(true);
    expect(await removeRelation(a.id, db)).toBe(false);
    expect(pruneSaintDetails).toHaveBeenCalled();
    const y = await chooseYearSaint({ saintId: 'san-jose', name: 'San José', period: calendarYearPeriod('2026-06-10') }, db, '2026-06-10');
    expect(await removeRelation(y.id, db)).toBe(false);
  });
});

describe('parseCompanionRow', () => {
  it('valida forma, fechas e ids fijos', () => {
    expect(parseCompanionRow(row('a'))).toMatchObject({ id: 'a', relation: 'year' });
    expect(parseCompanionRow({ ...row('a'), from: '2026-13-01' })).toBeNull();
    expect(parseCompanionRow({ ...row('a'), relation: 'otra' })).toBeNull();
    expect(parseCompanionRow({ ...row('a'), relation: 'baptism' })).toBeNull();
    expect(parseCompanionRow({ ...row('baptism'), relation: 'baptism', from: undefined, to: undefined })).toMatchObject({ id: 'baptism' });
    expect(parseCompanionRow({ ...row('confirmation'), relation: 'devotion' })).toBeNull();
    expect(parseCompanionRow({ ...row('a'), createdAt: 'ayer' })).toBeNull();
    expect(parseCompanionRow(null)).toBeNull();
    expect(parseCompanionRow({ ...row('a'), updatedAt: undefined })!.updatedAt).toBe('2026-01-01T00:00:00.000Z');
  });
});
