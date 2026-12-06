import { Suspense } from 'react';
import type { Metadata } from 'next';
import { BookReader } from '@/components/library/BookReader';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Libro' };
export default function Page() {
  return (
    <Suspense fallback={<Loading variant="reader" header back />}>
      <BookReader />
    </Suspense>
  );
}
