'use client';
/**
 * Cifras que ruedan: cada dígito es una columna vertical (0 a 9) que se desplaza con `transform`.
 * - Solo anima al cambiar de valor o la primera vez que entra en pantalla (IntersectionObserver); no al re-renderizar.
 * - Cifras tabulares; el texto accesible es el número completo (las columnas son `aria-hidden`).
 * - Con `prefers-reduced-motion` la regla global anula la transición: se ve el valor final.
 */
import { useEffect, useRef, useState } from 'react';

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Texto del número con el formato español (separador de miles desde 10 000). */
export function formatRolling(value: number, locale = 'es'): string {
  return Math.round(value).toLocaleString(locale);
}

export function RollingNumber({ value, locale = 'es', className = '', stagger = 45 }: { value: number; locale?: string; className?: string; stagger?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  // Hasta que entra en pantalla las columnas están en 0; después ruedan al valor real.
  const [armed, setArmed] = useState(false);
  // Con «reducir movimiento» no hay columnas: se muestra el valor como texto.
  const [plain, setPlain] = useState(false);
  useEffect(() => {
    setPlain(typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setArmed(true);
      return;
    }
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        setArmed(true);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const text = formatRolling(value, locale);
  if (plain) return <span ref={ref} className={`tabular-nums ${className}`} data-testid="rolling-number" data-value={value}>{text}</span>;
  const chars = [...text];
  let fromRight = 0;
  const cols = chars
    .map((ch, i) => ({ ch, i, k: chars.length - 1 - i }))
    .map(({ ch, k }) => {
      if (!/\d/.test(ch)) return <span key={`s${k}`} aria-hidden="true">{ch}</span>;
      const d = armed ? Number(ch) : 0;
      const delay = fromRight++ * stagger;
      return (
        <span key={`d${k}`} className="roll-col" aria-hidden="true">
          <span className="roll-ghost">0</span>
          <span className="roll-strip" style={{ ['--d' as string]: d, ['--roll-delay' as string]: `${delay}ms` }}>
            {DIGITS.map((n) => (
              <span key={n}>{n}</span>
            ))}
          </span>
        </span>
      );
    });

  return (
    <span ref={ref} className={`tabular-nums ${className}`} data-testid="rolling-number" data-value={value}>
      <span className="sr-only">{text}</span>
      {cols}
    </span>
  );
}
