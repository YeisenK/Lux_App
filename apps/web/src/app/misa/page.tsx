import { Suspense } from 'react';
import type { Metadata } from 'next';
import { MisaPage } from '@/components/mass/MisaPage';

export const metadata: Metadata = { title: 'La Santa Misa' };

export default function Page() {
  return (
    <Suspense fallback={<p className="text-muted">Cargando…</p>}>
      <MisaPage />
    </Suspense>
  );
}
