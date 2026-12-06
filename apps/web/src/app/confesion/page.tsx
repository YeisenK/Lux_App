import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ConfesionPage } from '@/components/spiritual/ConfesionPage';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Guía de la confesión' };

export default function Page() {
  return (
    <Suspense fallback={<Loading variant="article" header back />}>
      <ConfesionPage />
    </Suspense>
  );
}
