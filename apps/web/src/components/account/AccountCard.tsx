'use client';
/** Tarjeta de cuenta de «Mi espacio». En modo `off` no pinta nada (la pantalla queda exactamente como antes). */
import Link from 'next/link';
import { RowChevron } from '@/components/Icons';
import { ArtImage } from '@/components/ui/ArtImage';
import { ART_TEXT_SHADOW, ArtScrim } from '@/components/ui/ArtScrim';
import { artFor } from '@/lib/art';
import { ACCOUNT_ROUTES } from '@/lib/account/config';
import { useAccount } from '@/lib/account/session';
import { describeSyncShort, useSyncStatus } from '@/lib/sync/status';

const card = 'esp-rise mb-6 rounded-md border border-line bg-surface shadow-card';

export function AccountCard() {
  const { mode, status, user } = useAccount();
  const sync = useSyncStatus();
  if (mode === 'off') return null;
  const art = artFor('home:default');
  if (status === 'loading') {
    return <div role="status" className={`${card} h-[76px]`}><span className="sr-only">Cargando tu cuenta…</span><div className="skeleton m-4 h-11 rounded-md" /></div>;
  }
  if (!user) {
    return (
      <section aria-label="Cuenta" data-testid="account-card" className={`${card} overflow-hidden`}>
        {/* Cabecera de arte con degradado de lectura: la misma familia que las pantallas de acceso. */}
        <div className="theme-prayer relative bg-night px-4 pb-4 pt-16 text-white">
          {art && <ArtImage src={art.src} focus={art.focus} poi={art.poi} ratio={art.ratio} />}
          <ArtScrim height="100%" />
          <div className="relative">
            <p className={`font-serif text-[1.2rem] font-semibold leading-tight ${ART_TEXT_SHADOW}`}>Inicia sesión para sincronizar</p>
            <p className={`mt-1 text-[13px] leading-snug text-white/85 ${ART_TEXT_SHADOW}`}>Tus favoritas, notas y progreso, en todos tus dispositivos.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 p-3">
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
      <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-lit font-display text-[18px] text-lit-fg ring-2 ring-lit-text/30 ring-offset-2 ring-offset-surface">{initial}</span>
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
