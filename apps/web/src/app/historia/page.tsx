import { Suspense } from 'react';
import type { Metadata } from 'next';
import { HistoryScreen } from '@/components/history/HistoryScreen';
import { Loading } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Historia de la Iglesia',
  description: 'Línea de tiempo de la Iglesia desde Pentecostés hasta hoy, con atención a México y América Latina.',
};

export default function Page() {
  return (
    <Suspense fallback={<Loading header search rows={6} />}>
      <HistoryScreen />
    </Suspense>
  );
}
