import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountCard } from '@/components/account/AccountCard';
import { AccountGate } from '@/components/account/AccountGate';
import { AccountProvider } from './session';
import { api, ApiError, MSG_NETWORK, MSG_TIMEOUT, request } from './api';
import { isPublicRoute, safeNext } from './config';
import { emailError, passwordError, passwordStrength } from './validate';
import { createMockServer } from '../sync/mockServer';
import { stopSync } from '../sync/controller';

const nav = vi.hoisted(() => ({ path: '/mas/', replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.path,
  useRouter: () => ({ replace: nav.replace, push: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/AppShell', () => ({ AppShell: ({ children }: { children: React.ReactNode }) => <div data-testid="shell">{children}</div> }));

const wrap = (ui: React.ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AccountProvider>{ui}</AccountProvider>
  </QueryClientProvider>
);

beforeEach(() => {
  nav.replace.mockClear();
  nav.path = '/mas/';
  localStorage.clear();
});
afterEach(() => {
  stopSync();
  delete process.env.NEXT_PUBLIC_ACCOUNTS;
  vi.unstubAllGlobals();
});

describe('modo off (por defecto)', () => {
  it('no hace ninguna llamada de red, no pinta la tarjeta y deja pasar la app tal cual', async () => {
    const spy = vi.fn();
    vi.stubGlobal('fetch', spy);
    render(wrap(<AccountGate><AccountCard /><p>privado</p></AccountGate>));
    expect(screen.getByTestId('shell')).toBeInTheDocument();
    expect(screen.getByText('privado')).toBeInTheDocument();
    expect(screen.queryByTestId('account-card')).toBeNull();
    await new Promise((r) => setTimeout(r, 50));
    expect(spy).not.toHaveBeenCalled();
    expect(nav.replace).not.toHaveBeenCalled();
  });
});

describe('modo required', () => {
  it('sin sesión: pantalla de carga sin contenido privado y redirección a /entrar/?next=', async () => {
    process.env.NEXT_PUBLIC_ACCOUNTS = 'required';
    vi.stubGlobal('fetch', createMockServer().client());
    render(wrap(<AccountGate><p>contenido privado</p></AccountGate>));
    expect(screen.queryByText('contenido privado')).toBeNull();
    expect(screen.getByTestId('account-splash')).toBeInTheDocument();
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith(expect.stringMatching(/^\/entrar\/\?next=/)));
    expect(screen.queryByText('contenido privado')).toBeNull();
  });

  it('las rutas públicas se ven sin sesión (sin la barra de la app)', async () => {
    process.env.NEXT_PUBLIC_ACCOUNTS = 'required';
    nav.path = '/entrar/';
    vi.stubGlobal('fetch', createMockServer().client());
    render(wrap(<AccountGate><p>formulario</p></AccountGate>));
    await waitFor(() => expect(screen.getByText('formulario')).toBeInTheDocument());
    expect(screen.queryByTestId('shell')).toBeNull();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it('con sesión: enseña la app', async () => {
    process.env.NEXT_PUBLIC_ACCOUNTS = 'required';
    const server = createMockServer();
    const f = server.client();
    vi.stubGlobal('fetch', f);
    await api.register({ email: 'a@x.es', password: 'secreta123' });
    render(wrap(<AccountGate><p>contenido privado</p></AccountGate>));
    await waitFor(() => expect(screen.getByText('contenido privado')).toBeInTheDocument());
    expect(screen.getByTestId('shell')).toBeInTheDocument();
    expect(nav.replace).not.toHaveBeenCalled();
  });
});

describe('modo optional', () => {
  it('Mi espacio ofrece iniciar sesión sin bloquear nada', async () => {
    process.env.NEXT_PUBLIC_ACCOUNTS = 'optional';
    vi.stubGlobal('fetch', createMockServer().client());
    render(wrap(<AccountGate><AccountCard /><p>contenido</p></AccountGate>));
    expect(screen.getByText('contenido')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Inicia sesión para sincronizar')).toBeInTheDocument());
    expect(nav.replace).not.toHaveBeenCalled();
  });
});

describe('cliente de la API', () => {
  beforeEach(() => { process.env.NEXT_PUBLIC_ACCOUNTS = 'optional'; });

  it('envía X-Lux, credenciales y JSON; devuelve el mensaje en español del servidor', async () => {
    const spy = vi.fn(async () => new Response(JSON.stringify({ error: 'invalid_credentials', message: 'Correo o contraseña incorrectos.' }), { status: 401 }));
    vi.stubGlobal('fetch', spy);
    await expect(api.login({ email: 'a@x.es', password: 'x' })).rejects.toMatchObject({ status: 401, code: 'invalid_credentials', message: 'Correo o contraseña incorrectos.' });
    const [url, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/auth/login');
    expect(init.credentials).toBe('include');
    expect(new Headers(init.headers).get('X-Lux')).toBe('1');
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
  });

  it('429 muestra cuánto esperar y 422 conserva el campo', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'rate_limited', message: 'Demasiados intentos.', retryAfter: 600 }), { status: 429 })));
    await expect(api.login({ email: 'a@x.es', password: 'x' })).rejects.toMatchObject({ code: 'rate_limited', retryAfter: 600, message: expect.stringContaining('Espera 10 min') });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'validation_error', message: 'Correo no válido.', field: 'email' }), { status: 422 })));
    await expect(api.forgot('x')).rejects.toMatchObject({ field: 'email' });
  });

  it('red caída y tiempo agotado tienen mensajes propios', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
    await expect(api.me()).rejects.toMatchObject({ kind: 'network', message: MSG_NETWORK });
    vi.stubGlobal('fetch', vi.fn((_u: string, init: RequestInit) => new Promise((_r, rej) => init.signal!.addEventListener('abort', () => rej(new DOMException('abort', 'AbortError'))))));
    const e = await request('GET', '/lento', undefined, { timeoutMs: 40 }).catch((x) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect(e).toMatchObject({ kind: 'timeout', message: MSG_TIMEOUT });
  });
});

