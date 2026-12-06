import { describe, expect, it } from 'vitest';
import { DEFAULT_HOME_LAYOUT, hiddenCards, layoutToSetting, moveCard, resolveHomeLayout, toggleSize } from './cards';

describe('tarjetas de Inicio', () => {
  it('null da la disposición por defecto', () => {
    expect(resolveHomeLayout(null)).toEqual(DEFAULT_HOME_LAYOUT);
    expect(DEFAULT_HOME_LAYOUT[0]).toEqual({ id: 'hoy', size: 'large' });
  });
  it('formato antiguo (ids): tamaño por defecto, sin desconocidos ni repetidos', () => {
    expect(resolveHomeLayout(['misa', 'xx', 'misa', 'hoy'])).toEqual([
      { id: 'misa', size: 'large' },
      { id: 'hoy', size: 'large' },
    ]);
    expect(resolveHomeLayout([])).toEqual([]);
  });
  it('formato nuevo con tamaños; mezcla con el antiguo', () => {
    expect(resolveHomeLayout([{ id: 'misa', size: 'small' }, 'diario', { id: 'diario', size: 'small' }])).toEqual([
      { id: 'misa', size: 'small' },
      { id: 'diario', size: 'large' },
    ]);
  });
  it('tamaños inválidos o no admitidos vuelven al defecto', () => {
    expect(resolveHomeLayout([{ id: 'hoy', size: 'small' }, { id: 'misa', size: 'enorme' }, { id: 'rosario' }])).toEqual([
      { id: 'hoy', size: 'large' },
      { id: 'misa', size: 'large' },
      { id: 'rosario', size: 'large' },
    ]);
  });
  it('alterna tamaño solo si la tarjeta lo admite', () => {
    const l = resolveHomeLayout(['hoy', 'misa']);
    expect(toggleSize(l, 'hoy')).toEqual(l);
    expect(toggleSize(l, 'misa')[1]).toEqual({ id: 'misa', size: 'small' });
  });
  it('guarda null si coincide con el defecto', () => {
    expect(layoutToSetting(DEFAULT_HOME_LAYOUT)).toBeNull();
    expect(layoutToSetting(toggleSize(DEFAULT_HOME_LAYOUT, 'santo'))).not.toBeNull();
  });
  it('ocultas = las que no están', () => {
    expect(hiddenCards([{ id: 'hoy', size: 'large' }]).some((c) => c.id === 'hoy')).toBe(false);
    expect(hiddenCards([{ id: 'hoy', size: 'large' }]).length).toBeGreaterThan(10);
  });
  it('mueve tarjetas', () => {
    expect(moveCard(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveCard(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moveCard(['a', 'b'], 0, 5)).toEqual(['a', 'b']);
  });
});
