'use client';
/**
 * Piezas de interfaz comunes (diseño v2, ver docs/DISENO_V2.md): contenido e imagen, no adornos.
 * Toda pantalla se construye con ellas para que la app se sienta una sola.
 */
import Link from 'next/link';
import { useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { artFor, artForAny, type ArtKey } from '@/lib/art';
import { RowChevron } from '../Icons';
import { BackButton, useCompactBar } from './PageHeader';
import { CheckIcon, SacredIcon } from '../icons/Sacred';
import { ArtImage } from './ArtImage';
import { GalleryLink } from './GalleryLink';
import { flyShared, markShared } from '@/lib/motion/shared';
import { ART_TEXT_SHADOW, ArtScrim } from './ArtScrim';
import { Switch } from './Switch';
import { ParallaxLayer } from './Parallax';
import { useReadingFocus } from '@/lib/motion/focusMode';

export { ArtImage } from './ArtImage';
export { GalleryLink } from './GalleryLink';
export { StepCheck } from './StepCheck';
export { Switch, Checkbox, Radio } from './Switch';
export { FavoriteButton } from './FavoriteButton';
export { BookmarkIcon as BookmarkToggleIcon, DownloadRing, CopyCheck } from './ActionIcons';
export { RollingNumber } from './RollingNumber';
export { NineDays } from './NineDays';
export { Toaster } from './Toaster';

/** Cabecera de pantalla: `PageHeader` (título serif que se encoge al hacer scroll, atrás uniforme). Ver ui/PageHeader.tsx. */
export { PageHeader, BackButton, PageHeader as ScreenHeader } from './PageHeader';
export { Tabs, Segmented, type TabOption, type TabsProps } from './Tabs';
export { SettingsGroup, SettingsRow, MoreInfo, ThemePicker, SETTINGS_ICONS } from './Settings';

export function Section({ title, action, children, className = '' }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`mb-8 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-baseline justify-between gap-3">
          {title && <h2 className="h-section">{title}</h2>}
          {action && <span className="shrink-0 text-[14px] font-semibold text-lit-text">{action}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Tarjeta destacada plana: superficie lisa con filete del color litúrgico (sin degradados). */
export function HeroCard({ tone = 'sacred', eyebrow, title, subtitle, icon, href, onClick, children, className = '' }: {
  tone?: 'morning' | 'midday' | 'afternoon' | 'night' | 'sacred';
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: string;
  href?: string;
  onClick?: () => void;
  children?: ReactNode;
  className?: string;
}) {
  void tone;
  const body = (
    <>
      {icon && (
        <span className="pointer-events-none absolute right-4 top-4 opacity-30" aria-hidden>
          <SacredIcon name={icon} size={22} />
        </span>
      )}
      <div className="relative">
        {eyebrow && <p className="label-lit mb-1.5">{eyebrow}</p>}
        <p className="font-serif text-[1.6rem] font-semibold leading-[1.12]">{title}</p>
        {subtitle && <p className="mt-1.5 max-w-[36ch] text-[15px] leading-snug text-muted">{subtitle}</p>}
        {children && <div className="mt-4">{children}</div>}
      </div>
    </>
  );
  const cls = `tap relative block overflow-hidden rounded-md border border-line border-t-2 border-t-lit bg-surface p-5 shadow-card ${className}`;
  if (href) return <Link href={href} className={cls}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={`${cls} w-full text-left`}>{body}</button>;
  return <div className={cls}>{body}</div>;
}

/** Tarjeta de contenido en cuadrícula o carrusel; el icono, si lo hay, es pequeño y monocromo. */
export function TileCard({ title, subtitle, icon, tint: _tint, href, onClick, badge, progress, className = '' }: {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: string;
  tint?: string;
  href?: string;
  onClick?: () => void;
  badge?: ReactNode;
  /** 0..1 */
  progress?: number;
  className?: string;
}) {
  const body = (
    <>
      {(icon || badge) && (
        <div className="mb-2 flex items-center justify-between gap-2">
          {icon ? <span className="text-muted"><SacredIcon name={icon} size={18} /></span> : <span />}
          {badge}
        </div>
      )}
      <p className="font-display text-[1.05rem] leading-tight">{title}</p>
      {subtitle && <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-muted">{subtitle}</p>}
      {progress !== undefined && <ProgressBar value={progress} className="mt-3" />}
    </>
  );
  const cls = `tap card-soft flex h-full flex-col hover:bg-sunken/60 ${className}`;
  if (href) return <Link href={href} className={cls}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={`${cls} text-left`}>{body}</button>;
  return <div className={cls}>{body}</div>;
}

/** Fila de lista: icono monocromo opcional, título, detalle y acción al final. */
export function ListRow({ title, detail, icon, leading, href, onClick, trailing, done, className = '' }: {
  title: ReactNode;
  detail?: ReactNode;
  icon?: string;
  /** Elemento propio al inicio de la fila (p. ej. `StepCheck`); sustituye a `icon`. */
  leading?: ReactNode;
  href?: string;
  onClick?: () => void;
  trailing?: ReactNode;
  done?: boolean;
  className?: string;
}) {
  const body = (
    <>
      {leading}
      {leading === undefined && icon !== undefined && (
        <span className={`grid h-6 w-6 shrink-0 place-items-center ${done ? 'text-ok' : 'text-muted'}`}>
          {done ? <CheckIcon size={20} /> : <SacredIcon name={icon} size={20} />}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[16px] ${done ? 'text-muted line-through decoration-muted/50' : 'font-medium'}`}>{title}</span>
        {detail && <span className={`block truncate text-[13px] ${done ? 'text-muted/60' : 'text-muted'}`}>{detail}</span>}
      </span>
      {trailing ?? ((href || onClick) && <RowChevron />)}
    </>
  );
  const cls = `tap flex min-h-[56px] w-full items-center gap-3.5 px-4 py-2 text-left hover:bg-sunken/60 ${className}`;
  if (href) return <Link href={href} className={cls}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{body}</button>;
  return <div className={cls}>{body}</div>;
}

