import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Guardados } from '@/components/guardados/Guardados';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Guardados' };
export default function Page() {
  return (
    <Suspense fallback={<Loading header rows={5} />}>
      <Guardados />
    </Suspense>
  );
}
