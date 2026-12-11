/**
 * Batería de aceptación del buscador: consulta escrita → primer resultado esperado.
 * Usa el devocionario real (content/packs/prayers.es.json.gz), así que también vigila los alias.
 */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PrayersPack, SaintsPack } from '@bc/shared';
import type { SearchableCatalog } from '../prayers/search';
import { searchSaints } from './saints';
import { bookSuggestions, pushRecent, resolveGoTo, resolveQuery, suggest } from './resolve';

const pack = JSON.parse(gunzipSync(readFileSync(path.resolve(import.meta.dirname, '../../../../../content/packs/prayers.es.json.gz'))).toString('utf8')) as PrayersPack;
const saints = (JSON.parse(gunzipSync(readFileSync(path.resolve(import.meta.dirname, '../../../../../content/packs/saints.es.json.gz'))).toString('utf8')) as SaintsPack).saints;
const catalog: SearchableCatalog = { categories: pack.categories, prayers: pack.prayers, novenas: pack.novenas };

/** «ref:John.3.16», «best:ave-maria», «book:John», «text» */
function first(q: string): string {
  const r = resolveQuery(q, catalog);
  if (r.kind === 'reference') {
    const x = r.refs[0]!;
    return `ref:${x.book}.${x.chapter}${x.verseStart ? `.${x.verseStart}` : ''}`;
  }
  if (r.kind === 'best') return `best:${r.result.id}`;
  if (r.kind === 'book') return `book:${r.book.osis}`;
  return 'text';
}

const CASES: [query: string, expected: string][] = [
  // Citas: formas habituales
  ['Jn 3,16', 'ref:John.3.16'],
  ['juan 3:16', 'ref:John.3.16'],
  ['1 cor 13', 'ref:1Cor.13'],
  ['sal 23', 'ref:Ps.23'],
  ['rom 8,28', 'ref:Rom.8.28'],
  ['mt 5,1-12', 'ref:Matt.5.1'],
  // Citas: prefijos, relleno, ordinales, faltas
  ['jua 3', 'ref:John.3'],
  ['gene 1', 'ref:Gen.1'],
  ['ecle 3', 'ref:Eccl.3'],
  ['ju 3', 'ref:John.3'],
  ['jo 1', 'ref:John.1'],
  ['ma 5', 'ref:Matt.5'],
  ['evangelio de juan 3', 'ref:John.3'],
  ['evangelio según san mateo 5,3', 'ref:Matt.5.3'],
  ['san juan 3', 'ref:John.3'],
  ['primera de juan 4', 'ref:1John.4'],
  ['1ª de juan 4,8', 'ref:1John.4.8'],
  ['segunda de pedro 1', 'ref:2Pet.1'],
  ['carta a los romanos 8', 'ref:Rom.8'],
  ['libro del génesis 1', 'ref:Gen.1'],
  ['genisis 1', 'ref:Gen.1'],
  ['apocalipsys 21', 'ref:Rev.21'],
  ['exodp 20', 'ref:Exod.20'],
  // Libro solo → tarjeta «Abrir libro»
  ['juan', 'book:John'],
  ['romanos', 'book:Rom'],
  ['génesis', 'book:Gen'],
  ['genesis', 'book:Gen'],
  ['evangelio de san lucas', 'book:Luke'],
  ['1 corintios', 'book:1Cor'],
  ['primera de juan', 'book:1John'],
  ['genisis', 'text'],
  ['amo', 'text'],
  ['san judas', 'best:san-judas-tadeo'],
  // Santos: no secuestran la búsqueda rápida (salen como grupo propio); «san josé» ya llevaba a su consagración
  ['san josé', 'best:consagracion-a-san-jose'],
  ['santa mónica', 'text'],
  ['patrono de los farmacéuticos', 'text'],
  ['juan pablo 2', 'text'],
  ['apocalipsis', 'book:Rev'],
  // Oraciones: títulos, juntos, con faltas y por alias
  ['padre nuestro', 'best:padre-nuestro'],
  ['padrenuestro', 'best:padre-nuestro'],
  ['padre nuesto', 'best:padre-nuestro'],
  ['pater noster', 'best:padre-nuestro'],
  ['ave maria', 'best:ave-maria'],
  ['avemaria', 'best:ave-maria'],
  ['ave maría', 'best:ave-maria'],
  ['dios te salve maria', 'best:ave-maria'],
  ['salve', 'best:salve'],
  ['salbe', 'best:salve'],
  ['salve regina', 'best:salve'],
  ['dios te salve reina y madre', 'best:salve'],
  ['gloria al padre', 'best:gloria'],
  ['gloria patri', 'best:gloria'],
  ['credo', 'best:credo-apostoles'],
  ['simbolo de los apostoles', 'best:credo-apostoles'],
  ['acuerdate', 'best:acordaos'],
  ['acordaos', 'best:acordaos'],
  ['memorare', 'best:acordaos'],
  ['yo confieso', 'best:confiteor'],
  ['confiteor', 'best:confiteor'],
  ['yo pecador', 'best:confiteor'],
  ['librame jesus', 'best:letania-de-la-humildad'],
  ['angelus', 'best:angelus'],
  ['el angel del señor', 'best:angelus'],
  ['regina caeli', 'best:regina-coeli'],
  ['regina coeli', 'best:regina-coeli'],
  ['magnificat', 'best:magnificat'],
  ['nada te turbe', 'best:nada-te-turbe'],
  ['bajo tu amparo', 'best:bajo-tu-amparo'],
  ['sub tuum', 'best:bajo-tu-amparo'],
  ['acto de contricion', 'best:acto-de-contricion'],
  ['señal de la cruz', 'best:senal-de-la-cruz'],
  ['te deum', 'best:te-deum'],
  ['anima christi', 'best:anima-christi'],
  // Texto libre: no se secuestra la búsqueda
  ['amor', 'text'],
  ['paz', 'text'],
  ['dios es amor', 'text'],
  ['misericordia', 'text'],
];

