'use client';
/**
 * Modo oración (Fase 4 del plan 0.9): cuando el usuario se pone a leer, la barra inferior se desliza fuera de la
 * vista y la barra superior se atenúa, y queda solo el texto. Se comunica con `AppShell` y `PageHeader` mediante
 * el atributo `data-focus-mode` de `<html>` (las reglas están en `globals.css`; con «reducir movimiento» no se oculta nada).
 *
 * Entra al bajar con el dedo: el texto de la oración llega a la mitad de la pantalla o se acumulan unos 160 px de
 * scroll hacia abajo. Sale al subir (24 px), al tocar fuera del texto, al enfocar un campo o al llegar al final.
 */
import { useEffect } from 'react';

export const FOCUS_ATTR = 'data-focus-mode';
/** Scroll hacia abajo acumulado que activa el modo, en px. */
export const FOCUS_DOWN = 160;
/** Scroll hacia arriba acumulado que lo desactiva, en px. */
export const FOCUS_UP = 24;
/** Distancia al final de la página que cuenta como «llegar al final», en px. */
export const FOCUS_END = 80;
/** Por encima de esta posición no se activa (se está en la cabecera). */
const MIN_Y = 120;

/** Lo que cuenta como texto: tocarlo no saca del modo. */
const KEEP = '.prayer-text, [data-focus-keep]';

export function useReadingFocus(enabled = true): void {
  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    let on = false;
    let down = 0;
    let up = 0;
    let last = window.scrollY;
    // Tras salir hace falta bajar otra vez: que el texto siga a media pantalla no lo reactiva.
    let needMore = false;
    let raf = 0;
    const set = (v: boolean) => {
      if (on === v) return;
      on = v;
      if (v) root.setAttribute(FOCUS_ATTR, '');
      else root.removeAttribute(FOCUS_ATTR);
    };
    const leave = () => {
      if (!on) return;
      set(false);
      needMore = true;
      down = 0;
    };
    const tick = () => {
      raf = 0;
      const y = window.scrollY;
      const d = y - last;
      last = y;
      if (d > 0) { down += d; up = 0; } else if (d < 0) { up -= d; down = 0; }
      const atEnd = window.innerHeight + y >= document.documentElement.scrollHeight - FOCUS_END;
      if (on) {
        if (up >= FOCUS_UP || atEnd || y < MIN_Y) { set(false); down = 0; up = 0; needMore = true; }
        return;
      }
      if (y < MIN_Y) { needMore = false; return; }
      if (atEnd || d <= 0) return;
      const t = document.querySelector('.prayer-text')?.getBoundingClientRect();
      const textInView = !needMore && !!t && t.top < window.innerHeight * 0.5 && t.bottom > window.innerHeight * 0.2;
      if (down >= FOCUS_DOWN || textInView) set(true);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const onClick = (e: MouseEvent) => {
      if (on && e.target instanceof Element && !e.target.closest(KEEP)) leave();
    };
    const onFocusIn = (e: FocusEvent) => {
      if (on && e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) leave();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('click', onClick);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('click', onClick);
      document.removeEventListener('focusin', onFocusIn);
      if (raf) cancelAnimationFrame(raf);
      root.removeAttribute(FOCUS_ATTR);
    };
  }, [enabled]);
}
