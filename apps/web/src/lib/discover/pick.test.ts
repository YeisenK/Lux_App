import { describe, expect, it } from 'vitest';
import { dayNumber, pickIndex, pickMany, pickOne } from './pick';

describe('selección por fecha de Descubrir', () => {
  it('es estable el mismo día y cambia al día siguiente', () => {
    const list = Array.from({ length: 20 }, (_, i) => i);
    expect(pickOne(list, '2026-12-06', 'a')).toBe(pickOne(list, '2026-12-06', 'a'));
    expect(pickOne(list, '2026-12-07', 'a')).not.toBe(pickOne(list, '2026-12-06', 'a'));
  });
  it('la sal reparte distinto cada sección', () => {
    expect(pickIndex('2026-12-06', 1000, 'padres')).not.toBe(pickIndex('2026-12-06', 1000, 'santuarios'));
  });
  it('lista vacía o fecha inválida no rompen', () => {
    expect(pickOne([], '2026-12-06')).toBeUndefined();
    expect(pickMany([], '2026-12-06', 3)).toEqual([]);
    expect(dayNumber('x')).toBe(0);
  });
  it('pickMany no repite y se limita al tamaño de la lista', () => {
    expect(new Set(pickMany([1, 2, 3, 4, 5], '2026-12-06', 3)).size).toBe(3);
    expect(pickMany([1, 2], '2026-12-06', 5)).toHaveLength(2);
  });
});
