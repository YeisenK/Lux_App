/** Estrella de luz de Lux (ver scripts/brand.mjs). Hereda el color del texto (`currentColor`). */
const STAR = 'M256 56L284 228L384 256L284 284L256 456L228 284L128 256L228 228Z';

export function LuxMark({ size = 28, className = '', title }: { size?: number; className?: string; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false">
      <circle cx="256" cy="256" r="150" fill="none" stroke="currentColor" strokeOpacity=".28" strokeWidth="6" />
      <path d={STAR} fill="currentColor" />
    </svg>
  );
}

/** Logotipo: estrella + «Lux». `stacked` los apila (pantalla de bienvenida). */
export function LuxLogo({ size = 28, stacked = false, showName = true, className = '', badge, badgeClassName = '' }: { size?: number; stacked?: boolean; showName?: boolean; className?: string; badge?: string; badgeClassName?: string }) {
  return (
    <span className={`inline-flex items-center ${stacked ? 'flex-col gap-3' : 'gap-2'} ${className}`}>
      <span className="text-accent"><LuxMark size={size} title={showName ? undefined : 'Lux'} /></span>
      {showName && <span className="font-display leading-none" style={{ fontSize: size * (stacked ? 0.9 : 0.78) }}>Lux</span>}
      {badge && <LogoBadge label={badge} className={badgeClassName} />}
    </span>
  );
}

/** Etiqueta junto al logotipo (p. ej. «Educador»): pastilla dorada pequeña, legible en claro y oscuro. */
export function LogoBadge({ label, className = '' }: { label: string; className?: string }) {
  return (
    <span className={`lux-badge self-center rounded-full border border-accent/40 bg-accent/10 px-2 py-[3px] text-[10px] font-semibold uppercase leading-none tracking-[0.12em] text-accent ${className}`}>
      {label}
    </span>
  );
}
