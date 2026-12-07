import { PrayerScreen, Loading } from '@/components/ui';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { NovenaDetail } from '@/components/prayer/NovenaDetail';

export const metadata: Metadata = { title: 'Novena' };
export default function Page() {
  return (
    <PrayerScreen focus>
      <Suspense fallback={<Loading variant="article" header back />}>
        <NovenaDetail />
      </Suspense>
    </PrayerScreen>
  );
}
