'use client';
/** /educadores/: sin sesión invita a entrar; sin rol, explicación y solicitud; con rol, catálogo (docs/PLAN_EDUCADORES.md, E3). */
import Link from 'next/link';
import { EmptyState, Loading, PageHeader } from '@/components/ui';
import { useAccount } from '@/lib/account/session';
import { useAccountsMode } from '@/lib/account/useAccountsMode';
import { hasEducatorAccess } from '@/lib/account/roles';
import { Catalog } from './Catalog';
import { RequestPanel } from './RequestPanel';

export function EducatorsHome() {
  const mode = useAccountsMode();
  const { status, user } = useAccount();
  const title = <PageHeader title="Educadores" back={true} subtitle="Material de apoyo para enseñar filosofía y teología." />;
  if (mode === 'off') return <div>{title}<EmptyState title="No disponible">Esta versión de Lux no usa cuentas.</EmptyState></div>;
  if (status === 'loading') return <Loading header back>Cargando…</Loading>;
  if (!user) {
    return (
      <div>
        {title}
        <EmptyState title="Inicia sesión" action={<Link href="/entrar/?next=/educadores/" className="btn btn-primary">Entrar</Link>}>
          Para ver el material de educadores o pedir acceso necesitas una cuenta.
        </EmptyState>
      </div>
    );
  }
  return <div>{title}{hasEducatorAccess(user) ? <Catalog /> : <RequestPanel />}</div>;
}
