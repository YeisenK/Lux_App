'use client';
/** Pantallas de acceso: entrar, registro, recuperar, restablecer y verificar. */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Banner } from '@/components/ui';
import { Checkbox } from '@/components/ui/Switch';
import { ACCOUNT_ROUTES, safeNext } from '@/lib/account/config';
import { api, errorMessage } from '@/lib/account/api';
import { useAccount } from '@/lib/account/session';
import { setGuest } from '@/lib/account/guest';
import { useAccountsMode } from '@/lib/account/useAccountsMode';
import { emailError, MIN_PASSWORD, passwordError } from '@/lib/account/validate';
import { AuthPage, Field, PasswordField, StatusMark, SubmitButton } from './forms';
import { AccountsOff } from './AccountsOff';

/**
 * Parámetro de la dirección (se lee tras montar: la exportación estática no conoce la consulta).
 * Con `scrub` el parámetro se quita de la barra de direcciones y del historial en cuanto se lee (`history.replaceState`):
 * los tokens de /verificar y /restablecer no deben quedar en el historial, en capturas ni en el `Referer`. El valor
 * sigue disponible en memoria mientras la pantalla esté montada.
 */
export function useQueryParam(name: string, scrub = false): string | null | undefined {
  const [v, setV] = useState<string | null | undefined>(undefined);
  const seen = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (seen.current === undefined) {
      const url = new URL(window.location.href);
      seen.current = url.searchParams.get(name);
      if (scrub && url.searchParams.has(name)) {
        url.searchParams.delete(name);
        try { window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash); } catch { /* sin History API */ }
      }
    }
    setV(seen.current);
  }, [name, scrub]);
  return v;
}

const linkCls = 'tap inline-flex min-h-[44px] items-center px-1 font-semibold text-accent underline-offset-4 hover:underline';

/** Si ya hay sesión, no tiene sentido ver estas pantallas: se va al destino. */
function useLeaveIfAuthed(next: string) {
  const { status } = useAccount();
  const router = useRouter();
  useEffect(() => {
    if (status === 'authed') router.replace(next);
  }, [status, next, router]);
  return status === 'authed';
}

export function EntrarView() {
  const { mode, login } = useAccount();
  // Con cuentas obligatorias (la web), se puede seguir sin cuenta: modo visitante.
  const guestAllowed = useAccountsMode() === 'required';
  const router = useRouter();
  const next = safeNext(useQueryParam('next'));
  const justReset = useQueryParam('reset') === '1';
  const leaving = useLeaveIfAuthed(next);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [touched, setTouched] = useState({ email: false, password: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (mode === 'off') return <AccountsOff title="Entrar" />;

  const eErr = touched.email ? emailError(email) : null;
  const pErr = touched.password && !password ? 'Escribe tu contraseña.' : null;
  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched({ email: true, password: true });
    if (emailError(email) || !password) return;
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password, remember);
      router.replace(next);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }
  return (
    <AuthPage art="home:default" title="Entrar" subtitle="Tu oración y tus lecturas, en todos tus dispositivos." back={mode === 'optional' ? true : undefined}>
      <form onSubmit={submit} noValidate aria-label="Entrar" aria-busy={busy || leaving}>
        {justReset && !error && <div data-testid="entrar-reset-ok" className="auth-err mb-4"><Banner tone="ok">Contraseña cambiada. Entra con la nueva.</Banner></div>}
        {error && <Banner tone="error" className="auth-err mb-4">{error}</Banner>}
        <Field label="Correo" type="email" name="email" autoComplete="username" inputMode="email" autoCapitalize="none" value={email} onChange={setEmail} error={eErr} onBlur={() => setTouched((t) => ({ ...t, email: true }))} />
        <PasswordField name="password" autoComplete="current-password" value={password} onChange={setPassword} error={pErr} onBlur={() => setTouched((t) => ({ ...t, password: true }))} />
        <div className="mb-5 flex items-center justify-between gap-3">
          <label className="tap flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[15px]">
            <Checkbox checked={remember} onChange={setRemember} />
            Recordarme
          </label>
          <Link href={ACCOUNT_ROUTES.recuperar} className={linkCls}>¿Olvidaste tu contraseña?</Link>
        </div>
        <SubmitButton loading={busy}>Entrar</SubmitButton>
      </form>
      <p className="mt-4 text-center text-[15px] text-muted">
        ¿Aún no tienes cuenta? <Link href={ACCOUNT_ROUTES.registro} className={linkCls}>Crear cuenta</Link>
      </p>
      {guestAllowed && <GuestEntry next={next} />}
    </AuthPage>
  );
}

