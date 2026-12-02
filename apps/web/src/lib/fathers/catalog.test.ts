import { describe, expect, it } from 'vitest';
import type { Father } from '@bc/shared';
import {
  centuryLabel,
  filterFathers,
  formatIsoDate,
  groupFathers,
  isSafeUrl,
  lifeLabel,
  norm,
  primaryGroup,
  proclamationLabel,
  sortYear,
} from './catalog';

const base = { bio: 'x', ideas: [], works: [], quotes: [], sources: [] };
const F = (o: Partial<Father> & Pick<Father, 'id' | 'name' | 'century' | 'groups'>): Father => ({ ...base, ...o });

const FATHERS: Father[] = [
  F({ id: 'agustin-de-hipona', name: 'San Agustín de Hipona', century: 5, groups: ['doctor', 'latino'], died: { date: '28 de agosto de 430' }, born: { date: '13 de noviembre de 354' }, title: 'Doctor de la gracia' }),
  F({ id: 'ireneo-de-lyon', name: 'San Ireneo de Lyon', century: 2, groups: ['doctor', 'griego'], died: { date: 'c. 202' } }),
  F({ id: 'clemente-i', name: 'San Clemente I', century: 1, groups: ['apostolico'], died: { date: 'c. 101' } }),
  F({ id: 'efren-de-nisibis', name: 'San Efrén de Nisibis', century: 4, groups: ['doctor', 'sirio'], died: { date: '9 de junio de 373' }, born: { place: 'Nísibis' } }),
  F({ id: 'tomas-de-aquino', name: 'Santo Tomás de Aquino', century: 13, groups: ['doctor'], died: { date: '7 de marzo de 1274' } }),
  F({ id: 'origenes-de-alejandria', name: 'Orígenes de Alejandría', century: 3, groups: ['griego'], died: { date: 'c. 253' } }),
];

describe('norm / búsqueda sin tildes', () => {
  it('quita tildes y mayúsculas', () => {
    expect(norm('Orígenes')).toBe('origenes');
    expect(norm('Efrén')).toBe('efren');
  });
  it('encuentra con o sin tildes', () => {
    expect(filterFathers(FATHERS, { query: 'origenes' }).map((f) => f.id)).toEqual(['origenes-de-alejandria']);
    expect(filterFathers(FATHERS, { query: 'ORÍGENES' }).map((f) => f.id)).toEqual(['origenes-de-alejandria']);
    expect(filterFathers(FATHERS, { query: 'nisibis' }).map((f) => f.id)).toEqual(['efren-de-nisibis']);
    expect(filterFathers(FATHERS, { query: 'doctor de la gracia' }).map((f) => f.id)).toEqual(['agustin-de-hipona']);
  });
  it('sin consulta devuelve todos en orden cronológico', () => {
    expect(filterFathers(FATHERS).map((f) => f.id)).toEqual([
      'clemente-i', 'ireneo-de-lyon', 'origenes-de-alejandria', 'efren-de-nisibis', 'agustin-de-hipona', 'tomas-de-aquino',
    ]);
  });
  it('filtra por grupo', () => {
    expect(filterFathers(FATHERS, { group: 'doctor' })).toHaveLength(4);
    expect(filterFathers(FATHERS, { group: 'sirio' }).map((f) => f.id)).toEqual(['efren-de-nisibis']);
  });
});

describe('agrupación', () => {
  it('cada padre aparece una vez, en su grupo principal', () => {
    const s = groupFathers(FATHERS);
    expect(s.map((x) => x.group)).toEqual(['apostolico', 'griego', 'latino', 'sirio', 'doctor']);
    expect(s.flatMap((x) => x.fathers).length).toBe(FATHERS.length);
    expect(s.find((x) => x.group === 'doctor')!.fathers.map((f) => f.id)).toEqual(['tomas-de-aquino']);
    expect(s.find((x) => x.group === 'griego')!.fathers.map((f) => f.id)).toEqual(['ireneo-de-lyon', 'origenes-de-alejandria']);
  });
  it('con filtro de grupo, una sola sección con todos los de ese grupo', () => {
    const s = groupFathers(FATHERS, 'doctor');
    expect(s).toHaveLength(1);
    expect(s[0]!.fathers.map((f) => f.id)).toEqual(['ireneo-de-lyon', 'efren-de-nisibis', 'agustin-de-hipona', 'tomas-de-aquino']);
  });
  it('primaryGroup prefiere el grupo patrístico', () => {
    expect(primaryGroup({ groups: ['doctor', 'latino'] })).toBe('latino');
    expect(primaryGroup({ groups: ['doctor'] })).toBe('doctor');
  });
});

describe('formato', () => {
  it('sortYear', () => {
    expect(sortYear({ century: 4, died: { date: '28 de agosto de 430' } })).toBe(430);
    expect(sortYear({ century: 2, died: { date: 'c. 202' } })).toBe(202);
    expect(sortYear({ century: 6, born: { date: 'c. 480' } })).toBe(480);
    expect(sortYear({ century: 3 })).toBe(250);
  });
  it('fechas, siglos y proclamación', () => {
    expect(formatIsoDate('1568-07-09')).toBe('9 de julio de 1568');
    expect(centuryLabel(13)).toBe('siglo XIII');
    expect(proclamationLabel({ order: 38, year: 2025, date: '2025-11-01', pope: 'León XIV', source: { label: 'x' } })).toBe(
      'Proclamado Doctor de la Iglesia el 1 de noviembre de 2025 por León XIV',
    );
    expect(lifeLabel({ born: { date: 'c. 340' }, died: { date: '397' } })).toBe('c. 340 – 397');
    expect(lifeLabel({ died: { date: 'c. 202' } })).toBe('† c. 202');
  });
  it('solo enlaces http(s)', () => {
    expect(isSafeUrl('https://www.vatican.va')).toBe('https://www.vatican.va');
    expect(isSafeUrl('javascript:alert(1)')).toBeNull();
    expect(isSafeUrl(undefined)).toBeNull();
  });
});
