'use client';
/** Grupo «Cuenta» de Ajustes: acceso a iniciar sesión para sincronizar (o a la cuenta). En modo `off` no pinta nada. */
import Link from 'next/link';
import { RowChevron } from '@/components/Icons';
import { SettingsGroup } from '@/components/ui';
import { ACCOUNT_ROUTES } from '@/lib/account/config';
import { useAccount } from '@/lib/account/session';
import { describeSyncShort, useSyncStatus } from '@/lib/sync/status';

const icon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M20 12a8 8 0 0 1-13.6 5.7M4 12a8 8 0 0 1 13.6-5.7" />
    <path d="M17.5 3v3.5H14M6.5 21v-3.5H10" />
  </svg>
);

export function AccountSettingsGroup() {
  const { mode, status, user } = useAccount();
  const sync = useSyncStatus();
  if (mode === 'off' || status === 'loading') return null;
  const signedIn = !!user;
  return (
    <SettingsGroup id="cuenta" title="Cuenta" flush>
      <Link
        href={signedIn ? ACCOUNT_ROUTES.cuenta : ACCOUNT_ROUTES.entrar}
        data-testid="settings-account"
        className="tap flex min-h-[64px] items-center gap-3 px-4 py-3 hover:bg-sunken/60"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sunken text-muted" aria-hidden>{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium">{signedIn ? user.email : 'Iniciar sesión para sincronizar'}</span>
          <span className="block text-[13px] text-muted">
            {signedIn
              ? status === 'expired' ? 'Sesión caducada: toca para entrar' : describeSyncShort(sync)
              : 'Tus favoritas, notas y progreso, en todos tus dispositivos.'}
          </span>
        </span>
        <RowChevron />
      </Link>
    </SettingsGroup>
  );
}
