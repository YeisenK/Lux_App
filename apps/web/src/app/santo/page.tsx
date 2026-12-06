import { Suspense } from 'react';
import type { Metadata } from 'next';
import { SaintDetail } from '@/components/saints/SaintDetail';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Santo' };
export default function Page() {
  return (
    <Suspense fallback={<Loading header search rows={6} />}>
      <SaintDetail />
    </Suspense>
  );
}
