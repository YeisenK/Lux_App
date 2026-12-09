'use client';
import { useQuery } from '@tanstack/react-query';
import { Banner, Loading } from '@/components/ui';
import { adminApi } from '@/lib/admin/api';
import { errorMessage } from '@/lib/account/api';
import { SignupsChart } from './SignupsChart';

export function AdminOverview() {
  const q = useQuery({ queryKey: ['admin', 'stats'], queryFn: adminApi.stats, retry: false });
  if (q.isPending) return <Loading>Cargando el resumen…</Loading>;
  if (q.isError) return <Banner tone="error">{errorMessage(q.error)}</Banner>;
  const s = q.data;
  const cards: [string, number][] = [
    ['Cuentas', s.users], ['Verificadas', s.verified], ['Educadores', s.educators], ['Administradores', s.admins],
    ['Solicitudes pendientes', s.pendingRequests], ['Activas (30 días)', s.active30d],
  ];
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3" data-testid="admin-cards">
        {cards.map(([label, n]) => (
          <div key={label} className="rounded-md border border-line bg-surface px-4 py-3 shadow-card">
            <dd className="text-[1.6rem] font-semibold leading-none tabular-nums">{n}</dd>
            <dt className="mt-2 text-[12px] text-muted">{label}</dt>
          </div>
        ))}
      </dl>
      <section aria-label="Altas por semana" className="rounded-md border border-line bg-surface p-4 shadow-card">
        <h2 className="mb-2 text-[15px] font-semibold">Altas por semana (12 semanas)</h2>
        <SignupsChart data={s.signupsByWeek} />
      </section>
    </div>
  );
}
