import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Loading } from '@/components/ui';
import { ItemView } from '@/components/educators/ItemView';

export const metadata: Metadata = { title: 'Educadores' };
export default function Page() {
  return (
    <Suspense fallback={<Loading variant="article" header back />}>
      <ItemView />
    </Suspense>
  );
}
