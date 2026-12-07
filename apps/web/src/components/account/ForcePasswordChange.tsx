'use client';
/**
 * Pantalla obligatoria «Cambia tu contraseña» (la cuenta tiene una contraseña temporal puesta por un administrador).
 * La muestra AccountGate en lugar de la app, en cualquier ruta: no se puede saltar; solo cambiarla o cerrar sesión.
 * Mismo estilo que los formularios de acceso (Field/PasswordField/SubmitButton de forms.tsx).
 */
import { useState, type FormEvent } from 'react';
import { LuxLogo } from '@/components/brand/LuxLogo';
import { Banner, PageHeader } from '@/components/ui';
import { api, errorMessage } from '@/lib/account/api';
import { useAccount } from '@/lib/account/session';
import { MIN_PASSWORD, passwordError } from '@/lib/account/validate';
import { hapticFor } from '@/lib/native/haptics';
import { toast } from '@/lib/toast';
import { PasswordField, SubmitButton } from './forms';

export function ForcePasswordChange() {
  const { user, setUser, logout, refetch } = useAccount();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cErr = touched && !current ? 'Escribe la contraseña temporal que te dieron.' : null;
  const sameErr = next && current && next === current ? 'La nueva contraseña debe ser distinta de la temporal.' : null;
  const pErr = touched || next ? passwordError(next) ?? sameErr : null;
  const rErr = repeat && repeat !== next ? 'Las contraseñas no coinciden.' : touched && !repeat ? 'Repite la contraseña.' : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!current || passwordError(next) || next === current || repeat !== next) return;
    setBusy(true);
    setError(null);
    try {
      await api.changeTemporaryPassword(current, next);
      hapticFor('success');
      toast('Contraseña cambiada. ¡Bienvenido!', { tone: 'ok' });
      if (user) setUser({ ...user, mustChangePassword: false });
      refetch();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  async function signOut() {
    setLeaving(true);
    await logout({ force: true }).catch(() => setLeaving(false));
  }

  return (
    <main data-testid="force-password-change" className="mx-auto min-h-dvh w-full max-w-5xl px-5 pb-10 pt-[max(1.25rem,var(--sat))] md:px-10 md:pt-10">
      <div className="mx-auto max-w-md pb-6">
        <div className="mb-8 mt-4 flex justify-center text-fg">
          <LuxLogo size={44} stacked />
        </div>
        <PageHeader
          title="Cambia tu contraseña"
          subtitle={<>Entraste con una contraseña temporal{user ? <> en <strong className="font-semibold text-fg">{user.email}</strong></> : null}. Elige una nueva para seguir.</>}
        />
        <form onSubmit={submit} noValidate aria-label="Cambia tu contraseña" aria-busy={busy}>
          {error && <Banner tone="error" className="mb-4">{error}</Banner>}
          <PasswordField label="Contraseña actual" name="current" autoComplete="current-password" value={current} onChange={setCurrent} error={cErr} hint="La contraseña temporal con la que acabas de entrar." />
          <PasswordField label="Nueva contraseña" name="new" autoComplete="new-password" strength value={next} onChange={setNext} error={pErr} hint={`Mínimo ${MIN_PASSWORD} caracteres.`} />
          <PasswordField label="Repite la nueva contraseña" name="repeat" autoComplete="new-password" value={repeat} onChange={setRepeat} error={rErr} />
          <SubmitButton loading={busy}>Cambiar contraseña y entrar</SubmitButton>
        </form>
        <button type="button" data-testid="force-password-logout" onClick={signOut} disabled={leaving || busy} className="btn mt-3 w-full">
          {leaving ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </button>
      </div>
    </main>
  );
}
