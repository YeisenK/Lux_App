'use client';
/**
 * Botón de favorita único de la app: corazón que late y, al marcar, un anillo y unas pocas partículas que se expanden.
 * - El relleno es una segunda capa que cambia de `opacity` (no se anima `fill`).
 * - Solo anima al pasar de «no marcada» a «marcada» tras el primer pintado: al abrir una pantalla con la favorita ya
 *   puesta no hay latido.
 * - `variant="icon"` (círculo de 44 px, cabeceras) o `variant="button"` (botón con texto, `.btn`).
 * - Vibra al marcar (confirmar) y al quitar (toque ligero). Con `prefers-reduced-motion` el estado se ve sin movimiento.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { hapticFor } from '@/lib/native/haptics';

const HEART = 'M12 20s-7-4.400-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.600-9 9-9 9z';
const ANGLES = [0, 60, 120, 180, 240, 300];

export function FavoriteButton({ pressed, onToggle, label, children, variant = 'icon', disabled, className = '', title }: {
  pressed: boolean;
  onToggle: () => void;
  /** Nombre accesible. Si hay `children` (variante botón) se omite y el nombre es el texto. */
  label?: string;
  children?: ReactNode;
  variant?: 'icon' | 'button';
  disabled?: boolean;
  className?: string;
  title?: string;
}) {
  const [burst, setBurst] = useState(0);
  const prev = useRef(pressed);
  useEffect(() => {
    if (pressed && !prev.current) setBurst((n) => n + 1);
    prev.current = pressed;
  }, [pressed]);

  const base = variant === 'icon' ? `tap grid h-11 w-11 place-items-center rounded-full hover:bg-sunken ${pressed ? 'text-accent' : ''}` : `btn ${pressed ? 'border-accent/60 bg-accent/15 text-fg' : ''}`;
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={children ? undefined : label}
      title={children ? undefined : (title ?? label)}
      disabled={disabled}
      data-fav={pressed}
      onClick={() => {
        hapticFor(pressed ? 'light' : 'success');
        onToggle();
      }}
      className={`${base} ${className}`}
    >
      <span className={`relative inline-grid h-6 w-6 shrink-0 place-items-center ${pressed ? 'text-accent' : ''}`}>
        <svg key={burst} className={burst > 0 ? 'fav-beat' : undefined} viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path className="fav-fill" d={HEART} fill="currentColor" />
          <path d={HEART} />
        </svg>
        {burst > 0 && (
          <span key={`b${burst}`} className="fav-burst" aria-hidden="true" data-testid="fav-burst">
            <span className="fav-ring" />
            {ANGLES.map((a) => (
              <span key={a} className="fav-dot" style={{ ['--a' as string]: `${a}deg` }} />
            ))}
          </span>
        )}
      </span>
      {children}
    </button>
  );
}
