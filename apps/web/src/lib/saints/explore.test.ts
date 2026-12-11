import { describe, expect, it } from 'vitest';
import type { Saint, SaintProfile } from '@bc/shared';
import { COLLECTIONS, collectionSaints, filterSaints, filtersFromParams, filtersToParams, findByBaptismName, nameVariants, patronageOptions, randomSaint, saintKind, witnessOf } from './explore';

function mk(id: string, name: string, over: Partial<Saint> = {}, profile?: Partial<SaintProfile>): Saint {
  return {
    id, name, status: 'saint', celebrations: [{ date: '03-19', rank: 'solemnity', calendar: 'general', title: name }], categories: ['lay'], summary: 'Resumen.', biography: 'b', sources: [],
    ...(profile ? { profile: { virtues: [], situations: [], interests: [], witness: [], spirituality: [], teaching: 't', evidence: {}, ...profile } } : {}), ...over,
  };
}

const S: Saint[] = [
  mk('san-jose', 'San José', { patronages: ['Patrono de la Iglesia universal', 'Los trabajadores'], century: 1, categories: ['married'] }, { interests: ['trabajo', 'matrimonio'], witness: ['familia'], virtues: ['obediencia'] }),
  mk('jose-de-calasanz', 'San José de Calasanz', { fullName: 'José de Calasanz', order: 'Escolapios', celebrations: [{ date: '08-25', rank: 'memorial', calendar: 'general', title: 'x' }], century: 17, categories: ['priest', 'founder'], patronages: ['Patrono de las escuelas populares cristianas'] }),
  mk('jose-obrero', 'San José Obrero', { aliasOf: 'san-jose', celebrations: [{ date: '05-01', rank: 'optional', calendar: 'general', title: 'x' }] }),
  mk('monica', 'Santa Mónica', { celebrations: [{ date: '08-27', rank: 'memorial', calendar: 'general', title: 'x' }], century: 4, categories: ['married'], summary: 'Madre de san Agustín.' }),
  mk('leonardi', 'San Juan Leonardi', { patronages: ['Patrono de los farmacéuticos (8 de agosto de 2006)'], century: 17, categories: ['priest'] }),
  mk('juan-diego', 'San Juan Diego', { countries: ['MX'], century: 16 }),
  mk('tomas', 'Santo Tomás de Aquino', { century: 13, categories: ['doctor', 'priest'], celebrations: [{ date: '01-28', rank: 'memorial', calendar: 'general', title: 'x' }] }),
  mk('santiago', 'Santiago, apóstol', { century: 1, categories: ['apostle', 'martyr'] }),
  mk('guadalupe', 'Nuestra Señora de Guadalupe', { status: 'marian', celebrations: [{ date: '12-12', rank: 'feast', calendar: 'mx', title: 'x' }] }),
  mk('corazon', 'Sagrado Corazón', { status: 'mystery' }),
  mk('isabel', 'Santa Isabel de Hungría', { century: 13, categories: ['lay', 'married'] }),
  mk('francisco', 'San Francisco de Asís', { century: 13, categories: ['religious', 'founder'] }),
  mk('domingo', 'San Domingo Savio', { century: 19, categories: ['lay'] }, { witness: ['joven'] }),
];
const ids = (l: Saint[]) => l.map((s) => s.id);

describe('filterSaints', () => {
  it('busca sin tildes y prioriza el nombre', () => {
    expect(ids(filterSaints(S, { q: 'monica' }))).toEqual(['monica']);
    expect(ids(filterSaints(S, { q: 'san jose' }))).toEqual(['san-jose', 'jose-de-calasanz']);
    expect(ids(filterSaints(S, { q: 'escolapios' }))).toEqual(['jose-de-calasanz']);
    expect(ids(filterSaints(S, { q: 'agustin' }))).toEqual(['monica']);
    expect(ids(filterSaints(S, { q: 'farmaceuticos' }))).toEqual(['leonardi']);
    expect(ids(filterSaints(S, { q: 'patrono de los farmacéuticos' }))).toEqual(['leonardi']);
  });
  it('no incluye fichas alias', () => {
    expect(ids(filterSaints(S, {}))).not.toContain('jose-obrero');
  });
  it('mes y fecha de cualquier celebración', () => {
    expect(ids(filterSaints(S, { month: 8 }))).toEqual(['jose-de-calasanz', 'monica']);
    expect(ids(filterSaints(S, { date: '08-27' }))).toEqual(['monica']);
    expect(ids(filterSaints(S, { month: 12 }))).toEqual(['guadalupe']);
  });
  it('época, vocación y patronazgo', () => {
    expect(ids(filterSaints(S, { era: 'primitiva' }))).toEqual(['san-jose', 'monica', 'santiago']);
    expect(ids(filterSaints(S, { vocation: 'sacerdote' }))).toEqual(['jose-de-calasanz', 'leonardi', 'tomas']);
    expect(ids(filterSaints(S, { vocation: 'matrimonio' }))).toEqual(['san-jose', 'monica', 'isabel']);
    expect(ids(filterSaints(S, { vocation: 'religioso' }))).toEqual(['francisco']);
    expect(ids(filterSaints(S, { patronage: 'trabajadores' }))).toEqual(['san-jose']);
  });
  it('categoría de santidad: perfil o deducción inequívoca', () => {
    expect(ids(filterSaints(S, { witness: 'martir' }))).toEqual(['santiago']);
    expect(ids(filterSaints(S, { witness: 'doctor' }))).toEqual(['tomas']);
    expect(ids(filterSaints(S, { witness: 'joven' }))).toEqual(['domingo']);
    expect(ids(filterSaints(S, { witness: 'contemplativo' }))).toEqual([]);
    expect(witnessOf(S.find((s) => s.id === 'francisco')!)).toEqual(['fundador']);
  });
  it('virtud, circunstancia e interés vienen del perfil', () => {
    expect(ids(filterSaints(S, { virtue: 'obediencia' }))).toEqual(['san-jose']);
    expect(ids(filterSaints(S, { interest: 'trabajo' }))).toEqual(['san-jose']);
    expect(ids(filterSaints(S, { situation: 'familia' }))).toEqual([]);
  });
  it('tipo propio para advocaciones y misterios', () => {
    expect(saintKind(S.find((s) => s.id === 'guadalupe')!)).toBe('marian');
    expect(ids(filterSaints(S, { kind: 'marian' }))).toEqual(['guadalupe']);
    expect(ids(filterSaints(S, { kind: 'mystery' }))).toEqual(['corazon']);
    expect(ids(filterSaints(S, { kind: 'person' }))).not.toContain('guadalupe');
  });
  it('lista de patronazgos sin la fecha', () => {
    expect(patronageOptions(S)).toContain('Patrono de los farmacéuticos');
  });
});

