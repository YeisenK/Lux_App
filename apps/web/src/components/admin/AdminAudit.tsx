'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Banner, EmptyState, Loading } from '@/components/ui';
import { adminApi, auditAction, auditDetail, auditWho } from '@/lib/admin/api';
import { errorMessage } from '@/lib/account/api';
import { fmtDateTime } from './format';

export function AdminAudit() {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ['admin', 'audit', page], queryFn: () => adminApi.audit(page), retry: false });
  if (q.isPending) return <Loading>Cargando el registro…</Loading>;
  if (q.isError) return <Banner tone="error">{errorMessage(q.error)}</Banner>;
  const { entries } = q.data;
  if (!entries.length && page === 1) return <EmptyState title="Sin actividad registrada">Las acciones de administración aparecerán aquí.</EmptyState>;
  return (
    <div>
      <div className="overflow-x-auto rounded-md border border-line bg-surface shadow-card">
        <table className="w-full text-left text-[13px]">
          <caption className="sr-only">Registro de acciones de administración</caption>
          <thead className="bg-sunken text-muted">
            <tr><th scope="col" className="px-3 py-2">Fecha</th><th scope="col" className="px-3 py-2">Quién</th><th scope="col" className="px-3 py-2">Acción</th><th scope="col" className="px-3 py-2">Sobre</th><th scope="col" className="px-3 py-2">Detalle</th></tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className="border-t border-line align-top">
                <td className="whitespace-nowrap px-3 py-2">{fmtDateTime(e.createdAt)}</td>
                <td className="px-3 py-2">{auditWho(e.actor)}</td>
                <td className="px-3 py-2 font-medium">{auditAction(e.action)}</td>
                <td className="px-3 py-2">{e.target ? auditWho(e.target) : '—'}</td>
                <td className="px-3 py-2 text-muted">{auditDetail(e.detail)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <button type="button" className="btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
        <span className="text-[13px] text-muted">Página {page}</span>
        <button type="button" className="btn" disabled={entries.length === 0} onClick={() => setPage(page + 1)}>Siguiente</button>
      </div>
    </div>
  );
}
