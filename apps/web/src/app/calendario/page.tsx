import { Suspense } from 'react';
import type { Metadata } from 'next';
import { CalendarView } from '@/components/calendar/CalendarView';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Calendario litúrgico' };
export default function Page() {
  return (
    <Suspense fallback={<Loading variant="calendar" header />}>
      <CalendarView />
    </Suspense>
  );
}
