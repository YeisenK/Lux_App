// @vitest-environment node
import 'fake-indexeddb/auto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { BiblePack } from '@bc/shared';
import { AppDb } from '../db';
import { installPack } from '../packs/install';
import { entryFor } from '@/test/fixtures';
import { buildBibleQuery, didYouMean, dropIndexCache, searchBible } from './engine';
import { bookInGroup, SEARCH_GROUPS } from './groups';
import { lookupPassages, referencesIn } from './passages';
import { parseQuery, variantsOf } from './query';
import { mergeRanges, snippetFor } from './text';

/** DATOS SINTÉTICOS DE PRUEBA: no son texto bíblico real. */
const source = { name: 'PRUEBA sintética', license: 'Dominio público (fixture de prueba)', provenanceUrl: 'https://example.invalid/prueba', retrievedAt: '2026-01-01T00:00:00Z' };
const pack: BiblePack = {
  format: 1,
  kind: 'bible',
  id: 'bible.BUS',
  version: '1',
  meta: { code: 'BUS', name: 'Biblia de búsqueda (sintética)', language: 'es', edition: 'fixture', versification: 'vulgate', completeness: 'partial', source },
  books: {
    Gen: { '1': [[1, 'El amor de Dios es grande.'], [2, 'Los amores pasajeros pasan.']], '2': [[1, 'Un ángel habló al Señor.']] },
    Ps: { '23': [[1, 'El Señor es mi pastor, nada me falta.'], [2, 'En verdes praderas me hace recostar.'], [3, 'Dios es amor y paz.']] },
    Matt: { '5': [[1, 'Amad a vuestros enemigos; el AMOR no pasa.'], [2, 'Dios no es el amor ciego.']] },
    John: { '3': [[16, 'Tanto amó Dios al mundo, que dio a su Hijo único.'], [17, 'Dios es amor, paz y luz.']] },
  },
};

let db: AppDb;
beforeAll(async () => {
  db = new AppDb('test-busqueda');
  dropIndexCache('bible.BUS');
  await installPack(db, pack, entryFor(pack).entry, { catalogUrl: 'https://x/catalog.json' });
});

const base = { versions: ['BUS'] };
const refsOf = (r: { hits: { book: string; chapter: number; verse: number }[] }) => r.hits.map((h) => `${h.book} ${h.chapter},${h.verse}`);

describe('consulta', () => {
  it('separa frases entre comillas de palabras sueltas', () => {
    expect(parseQuery('"Dios es amor" paz')).toEqual({ words: ['paz'], phrases: ['Dios es amor'] });
    expect(parseQuery('«dios es amor»')).toEqual({ words: [], phrases: ['dios es amor'] });
    expect(parseQuery('amor "sin cerrar')).toEqual({ words: ['amor', 'sin', 'cerrar'], phrases: [] });
        expect(parseQuery('"dios es" amor', true).phrases[0]).toMatch(/^dios es\s+amor$/);
  });
  it('variantes de singular y plural sin tocar palabras cortas', () => {
    expect(variantsOf('amores')).toContain('amor');
    expect(variantsOf('cielos')).toContain('cielo');
    expect(variantsOf('luces')).toContain('luz');
    expect(variantsOf('luz')).toContain('luces');
    expect(variantsOf('Dios')).toEqual([]);
  });
  it('arma una consulta AND o OR según el modo', () => {
    expect(buildBibleQuery(parseQuery('a b'), 'words', false)).toMatchObject({ combineWith: 'AND' });
    expect(buildBibleQuery(parseQuery('a b'), 'any', false)).toMatchObject({ combineWith: 'OR' });
  });
  it('une rangos solapados para resaltar', () => {
    expect(mergeRanges([[5, 8], [0, 3], [2, 6]])).toEqual([[0, 8]]);
    expect(snippetFor('Dios es amor', ['dios'], ['es amor'])).toBe('<mark>Dios</mark> <mark>es amor</mark>');
  });
});

