import { Suspense } from 'react';
import { RosaryRoute } from '@/components/rosary/RosaryRoute';
import { Loading } from '@/components/ui';

export const metadata = { title: 'Santo Rosario' };

export default function Page() {
  return (
    <Suspense fallback={<Loading variant="hero" header back />}>
      <RosaryRoute />
    </Suspense>
  );
}
