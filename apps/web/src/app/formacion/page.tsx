import { Suspense } from 'react';
import type { Metadata } from 'next';
import { FormationHome } from '@/components/formation/Formation';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Formación' };
export default function Page() {
  return (
    <Suspense fallback={<Loading header rows={6} />}>
      <FormationHome />
    </Suspense>
  );
}
