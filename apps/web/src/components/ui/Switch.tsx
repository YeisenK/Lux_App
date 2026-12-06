'use client';
/**
 * Controles de elección con movimiento propio (docs/DISENO.md, «Microinteracciones»).
 * Son `<input>` nativos (teclado, formularios y lectores de pantalla funcionan solos) con el dibujo encima:
 * - `Switch`: `role="switch"`; la bola se desliza con resorte y se estira un poco mientras se pulsa.
 * - `Checkbox`: el check se dibuja con `stroke-dashoffset`.
 * - `Radio`: el punto se rellena con un escalado.
 * Cada cambio da un «tick» háptico. El movimiento lo apagan `prefers-reduced-motion` y la regla global.
 */
import type { InputHTMLAttributes } from 'react';
import { hapticFor } from '@/lib/native/haptics';

type BaseProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange' | 'checked' | 'className'> & {
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
};

const FOCUS = 'peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-bg';

export function Switch({ checked, onChange, className = '', ...rest }: BaseProps) {
  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      <input
        {...rest}
        type="checkbox"
        role="switch"
        aria-checked={checked}
        className="sw-input peer sr-only"
        checked={checked}
        onChange={(e) => {
          hapticFor('select');
          onChange(e.target.checked);
        }}
      />
      <span aria-hidden="true" className={`sw-track h-7 w-12 rounded-full ${checked ? 'bg-accent' : 'bg-line'} ${FOCUS}`} />
      <span aria-hidden="true" className="sw-thumb absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow" />
    </span>
  );
}

const CHECK = <path d="m5 12.5 4.2 4.2L19 7" />;

export function Checkbox({ checked, onChange, className = '', ...rest }: BaseProps) {
  return (
    <span className={`relative inline-grid h-5 w-5 shrink-0 place-items-center ${className}`}>
      <input
        {...rest}
        type="checkbox"
        className="cb-input peer absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0"
        checked={checked}
        onChange={(e) => {
          hapticFor('select');
          onChange(e.target.checked);
        }}
      />
      <span aria-hidden="true" className={`cb-box grid h-5 w-5 place-items-center rounded-[6px] border-[1.75px] ${checked ? 'border-accent bg-accent text-accent-fg' : 'border-muted/60 text-transparent'} ${FOCUS}`}>
        <svg className="cb-check" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          {CHECK}
        </svg>
      </span>
    </span>
  );
}

export function Radio({ checked, onChange, className = '', ...rest }: BaseProps) {
  return (
    <span className={`relative inline-grid h-5 w-5 shrink-0 place-items-center ${className}`}>
      <input
        {...rest}
        type="radio"
        className="cb-input peer absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0"
        checked={checked}
        onChange={(e) => {
          hapticFor('select');
          onChange(e.target.checked);
        }}
      />
      <span aria-hidden="true" className={`cb-box grid h-5 w-5 place-items-center rounded-full border-[1.75px] ${checked ? 'border-accent' : 'border-muted/60'} ${FOCUS}`}>
        <span className="rd-dot h-2.5 w-2.5 rounded-full bg-accent" />
      </span>
    </span>
  );
}
