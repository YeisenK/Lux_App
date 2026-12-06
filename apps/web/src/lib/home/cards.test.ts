import { describe, expect, it } from 'vitest';
import { DEFAULT_HOME_LAYOUT, hiddenCards, moveCard, resolveHomeLayout } from './cards';

describe('tarjetas de Inicio', () => {
  it('null da la disposición por defecto', () => {
    expect(resolveHomeLayout(null)).toEqual(DEFAULT_HOME_LAYOUT);
    expect(DEFAULT_HOME_LAYOUT[0]).toBe('hoy');
  });
  it('descarta ids desconocidos y repetidos; lista vacía es válida', () => {
    expect(resolveHomeLayout(['misa', 'xx', 'misa', 'hoy'])).toEqual(['misa', 'hoy']);
    expect(resolveHomeLayout([])).toEqual([]);
  });
  it('ocultas = las que no están', () => {
    expect(hiddenCards(['hoy']).some((c) => c.id === 'hoy')).toBe(false);
    expect(hiddenCards(['hoy']).length).toBeGreaterThan(10);
  });
  it('mueve tarjetas', () => {
    expect(moveCard(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveCard(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moveCard(['a', 'b'], 0, 5)).toEqual(['a', 'b']);
  });
});
