import type { Metadata } from 'next';
import { InMemoryAbout } from '@/components/memorials/InMemoryAbout';

export const metadata: Metadata = { title: 'En memoria: para entender' };
export default function Page() {
  return <InMemoryAbout />;
}