describe('aceptación del buscador', () => {
  it('tiene al menos 60 casos', () => expect(CASES.length).toBeGreaterThanOrEqual(60));
  it.each(CASES)('«%s» → %s', (q, expected) => {
    expect(first(q)).toBe(expected);
  });
});

describe('resolvedor', () => {
  it('prefijo ambiguo: elige uno y ofrece alternativas con la misma cita', () => {
    const r = resolveQuery('ju 3,16', catalog);
    expect(r.kind).toBe('reference');
    if (r.kind !== 'reference') return;
    expect(r.guess?.chosen.osis).toBe('John');
    expect(r.alternatives.map((a) => a.book.osis)).toContain('Jude');
    expect(r.alternatives.find((a) => a.book.osis === 'Jude')?.q).toBe('Judas 3,16');
  });
  it('cita sin ambigüedad: sin alternativas', () => {
    const r = resolveQuery('Jn 3,16', catalog);
    expect(r.kind === 'reference' && r.alternatives).toEqual([]);
  });
  it('una cita gana a una oración y un libro solo no', () => {
    expect(first('Jn 3')).toBe('ref:John.3');
    expect(first('juan')).toBe('book:John');
  });
  it('resolveGoTo: cita, libro solo (capítulo 1) o error', () => {
    expect(resolveGoTo('Rom 8,28')).toEqual({ book: 'Rom', chapter: 8, verseStart: 28 });
    expect(resolveGoTo('evangelio de juan 3')).toEqual({ book: 'John', chapter: 3 });
    expect(resolveGoTo('romanos')).toEqual({ book: 'Rom', chapter: 1 });
    expect(() => resolveGoTo('Jn 99')).toThrow();
    expect(() => resolveGoTo('hola mundo')).toThrow();
  });
});

