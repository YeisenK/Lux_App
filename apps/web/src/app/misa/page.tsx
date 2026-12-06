import { Suspense } from 'react';
import type { Metadata } from 'next';
import { MisaPage } from '@/components/mass/MisaPage';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'La Santa Misa' };

export default function Page() {
  return (
    <Suspense fallback={<Loading variant="hero" header back />}>
      <MisaPage />
    </Suspense>
  );
}
