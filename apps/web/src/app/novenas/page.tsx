import { PrayerScreen, Loading } from '@/components/ui';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { NovenasPage } from '@/components/prayer/NovenasPage';

export const metadata: Metadata = { title: 'Novenas' };
export default function Page() {
  return (
    <PrayerScreen>
      <Suspense fallback={<Loading variant="cards" header back />}>
        <NovenasPage />
      </Suspense>
    </PrayerScreen>
  );
}
