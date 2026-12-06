import { Suspense } from 'react';
import type { Metadata } from 'next';
import { DocumentosView } from '@/components/formation/Formation';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Documentos' };
export default function Page() {
  return (
    <Suspense fallback={<Loading header back rows={6} />}>
      <DocumentosView />
    </Suspense>
  );
}
