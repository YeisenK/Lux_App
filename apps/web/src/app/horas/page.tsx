import { Suspense } from 'react';
import type { Metadata } from 'next';
import { HorasRoute } from '@/components/hours/HorasRoute';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Oración de las Horas' };

export default function Page() {
  return (
    <Suspense fallback={<Loading variant="hero" header rows={4} />}>
      <HorasRoute />
    </Suspense>
  );
}
