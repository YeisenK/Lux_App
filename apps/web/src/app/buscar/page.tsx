import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Search } from '@/components/Search';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Buscar' };
export default function Page() {
  return (
    <Suspense fallback={<Loading header search rows={5} />}>
      <Search />
    </Suspense>
  );
}
