'use client';
/** Cabecera común de las pantallas de entrada de las prácticas (oscuras e inmersivas). */
import type { ReactNode } from 'react';
import { PrayerScreen, ScreenHeader, EmptyState, GalleryLink } from '../ui';

export function PracticeScreen({ artKey, title, subtitle, back = '/orar/', children }: { artKey: string; title: string; subtitle?: ReactNode; back?: string; children: ReactNode }) {
  return (
    <PrayerScreen artKey={artKey} focus>
      <div className="mx-auto max-w-read">
        <ScreenHeader back={back} title={title} subtitle={subtitle} actions={<GalleryLink artKey={artKey} compact className="mr-2" />} />
        {children}
      </div>
    </PrayerScreen>
  );
}

export function PreparingNotice() {
  return <EmptyState title="Preparando el devocionario…">Las prácticas guiadas se están instalando. Vuelve en unos instantes.</EmptyState>;
}
