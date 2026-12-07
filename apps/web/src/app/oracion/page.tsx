import { PrayerScreen, Loading } from '@/components/ui';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { PrayerReader } from '@/components/prayer/PrayerReader';

export const metadata: Metadata = { title: 'Oración' };
export default function Page() {
  return (
    <PrayerScreen focus>
      <Suspense fallback={<Loading variant="article" header back />}>
        <PrayerReader />
      </Suspense>
    </PrayerScreen>
  );
}
