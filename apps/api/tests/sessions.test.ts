import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, openDb, rawRequest, phpAvailable, startServer, uniqueEmail, type Server } from './helpers';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
const now = () => Math.floor(Date.now() / 1000);
const DAY = 86400;

describe.skipIf(!phpAvailable())('sesiones', () => {
  let srv: Server;
  beforeAll(async () => {
    srv = await startServer();
  });
  afterAll(async () => {
    await srv?.stop();
  });

  it('cookie lux_session: HttpOnly, SameSite=Lax, Path=/ y sin Secure en localhost', async () => {
    const c = new Client(srv);
    const r = await c.register(uniqueEmail('ck'));
    const sc = r.setCookies.find((s) => s.startsWith('lux_session='))!;
    expect(sc).toMatch(/HttpOnly/i);
    expect(sc).toMatch(/SameSite=Lax/i);
    expect(sc).toMatch(/Path=\//i);
    expect(sc).not.toMatch(/;\s*Secure/i);
  });

  it('con cookie_secure activado la cookie lleva Secure', async () => {
    const s2 = await startServer({ config: { cookie_secure: true } });
    try {
      const r = await new Client(s2).register(uniqueEmail('sec'));
      expect(r.setCookies.find((s) => s.startsWith('lux_session='))).toMatch(/;\s*Secure/i);
    } finally {
      await s2.stop();
    }
  });

  it('fuera de localhost la cookie lleva Secure por defecto', async () => {
    const r = await rawRequest(srv, 'POST', '/api/auth/register', { Host: 'lux.example.org', 'X-Lux': '1', Origin: srv.origin }, { email: uniqueEmail('host'), password: 'una-clave-larga-1' });
    expect(r.status).toBe(201);
    expect(String(r.headers['set-cookie'])).toMatch(/;\s*Secure/i);
  });

  it('«recordarme»: cookie persistente de 30 días; sin él, cookie de sesión y 24 h en el servidor', async () => {
    const email = uniqueEmail('rem');
    await new Client(srv).register(email);
    const remember = new Client(srv);
    const r1 = await remember.login(email, 'una-clave-larga-1', true);
    const sc1 = r1.setCookies.find((s) => s.startsWith('lux_session='))!;
    expect(sc1).toMatch(/Expires=/i);
    const plain = new Client(srv);
    const r2 = await plain.login(email, 'una-clave-larga-1', false);
    const sc2 = r2.setCookies.find((s) => s.startsWith('lux_session='))!;
    expect(sc2).not.toMatch(/Expires=|Max-Age=/i);

    const db = await openDb(srv);
    const row = (c: Client) => db.prepare('SELECT * FROM sessions WHERE token_hash = ?').get(sha256(c.session!)) as any;
    expect(row(remember).expires_at - now()).toBeGreaterThan(29 * DAY);
    expect(row(remember).expires_at - now()).toBeLessThanOrEqual(30 * DAY);
    expect(row(plain).expires_at - now()).toBeGreaterThan(23 * 3600);
    expect(row(plain).expires_at - now()).toBeLessThanOrEqual(DAY);
    // tope absoluto de 180 días
    expect(row(remember).absolute_expires_at - row(remember).created_at).toBe(180 * DAY);
    db.close();
  });

  it('se renueva al usarla (caducidad deslizante) y reenvía la cookie', async () => {
    const c = new Client(srv);
    await c.register(uniqueEmail('slide'));
    const db = await openDb(srv);
    const h = sha256(c.session!);
    db.prepare('UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE token_hash = ?').run(now() - 3600, now() + 100, h);
    const r = await c.get('/api/auth/me');
    expect(r.status).toBe(200);
    const row = db.prepare('SELECT * FROM sessions WHERE token_hash = ?').get(h) as any;
    expect(row.expires_at - now()).toBeGreaterThan(29 * DAY);
    expect(row.last_seen_at).toBeGreaterThanOrEqual(now() - 5);
    expect(r.setCookies.some((s) => s.startsWith('lux_session='))).toBe(true);
    db.close();
  });

  it('la renovación nunca supera el máximo absoluto', async () => {
    const c = new Client(srv);
    await c.register(uniqueEmail('abs'));
    const db = await openDb(srv);
    const h = sha256(c.session!);
    const abs = now() + 3600;
    db.prepare('UPDATE sessions SET last_seen_at = ?, absolute_expires_at = ? WHERE token_hash = ?').run(now() - 3600, abs, h);
    await c.get('/api/auth/me');
    const row = db.prepare('SELECT * FROM sessions WHERE token_hash = ?').get(h) as any;
    expect(row.expires_at).toBeLessThanOrEqual(abs);
    db.close();
  });

  it('una sesión caducada (inactividad o máximo absoluto) da 401 y se elimina', async () => {
    const db = await openDb(srv);
    for (const col of ['expires_at', 'absolute_expires_at']) {
      const c = new Client(srv);
      await c.register(uniqueEmail('exp'));
      const h = sha256(c.session!);
      db.prepare(`UPDATE sessions SET ${col} = ? WHERE token_hash = ?`).run(now() - 1, h);
      expect((await c.get('/api/auth/me')).status).toBe(401);
      expect(db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE token_hash = ?').get(h)).toEqual({ n: 0 });
    }
    db.close();
  });

  it('una cookie falsa o malformada no da acceso', async () => {
    const c = new Client(srv);
    c.jar.set('lux_session', 'a'.repeat(64));
    expect((await c.get('/api/auth/me')).status).toBe(401);
    c.jar.set('lux_session', "' OR 1=1 --");
    expect((await c.get('/api/auth/me')).status).toBe(401);
  });

  it('logout-all cierra todas las sesiones del usuario, incluidas las de otros dispositivos', async () => {
    const email = uniqueEmail('all');
    const a = new Client(srv);
    const b = new Client(srv);
    const c = new Client(srv);
    await a.register(email);
    await b.login(email);
    await c.login(email);
    const other = new Client(srv);
    await other.register(uniqueEmail('otro'));

    expect((await new Client(srv).post('/api/auth/logout-all')).status).toBe(401);
    expect((await b.post('/api/auth/logout-all')).status).toBe(204);
    for (const x of [a, b, c]) expect((await x.get('/api/auth/me')).status).toBe(401);
    // las de otro usuario siguen vivas
    expect((await other.get('/api/auth/me')).status).toBe(200);
    // y se puede volver a entrar
    expect((await new Client(srv).login(email)).status).toBe(200);
  });

  it('logout solo cierra la sesión actual', async () => {
    const email = uniqueEmail('one');
    const a = new Client(srv);
    const b = new Client(srv);
    await a.register(email);
    await b.login(email);
    await a.post('/api/auth/logout');
    expect((await b.get('/api/auth/me')).status).toBe(200);
  });
});
