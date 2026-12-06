import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Compare } from '@/components/Compare';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Comparar' };
export default function Page() {
  return (
    <Suspense fallback={<Loading variant="reader" header back />}>
      <Compare />
    </Suspense>
  );
}