/** Grupo de filas con separadores finos, sin sombra. */
export function ListGroup({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`stagger divide-y divide-line overflow-hidden rounded-md border border-line bg-surface shadow-card ${className}`}>{children}</div>;
}

/**
 * Botón de alternancia en forma de cápsula (marcar como leída, favoritos…). Las pestañas y los filtros exclusivos
 * van en `Tabs`, no aquí. `variant` se acepta por compatibilidad y no cambia nada.
 */
export function Chip({ active, onClick, children }: { active?: boolean; onClick?: () => void; children: ReactNode; variant?: 'tab' | 'pill' }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={`tap min-h-[44px] shrink-0 rounded-full border px-3.5 text-[14px] font-medium ${active ? 'border-transparent bg-ink font-semibold text-ink-fg' : 'border-line bg-surface text-muted hover:text-fg'}`}>
      {children}
    </button>
  );
}

/** Fila deslizable horizontal (carrusel) que no desborda la página. */
export function Rail({ children }: { children: ReactNode }) {
  return <div className="stagger -mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:mx-0 md:px-0 [&>*]:snap-start">{children}</div>;
}

export function ProgressBar({ value, className = '' }: { value: number; className?: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className={`h-1 w-full overflow-hidden rounded-full bg-line ${className}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)}>
      <div className="h-full rounded-full bg-gold transition-[width] duration-500" style={{ width: `${v * 100}%` }} />
    </div>
  );
}

/** `fluid`: ocupa todo su contenedor (p. ej. un botón que crece en el modo sencillo); `size` solo fija las proporciones. */
export function ProgressRing({ value, size = 44, stroke = 3, label, fluid = false }: { value: number; size?: number; stroke?: number; label?: ReactNode; fluid?: boolean }) {
  const v = Math.max(0, Math.min(1, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-grid place-items-center" style={fluid ? { width: '100%', height: '100%' } : { width: size, height: size }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)}>
      <svg width={fluid ? '100%' : size} height={fluid ? '100%' : size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity={0.2} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--gold))" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} className="transition-[stroke-dashoffset] duration-500" />
      </svg>
      {label !== undefined && <span className="num absolute text-[11px] font-semibold">{label}</span>}
    </span>
  );
}

/** Estado vacío: icono en un disco suave, título, explicación y, si procede, la acción siguiente. */
export function EmptyState({ icon, title, children, action }: { icon?: string; title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-line px-6 py-10 text-center">
      <span className="mb-4 grid h-14 w-14 place-items-center rounded-full bg-sunken text-muted" aria-hidden>
        <SacredIcon name={icon ?? 'candle'} size={26} />
      </span>
      <p className="font-display text-[1.1rem]">{title}</p>
      {children && <p className="mt-1.5 max-w-sm text-[14px] leading-relaxed text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Toggle({ checked, onChange, label, detail }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; detail?: ReactNode }) {
  return (
    <label className="flex min-h-[56px] cursor-pointer items-center justify-between gap-4 px-4 py-2">
      <span className="min-w-0">
        <span className="block text-[16px]">{label}</span>
        {detail && <span className="block text-[13px] text-muted">{detail}</span>}
      </span>
      <Switch checked={checked} onChange={onChange} />
    </label>
  );
}

/** Insignia de naturaleza eclesial (litúrgica, devoción privada…): texto pequeño con borde fino. */
export function NatureBadge({ label, title }: { label: string; title?: string }) {
  return (
    <span title={title} className="inline-flex items-center rounded-md border border-line px-1.5 py-px text-[11px] font-medium text-muted">
      {label}
    </span>
  );
}

/** Control de tamaño de letra (A− / A+). */
export function TextSizeControl({ value, onChange, min = 0.85, max = 1.6 }: { value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  const step = (d: number) => onChange(Math.round(Math.max(min, Math.min(max, value + d)) * 100) / 100);
  return (
    <div className="inline-flex h-12 items-center gap-0.5 rounded-full bg-sunken p-1" role="group" aria-label="Tamaño del texto">
      <button type="button" className="tap grid h-10 w-11 place-items-center rounded-full text-[15px] font-semibold hover:bg-raised disabled:opacity-40" onClick={() => step(-0.1)} disabled={value <= min} aria-label="Reducir texto">
        A−
      </button>
      <button type="button" className="tap grid h-10 w-11 place-items-center rounded-full text-[19px] font-semibold hover:bg-raised disabled:opacity-40" onClick={() => step(0.1)} disabled={value >= max} aria-label="Aumentar texto">
        A+
      </button>
    </div>
  );
}

/** Botón redondo de icono (cabeceras y reproductores). */
export function IconButton({ label, onClick, children, active, className = '' }: { label: string; onClick?: () => void; children: ReactNode; active?: boolean; className?: string }) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={active} onClick={onClick} className={`tap grid h-11 w-11 place-items-center rounded-full hover:bg-sunken ${active ? 'text-accent' : ''} ${className}`}>
      {children}
    </button>
  );
}

/** Momento del día según la hora local. */
export function momentOf(d: Date = new Date()): 'morning' | 'midday' | 'afternoon' | 'night' {
  const h = d.getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 15) return 'midday';
  if (h >= 15 && h < 20) return 'afternoon';
  return 'night';
}
export const MOMENT_LABEL = { morning: 'Mañana', midday: 'Mediodía', afternoon: 'Tarde', night: 'Noche', any: 'Cualquier momento' } as const;
export const MOMENT_GREETING = { morning: 'Buenos días', midday: 'Buen mediodía', afternoon: 'Buenas tardes', night: 'Buenas noches' } as const;

/* ---- Añadidos del rediseño ---- */

/** Aviso en línea (información, éxito o error) con rol accesible. */
export function Banner({ tone = 'info', children, className = '' }: { tone?: 'info' | 'ok' | 'error' | 'warn'; children: ReactNode; className?: string }) {
  const cls = { info: 'bg-sunken text-fg', ok: 'bg-ok/10 text-ok', error: 'bg-danger/10 text-danger', warn: 'bg-warn/10 text-warn' }[tone];
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-[14px] leading-snug ${cls} ${className}`}>
      {children}
    </p>
  );
}

