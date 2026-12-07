'use client';
/**
 * Tabs: la única pieza de pestañas y selectores de la app (docs/DISENO.md, «Tabs»).
 *
 * - `segmented`: elegir un modo. Fondo hundido y una píldora que se desliza bajo la opción activa.
 * - `underline`: secciones o filtros de una pantalla. Una línea que se desliza bajo la opción activa.
 *
 * Si las opciones no caben, la fila se desplaza en horizontal con difuminado en los bordes y la opción activa se
 * lleva a la vista. El indicador solo usa `transform` (y `opacity` al aparecer), se mide con ResizeObserver y no se
 * anima en la primera pintura ni cuando cambia el tamaño de la fila.
 *
 * Accesibilidad: `semantics="tabs"` (por defecto, cambia el contenido) usa `role="tablist"`/`tab` + `aria-selected`
 * con flechas del teclado; `semantics="filter"` (filtra lo que ya se ve) usa `role="group"` + `aria-pressed`.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { hapticFor } from '@/lib/native/haptics';
import { ChevronLeft, ChevronRight } from '../Icons';

export type TabOption<T extends string> = {
  value: T;
  label: ReactNode;
  /** Nombre accesible si difiere del texto visible. */
  ariaLabel?: string;
};

export type TabsProps<T extends string> = {
  value: T;
  options: readonly TabOption<T>[];
  onChange: (v: T) => void;
  /** Nombre accesible del grupo (`aria-label`). */
  label: string;
  variant?: 'segmented' | 'underline';
  semantics?: 'tabs' | 'filter';
  /** Reparte el ancho a partes iguales (`segmented`) o ocupa toda la fila (`underline`). */
  fill?: boolean;
  /** Con desplazamiento, la fila llega al borde de la pantalla (compensa el relleno de `main`). */
  bleed?: boolean;
  className?: string;
};

const FADE = 44;
/** Margen lateral de la línea del subrayado respecto al botón (px). */
const LINE_INSET = 10;

