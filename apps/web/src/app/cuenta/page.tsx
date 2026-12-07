import type { Metadata } from 'next';
import { CuentaView } from '@/components/account/CuentaView';

export const metadata: Metadata = { title: 'Cuenta' };
export default function Page() {
  return <CuentaView />;
}
