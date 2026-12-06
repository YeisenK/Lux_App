import { Suspense } from 'react';
import { Today } from '@/components/Today';
import { Loading } from '@/components/ui';

export const metadata = { title: 'Hoy' };

export default function Page() {
  return (
    <Suspense fallback={<Loading variant="hero" header back />}>
      <Today />
    </Suspense>
  );
}
