'use client';
/**
 * Presentación: diapositivas separadas por `---`. Pantalla completa (flechas, clic, deslizar), contador y «Exportar PDF»
 * (impresión del navegador con CSS `@media print`: una diapositiva por página, horizontal; ver educators.css).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Markdown } from '@/components/Markdown';
import { parseSlides } from '@/lib/educators/slides';
import './educators.css';

export function Slides({ body, title }: { body: string; title: string }) {
  const slides = useMemo(() => parseSlides(body), [body]);
  const [full, setFull] = useState(false);
  const [i, setI] = useState(0);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const last = slides.length - 1;

  const go = useCallback((d: number) => setI((n) => Math.min(last, Math.max(0, n + d))), [last]);

  // Contenedor de impresión colgado directamente de <body>; mientras exista, al imprimir solo sale él.
  useEffect(() => {
    const el = document.createElement('div');
    el.className = 'slides-print-root';
    document.body.appendChild(el);
    document.body.classList.add('printing-slides');
    setHost(el);
    return () => {
      document.body.classList.remove('printing-slides');
      el.remove();
    };
  }, []);

  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); go(-1); }
      else if (e.key === 'Home') setI(0);
      else if (e.key === 'End') setI(last);
      else if (e.key === 'Escape') setFull(false);
    };
    window.addEventListener('keydown', onKey);
    stage.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [full, go, last]);

  // Pantalla completa del navegador (si la hay); el visor ya ocupa toda la ventana sin ella.
  useEffect(() => {
    if (!full) return;
    const el = stage.current;
    try { void el?.requestFullscreen?.()?.catch(() => undefined); } catch { /* no disponible */ }
    const onFs = () => { if (!document.fullscreenElement) setFull(false); };
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
    };
  }, [full]);

  if (!slides.length) return <p className="text-[14px] text-muted">Esta presentación no tiene diapositivas.</p>;

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2 print:hidden">
        <button type="button" className="btn btn-primary" onClick={() => { setI(0); setFull(true); }}>Presentar</button>
        <button type="button" className="btn" onClick={() => window.print()}>Exportar PDF</button>
        <span className="self-center text-[13px] text-muted">{slides.length} diapositivas</span>
      </div>
      <ol className="space-y-4 print:hidden" aria-label="Diapositivas">
        {slides.map((s, k) => (
          <li key={k} className="rounded-md border border-line bg-surface p-4 shadow-card">
            <p className="mb-2 text-[12px] text-muted">Diapositiva {k + 1} de {slides.length}</p>
            <Markdown text={s} />
          </li>
        ))}
      </ol>

      {full && (
        <div
          ref={stage}
          role="dialog"
          aria-modal="true"
          aria-label={`Presentación: ${title}`}
          tabIndex={-1}
          data-testid="slides-stage"
          className="slides-stage fixed inset-0 z-[100] flex flex-col bg-night text-white outline-none print:hidden"
          onClick={() => go(1)}
          onTouchStart={(e) => { const t = e.touches[0]; if (t) touch.current = { x: t.clientX, y: t.clientY }; }}
          onTouchEnd={(e) => {
            const s = touch.current;
            const t = e.changedTouches[0];
            touch.current = null;
            if (!s || !t) return;
            const dx = t.clientX - s.x;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(t.clientY - s.y)) {
              e.preventDefault();
              go(dx < 0 ? 1 : -1);
            }
          }}
        >
          <div className="slides-body flex flex-1 items-center justify-center overflow-auto px-[8vw] py-10">
            <div className="w-full max-w-5xl" aria-live="polite" data-testid="slides-current"><Markdown text={slides[i]!} /></div>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 pb-4" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="btn" onClick={() => setFull(false)}>Salir</button>
            <div className="flex items-center gap-2">
              <button type="button" className="btn" onClick={() => go(-1)} disabled={i === 0} aria-label="Diapositiva anterior">←</button>
              <span className="min-w-[4.5rem] text-center text-[14px] tabular-nums" data-testid="slides-counter">{i + 1} / {slides.length}</span>
              <button type="button" className="btn" onClick={() => go(1)} disabled={i === last} aria-label="Diapositiva siguiente">→</button>
            </div>
          </div>
        </div>
      )}

      {host && createPortal(
        <>
          {slides.map((s, k) => (
            <section key={k} className="slide-page">
              <Markdown text={s} />
              <p className="slide-num">{k + 1} / {slides.length}</p>
            </section>
          ))}
        </>,
        host,
      )}
    </div>
  );
}
