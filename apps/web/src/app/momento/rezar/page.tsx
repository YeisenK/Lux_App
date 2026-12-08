import { Loading } from '@/components/ui';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { MomentGuideRoute } from '@/components/seasons/MomentGuide';

export const metadata: Metadata = { title: 'Rezo guiado' };
export default function Page() {
  return (
    <Suspense fallback={<Loading variant="article" header back />}>
      <MomentGuideRoute />
    </Suspense>
  );
}
