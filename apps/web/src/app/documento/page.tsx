import { Suspense } from 'react';
import type { Metadata } from 'next';
import { DocumentReader } from '@/components/DocumentReader';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Documento' };
export default function Page() {
  return (
    <Suspense fallback={<Loading variant="article" header back />}>
      <DocumentReader />
    </Suspense>
  );
}
