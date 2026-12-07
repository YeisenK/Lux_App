import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, phpAvailable, rawRequest, startServer, uniqueEmail, type Server } from './helpers';

describe.skipIf(!phpAvailable())('CSRF, cabeceras y errores', () => {
  let srv: Server;
  let user: Client;
  const email = uniqueEmail('csrf');
  beforeAll(async () => {
    srv = await startServer();
    user = new Client(srv);
    await user.register(email);
  });
  afterAll(async () => {
    await srv?.stop();
  });

  const creds = { email: 'nadie@example.com', password: 'una-clave-larga-1' };

  it('POST sin X-Lux: 403 csrf', async () => {
    const r = await new Client(srv).post('/api/auth/login', creds, { noLux: true });
    expect(r.status).toBe(403);
    expect(r.body.error).toBe('csrf');
    expect(typeof r.body.message).toBe('string');
  });

  it('POST con X-Lux pero sin Origin ni Referer: 403', async () => {
    expect((await new Client(srv).post('/api/auth/login', creds, { origin: null })).status).toBe(403);
  });

  it('POST con Origin no permitido (o «null»): 403', async () => {
    for (const origin of ['https://malo.example', 'null', srv.origin + '.evil.com', 'http://127.0.0.1:1']) {
      const r = await new Client(srv).post('/api/auth/login', creds, { origin });
      expect(r.status, origin).toBe(403);
    }
  });

  it('Referer permitido sustituye al Origin ausente; uno ajeno se rechaza', async () => {
    const ok = await new Client(srv).post('/api/auth/login', creds, { origin: null, referer: srv.origin + '/entrar/' });
    expect(ok.status).toBe(401); // pasa el CSRF y falla solo por credenciales
    const bad = await new Client(srv).post('/api/auth/login', creds, { origin: null, referer: 'https://malo.example/entrar/' });
    expect(bad.status).toBe(403);
  });

  it('un Origin ajeno con Referer válido sigue siendo 403 (manda el Origin)', async () => {
    const r = await new Client(srv).post('/api/auth/login', creds, { origin: 'https://malo.example', referer: srv.origin + '/' });
    expect(r.status).toBe(403);
  });

  it('el CSRF protege también las acciones con sesión y no las ejecuta', async () => {
    const before = await user.get('/api/sync?since=0');
    for (const [m, p, b] of [
      ['POST', '/api/auth/logout-all', {}],
      ['POST', '/api/account/password', { current: 'una-clave-larga-1', password: 'cambiada-por-csrf-1' }],
      ['DELETE', '/api/account', { password: 'una-clave-larga-1' }],
      ['POST', '/api/sync', { changes: [{ table: 'bookmarks', key: 'x', data: {}, updatedAt: Date.now() }] }],
    ] as const) {
      const r = await user.req(m, p, b, { origin: 'https://malo.example' });
      expect(r.status, `${m} ${p}`).toBe(403);
      const r2 = await user.req(m, p, b, { noLux: true });
      expect(r2.status, `${m} ${p} sin X-Lux`).toBe(403);
    }
    expect((await user.get('/api/auth/me')).status).toBe(200);
    expect((await user.get('/api/sync?since=0')).body).toEqual(before.body);
    expect((await new Client(srv).login(email, 'una-clave-larga-1')).status).toBe(200);
  });

  it('las lecturas (GET) no exigen X-Lux ni Origin', async () => {
    expect((await user.get('/api/auth/me')).status).toBe(200);
    expect((await new Client(srv).get('/api/health')).status).toBe(200);
  });

  it('CORS: solo los orígenes permitidos reciben Access-Control-Allow-Origin', async () => {
    const ok = await rawRequest(srv, 'OPTIONS', '/api/sync', { Origin: srv.origin, 'Access-Control-Request-Method': 'POST' });
    expect(ok.status).toBe(204);
    expect(ok.headers['access-control-allow-origin']).toBe(srv.origin);
    expect(ok.headers['access-control-allow-credentials']).toBe('true');
    expect(String(ok.headers['access-control-allow-headers'])).toContain('X-Lux');
    const bad = await rawRequest(srv, 'OPTIONS', '/api/sync', { Origin: 'https://malo.example' });
    expect(bad.status).toBe(204);
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
    const get = await rawRequest(srv, 'GET', '/api/health', { Origin: 'https://malo.example' });
    expect(get.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('cabeceras de seguridad y sin caché en las respuestas', async () => {
    const r = await new Client(srv).get('/api/health');
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(r.headers.get('cache-control')).toContain('no-store');
    expect(r.headers.get('content-type')).toContain('application/json');
  });

  it('errores con el formato { error, message }: 404, 405, JSON inválido y cuerpo demasiado grande', async () => {
    const c = new Client(srv);
    const nf = await c.get('/api/no-existe');
    expect(nf.status).toBe(404);
    expect(nf.body).toMatchObject({ error: 'not_found' });
    const na = await c.post('/api/health');
    expect(na.status).toBe(405);
    expect(na.body.error).toBe('method_not_allowed');
    expect((await c.post('/api/auth/login', '{no es json')).status).toBe(400);
    expect((await c.post('/api/auth/login', '[1,2]')).status).toBe(400);
    const big = await c.post('/api/auth/login', JSON.stringify({ email: 'a@b.co', password: 'x'.repeat(100_000) }));
    expect(big.status).toBe(413);
    expect(big.body.error).toBe('payload_too_large');
  });

  it('en producción un error interno no revela trazas ni rutas', async () => {
    // Se rompe la base de datos a propósito para provocar un 500 en una ruta que la usa.
    const s2 = await startServer({ migrate: false });
    try {
      const r = await new Client(s2).post('/api/auth/login', creds);
      expect(r.status).toBe(500);
      expect(r.body.error).toBe('server_error');
      expect(JSON.stringify(r.body)).not.toMatch(/\.php|Stack trace|PDO|SQLSTATE|no such table/i);
      const h = await new Client(s2).get('/api/health');
      expect(h.status).toBe(503);
      expect(h.body).toEqual({ ok: false, db: false });
    } finally {
      await s2.stop();
    }
  });

  it('install.php: sin token (o con token erróneo) se niega; con el correcto es idempotente', async () => {
    expect((await rawRequest(srv, 'GET', '/api/install.php', {})).status).toBe(403);
    expect((await rawRequest(srv, 'GET', '/api/install.php?token=incorrecto', {})).status).toBe(403);
    const ok = await rawRequest(srv, 'GET', `/api/install.php?token=${srv.config.setup_token}`, {});
    expect(ok.status).toBe(200);
    expect(JSON.parse(ok.body)).toMatchObject({ ok: true, driver: 'sqlite', applied: [] });
    const hdr = await rawRequest(srv, 'GET', '/api/install.php', { 'X-Setup-Token': srv.config.setup_token });
    expect(hdr.status).toBe(200);
  });

  it('install.php: sin setup_token en la configuración está desactivado', async () => {
    const s2 = await startServer({ config: { setup_token: '' } });
    try {
      const r = await rawRequest(s2, 'GET', '/api/install.php?token=', {});
      expect(r.status).toBe(403);
      expect(JSON.parse(r.body).error).toBe('setup_disabled');
    } finally {
      await s2.stop();
    }
  });
});
