import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ExamenPage } from '@/components/spiritual/ExamenPage';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Examen de conciencia' };

export default function Page() {
  return (
    <Suspense fallback={<Loading variant="article" header back />}>
      <ExamenPage />
    </Suspense>
  );
}
