import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApp } from '@/components/admin/AdminApp';
import { Slides } from '@/components/educators/Slides';
import { EducatorsHome } from '@/components/educators/EducatorsHome';
import { AccountProvider } from '@/lib/account/session';
import { api } from '@/lib/account/api';
import { roleOf } from '@/lib/account/roles';
import { createMockServer, type MockServer } from '../sync/mockServer';
import { stopSync } from '../sync/controller';
import { clearEducatorCache, loadCatalog, loadItem } from './cache';
import { loadCatalogCached, loadItemCached } from './load';
import { parseSlides } from './slides';

const nav = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/educadores/',
  useRouter: () => ({ replace: nav.replace, push: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const wrap = (ui: React.ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AccountProvider>{ui}</AccountProvider>
  </QueryClientProvider>
);

let server: MockServer;
const verifyAll = () => server.users.forEach((u) => { u.verified = true; });
async function signIn(email: string, role?: 'user' | 'educator' | 'admin') {
  await api.register({ email, password: 'secreta123' });
  verifyAll();
  if (role) server.setRole(email, role);
}

beforeEach(() => {
  localStorage.clear();
  nav.replace.mockClear();
  process.env.NEXT_PUBLIC_ACCOUNTS = 'optional';
  server = createMockServer();
  vi.stubGlobal('fetch', server.client());
});
afterEach(async () => {
  stopSync();
  await clearEducatorCache();
  delete process.env.NEXT_PUBLIC_ACCOUNTS;
  delete (window as unknown as Record<string, unknown>).CapacitorCustomPlatform;
  vi.unstubAllGlobals();
});

describe('parser de diapositivas', () => {
  it('separa por --- y descarta vacías', () => {
    expect(parseSlides('# Uno\n\ntexto\n\n---\n\n# Dos\n\n---\n\n---\n# Tres\n')).toEqual(['# Uno\n\ntexto', '# Dos', '# Tres']);
  });
  it('no parte dentro de bloques de código ni con guiones largos', () => {
    expect(parseSlides('a\n```\n---\n```\n----\nb')).toHaveLength(1);
    expect(parseSlides('')).toEqual([]);
    expect(parseSlides('uno\r\n---\r\ndos')).toEqual(['uno', 'dos']);
  });
});

describe('roles', () => {
  it('sin role es user', () => {
    expect(roleOf({})).toBe('user');
    expect(roleOf(null)).toBe('user');
    expect(roleOf({ role: 'admin' })).toBe('admin');
  });
});

describe('guardas de rol: /educadores/', () => {
  it('sin sesión invita a entrar', async () => {
    render(wrap(<EducatorsHome />));
    await waitFor(() => expect(screen.getByText('Inicia sesión')).toBeInTheDocument());
  });
  it('sin rol enseña la solicitud, no el catálogo', async () => {
    await signIn('a@x.es');
    render(wrap(<EducatorsHome />));
    await waitFor(() => expect(screen.getByTestId('request-form')).toBeInTheDocument());
    expect(screen.queryByText('Temas')).toBeNull();
  });
  it('con rol educator enseña el catálogo con pestañas', async () => {
    await signIn('a@x.es', 'educator');
    render(wrap(<EducatorsHome />));
    await waitFor(() => expect(screen.getByText('Las cinco vías')).toBeInTheDocument());
    expect(screen.getByRole('tab', { name: 'Fuentes' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Presentaciones' }));
    expect(screen.getByText('Ley natural')).toBeInTheDocument();
  });
  it('en modo off no llama a la red', async () => {
    process.env.NEXT_PUBLIC_ACCOUNTS = 'off';
    const spy = vi.fn();
    vi.stubGlobal('fetch', spy);
    render(wrap(<EducatorsHome />));
    expect(screen.getByText('No disponible')).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('guardas de rol: /admin/', () => {
  it('sin rol admin: «No tienes acceso» y ninguna llamada a /admin', async () => {
    await signIn('a@x.es', 'educator');
    render(wrap(<AdminApp />));
    await waitFor(() => expect(screen.getByText('No tienes acceso')).toBeInTheDocument());
    expect(server.calls.some((c) => c.includes('/admin/'))).toBe(false);
  });
  it('en modo off no está disponible', () => {
    process.env.NEXT_PUBLIC_ACCOUNTS = 'off';
    render(wrap(<AdminApp />));
    expect(screen.getByText('No disponible')).toBeInTheDocument();
  });
  it('en Android redirige al inicio y no pinta nada', async () => {
    (window as unknown as Record<string, unknown>).CapacitorCustomPlatform = { name: 'e2e', plugins: {} };
    render(wrap(<AdminApp />));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('/'));
    expect(screen.queryByText('Administración')).toBeNull();
  });
  it('admin ve el resumen y la acción pide contraseña', async () => {
    await signIn('root@x.es', 'admin');
    await signIn2('b@x.es');
    render(wrap(<AdminApp />));
    await waitFor(() => expect(screen.getByTestId('admin-cards')).toBeInTheDocument());
    expect(screen.getByTestId('signups-chart')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Cuentas' }));
    await userEvent.click(await screen.findByRole('button', { name: 'b@x.es' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Hacer educador' }));
    await userEvent.type(await screen.findByLabelText('Tu contraseña'), 'mala');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('La contraseña no es correcta'));
    expect([...server.users.values()].find((u) => u.email === 'b@x.es')!.role).toBeUndefined();
    await userEvent.clear(screen.getByLabelText('Tu contraseña'));
    await userEvent.type(screen.getByLabelText('Tu contraseña'), 'secreta123');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect([...server.users.values()].find((u) => u.email === 'b@x.es')!.role).toBe('educator'));
    expect(server.audit.at(-1)?.action).toBe('user_role');
  });
});

/** Segundo usuario sin tocar la sesión del primero (otro dispositivo). */
async function signIn2(email: string) {
  const other = server.client();
  const res = await other('/api/auth/register', { method: 'POST', headers: { 'X-Lux': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'secreta123' }) });
  expect(res.status).toBe(201);
  verifyAll();
}

describe('formulario de solicitud', () => {
  it('valida, envía y pasa a «pendiente»', async () => {
    await signIn('a@x.es');
    render(wrap(<EducatorsHome />));
    await screen.findByTestId('request-form');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Rellena');
    expect(server.eduRequests).toHaveLength(0);
    await userEvent.type(screen.getByLabelText('Institución'), 'Colegio X');
    await userEvent.type(screen.getByLabelText('Nivel o materia que enseñas'), 'Bachillerato');
    fireEvent.change(screen.getByLabelText('¿Para qué quieres el material?'), { target: { value: 'Clases de filosofía' } });
    await userEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }));
    await waitFor(() => expect(screen.getByTestId('request-status')).toHaveTextContent('pendiente'));
    expect(server.eduRequests[0]).toMatchObject({ institution: 'Colegio X', level: 'Bachillerato', status: 'pending' });
    expect(screen.queryByTestId('request-form')).toBeNull();
  });
  it('si ya la envió, enseña su estado; rechazada con nota permite reenviar', async () => {
    await signIn('a@x.es');
    server.eduRequests.push({ id: 1, userId: 1, institution: 'Colegio X', level: 'Bach', reason: 'x', status: 'rejected', note: 'Falta información', createdAt: new Date().toISOString() });
    render(wrap(<EducatorsHome />));
    await waitFor(() => expect(screen.getByTestId('request-status')).toHaveTextContent('Falta información'));
    await userEvent.click(screen.getByRole('button', { name: 'Enviar otra solicitud' }));
    expect(screen.getByTestId('request-form')).toBeInTheDocument();
  });
});

describe('caché sin conexión', () => {
  it('guarda catálogo e items y los sirve sin conexión', async () => {
    await signIn('a@x.es', 'educator');
    const online = await loadCatalogCached();
    expect(online.fromCache).toBe(false);
    await loadItemCached('tomas-cinco-vias');
    expect((await loadCatalog())?.items).toHaveLength(3);
    server.down = true;
    const off = await loadCatalogCached();
    expect(off.fromCache).toBe(true);
    expect(off.data.map((i) => i.id)).toContain('ley-natural');
    expect((await loadItemCached('tomas-cinco-vias')).data.body).toContain('Texto de prueba');
    await expect(loadItemCached('confesiones')).rejects.toMatchObject({ offline: true });
  });
  it('se borra si me() ya no devuelve rol de educador', async () => {
    await signIn('a@x.es', 'educator');
    await loadCatalogCached();
    expect(await loadCatalog()).not.toBeNull();
    server.setRole('a@x.es', 'user');
    render(wrap(<EducatorsHome />));
    await waitFor(() => expect(screen.getByTestId('request-form')).toBeInTheDocument());
    await waitFor(async () => expect(await loadCatalog()).toBeNull());
    expect(await loadItem('tomas-cinco-vias')).toBeNull();
  });
  it('un 403 del servidor borra la caché', async () => {
    await signIn('a@x.es', 'educator');
    await loadCatalogCached();
    server.setRole('a@x.es', 'user');
    await expect(loadCatalogCached()).rejects.toMatchObject({ status: 403 });
    expect(await loadCatalog()).toBeNull();
  });
});

describe('presentación', () => {
  it('navega con flechas y botones, y muestra el contador', async () => {
    render(<Slides title="Prueba" body={'# Uno\n\n---\n\n# Dos\n\n---\n\n# Tres'} />);
    await userEvent.click(screen.getByRole('button', { name: 'Presentar' }));
    expect(screen.getByTestId('slides-counter')).toHaveTextContent('1 / 3');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByTestId('slides-counter')).toHaveTextContent('2 / 3');
    await userEvent.click(screen.getByRole('button', { name: 'Diapositiva siguiente' }));
    expect(screen.getByTestId('slides-counter')).toHaveTextContent('3 / 3');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByTestId('slides-counter')).toHaveTextContent('3 / 3');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByTestId('slides-counter')).toHaveTextContent('2 / 3');
    fireEvent.touchStart(screen.getByTestId('slides-stage'), { touches: [{ clientX: 200, clientY: 100 }] });
    fireEvent.touchEnd(screen.getByTestId('slides-stage'), { changedTouches: [{ clientX: 50, clientY: 100 }] });
    expect(screen.getByTestId('slides-counter')).toHaveTextContent('3 / 3');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('slides-stage')).toBeNull();
  });
  it('crea el contenedor de impresión con una sección por diapositiva y lo quita al desmontar', () => {
    const { unmount } = render(<Slides title="P" body={'a\n---\nb'} />);
    expect(document.querySelectorAll('.slides-print-root .slide-page')).toHaveLength(2);
    unmount();
    expect(document.querySelector('.slides-print-root')).toBeNull();
    expect(document.body.classList.contains('printing-slides')).toBe(false);
  });
});

describe('Registro del panel (forma real de la API)', () => {
  it('muestra quién, acción y detalle legibles sin pintar objetos', async () => {
    const { auditWho, auditAction, auditDetail } = await import('@/lib/admin/api');
    expect(auditWho(null)).toBe('Servidor');
    expect(auditWho({ id: 1, email: 'a@b.c' })).toBe('a@b.c');
    expect(auditAction('user_role_cli')).toBe('Cambio de rol (servidor)');
    expect(auditDetail({ from: 'user', to: 'admin' })).toBe('de usuario a administrador');
    expect(auditDetail({ closed: 3 })).toBe('3 sesiones');
    expect(auditDetail({ requestId: 4 })).toBe('solicitud n.º 4');
    expect(auditDetail('texto')).toBe('texto');
    expect(auditDetail(null)).toBe('');
  });
});
