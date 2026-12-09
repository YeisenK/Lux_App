import { describe, expect, it } from 'vitest';
import { CANON, resolveBook, resolveBookLoose } from './canon';
import { detectBook, formatReference, formatVerseList, parseReference, parseReferences, parseReferencesDetailed, tryParseReference, tryParseReferences } from './reference';

describe('canon', () => {
  it('tiene 73 libros, 46 AT y 27 NT, 7 deuterocanónicos', () => {
    expect(CANON).toHaveLength(73);
    expect(CANON.filter((b) => b.testament === 'OT')).toHaveLength(46);
    expect(CANON.filter((b) => b.testament === 'NT')).toHaveLength(27);
    expect(CANON.filter((b) => b.deuterocanonical).map((b) => b.osis).sort()).toEqual(
      ['1Macc', '2Macc', 'Bar', 'Jdt', 'Sir', 'Tob', 'Wis'].sort(),
    );
  });
  it('OSIS únicos y orden 1..73', () => {
    expect(new Set(CANON.map((b) => b.osis)).size).toBe(73);
    expect(CANON.map((b) => b.order)).toEqual(Array.from({ length: 73 }, (_, i) => i + 1));
  });
  it('resuelve alias en varios idiomas y con acentos', () => {
    expect(resolveBook('Génesis')?.osis).toBe('Gen');
    expect(resolveBook('1 Cor')?.osis).toBe('1Cor');
    expect(resolveBook('I Cor.')?.osis).toBe('1Cor');
    expect(resolveBook('Eclo')?.osis).toBe('Sir');
    expect(resolveBook('Qo')?.osis).toBe('Eccl');
    expect(resolveBook('3 Regum')?.osis).toBe('1Kgs');
    expect(resolveBook('Hch')?.osis).toBe('Acts');
    expect(resolveBook('xyz')).toBeUndefined();
    // Regresión: «Is» no es «I s» (1 Samuel)
    expect(resolveBook('Is')?.osis).toBe('Isa');
    expect(resolveBook('Isaías')?.osis).toBe('Isa');
    expect(resolveBook('II Reyes')?.osis).toBe('2Kgs');
    expect(resolveBook('III Regum')?.osis).toBe('1Kgs');
  });
});

describe('parseReference', () => {
  it('capítulo', () => {
    expect(parseReference('Rom 8')).toEqual({ book: 'Rom', chapter: 8 });
  });
  it('versículo con coma o dos puntos', () => {
    expect(parseReference('Jn 3,16')).toEqual({ book: 'John', chapter: 3, verseStart: 16 });
    expect(parseReference('John 3:16')).toEqual({ book: 'John', chapter: 3, verseStart: 16 });
  });
  it('rango de versículos', () => {
    expect(parseReference('Rom 8,28-30')).toEqual({ book: 'Rom', chapter: 8, verseStart: 28, verseEnd: 30 });
  });
  it('rango entre capítulos', () => {
    expect(parseReference('Mt 5,1-7,29')).toEqual({
      book: 'Matt', chapter: 5, verseStart: 1, chapterEnd: 7, verseEnd: 29,
    });
    expect(parseReference('Mt 5-7')).toEqual({ book: 'Matt', chapter: 5, chapterEnd: 7 });
  });
  it('libros numerados y nombres largos', () => {
    expect(parseReference('1 Corintios 13,4')).toEqual({ book: '1Cor', chapter: 13, verseStart: 4 });
    expect(parseReference('Cantar de los Cantares 2')).toEqual({ book: 'Song', chapter: 2 });
  });
  it('libros de un capítulo', () => {
    expect(parseReference('Jds 9')).toEqual({ book: 'Jude', chapter: 1, verseStart: 9 });
    expect(parseReference('Flm 8-12')).toEqual({ book: 'Phlm', chapter: 1, verseStart: 8, verseEnd: 12 });
    expect(parseReference('Jds 1,20-21')).toEqual({ book: 'Jude', chapter: 1, verseStart: 20, verseEnd: 21 });
  });
  it('Isaías', () => {
    expect(parseReference('Is 52,7-10')).toEqual({ book: 'Isa', chapter: 52, verseStart: 7, verseEnd: 10 });
  });
  it('rechaza entradas inválidas', () => {
    expect(tryParseReference('hola')).toBeNull();
    expect(tryParseReference('Jn 99')).toBeNull();
    expect(tryParseReference('Rom 8,30-28')).toBeNull();
  });
});

