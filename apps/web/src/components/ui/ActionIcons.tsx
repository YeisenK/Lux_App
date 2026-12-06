'use client';
/**
 * Iconos de acción con estado animado (docs/DISENO.md, «Microinteracciones»). Solo transform, opacity y stroke-dashoffset.
 * - `BookmarkIcon`: al marcarse «cae» y se rellena.
 * - `DownloadRing`: anillo de progreso (real si se pasa `progress`, girando si no) que termina en un check dibujado.
 * - `CopyCheck`: icono de copiar/compartir que se cambia un instante por un check al confirmar.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';

const MARK = 'M7 4h10v16l-5-3.500L7 20V4Z';

export function BookmarkIcon({ on, size = 22 }: { on: boolean; size?: number }) {
  const [drop, setDrop] = useState(0);
  const prev = useRef(on);
  useEffect(() => {
    if (on && !prev.current) setDrop((n) => n + 1);
    prev.current = on;
  }, [on]);
  return (
    <svg key={drop} data-bm={on} className={drop > 0 ? 'bm-drop' : undefined} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path className="bm-fill" d={MARK} fill="currentColor" />
      <path d={MARK} />
    </svg>
  );
}

/**
 * Progreso circular de una descarga. `progress` de 0 a 1 (si falta, el anillo gira); con `done` se cierra y dibuja un check.
 * Es decorativo (`aria-hidden`): el estado lo dice el texto o la barra `progressbar` de al lado.
 */
export function DownloadRing({ progress, done = false, size = 20, className = '' }: { progress?: number; done?: boolean; size?: number; className?: string }) {
  const r = 9;
  const c = 2 * Math.PI * r;
  const f = done ? 1 : progress === undefined ? 0.28 : Math.min(1, Math.max(0.02, progress));
  return (
    <span className={`dl-ring inline-grid shrink-0 place-items-center ${className}`} data-done={done} data-indeterminate={!done && progress === undefined} style={{ width: size, height: size }} aria-hidden="true" data-testid="dl-ring">
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="[grid-area:1/1]">
        <circle cx="12" cy="12" r={r} className="opacity-20" />
        <circle className="dl-ring-arc" cx="12" cy="12" r={r} strokeDasharray={c} strokeDashoffset={c * (1 - f)} />
      </svg>
      <svg className="dl-ring-check [grid-area:1/1]" viewBox="0 0 24 24" width={size * 0.55} height={size * 0.55} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m5 12.5 4.2 4.2L19 7" />
      </svg>
    </span>
  );
}

/** Muestra `children` y, mientras `on` es verdadero, un check que se dibuja en su lugar (confirmación breve de copiar/compartir). */
export function CopyCheck({ on, children, size = 18 }: { on: boolean; children: ReactNode; size?: number }) {
  return (
    <span className="relative inline-grid place-items-center">
      <span className="transition-opacity duration-fast" style={{ opacity: on ? 0 : 1 }}>{children}</span>
      <svg className="ok-check absolute" data-on={on} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m5 12.5 4.2 4.2L19 7" />
      </svg>
    </span>
  );
}
