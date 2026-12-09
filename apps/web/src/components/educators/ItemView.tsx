'use client';
/** /educadores/item/?id=: lectura de un tema, fuente o presentación (docs/PLAN_EDUCADORES.md, E3). */
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Banner, EmptyState, Loading, PageHeader } from '@/components/ui';
import { Markdown } from '@/components/Markdown';
import { errorMessage } from '@/lib/account/api';
import { hasEducatorAccess } from '@/lib/account/roles';
import { useAccount } from '@/lib/account/session';
import { useAccountsMode } from '@/lib/account/useAccountsMode';
import { loadItemCached } from '@/lib/educators/load';
import { Slides } from './Slides';

const fmt = (v: string | number) => {
  const t = typeof v === 'number' ? (v < 1e12 ? v * 1000 : v) : Date.parse(v);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
};

/**
 * Dirección para «Reportar un error». TODO: fijar `NEXT_PUBLIC_EDU_REPORT_EMAIL` con un buzón genérico del proyecto
 * (nunca el correo de una persona). Sin él, no se muestra el enlace y se explica cómo avisar.
 */
export const reportHref = (id: string, title: string): string | null => {
  const to = process.env.NEXT_PUBLIC_EDU_REPORT_EMAIL;
  if (!to) return null;
  return `mailto:${to}?subject=${encodeURIComponent(`Error en material de educadores: ${title}`)}&body=${encodeURIComponent(`Material: ${id}\n\nDescribe el error:\n`)}`;
};

export function ItemView() {
  const id = useSearchParams()?.get('id') ?? '';
  const mode = useAccountsMode();
  const { status, user } = useAccount();
  const allowed = mode !== 'off' && !!user && hasEducatorAccess(user);
  const q = useQuery({ queryKey: ['educator', 'item', id], queryFn: () => loadItemCached(id), enabled: allowed && !!id, retry: false });

  if (mode === 'off') return <EmptyState title="No disponible">Esta versión de Lux no usa cuentas.</EmptyState>;
  if (status === 'loading') return <Loading header back>Cargando…</Loading>;
  if (!allowed) return <EmptyState title="No tienes acceso" action={<Link href="/educadores/" className="btn">Ir a Educadores</Link>}>Este material es solo para educadores.</EmptyState>;
  if (!id) return <EmptyState title="Falta el material" action={<Link href="/educadores/" className="btn">Ver el catálogo</Link>} />;
  if (q.isPending) return <Loading header back>Cargando el material…</Loading>;
  if (q.isError) return <div><PageHeader title="Material" back="/educadores/" /><Banner tone="error">{errorMessage(q.error)}</Banner></div>;

  const { data: item, fromCache } = q.data;
  const report = reportHref(item.id, item.title);
  return (
    <article>
      <PageHeader title={item.title} back="/educadores/" subtitle={item.summary} />
      <Banner tone="warn" className="mb-3">Material en revisión, no verificado.</Banner>
      {fromCache && <Banner className="mb-3">Sin conexión: copia guardada en este dispositivo.</Banner>}
      <p className="mb-4 text-[13px] text-muted">Actualizado el {fmt(item.updatedAt) || '—'}</p>
      {item.kind === 'slides' ? <Slides body={item.body} title={item.title} /> : <Markdown text={item.body} />}
      {item.sources.length > 0 && (
        <section aria-label="Fuentes" className="mt-8">
          <h2 className="mb-2 text-[15px] font-semibold">Fuentes</h2>
          <ul className="list-disc space-y-1 pl-6 text-[14px]">
            {item.sources.map((s, k) => (
              <li key={k}>{s.url && /^https?:\/\//i.test(s.url) ? <a className="underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a> : s.label}</li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-8 text-[13px] text-muted print:hidden">
        {report ? <a className="underline" href={report}>Reportar un error</a> : 'Para reportar un error, avisa a quien administra Lux.'}
      </p>
    </article>
  );
}
