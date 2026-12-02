import { describe, expect, it } from 'vitest';
import type { DailyVerse } from '../daily/select';
import { WIDGET_MAX_CHARS, widgetPayload } from './widget';

const dv = (verses: [number, number, string][], book = 'Luke'): DailyVerse =>
  ({
    version: { code: 'SCIO' },
    ref: { book, chapter: verses[0]![0], verseStart: verses[0]![1] },
    verses: verses.map(([chapter, verse, text]) => ({ chapter, verse, text })),
    fallback: false,
  }) as unknown as DailyVerse;

describe('widgetPayload', () => {
  it('toma hasta 3 versículos y ajusta la referencia a lo mostrado', () => {
    const p = widgetPayload('2026-11-30', dv([[2, 16, 'Uno.'], [2, 17, 'Dos.'], [2, 18, 'Tres.'], [2, 19, 'Cuatro.']]))!;
    expect(p.text).toBe('Uno. Dos. Tres.');
    expect(p.ref).toBe('Lucas 2,16-18');
    expect(p.version).toBe('SCIO');
    expect(p.date).toBe('2026-11-30');
  });

  it('corta un versículo largo en una palabra y cierra comillas abiertas', () => {
    const long = `“${'palabra '.repeat(60)}fin.`;
    const p = widgetPayload('2026-11-30', dv([[3, 1, long]]))!;
    expect(p.text.length).toBeLessThanOrEqual(WIDGET_MAX_CHARS + 2);
    expect(p.text.endsWith('…”')).toBe(true);
    expect(p.ref).toBe('Lucas 3,1');
  });

  it('quita la comilla de cierre de un diálogo que empezó antes', () => {
    const p = widgetPayload('2026-11-30', dv([[1, 45, '¡Bienaventurada la que ha creído!”']]))!;
    expect(p.text).toBe('¡Bienaventurada la que ha creído!');
  });

  it('referencia que cruza capítulo', () => {
    const p = widgetPayload('2026-11-30', dv([[1, 80, 'A.'], [2, 1, 'B.']]))!;
    expect(p.ref).toBe('Lucas 1,80-2,1');
  });
});