describe('búsqueda de versículos', () => {
  it('todas las palabras, sin tildes ni mayúsculas, con resaltado', async () => {
    const r = await searchBible({ ...base, q: 'DIOS AMOR', mode: 'words' }, db);
    expect(refsOf(r)).toEqual(['Gen 1,1', 'Ps 23,3', 'Matt 5,2', 'John 3,17']);
    expect(r.hits[0]!.snippet).toBe('El <mark>amor</mark> de <mark>Dios</mark> es grande.');
    expect((await searchBible({ ...base, q: 'angel', mode: 'words' }, db)).total).toBe(1);
  });
  it('cualquier palabra', async () => {
    const all = await searchBible({ ...base, q: 'pastor luz', mode: 'words' }, db);
    const any = await searchBible({ ...base, q: 'pastor luz', mode: 'any' }, db);
    expect(all.total).toBe(0);
    expect(refsOf(any)).toEqual(['Ps 23,1', 'John 3,17']);
  });
  it('frase exacta, también con comillas en la consulta', async () => {
    expect(refsOf(await searchBible({ ...base, q: 'dios es amor', mode: 'exact' }, db))).toEqual(['Ps 23,3', 'John 3,17']);
    expect(refsOf(await searchBible({ ...base, q: '"dios es amor"', mode: 'words' }, db))).toEqual(['Ps 23,3', 'John 3,17']);
    expect(refsOf(await searchBible({ ...base, q: '"dios es amor" luz', mode: 'words' }, db))).toEqual(['John 3,17']);
    const r = await searchBible({ ...base, q: '"dios es amor"', mode: 'words' }, db);
    expect(r.hits[0]!.snippet).toContain('<mark>Dios es amor</mark>');
  });
  it('variantes de plural/singular (opcionales)', async () => {
    // «amores» → «amor» solo con variantes
    expect((await searchBible({ ...base, q: 'amores', mode: 'words', variants: false }, db)).total).toBe(1);
    expect((await searchBible({ ...base, q: 'amores', mode: 'words' }, db)).total).toBe(6);
    // «amor» ya encuentra «amores» por prefijo
    expect((await searchBible({ ...base, q: 'amor', mode: 'words' }, db)).total).toBe(6);
  });
  it('filtros de testamento, grupo y libro; los recuentos por libro no dependen del libro elegido', async () => {
    const q = { ...base, q: 'amor', mode: 'words' as const };
    const all = await searchBible(q, db);
    expect(all.byBook.map((b) => [b.book, b.count])).toEqual([['Gen', 2], ['Ps', 1], ['Matt', 2], ['John', 1]]);
    expect(all.total).toBe(6);
    expect((await searchBible({ ...q, testament: 'NT' }, db)).total).toBe(3);
    expect((await searchBible({ ...q, group: 'gospels' }, db)).total).toBe(3);
    expect((await searchBible({ ...q, group: 'wisdom' }, db)).total).toBe(1);
    const book = await searchBible({ ...q, book: 'Matt' }, db);
    expect(book.total).toBe(2);
    expect(book.byBook).toEqual(all.byBook);
  });
  it('orden canónico por defecto, paginación y orden por relevancia', async () => {
    const q = { ...base, q: 'amor', mode: 'words' as const, pageSize: 2 };
    const p1 = await searchBible({ ...q, page: 1 }, db);
    const p3 = await searchBible({ ...q, page: 3 }, db);
    expect(refsOf(p1)).toEqual(['Gen 1,1', 'Gen 1,2']);
    expect(refsOf(p3)).toEqual(['Matt 5,2', 'John 3,17']);
    const rel = await searchBible({ ...q, order: 'relevance', pageSize: 10 }, db);
    expect(rel.total).toBe(6);
  });
  it('consulta vacía o solo comillas no devuelve nada', async () => {
    expect((await searchBible({ ...base, q: '""', mode: 'words' }, db)).total).toBe(0);
  });
});

describe('grupos de libros', () => {
  it('clasifican los libros', () => {
    expect(bookInGroup('Gen', 'pentateuch')).toBe(true);
    expect(bookInGroup('Ps', 'wisdom')).toBe(true);
    expect(bookInGroup('Rom', 'epistles')).toBe(true);
    expect(bookInGroup('Jas', 'epistles')).toBe(true);
    expect(bookInGroup('Matt', 'epistles')).toBe(false);
    expect(bookInGroup('Wis', 'deutero')).toBe(true);
    expect(bookInGroup('Gen', 'inexistente')).toBe(false);
    expect(new Set(SEARCH_GROUPS.map((g) => g.id)).size).toBe(SEARCH_GROUPS.length);
  });
});

describe('pasajes por referencia', () => {
  it('reconoce referencias y descarta texto normal', () => {
    expect(referencesIn('Jn 3,16; Sal 23')).toHaveLength(2);
    expect(referencesIn('amor de Dios')).toBeNull();
  });
  it('devuelve el texto del pasaje, capítulo completo y recorte', async () => {
    const [jn] = await lookupPassages(referencesIn('juan 3 16-17')!, ['BUS'], 40, db);
    expect(jn!.label).toBe('Jn 3,16-17');
    expect(jn!.verses.map((v) => v.verse)).toEqual([16, 17]);
    const [sal] = await lookupPassages(referencesIn('salmo 23')!, ['BUS'], 2, db);
    expect(sal!.verses).toHaveLength(2);
    expect(sal!.truncated).toBe(true);
    expect(await lookupPassages(referencesIn('Rom 8')!, ['BUS'], 40, db)).toEqual([]);
  });
});

describe('¿Quisiste decir…?', () => {
  it('corrige palabras ausentes con el vocabulario del índice', async () => {
    expect(await didYouMean('pastro', base.versions, db)).toBe('pastor');
    expect(await didYouMean('praderas verdes', base.versions, db)).toBeNull();
    expect(await didYouMean('señor pastro', base.versions, db)).toBe('senor pastor');
    expect(await didYouMean('xyzxyzxyz', base.versions, db)).toBeNull();
  });
  it('no corrige palabras que existen en las oraciones («salve regina» no es «salve resina»)', async () => {
    const known = new Set(['salve', 'regina', 'pastro']);
    expect(await didYouMean('pastro', base.versions, db, known)).toBeNull();
    expect(await didYouMean('regina pastro', base.versions, db, known)).toBeNull();
  });
  it('no toca palabras de menos de 4 letras', async () => {
    expect(await didYouMean('dioz', base.versions, db)).toBe('dios');
    expect(await didYouMean('abc', base.versions, db)).toBeNull();
  });
  it('la búsqueda aproximada encuentra lo que la exacta no', async () => {
    expect((await searchBible({ ...base, q: 'pastpr', mode: 'words' }, db)).total).toBe(0);
    expect((await searchBible({ ...base, q: 'pastpr', mode: 'fuzzy' }, db)).total).toBeGreaterThan(0);
  });
});
