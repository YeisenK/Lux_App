'use client';
/** Piezas de formulario de las pantallas de cuenta: campos grandes con validación en vivo, contraseña con ojo, fuerza y botón con carga. */
import { useId, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import './account.css';
import { LuxLogo } from '@/components/brand/LuxLogo';
import { BackButton } from '@/components/ui';
import { ArtImage } from '@/components/ui/ArtImage';
import { ART_TEXT_SHADOW, ArtScrim } from '@/components/ui/ArtScrim';
import { artFor, type ArtKey } from '@/lib/art';
import { hapticFor } from '@/lib/native/haptics';
import { passwordStrength } from '@/lib/account/validate';

/**
 * Estructura común de las pantallas de acceso, de la misma familia que las cabeceras de arte del resto de la app:
 * cuadro litúrgico a sangre con degradado de lectura, logotipo, atrás y título serif encima. En móvil la cabecera va
 * arriba y el formulario debajo; en escritorio es una tarjeta de dos paneles (arte a la izquierda, formulario a la derecha).
 * El contenido entra con un fundido corto (`.auth-rise`); con «reducir movimiento» no se anima nada.
 */
export function AuthPage({ title, subtitle, back, art = 'home:default', children }: { title: string; subtitle?: ReactNode; back?: string | true; art?: ArtKey; children: ReactNode }) {
  const a = artFor(art);
  return (
    <div className="mx-auto pb-6 md:max-w-4xl md:pb-0 md:pt-4">
      <div className="md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:overflow-hidden md:rounded-lg md:border md:border-line md:bg-surface md:shadow-card">
        <header className="theme-prayer relative flex flex-col -mx-5 -mt-[max(1.25rem,var(--sat))] min-h-[18rem] overflow-hidden rounded-b-[28px] bg-night px-5 pb-6 pt-[max(1.25rem,var(--sat))] text-white md:m-0 md:min-h-[580px] md:rounded-none md:p-8">
          {a && <ArtImage src={a.src} focus={a.focus} poi={a.poi} ratio={a.ratio} loading="eager" className="auth-art" />}
          <ArtScrim height="90%" />
          <span className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/50 to-transparent" aria-hidden />
          <div className="relative flex flex-1 flex-col">
            <div className="flex min-h-[44px] items-center justify-between">
              {back ? <BackButton back={back} tone="light" /> : <LuxLogo size={24} />}
              {back && <LuxLogo size={24} />}
            </div>
            <div className="auth-rise mt-auto pt-24 md:pt-40">
              <h1 className={`h-page ${ART_TEXT_SHADOW}`}>{title}</h1>
              {subtitle && <p className={`mt-1.5 text-[15px] leading-relaxed text-white/85 ${ART_TEXT_SHADOW}`}>{subtitle}</p>}
            </div>
          </div>
        </header>
        <div className="mx-auto w-full max-w-md md:flex md:max-w-none md:flex-col md:justify-center md:p-10">
          <div className="auth-rise mt-6 md:mt-0" style={{ ['--i' as string]: 1 }}>{children}</div>
        </div>
      </div>
    </div>
  );
}

const inputCls = (error: boolean) =>
  `input min-h-[52px] rounded-xl transition-[border-color,box-shadow] duration-fast ease-out md:bg-sunken ${error ? 'border-danger focus:border-danger' : 'hover:border-muted/60'} focus:outline-none focus-visible:ring-2 focus-visible:ring-accent`;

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
        <p id={`${fid}-err`} role="alert" className="auth-err mt-1.5 flex items-start gap-1.5 text-[13px] text-danger">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="mt-px shrink-0" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 7.500v5.500M12 16.500v.01" /></svg>
          <span>{error}</span>
        </p>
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
const WORD = ['', 'text-danger', 'text-warn', 'text-ok', 'text-ok'];
/** Indicador de fuerza: cuatro tramos que se llenan (escala, no ancho) y una palabra del color del tramo. */
export function StrengthMeter({ password }: { password: string }) {
  const s = passwordStrength(password);
  if (!password) return null;
  return (
    <div className="auth-err -mt-2 mb-4" data-testid="strength" data-score={s.score}>
      <div className="flex gap-1.5" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-line">
            <span className={`absolute inset-0 origin-left rounded-full transition-[transform,background-color] duration-base ease-out ${BAR[s.score]} ${i <= s.score ? 'scale-x-100' : 'scale-x-0'}`} />
          </span>
        ))}
      </div>
      <p className="mt-1.5 text-[13px] text-muted" role="status">Fuerza: <span className={`font-semibold ${WORD[s.score]}`}>{s.label}</span></p>
    </div>
  );
}

/** Botón principal con estado de carga (no cambia de tamaño al cargar). */
export function SubmitButton({ loading, children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button type="submit" {...rest} disabled={loading || rest.disabled} aria-busy={loading || undefined} className={`btn btn-primary relative w-full ${className}`} onClick={(e) => { rest.onClick?.(e); hapticFor('light'); }}>
      <span className={`transition-opacity duration-fast ${loading ? 'opacity-0' : ''}`}>{children}</span>
      {loading && (
        <span className="absolute inset-0 grid place-items-center" aria-hidden>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="animate-spin"><path d="M12 3a9 9 0 1 0 9 9" /></svg>
        </span>
      )}
      {loading && <span className="sr-only" role="status">Un momento…</span>}
    </button>
  );
}

/** Sello de resultado (hecho, aviso o error): círculo con trazo que aparece con un pequeño resorte. Decorativo. */
export function StatusMark({ tone = 'ok', kind = 'check', className = '' }: { tone?: 'ok' | 'error' | 'info'; kind?: 'check' | 'mail' | 'alert'; className?: string }) {
  const cls = { ok: 'bg-ok/10 text-ok', error: 'bg-danger/10 text-danger', info: 'bg-sunken text-accent' }[tone];
  const path = kind === 'check' ? <path d="m5 12.500 4.500 4.500L19 7.500" /> : kind === 'mail' ? <><rect x="3" y="5" width="18" height="14" rx="2.500" /><path d="m4 7 8 6 8-6" /></> : <path d="M12 7v6.500M12 17v.01" />;
  return (
    <span aria-hidden className={`auth-pop mb-4 grid h-14 w-14 place-items-center rounded-full ${cls} ${className}`}>
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{path}</svg>
    </span>
  );
}
