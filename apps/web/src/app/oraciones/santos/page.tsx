import { PrayerScreen, Loading } from '@/components/ui';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { SaintDevotions } from '@/components/prayer/SaintDevotions';

export const metadata: Metadata = { title: 'Devociones por santo' };
export default function Page() {
  return (
    <PrayerScreen>
      <Suspense fallback={<Loading header back search rows={6} />}>
        <SaintDevotions />
      </Suspense>
    </PrayerScreen>
  );
}
