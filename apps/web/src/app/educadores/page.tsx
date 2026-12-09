import type { Metadata } from 'next';
import { EducatorsHome } from '@/components/educators/EducatorsHome';

export const metadata: Metadata = { title: 'Educadores' };
export default function Page() {
  return <EducatorsHome />;
}
