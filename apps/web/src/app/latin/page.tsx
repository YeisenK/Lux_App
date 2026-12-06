import { Suspense } from 'react';
import type { Metadata } from 'next';
import { LatinView } from '@/components/formation/Latin';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Latín eclesiástico' };
export default function Page() {
  return (
    <Suspense fallback={<Loading header back rows={6} />}>
      <LatinView />
    </Suspense>
  );
}
