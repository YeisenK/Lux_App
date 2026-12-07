'use client';
import { stripBase } from '@/lib/base';
/**
 * Guardia de cuentas. Va entre el layout y AppShell:
 * - `off` y `optional`: deja pasar tal cual (en `off` es exactamente `<AppShell>` y nada más).
 * - `required`: sin sesión, lleva a `/entrar/?next=…` salvo en las rutas públicas; mientras se resuelve `me()`
 *   enseña una pantalla de carga con el logotipo, sin dejar ver nada privado.
 * - Con sesión y contraseña temporal (`user.mustChangePassword`), en `optional` y `required`: la pantalla obligatoria
 *   «Cambia tu contraseña» en cualquier ruta, sin la app detrás (solo se puede cambiar o cerrar sesión).
 */
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { AppShell } from '@/components/AppShell';
import { LuxLogo } from '@/components/brand/LuxLogo';
import { ACCOUNT_ROUTES, isAuthRoute, isPublicRoute } from '@/lib/account/config';
import { useAccount } from '@/lib/account/session';
import './account.css';
import { ForcePasswordChange } from './ForcePasswordChange';

export function Splash({ children }: { children?: ReactNode }) {
  return (
    <div role="status" data-testid="account-splash" className="grid min-h-dvh place-items-center bg-bg px-6 text-fg">
      <span className="sr-only">Cargando…</span>
      <div className="flex flex-col items-center gap-6">
        <div className="relative">
          <span aria-hidden className="auth-halo absolute left-1/2 top-[28px] h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/25" />
          <LuxLogo size={56} stacked className="relative animate-fade-in" />
        </div>
        {children ?? <span aria-hidden className="skeleton h-1.5 w-24 rounded-full" />}
      </div>
    </div>
  );
}

export function AccountGate({ children }: { children: ReactNode }) {
  const { mode, status, user, unreachable, refetch } = useAccount();
  const path = usePathname() ?? '/';
  const router = useRouter();
  const publicRoute = isPublicRoute(path);
  const blocked = mode === 'required' && (status === 'anon' || status === 'expired') && !publicRoute && !unreachable;
  useEffect(() => {
    if (!blocked) return;
    const here = typeof window === 'undefined' ? path : stripBase(window.location.pathname) + window.location.search;
    router.replace(`${ACCOUNT_ROUTES.entrar}?next=${encodeURIComponent(here)}`);
  }, [blocked, path, router]);

  if (mode !== 'off' && status === 'authed' && user?.mustChangePassword) return <ForcePasswordChange />;
  if (mode !== 'required') return <AppShell>{children}</AppShell>;
  if (status === 'loading' || blocked) return <Splash />;
  if (unreachable && !publicRoute) {
    return (
      <Splash>
        <div className="max-w-xs text-center">
          <p className="text-[15px] text-muted">No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.</p>
          <button type="button" className="btn btn-primary mt-4" onClick={refetch}>Reintentar</button>
        </div>
      </Splash>
    );
  }
  // Pantallas de acceso (siempre) y públicas sin sesión: sin la barra de la app. Las de acceso no cambian de
  // envoltorio al iniciar sesión, para no remontarse (el registro enseña «Revisa tu correo» ya con sesión).
  if (isAuthRoute(path) || (status !== 'authed' && publicRoute)) {
    return <main className="mx-auto min-h-dvh w-full max-w-5xl px-5 pb-10 pt-[max(1.25rem,var(--sat))] md:px-10 md:pt-10">{children}</main>;
  }
  return <AppShell>{children}</AppShell>;
}
