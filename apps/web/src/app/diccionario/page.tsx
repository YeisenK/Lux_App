import { Suspense } from 'react';
import type { Metadata } from 'next';
import { DictionaryView } from '@/components/formation/Dictionary';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Diccionario' };
export default function Page() {
  return (
    <Suspense fallback={<Loading header back search rows={6} />}>
      <DictionaryView />
    </Suspense>
  );
}
