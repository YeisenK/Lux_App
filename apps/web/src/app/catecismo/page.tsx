import { Suspense } from 'react';
import type { Metadata } from 'next';
import { CatecismoView } from '@/components/formation/Formation';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Catecismo' };
export default function Page() {
  return (
    <Suspense fallback={<Loading header back search rows={6} />}>
      <CatecismoView />
    </Suspense>
  );
}