describe('filtros en la URL', () => {
  it('ida y vuelta', () => {
    const f = { q: 'jose', month: 3, date: '03-19', virtue: 'fe', era: 'moderna', vocation: 'papa', witness: 'martir', situation: 'familia', interest: 'arte', patronage: 'obreros', kind: 'person' } as const;
    expect(filtersFromParams(filtersToParams(f))).toEqual(f);
    expect(filtersToParams({}).toString()).toBe('');
  });
  it('descarta valores inválidos', () => {
    const sp = new URLSearchParams('mes=13&fecha=02-31x&virtud=zzz&epoca=x&vocacion=y&santidad=q&situacion=k&interes=l&tipo=otro&q=%20');
    expect(filtersFromParams(sp)).toEqual({});
    expect(filtersFromParams(new URLSearchParams('mes=0'))).toEqual({});
  });
});

describe('colecciones', () => {
  it('cada una tiene id, título, descripción y predicado', () => {
    expect(COLLECTIONS.map((c) => c.id)).toEqual(['familia', 'jovenes', 'intelectuales', 'caridad', 'contemplativa', 'misioneros', 'cotidiana', 'trabajo', 'primitiva', 'mexico-latinoamerica']);
    for (const c of COLLECTIONS) expect(c.title && c.description && typeof c.match).toBeTruthy();
  });
  it('agrupa personas, no advocaciones ni alias', () => {
    expect(ids(collectionSaints(S, 'mexico-latinoamerica'))).toEqual(['juan-diego']);
    expect(ids(collectionSaints(S, 'primitiva'))).toEqual(['san-jose', 'monica', 'santiago']);
    expect(ids(collectionSaints(S, 'intelectuales'))).toEqual(['tomas']);
    expect(ids(collectionSaints(S, 'jovenes'))).toEqual(['domingo']);
    expect(ids(collectionSaints(S, 'familia'))).toEqual(['san-jose', 'monica', 'isabel']);
    expect(collectionSaints(S, 'no-existe')).toEqual([]);
  });
});

describe('randomSaint', () => {
  it('solo personas, sin repetir lo excluido', () => {
    const people = S.filter((s) => saintKind(s) === 'person' && !s.aliasOf);
    for (const r of [0, 0.3, 0.99]) expect(people).toContain(randomSaint(S, [], () => r));
    expect(randomSaint(S, people.slice(1).map((s) => s.id), () => 0.5)!.id).toBe(people[0]!.id);
    expect(randomSaint(S, people.map((s) => s.id), () => 0)).not.toBeNull();
    expect(randomSaint([], [])).toBeNull();
  });
});

describe('findByBaptismName', () => {
  it('José: la coincidencia más directa primero, también Calasanz', () => {
    expect(ids(findByBaptismName(S, 'José'))).toEqual(['san-jose', 'jose-de-calasanz']);
    expect(ids(findByBaptismName(S, 'Jose'))).toEqual(['san-jose', 'jose-de-calasanz']);
  });
  it('variantes españolas', () => {
    expect(ids(findByBaptismName(S, 'Pepe'))).toEqual(['san-jose', 'jose-de-calasanz']);
    expect(ids(findByBaptismName(S, 'Jaime'))).toEqual(['santiago']);
    expect(ids(findByBaptismName(S, 'Diego'))).toEqual(['santiago', 'juan-diego']);
    expect(ids(findByBaptismName(S, 'Paco'))).toEqual(['francisco']);
    expect(ids(findByBaptismName(S, 'Elisa'))).toEqual(['isabel']);
    expect(ids(findByBaptismName(S, 'Juana'))).toEqual(['leonardi', 'juan-diego']);
    expect(ids(findByBaptismName(S, 'Mónica'))).toEqual(['monica']);
  });
  it('nombre directo antes que la variante', () => {
    expect(findByBaptismName(S, 'Juan')[0]!.id).toBe('leonardi');
    expect(nameVariants('Santa Teresita')).toContain('teresa');
  });
  it('vacío o sin coincidencias', () => {
    expect(findByBaptismName(S, '')).toEqual([]);
    expect(findByBaptismName(S, 'Zacarías')).toEqual([]);
  });
});
