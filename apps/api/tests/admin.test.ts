// Contraseña temporal y cambio obligatorio: admin.php (CLI), install.php (acción con setup_token) y la API.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { API_DIR, Client, PHP, openDb, phpAvailable, rawRequest, startServer, tokenOf, uniqueEmail, waitMail, type Server } from './helpers';

const PW = 'una-clave-larga-1';
const TEMP = 'Temporal-segura-7';
const NEW = 'Nueva-clave-propia-9';

describe.skipIf(!phpAvailable())('contraseña temporal y cambio obligatorio', () => {
  let srv: Server;
  beforeAll(async () => {
    srv = await startServer();
  });
  afterAll(async () => {
    await srv?.stop();
  });

  const admin = (args: string[], input = '') =>
    spawnSync(PHP, ['admin.php', ...args], { cwd: API_DIR, env: { ...process.env, LUX_CONFIG: srv.configPath }, input, encoding: 'utf8' });

  const setup = (body: unknown, token: string | null = srv.config.setup_token as string) =>
    rawRequest(srv, 'POST', '/api/install.php', token === null ? {} : { 'X-Setup-Token': token }, body);

  it('migración 003: columna con 0 por defecto e idempotente aunque se repita', async () => {
    const db = await openDb(srv);
    const cols = db.prepare('PRAGMA table_info(users)').all() as { name: string; dflt_value: string }[];
    expect(cols.find((c) => c.name === 'must_change_password')?.dflt_value).toBe('0');
    // Se fuerza a repetirla: el ALTER de una columna que ya existe no debe romper la migración.
    db.prepare("DELETE FROM schema_migrations WHERE name = '003_must_change_password'").run();
    db.close();
    const m = spawnSync(PHP, ['migrate.php'], { cwd: API_DIR, env: { ...process.env, LUX_CONFIG: srv.configPath }, encoding: 'utf8' });
    expect(m.status, m.stderr).toBe(0);
    expect(m.stdout).toContain('003_must_change_password');
    const again = spawnSync(PHP, ['migrate.php'], { cwd: API_DIR, env: { ...process.env, LUX_CONFIG: srv.configPath }, encoding: 'utf8' });
    expect(again.stdout).toContain('al día');
  });

  it('CLI: user:set-password --temporary (STDIN) obliga a cambiarla; la API solo deja me, logout y change-password', async () => {
    const email = uniqueEmail('cli');
    const c = new Client(srv);
    await c.register(email);
    const before = await c.get('/api/auth/me');
    expect(before.body.user.mustChangePassword).toBeUndefined();

    // Sin --temporary, se niega; la contraseña nunca va como argumento.
    expect(admin(['user:set-password', email], TEMP + '\n').status).toBe(2);
    const r = admin(['user:set-password', email, '--temporary', '--verify'], TEMP + '\n');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain('Contraseña temporal');
    // Cerró las sesiones existentes.
    expect((await c.get('/api/auth/me')).status).toBe(401);
    // La antigua ya no vale; la temporal sí.
    expect((await c.login(email, PW)).status).toBe(401);
    const log = await c.login(email, TEMP);
    expect(log.status).toBe(200);
    expect(log.body.user).toMatchObject({ email, verified: true, mustChangePassword: true });

    const me = await c.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.mustChangePassword).toBe(true);
    expect((await c.get('/api/health')).status).toBe(200);
    for (const [m, p, b] of [
      ['GET', '/api/sync?since=0', undefined],
      ['POST', '/api/sync', { changes: [] }],
      ['GET', '/api/account/sessions', undefined],
      ['POST', '/api/account/password', { current: TEMP, password: NEW }],
      ['POST', '/api/auth/resend-verification', {}],
      ['DELETE', '/api/account', { password: TEMP }],
    ] as const) {
      const res = await c.req(m, p, b);
      expect(res.status, `${m} ${p}`).toBe(403);
      expect(res.body.error).toBe('password_change_required');
    }
    // La misma contraseña no vale como «nueva».
    const same = await c.post('/api/auth/change-password', { current: TEMP, password: TEMP });
    expect(same.status).toBe(422);
    // Contraseña actual incorrecta.
    expect((await c.post('/api/auth/change-password', { current: 'otra-cosa-123', password: NEW })).status).toBe(403);

    const ok = await c.post('/api/auth/change-password', { current: TEMP, password: NEW });
    expect(ok.status).toBe(204);
    const after = await c.get('/api/auth/me');
    expect(after.body.user.mustChangePassword).toBeUndefined();
    expect((await c.get('/api/sync?since=0')).status).toBe(200);
    expect((await new Client(srv).login(email, NEW)).status).toBe(200);
  });

  it('CLI: logout y logout-all funcionan con el cambio pendiente; user:verify verifica', async () => {
    const email = uniqueEmail('cli2');
    await new Client(srv).register(email);
    expect(admin(['user:set-password', email, '--temporary'], TEMP).status).toBe(0);
    const c = new Client(srv);
    expect((await c.login(email, TEMP)).body.user).toMatchObject({ verified: false, mustChangePassword: true });
    expect((await c.post('/api/auth/logout-all')).status).toBe(204);
    expect((await c.get('/api/auth/me')).status).toBe(401);
    const c2 = new Client(srv);
    await c2.login(email, TEMP);
    expect((await c2.post('/api/auth/logout')).status).toBe(204);

    const v = admin(['user:verify', email]);
    expect(v.status, v.stderr).toBe(0);
    expect((await new Client(srv).login(email, TEMP)).body.user.verified).toBe(true);
    // Errores: correo inexistente, contraseña débil y orden desconocida.
    expect(admin(['user:verify', uniqueEmail('nadie')]).status).toBe(1);
    expect(admin(['user:set-password', email, '--temporary'], '123').status).toBe(1);
    expect(admin(['user:borrar', email]).status).toBe(2);
  });

  it('restablecer la contraseña por correo también quita el cambio obligatorio', async () => {
    const email = uniqueEmail('rst');
    await new Client(srv).register(email);
    expect(admin(['user:set-password', email, '--temporary'], TEMP).status).toBe(0);
    const c = new Client(srv);
    await c.post('/api/auth/forgot', { email });
    const token = tokenOf(await waitMail(srv, email, 2));
    expect((await c.post('/api/auth/reset', { token, password: NEW })).status).toBe(204);
    const log = await c.login(email, NEW);
    expect(log.body.user.mustChangePassword).toBeUndefined();
  });

  it('install.php: set-temporary-password con X-Setup-Token (POST JSON) hace lo mismo que el CLI', async () => {
    const email = uniqueEmail('inst');
    const c = new Client(srv);
    await c.register(email);
    const r = await setup({ action: 'set-temporary-password', email, password: TEMP, verify: true });
    expect(r.status, r.body).toBe(200);
    expect(JSON.parse(r.body)).toMatchObject({ ok: true, user: { email, verified: true, mustChangePassword: true } });
    expect(r.body).not.toContain(TEMP);
    expect((await c.get('/api/auth/me')).status).toBe(401);
    const log = await new Client(srv).login(email, TEMP);
    expect(log.body.user).toMatchObject({ mustChangePassword: true, verified: true });

    // Validación: correo inexistente (404) y contraseña débil (422).
    expect((await setup({ action: 'set-temporary-password', email: uniqueEmail('no'), password: TEMP })).status).toBe(404);
    expect((await setup({ action: 'set-temporary-password', email, password: 'corta' })).status).toBe(422);
    expect((await setup({ action: 'otra-cosa' })).status).toBe(400);
    // El token en la consulta no vale para las acciones POST.
    const q = await rawRequest(srv, 'POST', `/api/install.php?token=${srv.config.setup_token}`, {}, { action: 'set-temporary-password', email, password: TEMP });
    expect(q.status).toBe(400);
  });

  it('install.php: set-role da el rol (también admin) como el CLI, y valida el rol', async () => {
    const email = uniqueEmail('role');
    const c = new Client(srv);
    await c.register(email);
    const r = await setup({ action: 'set-role', email, role: 'admin' });
    expect(r.status, r.body).toBe(200);
    expect(JSON.parse(r.body)).toMatchObject({ ok: true, user: { email, role: 'admin', previous: 'user' } });
    expect((await c.get('/api/auth/me')).body.user.role).toBe('admin');
    expect((await setup({ action: 'set-role', email, role: 'rey' })).status).toBe(422);
    expect((await setup({ action: 'set-role', email: uniqueEmail('no'), role: 'admin' })).status).toBe(404);
  });

  it('install.php: sin token o con uno erróneo se niega (y se limita por IP); sin setup_token está desactivado', async () => {
    const s = await startServer({ config: { rate_limits: { setup_ip: [3, 600] } } });
    try {
      const email = uniqueEmail('lim');
      await new Client(s).register(email);
      const body = { action: 'set-temporary-password', email, password: TEMP };
      const post = (tok: string) => rawRequest(s, 'POST', '/api/install.php', { 'X-Setup-Token': tok }, body);
      expect((await rawRequest(s, 'POST', '/api/install.php', {}, body)).status).toBe(403);
      expect((await post('incorrecto')).status).toBe(403);
      expect((await post('incorrecto-2')).status).toBe(403);
      expect((await post(s.config.setup_token as string)).status).toBe(429);
      // La contraseña no cambió.
      expect((await new Client(s).login(email)).status).toBe(200);
    } finally {
      await s.stop();
    }
    const off = await startServer({ config: { setup_token: '' } });
    try {
      const r = await rawRequest(off, 'POST', '/api/install.php', { 'X-Setup-Token': '' }, { action: 'set-temporary-password', email: 'a@b.co', password: TEMP });
      expect(r.status).toBe(403);
      expect(JSON.parse(r.body).error).toBe('setup_disabled');
    } finally {
      await off.stop();
    }
  });

  it('admin.php no se sirve por web', async () => {
    const r = await rawRequest(srv, 'GET', '/api/admin.php', {});
    expect(r.status).toBe(404);
    const ht = readFileSync(join(API_DIR, 'public/.htaccess'), 'utf8');
    expect(ht).toContain('^admin\\.php$');
  });
});