describe('formatReference', () => {
  it('formato español', () => {
    expect(formatReference({ book: 'John', chapter: 3, verseStart: 16, verseEnd: 18 })).toBe('Jn 3,16-18');
    expect(formatReference({ book: 'Rom', chapter: 8 }, { long: true })).toBe('Romanos 8');
    expect(formatReference({ book: 'Matt', chapter: 5, verseStart: 1, chapterEnd: 7, verseEnd: 29 })).toBe('Mt 5,1-7,29');
  });
});

import { psalmHebrewToVulgate, psalmVulgateToHebrew, refToVulgate } from './psalms';

describe('salmos hebreo ↔ Vulgata', () => {
  it('casos conocidos', () => {
    expect(psalmHebrewToVulgate(23, 1)).toEqual({ chapter: 22, verse: 1 }); // El Señor es mi pastor
    expect(psalmHebrewToVulgate(51, 3)).toEqual({ chapter: 50, verse: 3 }); // Miserere
    expect(psalmHebrewToVulgate(130, 1)).toEqual({ chapter: 129, verse: 1 }); // De profundis
    expect(psalmHebrewToVulgate(10, 1)).toEqual({ chapter: 9, verse: 22 });
    expect(psalmHebrewToVulgate(116, 10)).toEqual({ chapter: 115, verse: 1 });
    expect(psalmHebrewToVulgate(147, 12)).toEqual({ chapter: 147, verse: 1 });
    expect(psalmHebrewToVulgate(150, 6)).toEqual({ chapter: 150, verse: 6 });
  });
  it('ida y vuelta', () => {
    for (let c = 1; c <= 150; c++)
      for (const v of [1, 5, 9, 10, 11, 12, 18]) {
        // Versículos que existen en el hebreo de los salmos que se unen/dividen
        const max: Record<number, number> = { 9: 21, 114: 8, 116: 19, 147: 20 };
        if (max[c] !== undefined && v > max[c]!) continue;
        const h = psalmVulgateToHebrew(psalmHebrewToVulgate(c, v).chapter, psalmHebrewToVulgate(c, v).verse);
        expect(h).toEqual({ chapter: c, verse: v });
      }
  });
  it('refToVulgate solo toca Salmos', () => {
    expect(refToVulgate({ book: 'Ps', chapter: 23, verseStart: 1, verseEnd: 4 })).toEqual({ book: 'Ps', chapter: 22, verseStart: 1, verseEnd: 4 });
    expect(refToVulgate({ book: 'John', chapter: 3, verseStart: 16 })).toEqual({ book: 'John', chapter: 3, verseStart: 16 });
  });
});

describe('formatVerseList', () => {
  it('rangos, salteados y mixtos', () => {
    expect(formatVerseList('John', 3, [16])).toBe('Jn 3,16');
    expect(formatVerseList('John', 3, [16, 17, 18])).toBe('Jn 3,16-18');
    expect(formatVerseList('John', 3, [16, 18])).toBe('Jn 3,16.18');
    expect(formatVerseList('John', 3, [20, 16, 17, 18, 16])).toBe('Jn 3,16-18.20');
    expect(formatVerseList('John', 3, [16, 17, 18], { long: true })).toBe('Juan 3,16-18');
  });
  it('sin versículos devuelve el capítulo', () => {
    expect(formatVerseList('John', 3, [])).toBe('Jn 3');
  });
});

