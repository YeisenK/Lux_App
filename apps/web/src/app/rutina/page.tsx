import { PrayerScreen, Loading } from '@/components/ui';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { RoutineEditor } from '@/components/prayer/RoutineEditor';

export const metadata: Metadata = { title: 'Rutina' };
export default function Page() {
  return (
    <PrayerScreen>
      <Suspense fallback={<Loading variant="article" header back />}>
        <RoutineEditor />
      </Suspense>
    </PrayerScreen>
  );
}
