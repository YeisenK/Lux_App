import { Suspense } from 'react';
import type { Metadata } from 'next';
import { DiscoverSaint } from '@/components/saints/DiscoverSaint';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Descubre a tu santo amigo' };
export default function Page() {
  return (
    <Suspense fallback={<Loading header back rows={6} />}>
      <DiscoverSaint />
    </Suspense>
  );
}