describe('parseReferences', () => {
  const one = (s: string) => parseReferences(s);
  it('formas habituales sin acentos ni mayúsculas', () => {
    const jn = [{ book: 'John', chapter: 3, verseStart: 16 }];
    for (const s of ['Jn 3,16', 'juan 3:16', 'Juan 3 16', 'JN 3.16', 'jn3,16', 'Juan 3,16a', 'Ioannes 3,16', 'John 3:16']) expect(one(s)).toEqual(jn);
  });
  it('libros numerados pegados o con romanos', () => {
    expect(one('1 Cor 13,4-7')).toEqual([{ book: '1Cor', chapter: 13, verseStart: 4, verseEnd: 7 }]);
    expect(one('1co 13')).toEqual([{ book: '1Cor', chapter: 13 }]);
    expect(one('1co13,4')).toEqual([{ book: '1Cor', chapter: 13, verseStart: 4 }]);
    expect(one('I Cor 13')).toEqual([{ book: '1Cor', chapter: 13 }]);
    expect(one('2 Reyes 5,1')).toEqual([{ book: '2Kgs', chapter: 5, verseStart: 1 }]);
    expect(one('Is 5')).toEqual([{ book: 'Isa', chapter: 5 }]);
  });
  it('salmos y capítulos enteros', () => {
    expect(one('Sal 23')).toEqual([{ book: 'Ps', chapter: 23 }]);
    expect(one('salmo 23')).toEqual([{ book: 'Ps', chapter: 23 }]);
    expect(one('Psalm 23')).toEqual([{ book: 'Ps', chapter: 23 }]);
    expect(one('Mt 5-7')).toEqual([{ book: 'Matt', chapter: 5, chapterEnd: 7 }]);
  });
  it('rangos entre capítulos', () => {
    expect(one('Gn 1,1-2,3')).toEqual([{ book: 'Gen', chapter: 1, verseStart: 1, chapterEnd: 2, verseEnd: 3 }]);
  });
  it('varias referencias con «;» y continuaciones', () => {
    expect(one('Rom 8,28; Jn 3,16')).toEqual([
      { book: 'Rom', chapter: 8, verseStart: 28 },
      { book: 'John', chapter: 3, verseStart: 16 },
    ]);
    expect(one('Jn 3,16; 4,1')).toEqual([
      { book: 'John', chapter: 3, verseStart: 16 },
      { book: 'John', chapter: 4, verseStart: 1 },
    ]);
    expect(one('Jn 3,16; 18')).toEqual([
      { book: 'John', chapter: 3, verseStart: 16 },
      { book: 'John', chapter: 3, verseStart: 18 },
    ]);
    expect(one('Rom 8,28, Jn 3,16')).toHaveLength(2);
  });
  it('listas de versículos', () => {
    expect(one('Jn 3,16.18-20')).toEqual([
      { book: 'John', chapter: 3, verseStart: 16 },
      { book: 'John', chapter: 3, verseStart: 18, verseEnd: 20 },
    ]);
  });
  it('rechaza texto normal y referencias inválidas', () => {
    expect(tryParseReferences('amor y paz')).toBeNull();
    expect(tryParseReferences('Rom 8,28; hola')).toBeNull();
    expect(tryParseReferences('Jn 3,16-')).toBeNull();
    expect(tryParseReferences('Jn 99')).toBeNull();
    expect(tryParseReferences('')).toBeNull();
  });
});

