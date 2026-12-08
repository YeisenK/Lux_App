import { PrayerScreen, Loading } from '@/components/ui';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { GraceMomentDetail } from '@/components/seasons/GraceMoment';

export const metadata: Metadata = { title: 'Momento de gracia' };
export default function Page() {
  return (
    <PrayerScreen focus>
      <Suspense fallback={<Loading variant="article" header back />}>
        <GraceMomentDetail />
      </Suspense>
    </PrayerScreen>
  );
}