/** Bloque de carga con brillo (clase `.skeleton`); da forma y tamaño con `className`. Decorativo. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`skeleton block ${className}`} />;
}

/** Líneas de texto de un párrafo (la última más corta). Alto de línea ≈ el del cuerpo para no saltar al cargar. */
export function SkeletonLines({ lines = 4, className = '' }: { lines?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={`space-y-3 ${className}`}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={`skeleton-text ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />
      ))}
    </div>
  );
}

/** Esqueleto de lista: `rows` filas con icono y dos líneas de texto (misma altura que `ListRow`). */
export function SkeletonList({ rows = 4, className = '', icon = true }: { rows?: number; className?: string; icon?: boolean }) {
  return (
    <div aria-hidden="true" className={`divide-y divide-line overflow-hidden rounded-md border border-line bg-surface shadow-card ${className}`}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex min-h-[56px] items-center gap-3.5 px-4 py-2">
          {icon && <Skeleton className="h-6 w-6 shrink-0 rounded-full" />}
          <span className="min-w-0 flex-1 space-y-2">
            <Skeleton className={`skeleton-text ${i % 2 ? 'w-1/2' : 'w-2/3'}`} />
            <Skeleton className="skeleton-text w-1/3 !h-[0.7em]" />
          </span>
        </div>
      ))}
    </div>
  );
}

/** Cabecera de pantalla (`ScreenHeader`) en esqueleto: mismas medidas, para que el contenido no salte. */
export function SkeletonHeader({ back = false, subtitle = true }: { back?: boolean; subtitle?: boolean }) {
  return (
    <div aria-hidden="true" className="mb-6">
      {back && <div className="mb-1 flex min-h-[44px] items-center"><Skeleton className="h-4 w-16" /></div>}
      <Skeleton className="h-[2.2rem] w-3/5 rounded-lg" />
      {subtitle && <Skeleton className="mt-2.5 h-4 w-4/5" />}
    </div>
  );
}

/** Tarjeta protagonista (`ArtCard` hero / `HeroCard`). */
export function SkeletonHero({ className = '', art = true }: { className?: string; art?: boolean }) {
  return <Skeleton className={`w-full rounded-md ${art ? 'aspect-[16/10] lg:aspect-[2/1] xl:aspect-[5/2]' : 'h-40'} ${className}`} />;
}

/** Cuadrícula de teselas de arte (`ArtCard` fluid, 4:5) a dos columnas. */
export function SkeletonCards({ count = 4, className = '' }: { count?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={`grid grid-cols-2 gap-3 ${className}`}>
      {Array.from({ length: count }, (_, i) => <Skeleton key={i} className="aspect-[4/5] w-full rounded-md" />)}
    </div>
  );
}

/**
 * Carrusel (`Rail`) de teselas de ancho fijo, con el alto exacto del carrusel real (incluido su `pb-1`),
 * para que al cargar no haya saltos. `kind`: `art` (teselas 4:5 de 156 px), `cover` (portadas 3:4 de 132 px con título debajo).
 */
export function SkeletonRail({ count = 3, className = '', kind = 'art' }: { count?: number; className?: string; kind?: 'art' | 'cover' }) {
  return (
    <div aria-hidden="true" className={`-mx-5 flex gap-3 overflow-hidden px-5 pb-1 md:mx-0 md:px-0 ${className}`}>
      {Array.from({ length: count }, (_, i) => kind === 'cover' ? (
        <div key={i} className="w-[132px] shrink-0">
          <Skeleton className="aspect-[3/4] w-full rounded-md" />
          <Skeleton className="mt-2 h-[13px] w-3/4" />
        </div>
      ) : (
        <Skeleton key={i} className="aspect-[4/5] w-[156px] shrink-0 rounded-md" />
      ))}
    </div>
  );
}

/** Mes del calendario: cabecera de mes, fila de días y 5 semanas de 7 celdas. */
export function SkeletonCalendar() {
  return (
    <div aria-hidden="true">
      <div className="mb-3 flex items-center justify-between"><Skeleton className="h-11 w-11 rounded-lg" /><Skeleton className="h-5 w-36" /><Skeleton className="h-11 w-11 rounded-lg" /></div>
      <Skeleton className="mx-auto mb-3 h-3 w-64" />
      <div className="min-h-[360px] grid grid-cols-7 content-start gap-1">
        {Array.from({ length: 35 }, (_, i) => <Skeleton key={i} className="h-[52px] w-full rounded-xl" />)}
      </div>
      <Skeleton className="mt-6 h-36 w-full rounded-md" />
    </div>
  );
}

/** Texto de lectura (Biblia, oraciones, documentos): título de capítulo y versículos en párrafos. */
export function SkeletonReader({ paragraphs = 3, className = '' }: { paragraphs?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={`space-y-6 ${className}`}>
      {Array.from({ length: paragraphs }, (_, i) => <SkeletonLines key={i} lines={i % 2 ? 4 : 5} />)}
    </div>
  );
}

export type LoadingVariant = 'list' | 'cards' | 'article' | 'hero' | 'calendar' | 'reader';

/**
 * Estado de carga: esqueleto con brillo que reproduce la forma real de la pantalla (sin saltos al cargar) y texto
 * solo para lectores de pantalla (rol status). `header` añade la cabecera (úsalo en `Suspense` de ruta; dentro de
 * un componente que ya pinta su cabecera, no).
 */
export function Loading({ children = 'Cargando…', rows = 3, variant = 'list', header = false, back = false, search = false }: {
  children?: ReactNode;
  rows?: number;
  variant?: LoadingVariant;
  header?: boolean;
  back?: boolean;
  search?: boolean;
}) {
  return (
    <div role="status" className="mx-auto max-w-read py-2">
      <span className="sr-only">{children}</span>
      {header && <SkeletonHeader back={back} subtitle={variant !== 'reader'} />}
      {search && <Skeleton className="mb-5 h-[52px] w-full rounded-2xl" />}
      {variant === 'list' && <SkeletonList rows={rows} />}
      {variant === 'cards' && <SkeletonCards count={Math.max(2, rows + 1)} />}
      {variant === 'hero' && (
        <>
          <SkeletonHero className="mb-6" />
          <SkeletonList rows={rows} />
        </>
      )}
      {variant === 'article' && (
        <>
          <SkeletonHero className="mb-6" art={false} />
          <SkeletonLines lines={5} className="mb-6" />
          <SkeletonLines lines={4} />
        </>
      )}
      {variant === 'calendar' && <SkeletonCalendar />}
      {variant === 'reader' && <SkeletonReader paragraphs={rows} />}
    </div>
  );
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Portada: cuadro (si hay) con velo para que el título se lea; respaldo: superficie lisa con filete del color litúrgico. */
export function Cover({ title, subtitle, icon = 'book', artKey, className = '' }: { title: ReactNode; subtitle?: ReactNode; seed?: string; icon?: string; artKey?: ArtKey; className?: string }) {
  const art = artKey ? artForAny(artKey) : null;
  return (
    <div className={`relative flex aspect-[3/4] flex-col justify-between overflow-hidden rounded-md border-t-2 border-t-lit p-3 ${art ? 'bg-night text-[#f0f0f4]' : 'border border-line border-t-2 bg-surface text-fg'} ${className}`}>
      {art && <ArtImage src={art.src} focus={art.focus} poi={art.poi} ratio={art.ratio} />}
      {art && <ArtScrim height="75%" />}
      <span className="relative opacity-60" aria-hidden>
        <SacredIcon name={icon} size={16} />
      </span>
      <div className="relative">
        <p className={`line-clamp-3 font-serif text-[1.02rem] font-semibold leading-tight ${art ? ART_TEXT_SHADOW : ''}`}>{title}</p>
        {subtitle && <p className={`mt-1 line-clamp-1 text-[11px] ${art ? 'text-white/80' : 'text-muted'}`}>{subtitle}</p>}
      </div>
    </div>
  );
}

/** Sección de ajustes: título pequeño sobre un grupo de filas. */
export function SettingsSection({ title, hint, children }: { title: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-2 px-1 text-[13px] font-semibold text-muted">{title}</h2>
      <div className="rounded-md border border-line bg-surface p-4 shadow-card">{children}</div>
      {hint && <p className="mt-2 px-1 text-[13px] text-muted">{hint}</p>}
    </section>
  );
}

/* ---- Arte (v2) ---- */

/** Imagen de arte para una clave, o superficie lisa si no hay. Rellena a su contenedor (posicionado). */
function ArtByKey({ artKey, blur = false, eager = false, sizes }: { artKey: ArtKey; blur?: boolean; eager?: boolean; sizes?: string }) {
  const art = artFor(artKey);
  if (!art) return <span className={`absolute inset-0 border-t-2 border-t-lit ${blur ? 'bg-night' : 'bg-surface'}`} aria-hidden />;
  return <ArtImage src={art.src} focus={art.focus} poi={art.poi} ratio={art.ratio} sizes={blur ? undefined : sizes} loading={eager ? 'eager' : 'lazy'} className={blur ? 'scale-110 blur-2xl' : ''} />;
}

/**
 * `sizes` de las tarjetas: las grandes ocupan el ancho de la columna (hasta 1072 px: max-w-6xl menos el relleno; con la
 * barra lateral, unas tres cuartas partes de la ventana); las pequeñas no piden HD.
 */
const BIG_SIZES = '(min-width: 1440px) 1072px, (min-width: 768px) 75vw, 100vw';
const ART_SIZES = { hero: BIG_SIZES, wide: BIG_SIZES, tile: '(min-width: 768px) 240px, 50vw' } as const;

const ART_SIZE = { hero: 'aspect-[16/10] w-full lg:aspect-[2/1] xl:aspect-[5/2]', tile: 'aspect-[4/5] w-[156px] shrink-0', wide: 'aspect-[16/9] w-full lg:aspect-[2/1] xl:aspect-[5/2]' } as const;

/** Tarjeta con arte a sangre y velo inferior bajo el texto; sin arte, superficie lisa con filete litúrgico. */
export function ArtCard({ artKey, title, subtitle, label, progress, size = 'tile', fluid, href, onClick, children, className = '' }: {
  artKey: ArtKey;
  title: ReactNode;
  subtitle?: ReactNode;
  label?: ReactNode;
  /** 0..1 */
  progress?: number;
  size?: 'hero' | 'tile' | 'wide';
  /** Tile a ancho del contenedor (cuadrículas) en vez de ancho fijo de carrusel. */
  fluid?: boolean;
  href?: string;
  onClick?: () => void;
  children?: ReactNode;
  className?: string;
}) {
  const big = size !== 'tile';
  const hasArt = !!artFor(artKey);
  const body = (
    <>
      <ArtByKey artKey={artKey} sizes={ART_SIZES[size]} />
      {hasArt && <ArtScrim height={big ? '78%' : '72%'} />}
      {label && <span className={`absolute left-2.5 top-2.5 max-w-[calc(100%-1.25rem)] truncate rounded-full px-2.5 py-1 text-[11px] font-medium leading-none ${hasArt ? 'bg-black/50 text-white/95 ring-1 ring-white/15 backdrop-blur-sm' : 'text-lit-text'}`}>{label}</span>}
      <span className={`absolute inset-x-0 bottom-0 block text-left ${hasArt ? 'text-white' : 'text-fg'} ${big ? 'p-4' : 'p-3'}`}>
        {/* line-clamp necesita display:-webkit-box: no combinar con `block` (lo anularía y el texto taparía la etiqueta). */}
        <span className={`text-balance font-serif font-semibold ${hasArt ? ART_TEXT_SHADOW : ''} ${big ? 'line-clamp-2 text-[1.45rem] leading-[1.15]' : 'line-clamp-3 text-[1rem] leading-[1.18]'}`}>{title}</span>
        {subtitle && <span className={`mt-1 ${hasArt ? `text-white/85 ${ART_TEXT_SHADOW}` : 'text-muted'} ${big ? 'line-clamp-2 text-[14px] leading-snug' : 'line-clamp-2 text-[12px] leading-snug'}`}>{subtitle}</span>}
        {children}
        {progress !== undefined && (
          <span className="mt-2.5 block h-1 overflow-hidden rounded-sm bg-white/25" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
            <span className="block h-full rounded-full bg-gold" style={{ width: `${Math.max(0, Math.min(1, progress)) * 100}%` }} />
          </span>
        )}
      </span>
    </>
  );
  const cls = `tap relative block overflow-hidden rounded-md border border-line bg-night shadow-card ${fluid && size === 'tile' ? 'aspect-[4/5] w-full' : ART_SIZE[size]} ${className}`;
  // Elemento compartido: al tocar, se guarda el rect y la imagen para que la ArtHeader de destino la haga crecer.
  const art = artFor(artKey);
  const mark = (e: MouseEvent<HTMLElement>) => markShared(e.currentTarget, art?.src, art ?? undefined);
  if (href) return <Link href={href} className={cls} onClick={mark}>{body}</Link>;
  if (onClick) return <button type="button" onClick={(e) => { mark(e); onClick(); }} className={cls}>{body}</button>;
  return <div className={cls}>{body}</div>;
}

/** Cabecera de pantalla inmersiva: cuadro nítido a sangre con velo de lectura bajo el título, siempre oscura. */
export function ArtHeader({ artKey, title, subtitle, eyebrow, meta, back, actions, children, className = '' }: {
  artKey: ArtKey;
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  /** Línea pequeña bajo el título (naturaleza, duración…). */
  meta?: ReactNode;
  back?: string | true;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const { h1Ref, sentinelRef, bar } = useCompactBar();
  // Destino del elemento compartido: si la imagen es la de la tarjeta tocada, crece hasta aquí (lib/motion/shared.ts).
  const artRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const artSrc = artFor(artKey)?.src;
  useLayoutEffect(() => {
    if (artRef.current) flyShared(artSrc, artRef.current, contentRef.current);
  }, [artSrc]);
  return (
    <>
    {bar}
    <header className={`theme-prayer relative -mx-5 -mt-[max(1.25rem,var(--sat))] mb-6 flex min-h-[19.5rem] flex-col overflow-hidden rounded-b-[28px] bg-night px-5 pb-6 pt-[max(1.25rem,var(--sat))] text-white md:bleed-x md:-mt-10 md:min-h-[17rem] md:rounded-none md:pt-10 ${className}`}>
      {/* Arte nítido y a opacidad completa, a sangre; respeta el `focus` del cuadro. Sin desenfoque. */}
      <div ref={artRef} className="absolute inset-0" aria-hidden>
        <ParallaxLayer>
          <ArtByKey artKey={artKey} eager sizes="100vw" />
        </ParallaxLayer>
      </div>
      {/* Velo superior suave (Volver/acciones) y velo de lectura abajo, donde va el texto. */}
      <span className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/55 to-transparent" aria-hidden />
      <ArtScrim height="82%" />
      <div ref={contentRef} className="relative flex flex-1 flex-col">
        <div className="flex min-h-[44px] items-center justify-between">
          {back ? <BackButton back={back} tone="light" /> : <span />}
          {actions && <div className="-mr-2 flex items-center gap-0.5 drop-shadow-[0_1px_3px_rgb(0_0_0/0.5)]">{actions}</div>}
        </div>
        {/* El botón va bajo el texto en el móvil y a su derecha en pantallas anchas. */}
        <div className="mt-auto pt-24 md:flex md:items-end md:justify-between md:gap-6">
          <div className="min-w-0 md:flex-1">
          {eyebrow && <p className={`mb-1 text-[12px] font-medium text-white/90 ${ART_TEXT_SHADOW}`}>{eyebrow}</p>}
          <h1 ref={h1Ref} className={`h-page ${ART_TEXT_SHADOW}`}>{title}</h1>
          <span ref={sentinelRef} aria-hidden="true" className="block h-0" />
          {subtitle && <p className={`mt-1.5 text-[15px] leading-relaxed text-white/90 ${ART_TEXT_SHADOW}`}>{subtitle}</p>}
          {meta && <div className="mt-3">{meta}</div>}
          {children && <div className="mt-4">{children}</div>}
          </div>
          <GalleryLink artKey={artKey} className="mt-4 md:mt-0" />
        </div>
      </div>
    </header>
    </>
  );
}

/** Contenedor oscuro inmersivo para superficies de oración: fuerza la paleta oscura y sangra hasta los bordes. */
export function PrayerScreen({ children, artKey, className = '', focus = false }: { children: ReactNode; artKey?: ArtKey; className?: string; /** Modo oración: al leer se retiran las barras (lib/motion/focusMode.ts). */ focus?: boolean }) {
  useReadingFocus(focus);
  return (
    <div className={`theme-prayer relative -mx-5 -mb-[calc(7rem+var(--sab))] -mt-[max(1.25rem,var(--sat))] min-h-dvh overflow-hidden px-5 pb-[calc(7rem+var(--sab))] pt-[max(1.25rem,var(--sat))] md:bleed-x md:-mb-16 md:-mt-10 md:pb-16 md:pt-10 ${className}`}>
      {artKey && (
        // Solo se ve nítida la mitad superior (luego se funde al fondo): la cara se coloca a un 30 % de la altura.
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[18rem] md:h-80" style={{ ['--art-ay' as string]: 0.3 }} aria-hidden>
          <ArtByKey artKey={artKey} eager sizes="100vw" />
          {/* Velo superior para Volver/acciones y fundido al fondo antes de que empiece el texto de la oración. */}
          <span className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgb(0 0 0 / 0.3) 0%, rgb(0 0 0 / 0.45) 22%, rgb(0 0 0 / 0.72) 45%, rgb(var(--bg) / 0.88) 70%, rgb(var(--bg)) 100%)' }} />
        </div>
      )}
      <div className="relative">{children}</div>
    </div>
  );
}
