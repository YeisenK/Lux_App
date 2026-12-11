import { Suspense } from 'react';
import type { Metadata } from 'next';
import { SaintExplorer } from '@/components/saints/SaintExplorer';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Explorar santos' };
export default function Page() {
  return (
    <Suspense fallback={<Loading header back rows={6} />}>
      <SaintExplorer />
    </Suspense>
  );
}
