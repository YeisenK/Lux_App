import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ShrinesScreen } from '@/components/shrines/ShrinesScreen';
import { Loading } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Santuarios',
  description: 'Basílicas, catedrales y santuarios católicos de México, América Latina, España y el mundo.',
};

export default function Page() {
  return (
    <Suspense fallback={<Loading header search rows={5} />}>
      <ShrinesScreen />
    </Suspense>
  );
}