export function Tabs<T extends string>({ value, options, onChange: onChangeProp, label, variant = 'segmented', semantics = 'tabs', fill = false, bleed = false, className = '' }: TabsProps<T>) {
  // Un tick al cambiar de opción (solo si de verdad cambia).
  const onChange = (v: T) => {
    if (v !== value) hapticFor('select');
    onChangeProp(v);
  };
  const scrollerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const indRef = useRef<HTMLSpanElement>(null);
  const btnRefs = useRef(new Map<string, HTMLButtonElement>());
  const painted = useRef(false);
  const [edge, setEdge] = useState({ l: false, r: false });
  const seg = variant === 'segmented';
  const isTabs = semantics === 'tabs';

  /** Coloca el indicador bajo la opción activa. `animate=false` salta sin transición (primera pintura, redimensionar). */
  const place = useCallback(
    (animate: boolean) => {
      const ind = indRef.current;
      const btn = btnRefs.current.get(value);
      if (!ind || !btn) return;
      const inset = seg ? 0 : LINE_INSET;
      const x = btn.offsetLeft + inset;
      const w = Math.max(1, btn.offsetWidth - inset * 2);
      if (!animate) ind.style.transition = 'none';
      // Píldora: ancho fijo del botón (no se anima). Línea: 1 px escalado en X.
      if (seg) {
        ind.style.width = `${w}px`;
        ind.style.transform = `translate3d(${x}px,0,0)`;
      } else {
        ind.style.transform = `translate3d(${x}px,0,0) scaleX(${w})`;
      }
      ind.style.opacity = '1';
      if (!animate) {
        void ind.offsetWidth;
        ind.style.transition = '';
      }
    },
    [value, seg],
  );

  const updateEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const l = el.scrollLeft > 2;
    const r = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setEdge((e) => (e.l === l && e.r === r ? e : { l, r }));
  }, []);

  // Al cambiar la opción: mover el indicador (con animación si ya hubo primera pintura) y traerla a la vista.
  useLayoutEffect(() => {
    place(painted.current);
    painted.current = true;
  }, [place, options]);

  useEffect(() => {
    const sc = scrollerRef.current;
    const btn = btnRefs.current.get(value);
    if (!sc || !btn || sc.scrollWidth <= sc.clientWidth + 1) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const target = btn.getBoundingClientRect().left - sc.getBoundingClientRect().left + sc.scrollLeft - (sc.clientWidth - btn.offsetWidth) / 2;
    sc.scrollTo({ left: Math.max(0, target), behavior: painted.current && !reduce ? 'smooth' : 'auto' });
  }, [value]);

  // Medir de nuevo si cambia el tamaño de la fila o de sus botones (fuentes, rotación, texto más largo).
  useEffect(() => {
    const track = trackRef.current;
    const sc = scrollerRef.current;
    if (!track || !sc || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      place(false);
      updateEdges();
    });
    ro.observe(track);
    ro.observe(sc);
    btnRefs.current.forEach((b) => ro.observe(b));
    updateEdges();
    return () => ro.disconnect();
  }, [place, updateEdges, options]);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!isTabs) return;
    const i = options.findIndex((o) => o.value === value);
    let n = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % options.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + options.length) % options.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = options.length - 1;
    if (n < 0) return;
    e.preventDefault();
    const o = options[n]!;
    onChange(o.value);
    btnRefs.current.get(o.value)?.focus();
  };

  /** Con ratón: desplaza la fila casi una pantalla hacia el lado que tiene más opciones. */
  const nudge = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const arrowCls = 'absolute top-1/2 z-20 hidden h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-raised text-muted shadow-card ring-1 ring-line hover:text-fg [@media(hover:hover)_and_(pointer:fine)]:grid';

  const mask = `linear-gradient(to right, ${edge.l ? 'transparent' : '#000'} 0, #000 ${FADE}px, #000 calc(100% - ${FADE}px), ${edge.r ? 'transparent' : '#000'} 100%)`;
  const scrollerCls = `overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${bleed ? '-mx-5 px-5 md:mx-0 md:px-0' : ''}`;
  const trackCls = seg
    ? `relative flex min-w-full gap-0.5 rounded-xl bg-sunken p-0.5 ${fill ? 'w-full' : 'w-max'}`
    : `relative flex min-w-full gap-1 border-b border-line ${fill ? 'w-full' : 'w-max'}`;

  return (
    <div className={`relative ${className}`}>
      <div ref={scrollerRef} onScroll={updateEdges} className={scrollerCls} style={edge.l || edge.r ? { WebkitMaskImage: mask, maskImage: mask } : undefined}>
        <div ref={trackRef} role={isTabs ? 'tablist' : 'group'} aria-label={label} className={trackCls}>
          <span
            ref={indRef}
            aria-hidden
            style={{ opacity: 0 }}
            className={`pointer-events-none absolute left-0 transition-transform duration-base ease-spring will-change-transform ${
              seg ? 'inset-y-0.5 rounded-[0.6rem] bg-raised shadow-card ring-1 ring-line' : 'bottom-[-1px] h-0.5 w-px origin-left rounded-full bg-lit-text'
            }`}
          />
          {options.map((o) => {
            const on = o.value === value;
            return (
              <button
                key={o.value}
                ref={(el) => {
                  if (el) btnRefs.current.set(o.value, el);
                  else btnRefs.current.delete(o.value);
                }}
                type="button"
                {...(isTabs ? { role: 'tab', 'aria-selected': on, tabIndex: on ? 0 : -1 } : { 'aria-pressed': on })}
                aria-label={o.ariaLabel}
                onClick={() => onChange(o.value)}
                onKeyDown={onKey}
                className={`tap relative z-10 min-h-[44px] shrink-0 whitespace-nowrap text-[14px] ${
                  seg ? `rounded-[0.6rem] px-3.5 ${fill ? 'flex-1' : ''}` : `px-3 ${fill ? 'flex-1' : ''}`
                } ${on ? 'font-semibold text-fg' : 'font-medium text-muted hover:text-fg'}`}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      </div>
      {/* Con ratón, flechas en los extremos que tienen más opciones (el difuminado ya avisa en táctil). */}
      {edge.l && (
        <button type="button" tabIndex={-1} aria-hidden onClick={() => nudge(-1)} className={`${arrowCls} left-1`}>
          <ChevronLeft />
        </button>
      )}
      {edge.r && (
        <button type="button" tabIndex={-1} aria-hidden onClick={() => nudge(1)} className={`${arrowCls} right-1`}>
          <ChevronRight />
        </button>
      )}
    </div>
  );
}

/** Selector de un modo: envoltorio de `Tabs` (variante segmentada) que conserva la API antigua de `Segmented`. */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return <Tabs value={value} options={options} onChange={onChange} label={label} variant="segmented" semantics="filter" fill />;
}
