import { PrayerScreen, Loading } from '@/components/ui';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { RoutinesPage } from '@/components/prayer/RoutinesPage';

export const metadata: Metadata = { title: 'Mis rutinas' };
export default function Page() {
  return (
    <PrayerScreen>
      <Suspense fallback={<Loading header back rows={4} />}>
        <RoutinesPage />
      </Suspense>
    </PrayerScreen>
  );
}
