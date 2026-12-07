// App nativa (Capacitor, origen https://localhost): sesión por token Bearer, sin cookies, y CORS solo para ese origen.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, openDb, phpAvailable, startServer, uniqueEmail, type Server } from './helpers';

const PW = 'una-clave-larga-1';
const NATIVE = 'https://localhost';

describe.skipIf(!phpAvailable())('app nativa: token Bearer', () => {
  let srv: Server;
  beforeAll(async () => {
    srv = await startServer();
  });
  afterAll(async () => {
    await srv?.stop();
  });

  /** Petición como la del WebView de Android: Origin https://localhost, X-Lux, X-Lux-Client y, si hay, Bearer. */
  async function nat(method: string, path: string, body?: unknown, o: { token?: string; origin?: string | null; client?: boolean; cookie?: string; lux?: boolean } = {}) {
    const headers: Record<string, string> = {};
    if (o.lux !== false) headers['X-Lux'] = '1';
    if (o.client !== false) headers['X-Lux-Client'] = 'android';
    if (o.origin !== null) headers['Origin'] = o.origin ?? NATIVE;
    if (o.token !== undefined) headers['Authorization'] = `Bearer ${o.token}`;
    if (o.cookie) headers['Cookie'] = o.cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(srv.url + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : undefined, setCookies: res.headers.getSetCookie() };
  }

  it('registro y login nativos devuelven el token (sin cookie) y el token sirve como Bearer', async () => {
    const email = uniqueEmail('nat');
    const reg = await nat('POST', '/api/auth/register', { email, password: PW });
    expect(reg.status).toBe(201);
    expect(reg.body.token).toMatch(/^[a-f0-9]{64}$/);
    expect(reg.setCookies).toEqual([]);
    expect(reg.headers.get('access-control-allow-origin')).toBe(NATIVE);
    expect(reg.headers.get('access-control-allow-credentials')).toBeNull();

    const log = await nat('POST', '/api/auth/login', { email, password: PW });
    expect(log.status).toBe(200);
    expect(log.body.user.email).toBe(email);
    expect(log.body.token).toMatch(/^[a-f0-9]{64}$/);
    expect(log.setCookies).toEqual([]);

    const me = await nat('GET', '/api/auth/me', undefined, { token: log.body.token });
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(email);
    // Sincronización con Bearer (POST sin Origin de la lista: no hace falta).
    const push = await nat('POST', '/api/sync', { changes: [{ table: 'settings', key: 'k', data: { v: 1 }, updatedAt: 10, deleted: false }] }, { token: log.body.token });
    expect(push.status).toBe(200);
    expect(push.body.applied).toBe(1);
    const pull = await nat('GET', '/api/sync?since=0', undefined, { token: log.body.token });
    expect(pull.body.records).toHaveLength(1);
    // La sesión se ve como la app en la lista de sesiones.
    const ss = await nat('GET', '/api/account/sessions', undefined, { token: log.body.token });
    expect(ss.body.sessions.find((s: { current: boolean }) => s.current).label).toBe('App Lux en Android');
  });

  it('el token nunca aparece en respuestas web, aunque la web mande X-Lux-Client', async () => {
    const email = uniqueEmail('web');
    const c = new Client(srv);
    const reg = await c.register(email);
    expect(reg.status).toBe(201);
    expect(reg.body.token).toBeUndefined();
    const log = await c.login(email);
    expect(log.body.token).toBeUndefined();
    expect(c.session).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(log.body)).not.toContain(c.session!);
    // Origen web permitido + X-Lux-Client: sigue siendo un cliente web.
    const spoof = await c.post('/api/auth/login', { email, password: PW, remember: true }, { headers: { 'X-Lux-Client': 'android' } });
    expect(spoof.status).toBe(200);
    expect(spoof.body.token).toBeUndefined();
    expect(JSON.stringify(spoof.body)).not.toMatch(/[a-f0-9]{64}/);
    // Otro origen con X-Lux-Client: rechazado por CSRF (ni token ni sesión).
    const evil = await nat('POST', '/api/auth/login', { email, password: PW }, { origin: 'https://evil.example' });
    expect(evil.status).toBe(403);
    expect(evil.body.token).toBeUndefined();
  });

  it('Bearer inválido, mal formado o caducado = 401; nunca se recurre a la cookie', async () => {
    const email = uniqueEmail('bad');
    const web = new Client(srv);
    await web.register(email);
    const cookie = `lux_session=${web.session}`;
    expect((await nat('GET', '/api/auth/me', undefined, { token: 'f'.repeat(64) })).status).toBe(401);
    expect((await nat('GET', '/api/auth/me', undefined, { token: 'no-es-un-token' })).status).toBe(401);
    // Cookie válida + Bearer inválido: manda el Bearer (401).
    expect((await nat('GET', '/api/auth/me', undefined, { token: 'a'.repeat(64), cookie })).status).toBe(401);
    // Cookie válida + Bearer de OTRA cuenta: se usa el Bearer.
    const other = uniqueEmail('other');
    const tok = (await nat('POST', '/api/auth/register', { email: other, password: PW })).body.token;
    const both = await nat('GET', '/api/auth/me', undefined, { token: tok, cookie });
    expect(both.body.user.email).toBe(other);

    // Caducada en el servidor: 401 y se borra.
    const t2 = (await nat('POST', '/api/auth/login', { email, password: PW })).body.token;
    const db = await openDb(srv);
    db.prepare("UPDATE sessions SET expires_at = 1 WHERE label = 'App Lux en Android'").run();
    db.close();
    expect((await nat('GET', '/api/auth/me', undefined, { token: t2 })).status).toBe(401);
  });

  it('logout invalida el token; logout-all invalida todos (web y nativos)', async () => {
    const email = uniqueEmail('out');
    const t1 = (await nat('POST', '/api/auth/register', { email, password: PW })).body.token;
    const t2 = (await nat('POST', '/api/auth/login', { email, password: PW })).body.token;
    const web = new Client(srv);
    await web.login(email);
    expect((await nat('POST', '/api/auth/logout', {}, { token: t1 })).status).toBe(204);
    expect((await nat('GET', '/api/auth/me', undefined, { token: t1 })).status).toBe(401);
    expect((await nat('GET', '/api/auth/me', undefined, { token: t2 })).status).toBe(200);
    expect((await nat('POST', '/api/auth/logout-all', {}, { token: t2 })).status).toBe(204);
    expect((await nat('GET', '/api/auth/me', undefined, { token: t2 })).status).toBe(401);
    expect((await web.get('/api/auth/me')).status).toBe(401);
  });

  it('con Bearer sigue haciendo falta X-Lux en las escrituras', async () => {
    const t = (await nat('POST', '/api/auth/register', { email: uniqueEmail('lux'), password: PW })).body.token;
    const r = await nat('POST', '/api/sync', { changes: [] }, { token: t, lux: false });
    expect(r.status).toBe(403);
    expect(r.body.error).toBe('csrf');
  });

  it('CORS: preflight y respuestas solo para los orígenes nativos, sin credenciales; nunca para otros orígenes', async () => {
    const pre = (origin: string) =>
      fetch(srv.url + '/api/auth/me', { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization,x-lux,x-lux-client' } });
    for (const o of [NATIVE, 'capacitor://localhost']) {
      const r = await pre(o);
      expect(r.status).toBe(204);
      expect(r.headers.get('access-control-allow-origin')).toBe(o);
      expect(r.headers.get('access-control-allow-credentials')).toBeNull();
      expect(r.headers.get('access-control-allow-headers')).toMatch(/Authorization/);
    }
    for (const o of ['https://evil.example', 'http://localhost', 'https://localhost.evil.example', 'null']) {
      const r = await pre(o);
      expect(r.headers.get('access-control-allow-origin')).toBeNull();
      expect(r.headers.get('access-control-allow-headers')).toBeNull();
      const g = await fetch(srv.url + '/api/auth/me', { headers: { Origin: o, Authorization: `Bearer ${'a'.repeat(64)}` } });
      expect(g.headers.get('access-control-allow-origin')).toBeNull();
    }
    // El origen web conserva su CORS con credenciales y no anuncia Authorization.
    const web = await pre(srv.origin);
    expect(web.headers.get('access-control-allow-credentials')).toBe('true');
    expect(web.headers.get('access-control-allow-headers')).not.toMatch(/Authorization/);
  });

  it('la app nativa sin X-Lux-Client no se salta el CSRF (login desde https://localhost sin la cabecera)', async () => {
    const r = await nat('POST', '/api/auth/login', { email: uniqueEmail('x'), password: PW }, { client: false });
    expect(r.status).toBe(403);
    expect(r.body.error).toBe('csrf');
  });
});
