import type { Metadata } from 'next';
import { VerificarView } from '@/components/account/AuthViews';

export const metadata: Metadata = { title: 'Verificar correo' };
export default function Page() {
  return <VerificarView />;
}
