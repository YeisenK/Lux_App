'use client';
/** Piezas de formulario de las pantallas de cuenta: campos grandes con validación en vivo, contraseña con ojo, fuerza y botón con carga. */
import { useId, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { LuxLogo } from '@/components/brand/LuxLogo';
import { PageHeader } from '@/components/ui';
import { passwordStrength } from '@/lib/account/validate';
import { useAccount } from '@/lib/account/session';

/** Estructura común de las pantallas de acceso: logotipo (solo si no hay barra de la app), cabecera y contenido en columna estrecha. */
export function AuthPage({ title, subtitle, back, children }: { title: string; subtitle?: ReactNode; back?: string | true; children: ReactNode }) {
  const { mode, status } = useAccount();
  const bare = mode === 'required' && status !== 'authed';
  return (
    <div className="mx-auto max-w-md pb-6">
      {bare && (
        <div className="mb-8 mt-4 flex justify-center text-fg">
          <LuxLogo size={44} stacked />
        </div>
      )}
      <PageHeader title={title} subtitle={subtitle} back={back} />
      {children}
    </div>
  );
}

const inputCls = (error: boolean) =>
  `input min-h-[52px] ${error ? 'border-danger focus:border-danger' : ''} focus:outline-none focus-visible:ring-2 focus-visible:ring-accent`;

export interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
  hint?: ReactNode;
  trailing?: ReactNode;
}

export function Field({ label, value, onChange, error, hint, trailing, id, className = '', ...rest }: FieldProps) {
  const auto = useId();
  const fid = id ?? auto;
  const desc = error ? `${fid}-err` : hint ? `${fid}-hint` : undefined;
  return (
    <div className={`mb-4 ${className}`}>
      <label htmlFor={fid} className="mb-1.5 block text-[14px] font-medium">{label}</label>
      <div className="relative">
        <input
          {...rest}
          id={fid}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={desc}
          className={`${inputCls(!!error)} ${trailing ? 'pr-14' : ''}`}
        />
        {trailing && <div className="absolute inset-y-0 right-0 flex items-center pr-1">{trailing}</div>}
      </div>
      {error ? (
        <p id={`${fid}-err`} role="alert" className="mt-1.5 text-[13px] text-danger">{error}</p>
      ) : hint ? (
        <p id={`${fid}-hint`} className="mt-1.5 text-[13px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

const eye = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

/** Contraseña con botón de mostrar u ocultar. */
export function PasswordField({ label = 'Contraseña', strength, ...rest }: Omit<FieldProps, 'type' | 'trailing' | 'label'> & { label?: string; strength?: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <Field
        {...rest}
        label={label}
        type={shown ? 'text' : 'password'}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        trailing={
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-pressed={shown}
            aria-label={shown ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            className="tap grid h-11 w-11 place-items-center rounded-lg text-muted hover:text-fg"
          >
            {shown ? (
              <svg {...eye}><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A9.8 9.8 0 0 1 12 5c5 0 8.5 4.2 9.5 7a11 11 0 0 1-2.6 3.9M6.2 6.2A11 11 0 0 0 2.5 12c1 2.800 4.500 7 9.500 7a9.700 9.700 0 0 0 4-.9" /></svg>
            ) : (
              <svg {...eye}><path d="M2.500 12C3.500 9.200 7 5 12 5s8.500 4.200 9.500 7c-1 2.800-4.500 7-9.500 7s-8.500-4.200-9.500-7Z" /><circle cx="12" cy="12" r="3" /></svg>
            )}
          </button>
        }
      />
      {strength && <StrengthMeter password={rest.value} />}
    </>
  );
}

const BAR = ['bg-line', 'bg-danger', 'bg-warn', 'bg-ok', 'bg-ok'];
/** Indicador de fuerza: cuatro tramos y una palabra. */
export function StrengthMeter({ password }: { password: string }) {
  const s = passwordStrength(password);
  if (!password) return null;
  return (
    <div className="-mt-2 mb-4" data-testid="strength" data-score={s.score}>
      <div className="flex gap-1.5" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-base ${i <= s.score ? BAR[s.score] : 'bg-line'}`} />
        ))}
      </div>
      <p className="mt-1.5 text-[13px] text-muted" role="status">Fuerza: <span className="font-semibold text-fg">{s.label}</span></p>
    </div>
  );
}

/** Botón principal con estado de carga (no cambia de tamaño al cargar). */
export function SubmitButton({ loading, children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button type="submit" {...rest} disabled={loading || rest.disabled} aria-busy={loading || undefined} className={`btn btn-primary relative w-full ${className}`}>
      <span className={loading ? 'opacity-0' : ''}>{children}</span>
      {loading && (
        <span className="absolute inset-0 grid place-items-center" aria-hidden>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="animate-spin"><path d="M12 3a9 9 0 1 0 9 9" /></svg>
        </span>
      )}
      {loading && <span className="sr-only" role="status">Un momento…</span>}
    </button>
  );
}
