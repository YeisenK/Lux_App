'use client';
/**
 * Piezas de Ajustes al estilo del sistema (One UI): grupos con título pequeño sobre una tarjeta, filas con icono
 * a la izquierda y valor a la derecha, explicaciones largas plegadas («Más información») y el selector de tema
 * con una miniatura de la app en cada tema. Ver docs/DISENO.md, «Pantallas».
 */
import type { ReactNode } from 'react';
import { hapticFor } from '@/lib/native/haptics';
import type { AppTheme, UserSettings } from '@/lib/settings';

/** Grupo de ajustes: título pequeño (en el color de acento) encima y una tarjeta con sombra fina. `flush` = filas sin relleno, separadas por filetes. */
export function SettingsGroup({ id, title, children, flush = false, className = '' }: { id: string; title: ReactNode; children: ReactNode; flush?: boolean; className?: string }) {
  return (
    <section className={`mb-6 ${className}`} aria-labelledby={id}>
      <h2 id={id} className="mb-2 px-1 text-[13px] font-semibold text-accent">{title}</h2>
      <div className={`rounded-md border border-line bg-surface shadow-card ${flush ? 'divide-y divide-line' : 'p-4'}`}>{children}</div>
    </section>
  );
}

/** Fila de ajuste: icono en un recuadro a la izquierda, nombre, valor actual a la derecha y, debajo, el control. */
export function SettingsRow({ icon, label, value, children }: { icon: ReactNode; label: ReactNode; value?: ReactNode; children?: ReactNode }) {
  return (
    <div className="px-4 py-3">
      <div className="flex min-h-[44px] items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sunken text-muted" aria-hidden>{icon}</span>
        <span className="min-w-[4.5rem] flex-1 text-[15px] font-medium">{label}</span>
        {value !== undefined && <span className="min-w-0 max-w-[62%] text-right text-[14px] text-muted tabular-nums [overflow-wrap:anywhere]">{value}</span>}
      </div>
      {children && <div className="mt-1.5">{children}</div>}
    </div>
  );
}

/** Explicación larga plegada: el resumen es siempre «Más información» y se abre con un toque (44 px). */
export function MoreInfo({ children, label = 'Más información', className = '' }: { children: ReactNode; label?: string; className?: string }) {
  return (
    <details className={`group ${className}`}>
      <summary className="tap inline-flex min-h-[44px] cursor-pointer list-none items-center gap-1 rounded-md text-[13px] font-medium text-accent [&::-webkit-details-marker]:hidden">
        {label}
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="transition-transform duration-base ease-out group-open:rotate-180" aria-hidden><path d="M6 9l6 6 6-6" /></svg>
      </summary>
      <div className="pb-2 text-[13px] leading-relaxed text-muted">{children}</div>
    </details>
  );
}

/** Iconos de fila (24 px, trazo 1,75, como el resto de la app). */
const ic = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
export const SETTINGS_ICONS = {
  theme: <svg {...ic}><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5v17" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor" stroke="none" opacity=".35" /></svg>,
  size: <svg {...ic}><path d="M3 19 8 6l5 13M4.8 15h6.4M15 19l3-8 3 8M16 17h4" /></svg>,
  lines: <svg {...ic}><path d="M4 6h16M4 10h16M4 14h16M4 18h16" /></svg>,
  margins: <svg {...ic}><rect x="3.5" y="4" width="17" height="16" rx="2.5" /><path d="M8 4v16M16 4v16" /></svg>,
  mode: <svg {...ic}><path d="M4 5c3-1.2 5.5-1 8 .8v14C9.5 18 7 17.8 4 19zM20 5c-3-1.2-5.5-1-8 .8v14c2.5-1.8 5-2 8-.8z" /></svg>,
};

const THEMES: { id: UserSettings['theme']; label: string }[] = [
  { id: 'black', label: 'Negro' },
  { id: 'dark', label: 'Azul noche' },
  { id: 'graphite', label: 'Grafito' },
  { id: 'light', label: 'Claro' },
  { id: 'sepia', label: 'Sepia' },
  { id: 'system', label: 'Sistema' },
];

/**
 * Miniatura de la app con los colores de un tema. Los tokens de color se leen del propio elemento
 * (`.theme-preview[data-theme]` en globals.css), así que no depende del tema activo.
 */
function Mini({ theme }: { theme: AppTheme }) {
  return (
    <span data-theme={theme} className="theme-preview absolute inset-0 block overflow-hidden bg-bg text-fg" aria-hidden>
      <span className="absolute left-2 top-2.5 block h-1 w-8 rounded-full bg-muted/60" />
      <span className="absolute left-2 top-5 block h-2 w-14 rounded-full bg-fg" />
      <span className="absolute inset-x-2 top-10 block rounded-md border border-line bg-surface p-1.5">
        <span className="block h-1 w-3/4 rounded-full bg-fg/80" />
        <span className="mt-1 block h-1 w-1/2 rounded-full bg-muted/70" />
        <span className="mt-1.5 block h-2 w-8 rounded-full bg-accent" />
      </span>
      <span className="absolute inset-x-2 top-[5.6rem] block h-4 rounded-md bg-sunken" />
      <span className="absolute inset-x-0 bottom-0 flex items-center justify-around border-t border-line bg-bg px-1.5 py-1.5">
        {[0, 1, 2, 3, 4].map((i) => <span key={i} className={`block h-1.5 w-1.5 rounded-full ${i === 0 ? 'bg-accent' : 'bg-muted/60'}`} />)}
      </span>
    </span>
  );
}

/** Selector de tema: cuadrícula de miniaturas en vivo. «Sistema» muestra Negro y Claro partidos por la mitad. */
export function ThemePicker({ value, onChange }: { value: UserSettings['theme']; onChange: (t: UserSettings['theme']) => void }) {
  return (
    <div role="group" aria-label="Tema" className="grid grid-cols-3 gap-3" data-testid="theme-picker">
      {THEMES.map((t) => {
        const on = value === t.id;
        return (
          <button
            key={t.id}
            type="button"
            aria-pressed={on}
            aria-label={t.label}
            data-theme-option={t.id}
            onClick={() => { if (!on) hapticFor('select'); onChange(t.id); }}
            className="tap group flex min-h-[44px] flex-col items-stretch gap-1.5 text-center"
          >
            <span className={`relative block aspect-[4/5] overflow-hidden rounded-md border transition-[box-shadow,border-color] duration-fast ease-out ${on ? 'border-accent shadow-[0_0_0_2px_rgb(var(--accent))]' : 'border-line shadow-card'}`}>
              {t.id === 'system' ? (
                <>
                  <Mini theme="black" />
                  <span className="absolute inset-0 block [clip-path:inset(0_0_0_50%)]"><Mini theme="light" /></span>
                </>
              ) : (
                <Mini theme={t.id as AppTheme} />
              )}
              {on && (
                <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-accent text-accent-fg shadow-sm" aria-hidden>
                  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                </span>
              )}
            </span>
            <span className={`text-[13px] ${on ? 'font-semibold text-fg' : 'text-muted'}`}>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}
