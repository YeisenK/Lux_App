import { Suspense } from 'react';
import type { Metadata } from 'next';
import { RoutineRoute } from '@/components/routine/RoutineRoute';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Rezar la rutina' };

export default function Page() {
  return (
    <Suspense fallback={<Loading variant="article" header back />}>
      <RoutineRoute />
    </Suspense>
  );
}
