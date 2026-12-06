import type { Metadata } from 'next';
import { BookletScreen } from '@/components/mass/BookletScreen';

export const metadata: Metadata = { title: 'Librito de la Misa' };

export default function Page() {
  return <BookletScreen />;
}
