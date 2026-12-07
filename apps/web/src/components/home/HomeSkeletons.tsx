/**
 * Esqueletos de las tarjetas dinámicas del Inicio: misma forma y alto aproximado que la tarjeta real,
 * para que al cargar no haya saltos. Ver docs/DISENO.md («Esqueletos de carga»).
 */
import { Skeleton, SkeletonLines } from '../ui';

/** Cabecera litúrgica compacta + tarjeta del Evangelio/versículo (TodayCard). */
export function TodaySkeleton() {
  return (
    <div className="mb-8" aria-hidden="true" data-testid="skeleton-today">
      <div className="rounded-md border border-line border-t-2 border-t-line bg-surface p-4 shadow-card">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="mt-2.5 h-[1.3rem] w-3/5 rounded-md" />
        <Skeleton className="mt-3 h-3 w-48" />
      </div>
      <div className="mt-3 rounded-md border border-line bg-surface p-4 shadow-card">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="mt-3 h-5 w-24 rounded-md" />
        <SkeletonLines lines={4} className="mt-4" />
        <Skeleton className="mt-4 h-4 w-12" />
      </div>
    </div>
  );
}

/** Tarjeta de arte grande (santo del día, Rosario…) con su enlace inferior. */
export function HeroSkeleton({ link = true, className = 'mb-8' }: { link?: boolean; className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      <div className="relative aspect-[16/10] w-full lg:aspect-[2/1] xl:aspect-[5/2] overflow-hidden rounded-md border border-line bg-surface shadow-card">
        <Skeleton className="absolute inset-0 rounded-none opacity-60" />
        <div className="absolute inset-x-4 bottom-4">
          <Skeleton className="h-6 w-3/5 rounded-md" />
          <Skeleton className="mt-2.5 h-3 w-4/5" />
          <Skeleton className="mt-2 h-3 w-2/3" />
        </div>
      </div>
      {link && <Skeleton className="ml-auto mt-3 h-3.5 w-28" />}
    </div>
  );
}

/** Tarjeta plana con filete (tiempo litúrgico). */
export function FlatCardSkeleton({ className = 'mb-8' }: { className?: string }) {
  return (
    <div className={`rounded-md border border-line border-t-2 border-t-line bg-surface p-5 shadow-card ${className}`} aria-hidden="true">
      <Skeleton className="h-3 w-44" />
      <Skeleton className="mt-3 h-6 w-2/3 rounded-md" />
      <SkeletonLines lines={2} className="mt-4" />
    </div>
  );
}

/** Sección con título y filas (Tal día como hoy). */
export function SectionRowsSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="mb-8" aria-hidden="true">
      <Skeleton className="mb-3 h-5 w-40 rounded-md" />
      <div className="divide-y divide-line overflow-hidden rounded-md border border-line bg-surface shadow-card">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex min-h-[64px] items-center gap-3 px-4 py-3">
            <span className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Mi oración de hoy: título, progreso, botón y carril de oraciones. */
export function AgendaSkeleton() {
  return (
    <div className="mb-8" aria-hidden="true">
      <div className="mb-3 flex items-center justify-between"><Skeleton className="h-5 w-44 rounded-md" /><Skeleton className="h-4 w-20" /></div>
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-3 h-12 w-full rounded-lg" />
      <div className="-mx-5 mt-3 flex gap-3 overflow-hidden px-5 md:mx-0 md:px-0">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="aspect-[4/5] w-[156px] shrink-0 rounded-md" />)}
      </div>
    </div>
  );
}
