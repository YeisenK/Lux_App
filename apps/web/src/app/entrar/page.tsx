import type { Metadata } from 'next';
import { EntrarView } from '@/components/account/AuthViews';

export const metadata: Metadata = { title: 'Entrar' };
export default function Page() {
  return <EntrarView />;
}
