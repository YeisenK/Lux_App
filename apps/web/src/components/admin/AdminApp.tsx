'use client';
/**
 * /admin/: panel de cuentas (docs/PLAN_EDUCADORES.md, E2). Sin enlace en ningún menú. No existe en la app de Android
 * ni con las cuentas apagadas. Solo con rol `admin`. Nunca muestra datos sincronizados.
 */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { EmptyState, Loading, PageHeader, Tabs } from '@/components/ui';
import { useAccount } from '@/lib/account/session';
import { useAccountsMode } from '@/lib/account/useAccountsMode';
import { useIsNative } from '@/lib/account/useIsNative';
import { isAdmin } from '@/lib/account/roles';
import { AdminOverview } from './AdminOverview';
import { AdminAccounts } from './AdminAccounts';
import { AdminRequests } from './AdminRequests';
import { AdminAudit } from './AdminAudit';

type Tab = 'resumen' | 'cuentas' | 'solicitudes' | 'registro';

export function AdminApp() {
  const mode = useAccountsMode();
  const native = useIsNative();
  const { status, user } = useAccount();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('resumen');

  // En Android el panel no existe.
  useEffect(() => { if (native) router.replace('/'); }, [native, router]);

  if (native) return null;
  if (mode === 'off') return <EmptyState title="No disponible">Esta versión de Lux no usa cuentas.</EmptyState>;
  if (status === 'loading') return <Loading header>Comprobando tu acceso…</Loading>;
  if (!user || !isAdmin(user)) {
    return (
      <EmptyState title="No tienes acceso" action={!user ? <Link href="/entrar/?next=/admin/" className="btn btn-primary">Entrar</Link> : <Link href="/" className="btn">Ir al inicio</Link>}>
        Esta sección es solo para administradores.
      </EmptyState>
    );
  }
  return (
    <div>
      <PageHeader title="Administración" subtitle="Cuentas, solicitudes y registro. Aquí no se ve nada de lo que la gente sincroniza." />
      <Tabs
        label="Secciones del panel"
        value={tab}
        onChange={setTab}
        fill
        className="mb-5"
        options={[{ value: 'resumen', label: 'Resumen' }, { value: 'cuentas', label: 'Cuentas' }, { value: 'solicitudes', label: 'Solicitudes' }, { value: 'registro', label: 'Registro' }]}
      />
      {tab === 'resumen' && <AdminOverview />}
      {tab === 'cuentas' && <AdminAccounts />}
      {tab === 'solicitudes' && <AdminRequests />}
      {tab === 'registro' && <AdminAudit />}
    </div>
  );
}
