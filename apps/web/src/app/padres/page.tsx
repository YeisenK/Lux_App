import { Suspense } from 'react';
import type { Metadata } from 'next';
import { FathersScreen } from '@/components/fathers/FathersScreen';
import { Loading } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Padres y Doctores',
  description: 'Los Padres de la Iglesia y los 38 Doctores: biografías, ideas, obras y citas verificadas.',
};

export default function Page() {
  return (
    <Suspense fallback={<Loading header search rows={6} />}>
      <FathersScreen />
    </Suspense>
  );
}
