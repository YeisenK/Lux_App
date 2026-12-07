import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountCard } from '@/components/account/AccountCard';
import { AccountGate } from '@/components/account/AccountGate';
import { AccountSettingsGroup } from '@/components/account/AccountSettingsGroup';
import { AccountProvider } from './session';
import { api, apiBase, DEFAULT_NATIVE_API_BASE } from './api';
import { accountsMode, isNativeApp } from './config';
import { _setTokenStore, getNativeToken, type TokenStore } from './nativeAuth';
import { createMockServer, type MockServer } from '../sync/mockServer';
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

/** Almacén en memoria (en el APK es un archivo privado con @capacitor/filesystem). */
function memoryStore(): TokenStore & { value: string | null; writes: number } {
  const s = {
    value: null as string | null,
    writes: 0,
    read: async () => s.value,
    write: async (t: string) => { s.value = t; s.writes++; },
    remove: async () => { s.value = null; },
  };
  return s;
}

type W = Window & { CapacitorCustomPlatform?: unknown; androidBridge?: unknown };
let store: ReturnType<typeof memoryStore>;

/** fetch del «teléfono»: registra cada llamada (URL y opciones) y la pasa al servidor simulado. */
function phone(server: MockServer) {
  const f = server.client();
  const calls: { url: string; init: RequestInit }[] = [];
  const spy = vi.fn(async (u: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(u), init: init ?? {} });
    return f(u, init);
  });
  vi.stubGlobal('fetch', spy);
  return { calls, spy };
}

beforeEach(() => {
  nav.replace.mockClear();
  nav.path = '/mas/';
  localStorage.clear();
  store = memoryStore();
  _setTokenStore(store);
  (window as W).CapacitorCustomPlatform = { name: 'test', plugins: {} };
});
afterEach(() => {
  stopSync();
  delete (window as W).CapacitorCustomPlatform;
  delete (window as W).androidBridge;
  delete process.env.NEXT_PUBLIC_ACCOUNTS;
  delete process.env.NEXT_PUBLIC_NATIVE_API_BASE;
  _setTokenStore(null);
  vi.unstubAllGlobals();
});

describe('detección y modo en la app nativa', () => {
  it('en el APK el modo es optional y la API es la de producción (o NEXT_PUBLIC_NATIVE_API_BASE)', () => {
    expect(isNativeApp()).toBe(true);
    expect(accountsMode()).toBe('optional');
    expect(apiBase()).toBe(DEFAULT_NATIVE_API_BASE);
    expect(DEFAULT_NATIVE_API_BASE).toBe('https://yeisen.dev/lux/api');
    process.env.NEXT_PUBLIC_NATIVE_API_BASE = 'https://otro.example/api/';
    expect(apiBase()).toBe('https://otro.example/api');
    delete (window as W).CapacitorCustomPlatform;
    (window as W).androidBridge = {};
    expect(isNativeApp()).toBe(true);
    delete (window as W).androidBridge;
    expect(isNativeApp()).toBe(false);
    expect(accountsMode()).toBe('off');
    expect(apiBase()).toBe('/api');
  });
});

describe('cliente nativo: token Bearer, sin cookies', () => {
  it('entrar guarda el token (sin devolverlo) y las llamadas van con Bearer, X-Lux-Client y sin credenciales', async () => {
    const server = createMockServer();
    const { calls } = phone(server);
    const r = await api.register({ email: 'ana@x.es', password: 'secreta123' });
    expect(r).toEqual({ user: expect.objectContaining({ email: 'ana@x.es' }) });
    expect(JSON.stringify(r)).not.toMatch(/"token"/);
    expect(store.value).toMatch(/^[a-f0-9]{64}$/);
    expect(localStorage.length).toBe(0);
    const reg = calls[0]!;
    expect(reg.url).toBe(`${DEFAULT_NATIVE_API_BASE}/auth/register`);
    expect(reg.init.credentials).toBe('omit');
    expect(new Headers(reg.init.headers).get('X-Lux-Client')).toBe('android');
    expect(new Headers(reg.init.headers).get('X-Lux')).toBe('1');
    expect(new Headers(reg.init.headers).get('Authorization')).toBeNull();

    const me = await api.me();
    expect(me.user.email).toBe('ana@x.es');
    const h = new Headers(calls[1]!.init.headers);
    expect(h.get('Authorization')).toBe(`Bearer ${store.value}`);
    expect(calls[1]!.init.credentials).toBe('omit');
    const pull = await api.syncPull(0);
    expect(pull.records).toEqual([]);
  });

  it('sin token guardado no toca la red al preguntar por la sesión (local primero)', async () => {
    const { spy } = phone(createMockServer());
    await expect(api.me()).rejects.toMatchObject({ status: 401 });
    expect(spy).not.toHaveBeenCalled();
  });

  it('un 401 con Bearer olvida el token; cerrar sesión también', async () => {
    const server = createMockServer();
    phone(server);
    await api.login({ email: 'x@x.es', password: 'nada1234' }).catch(() => undefined);
    expect(store.writes).toBe(0);
    await api.register({ email: 'b@x.es', password: 'secreta123' });
    expect(await getNativeToken()).not.toBeNull();
    server.expireAll();
    await expect(api.syncPull(0)).rejects.toMatchObject({ status: 401 });
    expect(await getNativeToken()).toBeNull();
    expect(store.value).toBeNull();

    await api.login({ email: 'b@x.es', password: 'secreta123' });
    expect(store.value).not.toBeNull();
    await api.logout();
    expect(store.value).toBeNull();
    expect(await getNativeToken()).toBeNull();
  });

  it('logout-all invalida el token', async () => {
    const server = createMockServer();
    phone(server);
    await api.register({ email: 'c@x.es', password: 'secreta123' });
    await api.logoutAll();
    expect(store.value).toBeNull();
  });
});

