import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Reader } from '@/components/Reader';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Leer' };

export default function Page() {
  return (
    <Suspense fallback={<Loading variant="reader" header rows={4} />}>
      <Reader />
    </Suspense>
  );
}
