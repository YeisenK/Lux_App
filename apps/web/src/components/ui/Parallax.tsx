'use client';
/**
 * Parallax suave para las imágenes de las cabeceras de arte (`ArtHeader`): la imagen se desplaza a ~0,4× del scroll
 * (queda «atrás» del texto) y, si se estira la página por arriba, escala un poco. Solo `transform`.
 * - Navegadores con `animation-timeline: scroll()`: lo hace el compositor con CSS (`.art-parallax`), sin JS.
 * - Resto: un único listener de scroll pasivo con `requestAnimationFrame`.
 * - Con `prefers-reduced-motion` no se mueve nada.
 * La capa se extiende `RANGE` px por encima de la cabecera para que al bajar no asome un hueco arriba (`--art-top`: el
 * encuadre por punto de interés, lib/artFocus.ts, coloca la cara respecto a la parte visible).
 */
import { useEffect, useRef, type ReactNode } from 'react';

const FACTOR = 0.4;
const RANGE = 140;

export function ParallaxLayer({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (typeof CSS !== 'undefined' && CSS.supports?.('animation-timeline: scroll()')) return; // lo hace el CSS
    let raf = 0;
    const apply = () => {
      raf = 0;
      const y = window.scrollY;
      if (y >= 0) el.style.transform = `translate3d(0, ${Math.min(RANGE, y * FACTOR).toFixed(1)}px, 0)`;
      else el.style.transform = `translate3d(0, 0, 0) scale(${(1 + Math.min(0.25, -y / 700)).toFixed(3)})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div ref={ref} className={`art-parallax absolute inset-x-0 bottom-0 ${className}`} style={{ top: -RANGE, ['--art-top' as string]: `${RANGE}px` }} aria-hidden>
      {children}
    </div>
  );
}
