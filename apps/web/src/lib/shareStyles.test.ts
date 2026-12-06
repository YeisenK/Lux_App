import { describe, expect, it } from 'vitest';
import { coverRect, creditLine, DEFAULT_IMAGE_STATE, firstVerseNumber, layoutMetrics, liturgicalRuleColor, parseFocus, persistedImageState, restoreImageState, stripQuotes, STYLES, styleAllowsArt, styleNeedsArt, wantsArt } from './shareStyles';
import { fitText, wrapLines } from './shareImage';

describe('estilos', () => {
  it('hay seis y se reparten el uso del cuadro', () => {
    expect(STYLES.map((s) => s.id)).toEqual(['misal', 'estampa', 'monastico', 'retablo', 'velado', 'nocturno']);
    expect(['estampa', 'retablo', 'velado'].every((s) => styleNeedsArt(s as never))).toBe(true);
    expect(['misal', 'monastico', 'nocturno'].every((s) => styleAllowsArt(s as never))).toBe(true);
  });
  it('wantsArt: obligatorio u opcional según el interruptor', () => {
    expect(wantsArt({ style: 'velado', useArt: false })).toBe(true);
    expect(wantsArt({ style: 'misal', useArt: false })).toBe(false);
    expect(wantsArt({ style: 'misal', useArt: true })).toBe(true);
  });
  it('recuerda el último estilo y formato', () => {
    const s = { ...DEFAULT_IMAGE_STATE, style: 'retablo' as const, format: 'portrait' as const, artOffset: 4, artSrc: 'x' };
    const back = restoreImageState(JSON.parse(JSON.stringify(persistedImageState(s))));
    expect(back).toMatchObject({ style: 'retablo', format: 'portrait', artOffset: 0, artSrc: null });
  });
  it('migra los ajustes antiguos y tolera basura', () => {
    expect(restoreImageState({ format: 'square', theme: 'dark' })).toMatchObject({ style: 'monastico', dark: true, format: 'square' });
    expect(restoreImageState({ theme: 'art' }).style).toBe('velado');
    expect(restoreImageState({ style: 'zzz', format: 'zzz' })).toEqual(DEFAULT_IMAGE_STATE);
    expect(restoreImageState(null)).toEqual(DEFAULT_IMAGE_STATE);
  });
});

describe('maquetación por formato', () => {
  it('el medallón y el cuadro del retablo se adaptan y caben', () => {
    for (const f of ['square', 'portrait', 'story'] as const) {
      const m = layoutMetrics(f);
      expect(m.retabloArt).toBeLessThan({ square: 1080, portrait: 1350, story: 1920 }[f] * 0.6);
      expect(m.medallion.h).toBeGreaterThan(m.medallion.w);
    }
    expect(layoutMetrics('story').retabloArt / 1920).toBeCloseTo(0.47, 1);
    expect(layoutMetrics('story').medallion).toEqual({ w: 396, h: 510 });
    expect(layoutMetrics('square').v).toBeLessThan(layoutMetrics('portrait').v);
  });
  it('el texto con capitular sangra las dos primeras líneas', () => {
    const m = (s: string) => s.length;
    expect(wrapLines('aaaa bbbb cccc dddd', (i) => (i < 2 ? 5 : 20), m)).toEqual(['aaaa', 'bbbb', 'cccc dddd']);
    const r = fitText('uno dos tres cuatro cinco seis', { w: 400, h: 400 }, (sz) => (s) => s.length * sz * 0.5, { max: 40, min: 20, indent: { lines: 2, width: () => 100 } });
    expect(r.lines.length).toBeGreaterThan(1);
  });
});

describe('utilidades', () => {
  it('color litúrgico con respaldo', () => {
    expect(liturgicalRuleColor('green')).toBe('#3f7d4e');
    expect(liturgicalRuleColor(null)).toBe('#7b5ea7');
  });
  it('comillas, número de versículo y crédito', () => {
    expect(stripQuotes('«Hola mundo»')).toBe('Hola mundo');
    expect(firstVerseNumber('«¹⁶ Porque')).toBe(16);
    expect(firstVerseNumber('Porque')).toBeNull();
    expect(creditLine({ title: 'La Anunciación', artist: 'Murillo', year: 'h. 1660' })).toBe('La Anunciación, Murillo, h. 1660');
    expect(creditLine({ title: 'Relieve', artist: 'AndyScott', license: 'CC BY-SA 4.0' })).toBe('Relieve, AndyScott, CC BY-SA 4.0');
    expect(creditLine({ title: 'A', artist: 'B', license: 'Public domain' })).toBe('A, B');
  });
  it('foco y recorte cover', () => {
    expect(parseFocus('50% 30%')).toEqual({ x: 0.5, y: 0.3 });
    expect(parseFocus()).toEqual({ x: 0.5, y: 0.5 });
    const r = coverRect(1000, 2000, 100, 100, { x: 0.5, y: 0 });
    expect(r).toMatchObject({ sx: 0, sy: 0, sw: 1000, sh: 1000 });
  });
});

import { imageFooterText } from './shareImage';
describe('pie de la imagen', () => {
  const notices = ['Traducción borrador, sin aprobación eclesiástica.', 'Texto: Biblia X, CC BY-SA 4.0.'];
  it('con cuadro: crédito · versión, sin «borrador» y conservando la licencia', () => {
    expect(imageFooterText({ credit: 'La Anunciación, Murillo', versionLabel: 'BLL', notices: notices.slice(0, 1), prefix: 'Fondo: ' })).toBe('Fondo: La Anunciación, Murillo · BLL');
    expect(imageFooterText({ versionLabel: 'BLL', notices })).toBe('BLL · Texto: Biblia X, CC BY-SA 4.0.');
  });
  it('sin cuadro o con foto propia: solo la sigla', () => {
    expect(imageFooterText({ versionLabel: 'BLL', notices: notices.slice(0, 1) })).toBe('BLL');
  });
});