/** «Continuar como visitante»: usar Lux sin cuenta, con todo guardado solo en este dispositivo. */
function GuestEntry({ next }: { next: string }) {
  const router = useRouter();
  return (
    <div className="mt-6 border-t border-line pt-6 text-center" data-testid="guest-entry">
      <button
        type="button"
        className="btn w-full"
        onClick={() => {
          setGuest(true);
          router.replace(next);
        }}
      >
        Continuar como visitante
      </button>
      <p className="mx-auto mt-3 max-w-sm text-[13px] leading-snug text-muted">
        Sin cuenta, lo que guardes se queda solo en este dispositivo. Si después creas una cuenta, podrás unirlo a ella.
      </p>
    </div>
  );
}

export function RegistroView() {
  const { mode, register, user } = useAccount();
  const router = useRouter();
  const next = safeNext(useQueryParam('next'));
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [touched, setTouched] = useState({ email: false, password: false, repeat: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const registering = useRef(false);
  // Registrado en esta pantalla: se enseña el aviso en lugar de saltar al destino.
  useEffect(() => {
    if (user && !done && !registering.current) router.replace(next);
  }, [user, done, next, router]);
  if (mode === 'off') return <AccountsOff title="Crear cuenta" />;

  if (done) return <VerificationSent email={done} next={next} />;
  const eErr = touched.email ? emailError(email) : null;
  const pErr = touched.password || password ? passwordError(password) : null;
  const rErr = repeat && repeat !== password ? 'Las contraseñas no coinciden.' : touched.repeat && !repeat ? 'Repite la contraseña.' : null;
  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched({ email: true, password: true, repeat: true });
    if (emailError(email) || passwordError(password) || repeat !== password) return;
    setBusy(true);
    setError(null);
    registering.current = true;
    try {
      await register(email.trim(), password, name.trim() || undefined);
      setDone(email.trim());
    } catch (err) {
      registering.current = false;
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthPage art="set:luminous" title="Crear cuenta" subtitle="Guarda tus favoritas, notas y progreso y llévalos contigo." back={mode === 'optional' ? true : undefined}>
      <form onSubmit={submit} noValidate aria-label="Crear cuenta">
        {error && <Banner tone="error" className="auth-err mb-4">{error}</Banner>}
        <Field label="Nombre (opcional)" name="name" autoComplete="name" value={name} onChange={setName} maxLength={80} />
        <Field label="Correo" type="email" name="email" autoComplete="username" inputMode="email" autoCapitalize="none" value={email} onChange={setEmail} error={eErr} onBlur={() => setTouched((t) => ({ ...t, email: true }))} />
        <PasswordField name="password" autoComplete="new-password" strength value={password} onChange={setPassword} error={pErr} hint={`Mínimo ${MIN_PASSWORD} caracteres.`} onBlur={() => setTouched((t) => ({ ...t, password: true }))} />
        <PasswordField label="Repite la contraseña" name="repeat" autoComplete="new-password" value={repeat} onChange={setRepeat} error={rErr} onBlur={() => setTouched((t) => ({ ...t, repeat: true }))} />
        <SubmitButton loading={busy}>Crear cuenta</SubmitButton>
      </form>
      <p className="mt-4 text-center text-[15px] text-muted">
        ¿Ya tienes cuenta? <Link href={ACCOUNT_ROUTES.entrar} className={linkCls}>Entrar</Link>
      </p>
    </AuthPage>
  );
}

function VerificationSent({ email, next }: { email: string; next: string }) {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);
  async function resend() {
    setState('sending');
    setError(null);
    try {
      await api.resendVerification();
      setState('sent');
    } catch (e) {
      setError(errorMessage(e));
      setState('idle');
    }
  }
  return (
    <AuthPage art="art:luz-del-mundo" title="Revisa tu correo" subtitle={<>Te hemos enviado un enlace de verificación a <strong className="text-fg">{email}</strong>.</>}>
      <div data-testid="registro-ok" className="rounded-md border border-line bg-bg/40 p-4 md:bg-sunken/60">
        <StatusMark kind="mail" tone="info" className="!mb-3" />
        <p className="text-[15px] leading-relaxed">Tu cuenta ya está creada y puedes empezar a usarla. Verificar el correo nos permite ayudarte si olvidas la contraseña.</p>
        {error && <Banner tone="error" className="auth-err mt-3">{error}</Banner>}
        {state === 'sent' && <Banner tone="ok" className="auth-err mt-3">Listo: te hemos enviado otro enlace.</Banner>}
        <button type="button" onClick={resend} disabled={state === 'sending'} className="btn mt-3 w-full">{state === 'sending' ? 'Enviando…' : 'Reenviar el correo'}</button>
      </div>
      <button type="button" onClick={() => router.replace(next)} className="btn btn-primary mt-4 w-full">Continuar</button>
    </AuthPage>
  );
}

export function RecuperarView() {
  const { mode } = useAccount();
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  if (mode === 'off') return <AccountsOff title="Recuperar contraseña" />;
  const eErr = touched ? emailError(email) : null;
  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (emailError(email)) return;
    setBusy(true);
    setError(null);
    try {
      await api.forgot(email.trim());
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthPage art="category:momentos-dificiles" title="Recuperar contraseña" subtitle="Escribe tu correo y te enviaremos un enlace para elegir una nueva." back={ACCOUNT_ROUTES.entrar}>
      {sent ? (
        <div data-testid="recuperar-ok" className="auth-err">
          <StatusMark kind="mail" tone="info" />
          <Banner tone="ok">Si existe una cuenta con ese correo, te hemos enviado un enlace para restablecer la contraseña. Revisa también la carpeta de correo no deseado.</Banner>
          <Link href={ACCOUNT_ROUTES.entrar} className="btn mt-4 w-full">Volver a entrar</Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate aria-label="Recuperar contraseña">
          {error && <Banner tone="error" className="auth-err mb-4">{error}</Banner>}
          <Field label="Correo" type="email" name="email" autoComplete="username" inputMode="email" autoCapitalize="none" value={email} onChange={setEmail} error={eErr} onBlur={() => setTouched(true)} />
          <SubmitButton loading={busy}>Enviar enlace</SubmitButton>
        </form>
      )}
    </AuthPage>
  );
}

export function RestablecerView() {
  const { mode } = useAccount();
  const router = useRouter();
  const token = useQueryParam('token', true);
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  if (mode === 'off') return <AccountsOff title="Nueva contraseña" />;
  if (token === undefined) return <AuthPage art="category:espiritu-santo" title="Nueva contraseña"><span className="sr-only" role="status">Cargando…</span></AuthPage>;
  if (!token) {
    return (
      <AuthPage art="category:espiritu-santo" title="Nueva contraseña">
        <div className="auth-err"><StatusMark kind="alert" tone="error" /><Banner tone="error">Este enlace no es válido. Pide uno nuevo.</Banner></div>
        <Link href={ACCOUNT_ROUTES.recuperar} className="btn mt-4 w-full">Pedir un enlace nuevo</Link>
      </AuthPage>
    );
  }
  const pErr = touched || password ? passwordError(password) : null;
  const rErr = repeat && repeat !== password ? 'Las contraseñas no coinciden.' : touched && !repeat ? 'Repite la contraseña.' : null;
  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (passwordError(password) || repeat !== password) return;
    setBusy(true);
    setError(null);
    try {
      await api.reset(token!, password);
      // `reset` no inicia sesión: se va a Entrar con un mensaje de éxito.
      router.replace(`${ACCOUNT_ROUTES.entrar}?reset=1`);
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  if (done) {
    return (
      <AuthPage art="category:espiritu-santo" title="Contraseña cambiada">
        <div data-testid="restablecer-ok" className="auth-err">
          <StatusMark />
          <Banner tone="ok">Listo: ya puedes entrar con tu nueva contraseña. Hemos cerrado la sesión en tus otros dispositivos.</Banner>
          <Link href={ACCOUNT_ROUTES.entrar} className="btn btn-primary mt-4 w-full">Entrar</Link>
        </div>
      </AuthPage>
    );
  }
  return (
    <AuthPage art="category:espiritu-santo" title="Nueva contraseña" subtitle="Elige una contraseña que no uses en otros sitios.">
      <form onSubmit={submit} noValidate aria-label="Restablecer la contraseña">
        {error && (
          <Banner tone="error" className="auth-err mb-4">
            {error} <Link href={ACCOUNT_ROUTES.recuperar} className="font-semibold underline">Pedir un enlace nuevo</Link>
          </Banner>
        )}
        <PasswordField label="Nueva contraseña" name="password" autoComplete="new-password" strength value={password} onChange={setPassword} error={pErr} hint={`Mínimo ${MIN_PASSWORD} caracteres.`} />
        <PasswordField label="Repite la contraseña" name="repeat" autoComplete="new-password" value={repeat} onChange={setRepeat} error={rErr} />
        <SubmitButton loading={busy}>Cambiar contraseña</SubmitButton>
      </form>
    </AuthPage>
  );
}

export function VerificarView() {
  const { mode, user, setUser } = useAccount();
  const token = useQueryParam('token', true);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (mode === 'off' || token === undefined || started.current) return;
    started.current = true;
    if (!token) {
      setError('Este enlace no es válido.');
      setState('error');
      return;
    }
    api.verify(token).then(
      (r) => { setUser(r.user); setState('ok'); },
      (e) => { setError(errorMessage(e)); setState('error'); },
    );
  }, [mode, token, setUser]);
  if (mode === 'off') return <AccountsOff title="Verificar correo" />;
  return (
    <AuthPage art="art:luz-del-mundo" title="Verificar correo">
      {state === 'loading' && <div role="status" className="rounded-md border border-line bg-surface p-4"><span className="sr-only">Verificando…</span><div className="skeleton h-5 w-2/3 rounded-md" /></div>}
      {state === 'ok' && (
        <div data-testid="verificar-ok" className="auth-err">
          <StatusMark />
          <Banner tone="ok">Tu correo está verificado. ¡Gracias!</Banner>
          <Link href={user ? ACCOUNT_ROUTES.cuenta : ACCOUNT_ROUTES.entrar} className="btn btn-primary mt-4 w-full">{user ? 'Ir a mi cuenta' : 'Entrar'}</Link>
        </div>
      )}
      {state === 'error' && (
        <div className="auth-err">
          <StatusMark kind="alert" tone="error" />
          <Banner tone="error">{error}</Banner>
          <p className="mt-3 text-[14px] text-muted">Si el enlace caducó, entra en tu cuenta y pulsa «Reenviar» para recibir otro.</p>
          <Link href={user ? ACCOUNT_ROUTES.cuenta : ACCOUNT_ROUTES.entrar} className="btn mt-4 w-full">{user ? 'Ir a mi cuenta' : 'Entrar'}</Link>
        </div>
      )}
    </AuthPage>
  );
}
