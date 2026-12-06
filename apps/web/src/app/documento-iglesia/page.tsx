import { Suspense } from 'react';
import type { Metadata } from 'next';
import { DocumentoIglesiaView } from '@/components/formation/Formation';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Documento de la Iglesia' };
export default function Page() {
  return (
    <Suspense fallback={<Loading variant="article" header back />}>
      <DocumentoIglesiaView />
    </Suspense>
  );
}
