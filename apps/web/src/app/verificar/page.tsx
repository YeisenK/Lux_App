import type { Metadata } from 'next';
import { VerificarView } from '@/components/account/AuthViews';

// El enlace del correo lleva un token en la URL: ni `Referer` ni robots.
export const metadata: Metadata = { title: 'Verificar correo', referrer: 'no-referrer', robots: { index: false, follow: false } };
export default function Page() {
  return <VerificarView />;
}
