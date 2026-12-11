import { Suspense } from 'react';
import type { Metadata } from 'next';
import { CompanionsPage } from '@/components/saints/CompanionsPage';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Santos que te acompañan' };
export default function Page() {
  return (
    <Suspense fallback={<Loading header back rows={6} />}>
      <CompanionsPage />
    </Suspense>
  );
}