describe('sugerencias', () => {
  it('libros por prefijo', () => {
    expect(bookSuggestions('rom').map((b) => b.osis)).toContain('Rom');
    expect(bookSuggestions('j')).toEqual([]);
  });
  it('mezcla cita, libros, oraciones y recientes', () => {
    const s = suggest('ave', catalog, ['ave maria llena eres de gracia']);
    expect(s.some((x) => x.kind === 'prayer' && x.id === 'prayer:ave-maria')).toBe(true);
    expect(s.some((x) => x.kind === 'recent')).toBe(true);
    expect(suggest('jn 3', catalog, [])[0]).toMatchObject({ kind: 'reference', label: 'Juan 3' });
    expect(suggest('rom', catalog, []).some((x) => x.kind === 'book' && x.label === 'Romanos')).toBe(true);
  });
  it('sin texto: solo recientes', () => {
    expect(suggest('', catalog, ['a', 'b']).map((x) => x.label)).toEqual(['a', 'b']);
  });
  it('recientes: máximo 10, sin repetidos', () => {
    let l: string[] = [];
    for (let i = 0; i < 14; i++) l = pushRecent(l, `q${i}`);
    expect(l).toHaveLength(10);
    expect(pushRecent(l, 'Q13')[0]).toBe('Q13');
    expect(pushRecent(l, 'q13')).toHaveLength(10);
    expect(pushRecent(l, '  ')).toBe(l);
  });
});

describe('santos en el buscador', () => {
  const top = (q: string, n = 1) => searchSaints(saints, q, n).map((h) => h.id);
  it('«san josé»: la coincidencia directa va primero y salen también los demás José', () => {
    const ids = top('san josé', 6);
    expect(ids[0]).toBe('san-jose');
    expect(ids).toContain('jose-de-calasanz');
  });
  it('«santa mónica»', () => expect(top('santa mónica')).toEqual(['monica-de-hipona']));
  it('«patrono de los farmacéuticos»', () => expect(top('patrono de los farmacéuticos')).toEqual(['juan-leonardi']));
  it('tildes ausentes o sobrantes dan lo mismo', () => {
    expect(top('san jose', 3)).toEqual(top('san josé', 3));
    expect(top('santa monica')).toEqual(['monica-de-hipona']);
    expect(top('SANTA MÓNICA')).toEqual(['monica-de-hipona']);
    expect(top('farmaceuticos')).toEqual(['juan-leonardi']);
  });
  it('la forma alternativa lleva a la ficha principal sin duplicarla', () => {
    const l = searchSaints([...saints, { ...saints.find((s) => s.id === 'san-jose')!, id: 'jose-obrero-x', name: 'San José Obrero', aliasOf: 'san-jose' }], 'obrero', 5);
    expect(l.filter((h) => h.id === 'san-jose')).toHaveLength(1);
  });
  it('enlace con vuelta al buscador', () => {
    expect(searchSaints(saints, 'santa mónica')[0]!.href).toBe('/santo/?id=monica-de-hipona&from=/buscar/');
  });
  it('sin consulta o sin catálogo: nada', () => {
    expect(searchSaints(saints, '  ')).toEqual([]);
    expect(searchSaints(null, 'jose')).toEqual([]);
  });
  it('sugerencias: santos (máx. 2) tras las oraciones, con enlace', () => {
    const s = suggest('santa mónica', catalog, [], 7, saints).filter((x) => x.kind === 'saint');
    expect(s[0]).toMatchObject({ id: 'saint:monica-de-hipona', label: 'Santa Mónica', href: '/santo/?id=monica-de-hipona&from=/buscar/' });
    expect(suggest('san josé', catalog, [], 7, saints).filter((x) => x.kind === 'saint').length).toBeLessThanOrEqual(2);
    expect(suggest('jn 3', catalog, [], 7, saints).some((x) => x.kind === 'saint')).toBe(false);
    expect(suggest('santa mónica', catalog, []).some((x) => x.kind === 'saint')).toBe(false);
  });
});
