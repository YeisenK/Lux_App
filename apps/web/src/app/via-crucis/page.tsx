import { Suspense } from 'react';
import type { Metadata } from 'next';
import { StationsPage } from '@/components/spiritual/StationsPage';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Vía Crucis' };

export default function Page() {
  return (
    <Suspense fallback={<Loading variant="article" header back />}>
      <StationsPage route="/via-crucis/" ids={['via-crucis', 'via-crucis-biblico']} title="Vía Crucis" artKey="category:devociones" closingText="«Te adoramos, Cristo, y te bendecimos, que por tu santa cruz redimiste al mundo.»" />
    </Suspense>
  );
}
