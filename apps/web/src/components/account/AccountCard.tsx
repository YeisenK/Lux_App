'use client';
/** Tarjeta de cuenta de «Mi espacio». En modo `off` no pinta nada (la pantalla queda exactamente como antes). */
import Link from 'next/link';
import { RowChevron } from '@/components/Icons';
import { ACCOUNT_ROUTES } from '@/lib/account/config';
import { useAccount } from '@/lib/account/session';
import { describeSyncShort, useSyncStatus } from '@/lib/sync/status';

const card = 'esp-rise mb-6 rounded-md border border-line bg-surface shadow-card';

export function AccountCard() {
  const { mode, status, user } = useAccount();
  const sync = useSyncStatus();
  if (mode === 'off') return null;
  if (status === 'loading') {
    return <div role="status" className={`${card} h-[76px]`}><span className="sr-only">Cargando tu cuenta…</span><div className="skeleton m-4 h-11 rounded-md" /></div>;
  }
  if (!user) {
    return (
      <section aria-label="Cuenta" data-testid="account-card" className={`${card} p-4`}>
        <p className="text-[15px] font-semibold">Inicia sesión para sincronizar</p>
        <p className="mt-0.5 text-[13px] leading-snug text-muted">Tus favoritas, notas y progreso, en todos tus dispositivos.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Link href={ACCOUNT_ROUTES.entrar} className="btn btn-primary">Entrar</Link>
          <Link href={ACCOUNT_ROUTES.registro} className="btn">Crear cuenta</Link>
        </div>
      </section>
    );
  }
  const initial = (user.name || user.email).trim().charAt(0).toUpperCase();
  const dot = status === 'expired' || sync.phase === 'error' ? 'bg-danger' : sync.phase === 'offline' ? 'bg-warn' : sync.phase === 'syncing' ? 'animate-pulse bg-accent' : 'bg-ok';
  return (
    <Link href={ACCOUNT_ROUTES.cuenta} aria-label="Tu cuenta" data-testid="account-card" className={`${card} tap flex min-h-[76px] items-center gap-3 px-4 py-3 hover:bg-sunken/60`}>
      <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-lit font-display text-[18px] text-lit-fg">{initial}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold">{user.name || user.email}</span>
        {user.name && <span className="block truncate text-[13px] text-muted">{user.email}</span>}
        <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted" data-testid="account-sync">
          <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
          {status === 'expired' ? 'Sesión caducada: toca para entrar' : describeSyncShort(sync)}
        </span>
      </span>
      <RowChevron />
    </Link>
  );
}
