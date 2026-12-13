import type { Metadata } from 'next';
import { InMemory } from '@/components/memorials/InMemory';

export const metadata: Metadata = { title: 'En memoria' };
export default function Page() {
  return <InMemory />;
}
