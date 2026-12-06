import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AdoracionPage } from '@/components/spiritual/AdoracionPage';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Hora Santa y adoración' };

export default function Page() {
  return (
    <Suspense fallback={<Loading variant="article" header back />}>
      <AdoracionPage />
    </Suspense>
  );
}
