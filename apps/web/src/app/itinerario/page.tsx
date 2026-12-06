import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ItinerarioView } from '@/components/formation/Formation';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Itinerario' };
export default function Page() {
  return (
    <Suspense fallback={<Loading header back rows={5} />}>
      <ItinerarioView />
    </Suspense>
  );
}
