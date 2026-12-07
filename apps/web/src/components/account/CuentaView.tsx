'use client';
/** /cuenta/: datos, sincronización, contraseña, sesiones activas, cerrar sesión y borrar la cuenta. */
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Modal } from '@/components/Modal';
import { RowChevron } from '@/components/Icons';
import { ArtHeader, Banner, Loading, SettingsGroup, SettingsRow } from '@/components/ui';
import { ACCOUNT_ROUTES } from '@/lib/account/config';
import { api, errorMessage, type ApiSession } from '@/lib/account/api';
import { useAccount } from '@/lib/account/session';
import { passwordError, MIN_PASSWORD } from '@/lib/account/validate';
import { syncNow } from '@/lib/sync/controller';
import { ago, describeSync, useSyncStatus } from '@/lib/sync/status';
import { hapticFor } from '@/lib/native/haptics';
import { toast, toastError } from '@/lib/toast';
import { AccountsOff } from './AccountsOff';
import { PasswordField, SubmitButton } from './forms';
import './account.css';

const tsOf = (v: string | number) => (typeof v === 'number' ? (v < 1e12 ? v * 1000 : v) : Date.parse(v));
const dateOf = (v: string | number) => {
  const t = tsOf(v);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
};

const ART = 'category:vida-personal';
/** Aparición escalonada de cada bloque. */
const rise = (i: number) => ({ className: 'auth-rise', style: { ['--i' as string]: i } });

const ic = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
const ICON = {
  user: <svg {...ic}><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></svg>,
  mail: <svg {...ic}><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></svg>,
  sync: <svg {...ic}><path d="M20 11a8 8 0 0 0-14.5-4M4 5v3.500h3.500M4 13a8 8 0 0 0 14.500 4M20 19v-3.500h-3.500" /></svg>,
  key: <svg {...ic}><circle cx="8" cy="15" r="4" /><path d="m11 12 8-8M16 7l2 2M14 9l2 2" /></svg>,
  device: <svg {...ic}><rect x="7" y="2.500" width="10" height="19" rx="2.500" /><path d="M11 18.500h2" /></svg>,
};

export function CuentaView() {
  const { mode, status, user, offline } = useAccount();
  if (mode === 'off') return <AccountsOff title="Cuenta" />;
  if (status === 'loading') return <Loading header back>Cargando tu cuenta…</Loading>;
  if (!user) {
    return (
      <div>
        <ArtHeader artKey={ART} back={true} title="Cuenta" subtitle="Inicia sesión para guardar tus datos en tu cuenta y usarlos en todos tus dispositivos." />
        <div className="auth-rise mx-auto max-w-md">
          <Link href={ACCOUNT_ROUTES.entrar} className="btn btn-primary w-full">Entrar</Link>
          <Link href={ACCOUNT_ROUTES.registro} className="btn mt-3 w-full">Crear cuenta</Link>
        </div>
      </div>
    );
  }
  return <Signed user={user} expired={status === 'expired'} offline={offline} />;
}

const SYNC_TONE = {
  ok: { box: 'bg-ok/10 text-ok' },
  syncing: { box: 'bg-accent/10 text-accent' },
  offline: { box: 'bg-warn/10 text-warn' },
  error: { box: 'bg-danger/10 text-danger' },
};

