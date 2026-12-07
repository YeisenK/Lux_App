'use client';
/**
 * PageHeader: la cabecera única de toda pantalla (docs/DISENO.md, «PageHeader»).
 *
 * - Título grande en serif (`.h-page`), antetítulo, subtítulo y acciones a la derecha.
 * - Botón atrás uniforme (flecha + «Volver», 44 px) con la misma lógica en todas partes.
 * - Al hacer scroll, cuando el título grande sale de la pantalla aparece una barra compacta fija con el título,
 *   fondo translúcido con desenfoque y un filete inferior. Se detecta con un IntersectionObserver sobre un
 *   centinela (sin escuchar el scroll) y solo se anima opacity/transform. Respeta la zona segura superior.
 * - La barra compacta es decorativa (`aria-hidden`): el título real, el botón atrás y las acciones son los de la
 *   cabecera grande, así que no hay controles duplicados.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft } from '../Icons';

/** Botón «Volver»: `true` = historial del navegador; una ruta = enlace a esa ruta. */
export function BackButton({ back, tone = 'default' }: { back: string | true; tone?: 'default' | 'light' }) {
  const router = useRouter();
  const cls = `tap -ml-2 flex min-h-[44px] items-center gap-0.5 rounded-lg pl-1 pr-3 text-[15px] ${tone === 'light' ? 'text-white/80 hover:text-white' : 'text-muted hover:text-fg'}`;
  return back === true ? (
    <button type="button" onClick={() => router.back()} className={cls} aria-label="Volver">
      <ChevronLeft /> Volver
    </button>
  ) : (
    <Link href={back} className={cls} aria-label="Volver">
      <ChevronLeft /> Volver
    </Link>
  );
}

/**
 * Barra compacta que sustituye al título grande al hacer scroll. Devuelve las refs para el `h1` y el centinela y
 * el nodo de la barra (decorativo). La usan `PageHeader` y `ArtHeader`.
 */
export function useCompactBar(compactTitle?: string) {
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const sentinelRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(compactTitle ?? '');
  const [stuck, setStuck] = useState(false);

  // Texto de la barra: el del título (que puede ser un nodo con esqueleto mientras carga). Solo actualiza si cambia.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const t = compactTitle ?? h1Ref.current?.textContent?.trim() ?? '';
    setText((p) => (p === t ? p : t));
  });

  useEffect(() => {
    const s = sentinelRef.current;
    const bar = barRef.current;
    if (!s || !bar || typeof IntersectionObserver === 'undefined') return;
    // La barra mide zona segura + 48 px: el centinela «se pega» cuando pasa por debajo de ella.
    const io = new IntersectionObserver(
      ([e]) => {
        if (e) setStuck(!e.isIntersecting && e.boundingClientRect.top < (e.rootBounds?.top ?? 0));
      },
      { rootMargin: `-${bar.offsetHeight}px 0px 0px 0px`, threshold: 0 },
    );
    io.observe(s);
    return () => io.disconnect();
  }, []);

  const bar = (
    <div
      ref={barRef}
      aria-hidden="true"
      data-top-bar
      style={{ paddingTop: 'var(--sat)' }}
      className={`pointer-events-none fixed inset-x-0 top-0 z-30 border-b bg-bg/80 backdrop-blur-xl transition-opacity duration-base ease-out md:left-[4.75rem] lg:left-64 ${stuck && text ? 'border-line opacity-100' : 'border-transparent opacity-0'}`}
    >
      <div className="mx-auto flex h-12 max-w-5xl items-center px-5 md:px-10">
        {/* El texto va en un atributo y se pinta con ::before: así no duplica el título en el DOM (lectores, pruebas). */}
        <span data-t={text} className={`block min-w-0 truncate font-serif text-[1.0625rem] font-semibold transition-transform duration-base ease-out before:content-[attr(data-t)] ${stuck ? 'translate-y-0' : 'translate-y-1'}`} />
      </div>
    </div>
  );
  return { h1Ref, sentinelRef, bar };
}

export function PageHeader({ eyebrow, title, subtitle, back, actions, compactTitle, titleTestId, className = '' }: {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  back?: string | true;
  actions?: ReactNode;
  /** Texto de la barra compacta; por defecto, el texto del título. */
  compactTitle?: string;
  titleTestId?: string;
  className?: string;
}) {
  const { h1Ref, sentinelRef, bar } = useCompactBar(compactTitle);
  return (
    <>
      {bar}
      <header className={`mb-6 ${className}`}>
        {back && <BackButton back={back} />}
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <div className="flex items-start justify-between gap-3">
          <h1 ref={h1Ref} className="h-page min-w-0" data-testid={titleTestId}>{title}</h1>
          {actions && <div className="-mr-2 flex shrink-0 items-center gap-0.5">{actions}</div>}
        </div>
        <span ref={sentinelRef} aria-hidden="true" className="block h-0" />
        {subtitle && <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{subtitle}</p>}
      </header>
    </>
  );
}
