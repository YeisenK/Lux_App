'use client';
/** Piezas comunes de las pantallas de santos. */
import type { ReactNode } from 'react';
import type { Saint } from '@bc/shared';
import { saintArt, saintPageHref } from '@/lib/saints/view';
import { ArtCard } from '../ui';

/** Recordatorio doctrinal breve: los santos acompañan; solo Dios es adorado. */
export function CommunionNote({ className = '' }: { className?: string }) {
  return (
    <p className={`max-w-[68ch] text-[13px] leading-relaxed text-muted ${className}`} data-testid="communion-note">
      Los santos son hermanos nuestros en la fe: aprendemos de su vida y les pedimos que recen por nosotros. Los veneramos; la adoración es solo para Dios, y Jesucristo es el único mediador entre Dios y los hombres (1 Tm 2,5). Véase el Catecismo, 956-957 y 971.
    </p>
  );
}

export function SaintTile({ saint, from, label, onClick }: { saint: Saint; from: string; label?: ReactNode; onClick?: () => void }) {
  return <ArtCard artKey={saintArt(saint)} title={saint.name} subtitle={saint.summary} label={label} fluid {...(onClick ? { onClick } : { href: saintPageHref(saint.id, from) })} />;
}

export function SaintGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{children}</div>;
}
