import { describe, expect, it } from 'vitest';
import { fitText, FORMATS, wrapLines } from './shareImage';
import { pickArt } from './shareArt';

// 10 px por carácter y tamaño: ancho = longitud * size * 0.5
const measureAt = (size: number) => (s: string) => s.length * size * 0.5;

describe('wrapLines', () => {
  it('parte por palabras', () => {
    expect(wrapLines('uno dos tres cuatro', 8, (s) => s.length)).toEqual(['uno dos', 'tres', 'cuatro']);
  });
});

describe('fitText', () => {
  it('usa el mayor tamaño que cabe', () => {
    const r = fitText('uno dos tres', { w: 1000, h: 200 }, measureAt, { max: 60, min: 20, lineHeight: 1.5 });
    expect(r.overflow).toBe(false);
    expect(r.size).toBe(60);
    expect(r.lines).toEqual(['uno dos tres']);
  });
  it('reduce hasta caber', () => {
    const text = Array(30).fill('palabra').join(' ');
    const r = fitText(text, { w: 600, h: 600 }, measureAt, { max: 60, min: 20 });
    expect(r.overflow).toBe(false);
    expect(r.size).toBeLessThan(60);
    expect(r.lines.length * r.lineHeight).toBeLessThanOrEqual(600);
  });
  it('recorta con «…» y avisa si no cabe', () => {
    const text = Array(500).fill('palabra').join(' ');
    const r = fitText(text, { w: 600, h: 300 }, measureAt, { max: 60, min: 20 });
    expect(r.overflow).toBe(true);
    expect(r.size).toBe(20);
    expect(r.lines[r.lines.length - 1]!.endsWith('…')).toBe(true);
    expect(r.lines.length * r.lineHeight).toBeLessThanOrEqual(300);
  });
});

describe('formatos y cuadro', () => {
  it('dimensiones', () => {
    expect(FORMATS.square).toMatchObject({ w: 1080, h: 1080 });
    expect(FORMATS.portrait).toMatchObject({ w: 1080, h: 1350 });
    expect(FORMATS.story).toMatchObject({ w: 1080, h: 1920 });
  });
  it('cuadro estable por libro y rota con el desplazamiento', () => {
    const a = pickArt('John');
    expect(pickArt('John')).toBe(a);
    expect(a).not.toBeNull();
    expect(pickArt('John', 1)).not.toBe(a);
  });
});
