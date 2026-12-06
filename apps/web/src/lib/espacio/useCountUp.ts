'use client';
import { useEffect, useState } from 'react';

export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/** Valor entero del contador tras `elapsed` ms de `duration`. */
export const countAt = (target: number, elapsed: number, duration: number): number => (duration <= 0 ? target : Math.round(target * easeOutCubic(elapsed / duration)));

const prefersReduced = (): boolean => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Cuenta de 0 a `target` en poco tiempo al montar. Con movimiento reducido devuelve el valor final. */
export function useCountUp(target: number, duration = 700): number {
  const [value, setValue] = useState(() => (prefersReduced() ? target : 0));
  useEffect(() => {
    if (prefersReduced() || typeof requestAnimationFrame !== 'function') {
      setValue(target);
      return;
    }
    let raf = 0;
    let start: number | null = null;
    const step = (now: number) => {
      start ??= now;
      const t = now - start;
      if (t < duration) {
        setValue(countAt(target, t, duration));
        raf = requestAnimationFrame(step);
      } else setValue(target);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}