describe('citas flexibles (prefijos, relleno, faltas)', () => {
  const ref = (s: string) => tryParseReferences(s);
  const TABLE: [string, string, number, number?][] = [
    ['jua 3', 'John', 3],
    ['jua 3,16', 'John', 3, 16],
    ['gene 1', 'Gen', 1],
    ['ecle 3', 'Eccl', 3],
    ['evangelio de juan 3', 'John', 3],
    ['Evangelio según san Mateo 5,3', 'Matt', 5, 3],
    ['san juan 3', 'John', 3],
    ['santo evangelio de san lucas 2', 'Luke', 2],
    ['primera de juan 4', '1John', 4],
    ['primera carta de san juan 4,8', '1John', 4, 8],
    ['1 carta de juan 4', '1John', 4],
    ['1ª de juan 4', '1John', 4],
    ['1.ª Juan 4', '1John', 4],
    ['1a juan 4', '1John', 4],
    ['segunda de pedro 1', '2Pet', 1],
    ['tercera de juan 4', '3John', 1, 4],
    ['carta a los romanos 8,28', 'Rom', 8, 28],
    ['carta de san pablo a los gálatas 5', 'Gal', 5],
    ['libro del génesis 1', 'Gen', 1],
    ['libro de los salmos 23', 'Ps', 23],
    ['profeta isaías 53', 'Isa', 53],
    ['genisis 1', 'Gen', 1],
    ['exodp 3', 'Exod', 3],
    ['apocalipsys 21', 'Rev', 21],
    ['cantar de los cantares 2', 'Song', 2],
    ['hechos de los apostoles 2', 'Acts', 2],
    ['jn 3,16', 'John', 3, 16],
    ['ju 3', 'John', 3],
    ['jo 1', 'John', 1],
    ['ma 5', 'Matt', 5],
  ];
  it.each(TABLE)('«%s»', (q, book, chapter, verse) => {
    const r = ref(q);
    expect(r?.[0]?.book).toBe(book);
    expect(r?.[0]?.chapter).toBe(chapter);
    expect(r?.[0]?.verseStart).toBe(verse);
  });
  it('libro solo no es una cita', () => {
    for (const q of ['juan', 'genesis', 'romanos', 'evangelio de juan', 'amor', 'paz', 'dios 3', 'el 3']) expect(ref(q)).toBeNull();
  });
  it('prefijo ambiguo: elige por prioridad y da alternativas', () => {
    const d = parseReferencesDetailed('ju 3');
    expect(d.guesses[0]?.chosen.osis).toBe('John');
    expect(d.guesses[0]?.alternatives.map((b) => b.osis)).toContain('Jude');
    expect(d.guesses[0]?.rest).toBe('3');
    expect(parseReferencesDetailed('Jn 3,16').guesses).toHaveLength(0);
    expect(parseReferencesDetailed('jua 3').guesses[0]?.alternatives).toEqual([]);
  });
  it('resolveBookLoose', () => {
    expect(resolveBookLoose('Juan')?.how).toBe('exact');
    expect(resolveBookLoose('jua')?.how).toBe('prefix');
    expect(resolveBookLoose('genisis')?.how).toBe('fuzzy');
    expect(resolveBookLoose('xyzw')).toBeNull();
    expect(resolveBookLoose('san')).toBeNull();
    expect(resolveBook('jua')).toBeUndefined();
  });
  it('detectBook', () => {
    expect(detectBook('juan')?.book.osis).toBe('John');
    expect(detectBook('Romanos')?.book.osis).toBe('Rom');
    expect(detectBook('evangelio de san juan')?.book.osis).toBe('John');
    expect(detectBook('1 juan')?.book.osis).toBe('1John');
    expect(detectBook('primera de juan')?.book.osis).toBe('1John');
    expect(detectBook('salmo')?.book.osis).toBe('Ps');
    expect(detectBook('carta a los romanos')?.book.osis).toBe('Rom');
    // Sin capítulo, nada de prefijos ni faltas: palabras corrientes, nombres y santos no son libros
    for (const q of ['jua', 'genisis', 'amo', 'mi', 'ha', 'michael', 'actus', 'cantico', 'san judas', 'juan pablo', 'san pablo', 'santo tomas']) expect(detectBook(q), q).toBeNull();
    // Con capítulo, en cambio, sí son citas
    expect(parseReferences('jua 3')[0]!.book).toBe('John');
    expect(parseReferences('genisis 1')[0]!.book).toBe('Gen');
    expect(tryParseReferences('juan pablo 2')).toBeNull();
    expect(parseReferences('carta de san pablo a los romanos 8')[0]!.book).toBe('Rom');
    expect(detectBook('juan 3')).toBeNull();
    expect(detectBook('ju')).toBeNull();
    expect(detectBook('amor')).toBeNull();
    expect(detectBook('')).toBeNull();
  });
});