describe('utilidades', () => {
  it('rutas públicas y destino seguro', () => {
    expect(isPublicRoute('/entrar/')).toBe(true);
    expect(isPublicRoute('/fuentes/')).toBe(true);
    expect(isPublicRoute('/diario/')).toBe(false);
    expect(safeNext('/diario/?x=1')).toBe('/diario/?x=1');
    expect(safeNext('//malo.com')).toBe('/');
    expect(safeNext('https://malo.com')).toBe('/');
    expect(safeNext('/entrar/')).toBe('/');
  });
  it('safeNext rechaza redirecciones abiertas y variantes codificadas', () => {
    const malos = ['//evil.com', '/\\evil.com', '/\\/evil.com', '\\\\evil.com', 'https://evil.com', 'javascript:alert(1)', '/\t/evil.com', '/\n/evil.com', '/\r/evil.com',
      '/%2F/evil.com', '/%5Cevil.com', '/%255Cevil.com', '/%252F/evil.com', '/%09/evil.com', '/%0a/evil.com', '%2F%2Fevil.com', '/%E2%80%8B/evil.com', 'evil.com', '/ok/%E0%A4%A', '/a\u0000b',
      '/entrar/%3Fx', '/%65ntrar/'.replace('%65', 'e'), 'x'.repeat(3000)];
    for (const m of malos) expect(safeNext(m), m).toBe('/');
    expect(safeNext('/leer/?v=BLL&b=gen&c=1')).toBe('/leer/?v=BLL&b=gen&c=1');
    expect(safeNext('/diario/?q=a%20b')).toBe('/diario/?q=a%20b');
  });
  it('validación y fuerza', () => {
    expect(emailError('')).toBeTruthy();
    expect(emailError('a@b')).toBeTruthy();
    expect(emailError('a@b.es')).toBeNull();
    expect(passwordError('corta')).toMatch(/8 caracteres/);
    expect(passwordError('suficiente1')).toBeNull();
    expect(passwordStrength('').score).toBe(0);
    expect(passwordStrength('abc').score).toBe(1);
    expect(passwordStrength('password').score).toBe(1);
    expect(passwordStrength('Un-buen-Pase-2026!').score).toBeGreaterThanOrEqual(3);
  });
});
