import type { Metadata } from 'next';
import { RecuperarView } from '@/components/account/AuthViews';

export const metadata: Metadata = { title: 'Recuperar contraseña' };
export default function Page() {
  return <RecuperarView />;
}
