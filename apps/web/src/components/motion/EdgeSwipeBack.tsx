'use client';
/**
 * Gesto atrás en la web: deslizar desde el borde izquierdo (primeros 20 px) vuelve a la pantalla anterior, y la
 * pantalla sigue al dedo. Solo fuera de Capacitor (en Android ya existe el gesto del sistema). Sin render: escucha
 * eventos táctiles del documento y mueve `<main>` con transform en línea. Ver docs/DISENO.md.
 */
import { useEffect, useLayoutEffect, type RefObject } from 'react';
import { markSwipeBack } from '@/lib/motion/useRouteTransition';
import { routeDepth } from '@/lib/motion/routes';
import { stripBase } from '@/lib/base';
import { dur, EASE_OUT, inNative, reducedMotion } from '@/lib/motion/tokens';

const EDGE = 20;

export function EdgeSwipeBack({ mainRef, path }: { mainRef: RefObject<HTMLElement | null>; path: string }) {
  // Tras la navegación, la pantalla nueva ya no lleva el desplazamiento del gesto.
  useLayoutEffect(() => {
    const el = mainRef.current;
    if (el) { el.getAnimations?.().forEach((a) => a.cancel()); el.style.transform = ''; el.style.opacity = ''; }
  }, [path, mainRef]);

  useEffect(() => {
    if (inNative() || reducedMotion()) return;
    const main = mainRef.current;
    if (!main) return;
    let active = false, dragging = false, sx = 0, sy = 0, dx = 0, w = 1, v = 0, lt = 0, lx = 0;
    const canGoBack = () => routeDepth(stripBase(location.pathname)) > 0 && history.length > 1 && document.body.style.overflow !== 'hidden';

    const reset = (animate: boolean) => {
      if (!animate) { main.style.transform = ''; main.style.opacity = ''; return; }
      const a = main.animate([{ transform: `translateX(${dx}px)`, opacity: 1 - (dx / w) * 0.4 }, { transform: 'none', opacity: 1 }], { duration: dur('base', 260), easing: EASE_OUT });
      main.style.transform = ''; main.style.opacity = '';
      a.onfinish = () => a.cancel();
    };
    const ts = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t || e.touches.length !== 1 || t.clientX > EDGE || !canGoBack()) return;
      active = true; dragging = false; sx = t.clientX; sy = t.clientY; dx = 0; w = window.innerWidth; v = 0; lt = performance.now(); lx = t.clientX;
    };
    const tm = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!active || !t) return;
      const mx = t.clientX - sx, my = t.clientY - sy;
      if (!dragging) {
        if (Math.abs(my) > Math.abs(mx) && Math.abs(my) > 8) { active = false; return; }
        if (mx < 8) return;
        dragging = true;
      }
      if (e.cancelable) e.preventDefault();
      dx = Math.max(0, mx);
      main.style.transform = `translateX(${dx}px)`;
      main.style.opacity = String(1 - (dx / w) * 0.4);
      const now = performance.now();
      if (now > lt) v = (t.clientX - lx) / (now - lt);
      lt = now; lx = t.clientX;
    };
    const te = () => {
      if (!active) return;
      active = false;
      if (!dragging) return;
      dragging = false;
      if (dx > w * 0.35 || v > 0.5) {
        const a = main.animate([{ transform: `translateX(${dx}px)`, opacity: 1 - (dx / w) * 0.4 }, { transform: `translateX(${w}px)`, opacity: 0.6 }], { duration: dur('fast', 180), easing: EASE_OUT, fill: 'forwards' });
        a.onfinish = () => {
          markSwipeBack();
          history.back();
          // Si no hubo navegación (no había pantalla anterior en la app), se devuelve la pantalla a su sitio.
          setTimeout(() => { a.cancel(); main.style.transform = ''; main.style.opacity = ''; }, 900);
        };
      } else reset(true);
    };
    document.addEventListener('touchstart', ts, { passive: true });
    document.addEventListener('touchmove', tm, { passive: false });
    document.addEventListener('touchend', te);
    document.addEventListener('touchcancel', te);
    return () => {
      document.removeEventListener('touchstart', ts);
      document.removeEventListener('touchmove', tm);
      document.removeEventListener('touchend', te);
      document.removeEventListener('touchcancel', te);
    };
  }, [mainRef]);

  return null;
}
