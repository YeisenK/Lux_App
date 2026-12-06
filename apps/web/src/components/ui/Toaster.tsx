'use client';
/**
 * Pinta los avisos de `lib/toast.ts`. Entran desde abajo por encima de la barra inferior y la zona segura, se apilan
 * (los de atrás, más pequeños y más arriba), se descartan deslizando hacia un lado y se van solos. El contenedor es una
 * región `aria-live="polite"`. Solo transform y opacity; sin movimiento, aparecen y desaparecen sin animar.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { dismissToast, getToasts, subscribeToasts, type ToastItem } from '@/lib/toast';

const SERVER: ToastItem[] = [];
const DISMISS_PX = 70;

function ToastCard({ t, depth }: { t: ToastItem; depth: number }) {
  const [dx, setDx] = useState(0);
  const [gone, setGone] = useState<0 | 1 | -1>(0);
  const drag = useRef<{ x: number; id: number } | null>(null);
  const paused = useRef(false);
  const left = useRef(t.duration);
  const startedAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const close = (dir: 1 | -1 = 1) => {
    setGone(dir);
    window.setTimeout(() => dismissToast(t.id), 180);
  };
  const arm = () => {
    startedAt.current = Date.now();
    timer.current = setTimeout(() => close(1), left.current);
  };
  const pause = () => {
    if (paused.current) return;
    paused.current = true;
    if (timer.current) clearTimeout(timer.current);
    left.current = Math.max(800, left.current - (Date.now() - startedAt.current));
  };
  const resume = () => {
    if (!paused.current) return;
    paused.current = false;
    arm();
  };
  useEffect(() => {
    arm();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scale = 1 - depth * 0.05;
  const y = -depth * 10;
  const transform = gone ? `translate(${gone * 120}%, ${y}px) scale(${scale})` : `translate(${dx}px, ${y}px) scale(${scale})`;
  // Los de atrás conservan el fondo opaco (no dejan ver lo que hay debajo) y solo atenúan su contenido.
  const opacity = gone ? 0 : 1 - Math.min(0.8, Math.abs(dx) / 360);
  const inner = depth === 0 ? 1 : 0; // nunca dos textos legibles a la vez: los de atrás solo asoman su borde

  return (
    <div
      className="toast-item pointer-events-auto absolute select-none inset-x-0 bottom-0 touch-pan-y "
      style={{ transform, opacity, transitionDuration: drag.current ? '0ms' : undefined, zIndex: 10 - depth }}
      data-depth={depth}
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, id: e.pointerId };
        pause();
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (drag.current) setDx(e.clientX - drag.current.x);
      }}
      onPointerUp={() => {
        const d = dx;
        drag.current = null;
        if (Math.abs(d) > DISMISS_PX) close(d > 0 ? 1 : -1);
        else {
          setDx(0);
          resume();
        }
      }}
      onPointerCancel={() => {
        drag.current = null;
        setDx(0);
        resume();
      }}
      onMouseEnter={pause}
      onMouseLeave={() => !drag.current && resume()}
    >
      <div className="toast-in">
        <div
          data-tone={t.tone}
          className={`flex min-h-[48px] items-center gap-3 rounded-xl border bg-surface px-4 py-2.5 text-[14px] shadow-lift ${t.tone === 'error' ? 'border-danger/50' : 'border-line'}`}
        >
          <span style={{ opacity: inner }} className={`min-w-0 flex-1 ${t.tone === 'error' ? 'text-danger' : ''}`}>{t.message}</span>
          {t.action && (
            <button
              type="button"
              style={{ opacity: inner, transition: 'none' }}
              className="tap -mr-2 min-h-[40px] shrink-0 rounded-lg px-3 text-[14px] font-semibold text-accent"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                t.action!.onClick();
                close(1);
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function Toaster() {
  const list = useSyncExternalStore(subscribeToasts, getToasts, () => SERVER);
  // La más reciente va delante (profundidad 0); las anteriores quedan detrás.
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+var(--sab))] z-[60] flex justify-center px-4 md:bottom-6" data-testid="toaster">
      <div role="status" aria-live="polite" aria-atomic="false" className="relative m-0 h-[56px] w-full max-w-md p-0">
        {list.map((t, i) => (
          <ToastCard key={t.id} t={t} depth={list.length - 1 - i} />
        ))}
      </div>
    </div>
  );
}