describe('interfaz en el APK', () => {
  it('sin cuenta: la app funciona y Mi espacio y Ajustes ofrecen iniciar sesión para sincronizar', async () => {
    const { spy } = phone(createMockServer());
    render(wrap(<AccountGate><AccountCard /><AccountSettingsGroup /><p>contenido</p></AccountGate>));
    expect(screen.getByText('contenido')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Inicia sesión para sincronizar')).toBeInTheDocument());
    expect(screen.getByText('Iniciar sesión para sincronizar')).toBeInTheDocument();
    expect(screen.getByTestId('settings-account')).toHaveAttribute('href', expect.stringMatching(/^\/entrar\/?$/));
    expect(nav.replace).not.toHaveBeenCalled();
    expect(spy).not.toHaveBeenCalled();
  });

  it('con token guardado: entra con la cuenta del servidor', async () => {
    const server = createMockServer();
    phone(server);
    await api.register({ email: 'd@x.es', password: 'secreta123' });
    render(wrap(<AccountGate><AccountCard /><p>contenido</p></AccountGate>));
    await waitFor(() => expect(screen.getByText('d@x.es')).toBeInTheDocument());
  });
});

describe('cambio de contraseña obligatorio', () => {
  it('con contraseña temporal: pantalla que no se puede saltar; al cambiarla entra en la app', async () => {
    process.env.NEXT_PUBLIC_ACCOUNTS = 'required';
    delete (window as W).CapacitorCustomPlatform; // web
    const server = createMockServer();
    vi.stubGlobal('fetch', server.client());
    await api.register({ email: 'e@x.es', password: 'secreta123' });
    server.setTemporaryPassword('e@x.es', 'temporal-123');
    await api.login({ email: 'e@x.es', password: 'temporal-123' });
    nav.path = '/diario/';
    render(wrap(<AccountGate><p>contenido privado</p></AccountGate>));
    await waitFor(() => expect(screen.getByTestId('force-password-change')).toBeInTheDocument());
    expect(screen.getByRole('heading', { name: 'Cambia tu contraseña' })).toBeInTheDocument();
    expect(screen.queryByText('contenido privado')).toBeNull();
    expect(screen.queryByTestId('shell')).toBeNull();
    // La API rechaza el resto mientras tanto.
    await expect(api.syncPull(0)).rejects.toMatchObject({ status: 403, code: 'password_change_required' });

    const ue = userEvent.setup();
    await ue.type(screen.getByLabelText('Contraseña actual', { exact: true }), 'temporal-123');
    await ue.type(screen.getByLabelText('Nueva contraseña', { exact: true }), 'temporal-123');
    await ue.type(screen.getByLabelText('Repite la nueva contraseña', { exact: true }), 'temporal-123');
    await ue.click(screen.getByRole('button', { name: 'Cambiar contraseña y entrar' }));
    expect(screen.getByText('La nueva contraseña debe ser distinta de la temporal.')).toBeInTheDocument();
    expect(screen.getByTestId('force-password-change')).toBeInTheDocument();

    await ue.clear(screen.getByLabelText('Nueva contraseña', { exact: true }));
    await ue.type(screen.getByLabelText('Nueva contraseña', { exact: true }), 'Mi-clave-propia-1');
    await ue.clear(screen.getByLabelText('Repite la nueva contraseña', { exact: true }));
    await ue.type(screen.getByLabelText('Repite la nueva contraseña', { exact: true }), 'Mi-clave-propia-1');
    await ue.click(screen.getByRole('button', { name: 'Cambiar contraseña y entrar' }));
    await waitFor(() => expect(screen.getByText('contenido privado')).toBeInTheDocument());
    expect(screen.queryByTestId('force-password-change')).toBeNull();
    expect(server.calls).toContain('POST /auth/change-password');
    expect((await api.syncPull(0)).records).toEqual([]);
  });

  it('también en el APK (modo optional), y solo deja cerrar sesión', async () => {
    const server = createMockServer();
    phone(server);
    await api.register({ email: 'f@x.es', password: 'secreta123' });
    server.setTemporaryPassword('f@x.es', 'temporal-123');
    await api.login({ email: 'f@x.es', password: 'temporal-123' });
    render(wrap(<AccountGate><p>contenido</p></AccountGate>));
    await waitFor(() => expect(screen.getByTestId('force-password-change')).toBeInTheDocument());
    expect(screen.queryByText('contenido')).toBeNull();
    expect(screen.getByTestId('force-password-logout')).toBeEnabled();
    expect(screen.queryByRole('link')).toBeNull(); // ni «atrás» ni enlaces a la app
  });
});
