import type { Metadata } from 'next';
import { RestablecerView } from '@/components/account/AuthViews';

export const metadata: Metadata = { title: 'Nueva contraseña' };
export default function Page() {
  return <RestablecerView />;
}
