import { Suspense } from 'react';
import type { Metadata } from 'next';
import { MemorialGuide } from '@/components/memorials/MemorialGuide';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'En memoria: rezar' };
export default function Page() {
  return (
    <Suspense fallback={<Loading header rows={4} />}>
      <MemorialGuide />
    </Suspense>
  );
}
