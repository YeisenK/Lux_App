import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { countAt, easeOutCubic, useCountUp } from './useCountUp';

afterEach(() => vi.unstubAllGlobals());

describe('countAt', () => {
  it('empieza en 0, acaba en el objetivo y es monótono', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(countAt(40, 0, 700)).toBe(0);
    expect(countAt(40, 700, 700)).toBe(40);
    expect(countAt(40, 5000, 700)).toBe(40);
    expect(countAt(40, 200, 700)).toBeLessThanOrEqual(countAt(40, 400, 700));
  });
  it('duración 0 devuelve el objetivo', () => expect(countAt(9, 0, 0)).toBe(9));
});

describe('useCountUp', () => {
  it('con movimiento reducido da el valor final de inmediato', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { result } = renderHook(() => useCountUp(25));
    expect(result.current).toBe(25);
  });
  it('sin movimiento reducido llega al objetivo', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    let t = 0;
    vi.stubGlobal('requestAnimationFrame', (cb: (n: number) => void) => setTimeout(() => cb((t += 400)), 0) as unknown as number);
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
    const { result } = renderHook(() => useCountUp(12, 700));
    expect(result.current).toBe(0);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(result.current).toBe(12);
  });
});
