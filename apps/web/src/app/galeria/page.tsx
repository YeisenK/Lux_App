import { Suspense } from 'react';
import { Loading } from '@/components/ui';
import type { Metadata } from 'next';
import { Gallery } from '@/components/gallery/Gallery';

export const metadata: Metadata = { title: 'Galería' };
export default function Page() {
  return (
    <Suspense fallback={<Loading header back />}>
      <Gallery />
    </Suspense>
  );
}
