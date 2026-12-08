import { describe, expect, it } from 'vitest';
import { artFraming, artObjectPosition } from './artFocus';
import { ART_CREDITS } from './art';

describe('artObjectPosition', () => {
  // Cuadro 4:5 (720×900) con la cara arriba (y = 0,17), en una tarjeta 5:2 de 720×288.
  const art = { focus: '50% 40%', poi: [0.47, 0.17] as [number, number], ratio: 0.8 };

  it('coloca la cara al 40 % de la altura en formatos apaisados', () => {
    const { y } = artObjectPosition(art, 720, 900, 720, 288);
    const top = y * (900 - 288); // px ocultos por arriba
    expect(0.17 * 900 - top).toBeCloseTo(0.4 * 288, 0);
  });

  it('la cara queda dentro en 16:9, 2:1 y 5:2', () => {
    for (const h of [405, 360, 288]) {
      const { y } = artObjectPosition(art, 720, 900, 720, h);
      const faceY = 0.17 * 900 - y * (900 - h);
      expect(faceY).toBeGreaterThan(0);
      expect(faceY).toBeLessThan(h * 0.6);
    }
  });

  it('no se sale del cuadro (fracción entre 0 y 1)', () => {
    expect(artObjectPosition({ ...art, poi: [0.5, 0.01] }, 720, 900, 720, 288).y).toBe(0);
    expect(artObjectPosition({ ...art, poi: [0.5, 0.99] }, 720, 900, 720, 288).y).toBe(1);
  });

  it('sin punto de interés usa el focus de siempre', () => {
    expect(artObjectPosition({ focus: '30% 60%' }, 720, 900, 720, 288)).toEqual({ x: 0.3, y: 0.6 });
  });

  it('sin sobrante en un eje conserva el focus en ese eje', () => {
    expect(artObjectPosition(art, 720, 900, 720, 288).x).toBe(0.5);
  });
});

describe('artFraming', () => {
  it('con poi y ratio usa la clase de encuadre y variables CSS', () => {
    const f = artFraming({ focus: '50% 40%', poi: [0.5, 0.2], ratio: 0.8 });
    expect(f.className).toBe('art-poi');
    expect(f.style).toMatchObject({ '--art-px': 0.5, '--art-py': 0.2, '--art-r': 0.8, '--art-op': '50% 40%' });
  });

  it('sin poi, object-position en línea', () => {
    expect(artFraming({ focus: '50% 30%' })).toEqual({ className: '', style: { objectPosition: '50% 30%' } });
  });
});

describe('datos de encuadre del catálogo', () => {
  it('todas las obras traen proporción; el punto de interés, si lo hay, está dentro', () => {
    for (const a of ART_CREDITS) {
      expect(a.ratio, a.src).toBeGreaterThan(0.5);
      expect(a.ratio, a.src).toBeLessThan(2.5);
      if (a.poi) for (const v of a.poi) expect(v >= 0 && v <= 1, a.src).toBe(true);
    }
  });
});
