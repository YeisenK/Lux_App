import { describe, expect, it } from 'vitest';
import { buildQuote, cleanVerseText, DEFAULT_QUOTE_OPTIONS, noticesFor, quoteBody, quoteReference, type QuoteVerse } from './shareQuote';

const v = (verse: number, text: string, chapter = 3, book = 'John'): QuoteVerse => ({ book, chapter, verse, text });

describe('cleanVerseText', () => {
  it('quita marcas y dobles espacios', () => {
    expect(cleanVerseText('  Dios   amó * al mundo , ¶ ')).toBe('Dios amó al mundo,');
  });
});

describe('quoteReference', () => {
  it('rango, salteado y varios capítulos', () => {
    expect(quoteReference([v(16, 'a'), v(17, 'b'), v(18, 'c')], false)).toBe('Jn 3,16-18');
    expect(quoteReference([v(18, 'c'), v(16, 'a')], false)).toBe('Jn 3,16.18');
    expect(quoteReference([v(16, 'a'), v(17, 'b'), v(18, 'c')], true)).toBe('Juan 3,16-18');
    expect(quoteReference([v(16, 'a'), v(1, 'z', 4)], false)).toBe('Jn 3,16; 4,1');
    expect(quoteReference([v(1, 'a', 1, 'Gen'), v(2, 'b', 1, 'Exod')], false)).toBe('Gn 1,1; Ex 1,2');
  });
});

describe('quoteBody', () => {
  it('une con espacio, numera y marca saltos', () => {
    expect(quoteBody([v(16, 'A'), v(17, 'B')], false)).toBe('A B');
    expect(quoteBody([v(16, 'A'), v(17, 'B')], true)).toBe('¹⁶ A ¹⁷ B');
    expect(quoteBody([v(18, 'C'), v(16, 'A')], false)).toBe('A […] C');
  });
});

describe('noticesFor / buildQuote', () => {
  it('borrador y CC BY-SA', () => {
    expect(noticesFor({ code: 'BLL', translationStatus: 'draft', ecclesiasticalApproval: false, source: { name: 'eBible.org', license: 'Public Domain' } })).toEqual(['Traducción borrador, sin aprobación eclesiástica.']);
    expect(noticesFor({ code: 'TA', source: { name: 'es.wikisource.org', license: 'Public Domain; transcripción bajo CC BY-SA 4.0' } })).toEqual(['Texto: es.wikisource.org, CC BY-SA 4.0.']);
    expect(noticesFor({ code: 'VULG', source: { name: 'eBible', license: 'Public Domain' } })).toEqual([]);
  });
  it('arma el texto completo', () => {
    const q = buildQuote([v(16, 'Porque  Dios amó.'), v(17, 'Pues no.')], { code: 'BLL', translationStatus: 'draft' }, DEFAULT_QUOTE_OPTIONS);
    expect(q.text).toBe('«Porque Dios amó. Pues no.»\n— Jn 3,16-17 (BLL)\nTraducción borrador, sin aprobación eclesiástica.');
    const q2 = buildQuote([v(16, 'X')], { code: 'DRA' }, { numbers: false, quotes: 'curly', longRef: true, includeVersion: false });
    expect(q2.text).toBe('“X”\n— Juan 3,16');
  });
});