function Signed({ user, expired, offline }: { user: NonNullable<ReturnType<typeof useAccount>['user']>; expired: boolean; offline: boolean }) {
  const acct = useAccount();
  const sync = useSyncStatus();
  const [busy, setBusy] = useState<string | null>(null);
  const [pwOpen, setPwOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);
  const [pendingOpen, setPendingOpen] = useState<number | null>(null);

  const guard = async (id: string, fn: () => Promise<void>) => {
    setBusy(id);
    try { await fn(); } catch (e) { toastError(errorMessage(e)); } finally { setBusy(null); }
  };
  const resend = () => guard('resend', async () => {
    await api.resendVerification();
    toast('Te hemos enviado un correo de verificación.', { tone: 'ok' });
  });
  const doSync = () => guard('sync', async () => {
    await syncNow();
  });
  const signOut = (force = false) => guard('logout', async () => {
    const r = await acct.logout({ force });
    if (!r.ok) setPendingOpen(r.pending);
  });

  const tone = SYNC_TONE[sync.phase === 'error' || expired ? 'error' : sync.phase === 'offline' ? 'offline' : sync.phase === 'syncing' ? 'syncing' : 'ok'];
  return (
    <div>
      <ArtHeader artKey={ART} back={true} title="Cuenta" subtitle={user.name ? `Hola, ${user.name}` : undefined}>
        <div className="flex items-center gap-3">
          <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-lit font-display text-[18px] text-lit-fg">{(user.name || user.email).trim().charAt(0).toUpperCase()}</span>
          <span className="min-w-0 truncate text-[14px] text-white/85">{user.email}</span>
        </div>
      </ArtHeader>
      <div className="mx-auto max-w-read">
      {expired && <Banner tone="warn" className="auth-err mb-4">Tu sesión ha caducado. Tus cambios se guardan en este dispositivo. <Link href={`${ACCOUNT_ROUTES.entrar}?next=${encodeURIComponent(ACCOUNT_ROUTES.cuenta)}`} className="font-semibold underline">Entrar de nuevo</Link></Banner>}
      {offline && !expired && <Banner tone="info" className="auth-err mb-4">Sin conexión: mostramos los datos recordados de tu cuenta.</Banner>}

      <div {...rise(0)}>
      <SettingsGroup id="cta-datos" title="Tus datos" flush>
        <SettingsRow icon={ICON.user} label="Nombre" value={user.name || 'Sin nombre'} />
        <SettingsRow icon={ICON.mail} label="Correo" value={<span className="break-all text-right">{user.email}</span>} />
        <div className="flex min-h-[56px] items-center gap-3 px-4 py-2">
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${user.verified ? 'bg-ok/10 text-ok' : 'bg-warn/10 text-warn'}`} aria-hidden>
            <svg {...ic}>{user.verified ? <path d="m5 12.500 4.500 4.500L19 7.500" /> : <path d="M12 8v5M12 16.500v.01" />}</svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium" data-testid="verified-state">{user.verified ? 'Correo verificado' : 'Correo sin verificar'}</span>
            {!user.verified && <span className="block text-[13px] text-muted">Revisa tu bandeja de entrada.</span>}
          </span>
          {!user.verified && <button type="button" className="btn" onClick={resend} disabled={busy === 'resend' || offline}>{busy === 'resend' ? 'Enviando…' : 'Reenviar'}</button>}
        </div>
        <p className="px-4 py-3 text-[13px] text-muted">Cuenta creada el {dateOf(user.createdAt)}.</p>
      </SettingsGroup>
      </div>

      <div {...rise(1)}>
      <SettingsGroup id="cta-sync" title="Sincronización">
        <div className="flex items-center gap-3" role="status" data-testid="sync-status" data-phase={sync.phase}>
          <span aria-hidden className={`relative grid h-9 w-9 shrink-0 place-items-center rounded-lg transition-colors duration-base ease-out ${tone.box}`}>
            {sync.phase === 'syncing' && <span className="auth-ping absolute inset-0 rounded-lg bg-accent/30" />}
            <span className={`relative ${sync.phase === 'syncing' ? 'animate-spin' : ''}`}>{ICON.sync}</span>
          </span>
          {/* La clave cambia con la fase: el texto entra con un fundido corto cada vez que cambia el estado. */}
          <p key={sync.phase} className="auth-err min-w-0 flex-1 text-[15px] font-medium">{describeSync(sync)}</p>
        </div>
        {sync.phase === 'error' && sync.error && <p className="auth-err mt-2 text-[13px] text-muted">{sync.error}</p>}
        <button type="button" onClick={doSync} disabled={busy === 'sync' || sync.phase === 'syncing' || expired || sync.phase === 'choice'} className="btn mt-3 w-full">
          <span className={sync.phase === 'syncing' ? 'animate-spin' : ''} aria-hidden>{ICON.sync}</span>
          {sync.phase === 'syncing' ? 'Sincronizando…' : 'Sincronizar ahora'}
        </button>
        <p className="mt-3 text-[13px] leading-relaxed text-muted">
          Se guardan en tu cuenta tus favoritas, marcadores, notas, rutinas, progreso, ajustes y diario. Los archivos de libros importados se quedan en el dispositivo donde los importaste.
        </p>
      </SettingsGroup>
      </div>

      <div {...rise(2)}>
      <SettingsGroup id="cta-seguridad" title="Seguridad" flush>
        <div className="px-4 py-2">
          <button type="button" onClick={() => setPwOpen(true)} className="tap flex min-h-[48px] w-full items-center gap-3 text-left" disabled={expired || offline}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sunken text-muted" aria-hidden>{ICON.key}</span>
            <span className="flex-1 text-[15px] font-medium">Cambiar contraseña</span>
            <RowChevron />
          </button>
        </div>
        <SessionsBlock disabled={expired || offline} />
      </SettingsGroup>
      </div>

      <div {...rise(3)} className="auth-rise mb-6 space-y-3">
        <button type="button" onClick={() => void signOut()} disabled={busy === 'logout'} className="btn w-full" data-testid="logout">{busy === 'logout' ? 'Cerrando sesión…' : 'Cerrar sesión'}</button>
        <p className="px-1 text-center text-[13px] text-muted">Al cerrar sesión, sincronizamos lo pendiente y quitamos tus datos personales de este dispositivo. En tu cuenta siguen a salvo.</p>
      </div>

      <section {...rise(4)} className="auth-rise mb-6" aria-labelledby="cta-borrar">
        <h2 id="cta-borrar" className="mb-2 px-1 text-[13px] font-semibold text-danger">Zona delicada</h2>
        <div className="rounded-md border border-danger/30 bg-surface p-4 shadow-card">
          <p className="text-[14px] leading-relaxed text-muted">Borrar la cuenta elimina de nuestro servidor tu correo y todos los datos sincronizados. No se puede deshacer.</p>
          <button type="button" onClick={() => setDelOpen(true)} disabled={expired || offline} className="btn mt-3 w-full border-danger/40 text-danger" data-testid="delete-account">Borrar mi cuenta</button>
        </div>
      </section>

      </div>
      <PasswordSheet open={pwOpen} onClose={() => setPwOpen(false)} />
      <DeleteSheet open={delOpen} onClose={() => setDelOpen(false)} />
      <Modal open={pendingOpen !== null} onClose={() => setPendingOpen(null)} title="Hay cambios sin sincronizar">
        <p className="mb-4 text-[15px] leading-relaxed">No hemos podido enviar {pendingOpen === 1 ? 'un cambio' : `${pendingOpen} cambios`} a tu cuenta. Si cierras sesión ahora, se perderán.</p>
        <button type="button" className="btn btn-primary w-full" onClick={() => setPendingOpen(null)}>Esperar y reintentar</button>
        <button type="button" className="btn mt-3 w-full border-danger/40 text-danger" onClick={() => { setPendingOpen(null); void signOut(true); }}>Cerrar sesión igualmente</button>
      </Modal>
    </div>
  );
}

function SessionsBlock({ disabled }: { disabled: boolean }) {
  const acct = useAccount();
  const q = useQuery({ queryKey: ['account', 'sessions'], queryFn: async () => (await api.sessions()).sessions, retry: false, enabled: !disabled });
  const [busy, setBusy] = useState(false);
  async function all() {
    setBusy(true);
    try {
      await syncNow();
      await api.logoutAll();
      await acct.logout({ force: true });
    } catch (e) {
      toastError(errorMessage(e));
      setBusy(false);
    }
  }
  const list: ApiSession[] = q.data ?? [];
  return (
    <div className="px-4 py-3" data-testid="sessions">
      <p className="mb-1 text-[14px] font-semibold">Sesiones activas</p>
      {q.isLoading && <div className="skeleton my-2 h-12 w-full rounded-md" role="status"><span className="sr-only">Cargando sesiones…</span></div>}
      {q.isError && <p className="py-2 text-[13px] text-muted">{errorMessage(q.error)}</p>}
      <ul className="divide-y divide-line">
        {list.map((s) => (
          <li key={s.id} className="flex min-h-[56px] items-center gap-3 py-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sunken text-muted" aria-hidden>{ICON.device}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium">{s.label || 'Dispositivo'}{s.current && <span className="ml-2 rounded-sm bg-ok/10 px-1.5 py-0.5 text-[11px] font-semibold text-ok">Este dispositivo</span>}</span>
              <span className="block text-[13px] text-muted">Última actividad {ago(tsOf(s.lastSeenAt))}</span>
            </span>
          </li>
        ))}
      </ul>
      <button type="button" onClick={all} disabled={busy || disabled} className="btn mt-2 w-full">{busy ? 'Cerrando…' : 'Cerrar sesión en todos los dispositivos'}</button>
    </div>
  );
}

function PasswordSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const qc = useQueryClient();
  const close = () => { setCurrent(''); setNext(''); setTouched(false); setError(null); onClose(); };
  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!current || passwordError(next)) return;
    setBusy(true);
    setError(null);
    try {
      await api.changePassword(current, next);
      hapticFor('success');
      toast('Contraseña cambiada. Hemos cerrado tus otras sesiones.', { tone: 'ok' });
      void qc.invalidateQueries({ queryKey: ['account', 'sessions'] });
      close();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open={open} onClose={close} title="Cambiar contraseña">
      <form onSubmit={submit} noValidate aria-label="Cambiar contraseña">
        {error && <Banner tone="error" className="mb-4">{error}</Banner>}
        <PasswordField label="Contraseña actual" name="current" autoComplete="current-password" value={current} onChange={setCurrent} error={touched && !current ? 'Escribe tu contraseña actual.' : null} data-autofocus />
        <PasswordField label="Nueva contraseña" name="new" autoComplete="new-password" strength value={next} onChange={setNext} error={touched || next ? passwordError(next) : null} hint={`Mínimo ${MIN_PASSWORD} caracteres.`} />
        <SubmitButton loading={busy}>Cambiar contraseña</SubmitButton>
      </form>
    </Modal>
  );
}

function DeleteSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const acct = useAccount();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => { setPassword(''); setError(null); onClose(); };
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!password) { setError('Escribe tu contraseña para confirmar.'); return; }
    setBusy(true);
    setError(null);
    try {
      await api.deleteAccount(password);
      await acct.afterDelete();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }
  return (
    <Modal open={open} onClose={close} title="Borrar mi cuenta">
      <form onSubmit={submit} noValidate aria-label="Borrar mi cuenta">
        <p className="mb-4 text-[15px] leading-relaxed">Se borrarán tu cuenta y todos tus datos sincronizados, y se quitarán de este dispositivo. <strong>No se puede deshacer.</strong></p>
        {error && <Banner tone="error" className="mb-4">{error}</Banner>}
        <PasswordField label="Tu contraseña" name="password" autoComplete="current-password" value={password} onChange={setPassword} data-autofocus />
        <button type="submit" disabled={busy} className="btn btn-danger btn-primary w-full" data-testid="confirm-delete">{busy ? 'Borrando…' : 'Borrar para siempre'}</button>
        <button type="button" onClick={close} className="btn mt-3 w-full">Cancelar</button>
      </form>
    </Modal>
  );
}
