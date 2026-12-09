'use client';
import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Banner, EmptyState, Loading } from '@/components/ui';
import { adminApi, type AdminRole, type AdminUserRow, type UsersQuery } from '@/lib/admin/api';
import { errorMessage } from '@/lib/account/api';
import { toast } from '@/lib/toast';
import { ConfirmAction } from './ConfirmAction';
import { fmtDate, fmtDateTime, ROLE_LABEL } from './format';

type Act = 'educator' | 'user' | 'verify' | 'logout';

export function AdminAccounts() {
  const [text, setText] = useState('');
  const [filters, setFilters] = useState<UsersQuery>({ q: '', role: '', verified: '', page: 1 });
  const [openId, setOpenId] = useState<number | string | null>(null);
  const q = useQuery({ queryKey: ['admin', 'users', filters], queryFn: () => adminApi.users(filters), retry: false, placeholderData: (p) => p });

  if (openId !== null) return <UserDetail id={openId} onBack={() => setOpenId(null)} />;

  const search = (e: FormEvent) => {
    e.preventDefault();
    setFilters((f) => ({ ...f, q: text.trim(), page: 1 }));
  };
  const pages = q.data ? Math.max(1, Math.ceil(q.data.total / (q.data.pageSize || 50))) : 1;
  const page = filters.page ?? 1;

  return (
    <div>
      <form onSubmit={search} role="search" className="mb-3 flex flex-wrap items-end gap-2">
        <label className="min-w-[12rem] flex-1 text-[13px] font-medium">
          Buscar por correo o nombre
          <input className="input mt-1 w-full" type="search" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <label className="text-[13px] font-medium">
          Rol
          <select className="input mt-1" value={filters.role ?? ''} onChange={(e) => setFilters((f) => ({ ...f, role: e.target.value as AdminRole | '', page: 1 }))}>
            <option value="">Todos</option><option value="user">Usuario</option><option value="educator">Educador</option><option value="admin">Administrador</option>
          </select>
        </label>
        <label className="text-[13px] font-medium">
          Verificada
          <select className="input mt-1" value={filters.verified ?? ''} onChange={(e) => setFilters((f) => ({ ...f, verified: e.target.value as 'yes' | 'no' | '', page: 1 }))}>
            <option value="">Todas</option><option value="yes">Sí</option><option value="no">No</option>
          </select>
        </label>
        <button type="submit" className="btn btn-primary">Buscar</button>
      </form>
      {q.isPending && <Loading>Cargando cuentas…</Loading>}
      {q.isError && <Banner tone="error">{errorMessage(q.error)}</Banner>}
      {q.data && (q.data.users.length === 0 ? (
        <EmptyState title="Sin resultados">Prueba con otra búsqueda o quita los filtros.</EmptyState>
      ) : (
        <>
          <p className="mb-2 text-[13px] text-muted">{q.data.total} cuentas</p>
          <div className="overflow-x-auto rounded-md border border-line bg-surface shadow-card">
            <table className="w-full text-left text-[13px]" data-testid="admin-users">
              <caption className="sr-only">Cuentas</caption>
              <thead className="bg-sunken text-muted">
                <tr><th scope="col" className="px-3 py-2">Correo</th><th scope="col" className="px-3 py-2">Rol</th><th scope="col" className="px-3 py-2">Verificada</th><th scope="col" className="px-3 py-2">Alta</th><th scope="col" className="px-3 py-2">Última vez</th><th scope="col" className="px-3 py-2">Sesiones</th></tr>
              </thead>
              <tbody>
                {q.data.users.map((u) => (
                  <tr key={u.id} className="border-t border-line">
                    <td className="px-3 py-2">
                      <button type="button" className="min-h-[44px] text-left font-medium underline-offset-2 hover:underline" onClick={() => setOpenId(u.id)}>{u.email}</button>
                      {u.name && <span className="block text-muted">{u.name}</span>}
                    </td>
                    <td className="px-3 py-2">{ROLE_LABEL[u.role] ?? u.role}</td>
                    <td className="px-3 py-2">{u.verified ? 'Sí' : 'No'}</td>
                    <td className="whitespace-nowrap px-3 py-2">{fmtDate(u.createdAt)}</td>
                    <td className="whitespace-nowrap px-3 py-2">{fmtDate(u.lastSeenAt)}</td>
                    <td className="px-3 py-2 tabular-nums">{u.sessions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <nav aria-label="Paginación" className="mt-3 flex items-center justify-between">
            <button type="button" className="btn" disabled={page <= 1} onClick={() => setFilters((f) => ({ ...f, page: page - 1 }))}>Anterior</button>
            <span className="text-[13px] text-muted">Página {page} de {pages}</span>
            <button type="button" className="btn" disabled={page >= pages} onClick={() => setFilters((f) => ({ ...f, page: page + 1 }))}>Siguiente</button>
          </nav>
        </>
      ))}
    </div>
  );
}

function UserDetail({ id, onBack }: { id: number | string; onBack: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'user', id], queryFn: () => adminApi.user(id), retry: false });
  const [act, setAct] = useState<Act | null>(null);

  const refresh = () => Promise.all([
    qc.invalidateQueries({ queryKey: ['admin', 'user', id] }),
    qc.invalidateQueries({ queryKey: ['admin', 'users'] }),
    qc.invalidateQueries({ queryKey: ['admin', 'stats'] }),
  ]);
  const run = async (password: string) => {
    if (act === 'educator') await adminApi.setRole(id, 'educator', password);
    else if (act === 'user') await adminApi.setRole(id, 'user', password);
    else if (act === 'verify') await adminApi.verify(id, password);
    else if (act === 'logout') await adminApi.logoutAll(id, password);
    toast('Hecho. Queda anotado en el registro.');
    await refresh();
  };

  return (
    <div>
      <button type="button" className="btn mb-4" onClick={onBack}>← Volver a las cuentas</button>
      {q.isPending && <Loading>Cargando la cuenta…</Loading>}
      {q.isError && <Banner tone="error">{errorMessage(q.error)}</Banner>}
      {q.data && <Detail u={q.data.user} sessions={q.data.sessions} requests={q.data.requests} onAct={setAct} />}
      <ConfirmAction
        open={act !== null}
        title={act === 'educator' ? 'Hacer educador' : act === 'user' ? 'Quitar el rol de educador' : act === 'verify' ? 'Verificar el correo' : 'Cerrar todas las sesiones'}
        confirmLabel="Confirmar"
        onConfirm={run}
        onClose={() => setAct(null)}
      >
        {q.data && <p>Cuenta: <strong>{q.data.user.email}</strong>. Escribe tu contraseña para confirmar; la acción quedará en el registro.</p>}
      </ConfirmAction>
    </div>
  );
}

function Detail({ u, sessions, requests, onAct }: { u: AdminUserRow; sessions: { id: number | string; label: string; userAgent: string | null; ip: string | null; lastSeenAt: string | number; createdAt: string | number }[]; requests: { id: number | string; institution: string; status: string; createdAt: string | number }[]; onAct: (a: Act) => void }) {
  const isAdminUser = u.role === 'admin';
  return (
    <div className="space-y-5">
      <section className="rounded-md border border-line bg-surface p-4 shadow-card" aria-label="Datos de la cuenta">
        <h2 className="text-[1.1rem] font-semibold">{u.email}</h2>
        <p className="text-[14px] text-muted">{u.name ?? 'Sin nombre'} · {ROLE_LABEL[u.role] ?? u.role} · {u.verified ? 'Verificada' : 'Sin verificar'}</p>
        <p className="text-[13px] text-muted">Alta: {fmtDate(u.createdAt)} · Última vez: {fmtDateTime(u.lastSeenAt)}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {u.role === 'user' && <button type="button" className="btn" onClick={() => onAct('educator')}>Hacer educador</button>}
          {u.role === 'educator' && <button type="button" className="btn" onClick={() => onAct('user')}>Quitar educador</button>}
          {!u.verified && <button type="button" className="btn" onClick={() => onAct('verify')}>Verificar correo</button>}
          <button type="button" className="btn" onClick={() => onAct('logout')}>Cerrar todas las sesiones</button>
        </div>
        {isAdminUser && <p className="mt-2 text-[12px] text-muted">El rol de administrador solo se cambia por línea de comandos.</p>}
      </section>
      <section aria-label="Sesiones">
        <h3 className="mb-2 text-[15px] font-semibold">Sesiones ({sessions.length})</h3>
        {sessions.length === 0 ? <p className="text-[14px] text-muted">Sin sesiones abiertas.</p> : (
          <ul className="divide-y divide-line rounded-md border border-line bg-surface shadow-card">
            {sessions.map((s) => (
              <li key={s.id} className="px-4 py-2 text-[13px]">
                <p className="font-medium">{s.label}</p>
                <p className="text-muted">{s.userAgent ?? 'Navegador desconocido'}{s.ip ? ` · ${s.ip}` : ''}</p>
                <p className="text-muted">Última vez: {fmtDateTime(s.lastSeenAt)} · Creada: {fmtDate(s.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      {requests.length > 0 && (
        <section aria-label="Solicitudes de la cuenta">
          <h3 className="mb-2 text-[15px] font-semibold">Solicitudes</h3>
          <ul className="divide-y divide-line rounded-md border border-line bg-surface shadow-card">
            {requests.map((r) => <li key={r.id} className="px-4 py-2 text-[13px]">{r.institution} · {r.status} · {fmtDate(r.createdAt)}</li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
