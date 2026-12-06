/**
 * Casilla de verificación circular de solo lectura (listas de pasos): vacía si está pendiente y, si está hecha,
 * con relleno y un check que se dibuja (stroke-dashoffset, ver `.step-check` en globals.css). No es una insignia:
 * no lleva números.
 */
export function StepCheck({ done, size = 24, className = '' }: { done: boolean; size?: number; className?: string }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full border-[1.75px] transition-colors duration-base ${done ? 'border-lit bg-lit text-lit-fg' : 'border-muted/50 text-transparent'} ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={done ? 'Hecho' : 'Pendiente'}
    >
      <svg className="step-check" data-done={done} viewBox="0 0 24 24" width={size * 0.66} height={size * 0.66} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m5 12.5 4.2 4.2L19 7" />
      </svg>
    </span>
  );
}
