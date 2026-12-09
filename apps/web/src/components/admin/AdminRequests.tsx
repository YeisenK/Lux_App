'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Banner, EmptyState, Loading } from '@/components/ui';
import { adminApi, type AdminRequest } from '@/lib/admin/api';
import { errorMessage } from '@/lib/account/api';
import { toast } from '@/lib/toast';
import { ConfirmAction } from './ConfirmAction';
import { fmtDate } from './format';

export function AdminRequests() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'requests'], queryFn: () => adminApi.requests('pending'), retry: false });
  const [sel, setSel] = useState<{ req: AdminRequest; approve: boolean } | null>(null);

  if (q.isPending) return <Loading>Cargando solicitudes…</Loading>;
  if (q.isError) return <Banner tone="error">{errorMessage(q.error)}</Banner>;
  const list = q.data.requests;
  if (!list.length) return <EmptyState title="Sin solicitudes pendientes">Cuando alguien pida ser educador, aparecerá aquí.</EmptyState>;

  return (
    <div>
      <ul className="space-y-3" data-testid="admin-requests">
        {list.map((r) => (
          <li key={r.id} className="rounded-md border border-line bg-surface p-4 shadow-card">
            <p className="font-medium">{r.user.name ? `${r.user.name} · ` : ''}{r.user.email}</p>
            <p className="text-[13px] text-muted">{r.institution} · {r.level} · {fmtDate(r.createdAt)}</p>
            <p className="mt-2 whitespace-pre-line text-[14px]">{r.reason}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" className="btn btn-primary" onClick={() => setSel({ req: r, approve: true })}>Aprobar</button>
              <button type="button" className="btn" onClick={() => setSel({ req: r, approve: false })}>Rechazar</button>
            </div>
          </li>
        ))}
      </ul>
      <ConfirmAction
        open={!!sel}
        title={sel?.approve ? 'Aprobar solicitud' : 'Rechazar solicitud'}
        confirmLabel={sel?.approve ? 'Aprobar' : 'Rechazar'}
        withNote
        noteLabel={sel?.approve ? 'Nota para la persona (opcional)' : 'Motivo para la persona (opcional)'}
        onConfirm={async (password, note) => {
          await adminApi.decide(sel!.req.id, sel!.approve, note, password);
          toast(sel!.approve ? 'Solicitud aprobada.' : 'Solicitud rechazada.');
          await Promise.all(['requests', 'stats', 'users', 'audit'].map((k) => qc.invalidateQueries({ queryKey: ['admin', k] })));
        }}
        onClose={() => setSel(null)}
      >
        {sel && <p>{sel.req.user.email} · {sel.req.institution}. Escribe tu contraseña para confirmar.</p>}
      </ConfirmAction>
    </div>
  );
}
