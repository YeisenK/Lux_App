// Roles, solicitudes de educador, catálogo y panel de administración (migración 004).
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { API_DIR, Client, PHP, mailsFor, openDb, phpAvailable, startServer, uniqueEmail, waitMail, type Server } from './helpers';

const PW = 'una-clave-larga-1';

describe.skipIf(!phpAvailable())('educadores y administración', () => {
  let srv: Server;
  beforeAll(async () => {
    srv = await startServer();
  });
  afterAll(async () => {
    await srv?.stop();
  });

  const cli = (args: string[], s: Server = srv) =>
    spawnSync(PHP, ['admin.php', ...args], { cwd: API_DIR, env: { ...process.env, LUX_CONFIG: s.configPath }, encoding: 'utf8' });

  async function verified(prefix: string, s: Server = srv) {
    const email = uniqueEmail(prefix);
    const c = new Client(s);
    expect((await c.register(email)).status).toBe(201);
    expect(cli(['user:verify', email], s).status).toBe(0);
    return { email, c };
  }

  async function makeAdmin(prefix = 'adm') {
    const u = await verified(prefix);
    const r = cli(['user:set-role', u.email, 'admin']);
    expect(r.status, r.stderr).toBe(0);
    return u;
  }

  const idOf = async (email: string) => {
    const db = await openDb(srv);
    const r = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number };
    db.close();
    return r.id;
  };

  it('migración 004: columnas, tablas e idempotencia', async () => {
    const db = await openDb(srv);
    const cols = (db.prepare('PRAGMA table_info(users)').all() as { name: string; dflt_value: string }[]);
    expect(cols.find((c) => c.name === 'role')?.dflt_value).toBe("'user'");
    expect(cols.map((c) => c.name)).toEqual(expect.arrayContaining(['role_granted_at', 'role_granted_by']));
    for (const t of ['educator_requests', 'audit_log']) {
      expect(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?").get(t)).toBeTruthy();
    }
    db.prepare("DELETE FROM schema_migrations WHERE name = '004_roles'").run();
    db.close();
    const env = { ...process.env, LUX_CONFIG: srv.configPath };
    const m = spawnSync(PHP, ['migrate.php'], { cwd: API_DIR, env, encoding: 'utf8' });
    expect(m.status, m.stderr).toBe(0);
    expect(m.stdout).toContain('004_roles');
  });

  it('/auth/me incluye user.role y todos empiezan como user', async () => {
    const { c } = await verified('role');
    const me = await c.get('/api/auth/me');
    expect(me.body.user.role).toBe('user');
  });

  it('usuario normal: 403 en /admin y en el catálogo; sin sesión 401', async () => {
    const { c } = await verified('norm');
    for (const p of ['/api/admin/stats', '/api/admin/users', '/api/admin/user?id=1', '/api/admin/requests', '/api/admin/audit', '/api/educator/catalog', '/api/educator/item?id=ejemplo-tema']) {
      const r = await c.get(p);
      expect(r.status, p).toBe(403);
      expect(r.body.error).toBe('forbidden');
      expect((await new Client(srv).get(p)).status, p).toBe(401);
    }
    for (const p of ['/api/admin/user/role', '/api/admin/user/verify', '/api/admin/user/logout-all', '/api/admin/request/decide']) {
      expect((await c.post(p, { id: 1, role: 'educator', password: PW })).status, p).toBe(403);
    }
  });

  it('CLI user:set-role valida el rol y deja rastro en audit_log', async () => {
    const { email } = await verified('cli');
    expect(cli(['user:set-role', email, 'jefe']).status).toBe(1);
    expect(cli(['user:set-role', 'nadie@example.com', 'user']).status).toBe(1);
    expect(cli(['user:set-role', email]).status).toBe(2);
    expect(cli(['user:set-role', email, 'educator']).stdout).toContain('user -> educator');
    const db = await openDb(srv);
    const a = db.prepare("SELECT action, actor_id, target_user_id FROM audit_log WHERE action = 'user_role_cli' ORDER BY id DESC LIMIT 1").get() as any;
    db.close();
    expect(a.actor_id).toBeNull();
    expect(a.target_user_id).toBe(await idOf(email));
  });

  it('flujo: solicitud -> aviso al admin -> aprobación -> correo -> catálogo', async () => {
    const adm = await makeAdmin('flow-adm');
    const teacher = await verified('flow-teacher');

    // Sin rol todavía: sin catálogo ni solicitud previa.
    expect((await teacher.c.get('/api/educator/catalog')).status).toBe(403);
    expect((await teacher.c.get('/api/educator/request')).body).toEqual({ request: null });

    const bad = await teacher.c.post('/api/educator/request', { institution: '', level: 'ESO', reason: 'x' });
    expect(bad.status).toBe(422);
    const created = await teacher.c.post('/api/educator/request', { institution: 'Colegio Ejemplo', level: 'Bachillerato', reason: 'Doy Filosofía.' });
    expect(created.status).toBe(201);
    expect(created.body.request).toMatchObject({ status: 'pending', institution: 'Colegio Ejemplo', level: 'Bachillerato', note: null });
    // Una sola pendiente.
    expect((await teacher.c.post('/api/educator/request', { institution: 'Otro', level: 'x', reason: 'y' })).status).toBe(409);
    expect((await teacher.c.get('/api/educator/request')).body.request.status).toBe('pending');

    const mail = await waitMail(srv, adm.email);
    expect(mail.subject).toContain('solicitud de educador');
    expect(mail.text).toContain(teacher.email);

    const list = await adm.c.get('/api/admin/requests?status=pending');
    expect(list.status).toBe(200);
    const req = list.body.requests.find((r: any) => r.user.email === teacher.email);
    expect(req).toMatchObject({ institution: 'Colegio Ejemplo', status: 'pending' });

    // Reautenticación obligatoria.
    expect((await adm.c.post('/api/admin/request/decide', { id: req.id, approve: true })).status).toBe(403);
    const wrong = await adm.c.post('/api/admin/request/decide', { id: req.id, approve: true, password: 'otra-clave-larga-9' });
    expect(wrong.status).toBe(403);
    expect(wrong.body.error).toBe('invalid_password');
    expect((await teacher.c.get('/api/educator/catalog')).status).toBe(403);

    const ok = await adm.c.post('/api/admin/request/decide', { id: req.id, approve: true, note: 'Bienvenida', password: PW });
    expect(ok.status).toBe(200);
    expect(ok.body.request.status).toBe('approved');
    expect((await adm.c.post('/api/admin/request/decide', { id: req.id, approve: false, password: PW })).status).toBe(409);

    const res = await waitMail(srv, teacher.email);
    expect(res.subject).toContain('aprobado');

    expect((await teacher.c.get('/api/auth/me')).body.user.role).toBe('educator');
    const cat = await teacher.c.get('/api/educator/catalog');
    expect(cat.status).toBe(200);
    expect(cat.body.items.map((i: any) => i.kind).sort()).toEqual(['slides', 'source', 'topic']);
    expect(cat.body.items[0]).not.toHaveProperty('body');
    expect(cat.body.items[0]).toEqual(expect.objectContaining({ id: expect.any(String), title: expect.any(String), summary: expect.any(String), tags: expect.any(Array), status: expect.stringMatching(/draft|review/), updatedAt: expect.any(String) }));
    const item = await teacher.c.get('/api/educator/item?id=ejemplo-presentacion');
    expect(item.status).toBe(200);
    expect(item.body.item.kind).toBe('slides');
    expect(item.body.item.body.split('\n---\n').length).toBe(3);
    expect(item.body.item.sources).toEqual([{ label: 'Fuente de ejemplo', url: 'https://example.com/diapositivas' }]);
    // Ya educador: no puede volver a pedirlo.
    expect((await teacher.c.post('/api/educator/request', { institution: 'a', level: 'b', reason: 'c' })).status).toBe(409);
    // Sigue sin poder entrar a /admin.
    expect((await teacher.c.get('/api/admin/stats')).status).toBe(403);
  });

  it('rechazo: la persona no recibe rol, recibe correo y puede volver a solicitar', async () => {
    const adm = await makeAdmin('rej-adm');
    const u = await verified('rej-user');
    await u.c.post('/api/educator/request', { institution: 'X', level: 'Y', reason: 'Z' });
    const id = (await adm.c.get('/api/admin/requests')).body.requests.find((r: any) => r.user.email === u.email).id;
    expect((await adm.c.post('/api/admin/request/decide', { id, approve: false, note: 'Falta información', password: PW })).body.request.status).toBe('rejected');
    expect((await waitMail(srv, u.email)).text).toContain('Falta información');
    expect((await u.c.get('/api/educator/catalog')).status).toBe(403);
    expect((await u.c.get('/api/educator/request')).body.request).toMatchObject({ status: 'rejected', note: 'Falta información' });
    expect((await u.c.post('/api/educator/request', { institution: 'X2', level: 'Y', reason: 'Z' })).status).toBe(201);
  });

  it('solicitar exige correo verificado y el límite es de 3 al día', async () => {
    const email = uniqueEmail('unv');
    const c = new Client(srv);
    await c.register(email);
    const r = await c.post('/api/educator/request', { institution: 'a', level: 'b', reason: 'c' });
    expect(r.status).toBe(403);
    expect(r.body.error).toBe('email_not_verified');

    const adm = await makeAdmin('lim-adm');
    const u = await verified('lim-user');
    const body = { institution: 'a', level: 'b', reason: 'c' };
    for (let i = 0; i < 3; i++) {
      const p = await u.c.post('/api/educator/request', body);
      expect(p.status).toBe(i === 0 ? 201 : 409); // las dos siguientes chocan con la pendiente, pero cuentan
    }
    const fourth = await u.c.post('/api/educator/request', body);
    expect(fourth.status).toBe(429);
    expect(adm.email).toBeTruthy();
  });

  it('un admin gestiona cuentas con contraseña y todo queda en audit_log; nunca expone records', async () => {
    const adm = await makeAdmin('mng-adm');
    const u = await verified('mng-user');
    const uid = await idOf(u.email);
    // Datos sincronizados de la persona: no deben aparecer en ninguna respuesta del panel.
    const secret = 'DIARIO-SECRETO-NO-MOSTRAR';
    expect((await u.c.post('/api/sync', { changes: [{ table: 'journal', key: 'j1', data: { text: secret }, updatedAt: Date.now(), deleted: false }] })).status).toBe(200);

    const stats = await adm.c.get('/api/admin/stats');
    expect(stats.status).toBe(200);
    expect(stats.body).toMatchObject({ users: expect.any(Number), verified: expect.any(Number), admins: expect.any(Number), educators: expect.any(Number), pendingRequests: expect.any(Number), active30d: expect.any(Number) });
    expect(stats.body.signupsByWeek).toHaveLength(12);
    expect(stats.body.signupsByWeek[11].week).toMatch(/^\d{4}-W\d{2}$/);
    expect(stats.body.signupsByWeek.reduce((a: number, w: any) => a + w.count, 0)).toBeGreaterThan(0);

    const found = await adm.c.get(`/api/admin/users?q=${encodeURIComponent(u.email.slice(0, 12))}&role=user&verified=1`);
    expect(found.status).toBe(200);
    expect(found.body).toMatchObject({ page: 1, pageSize: 50 });
    const row = found.body.users.find((x: any) => x.id === uid);
    expect(row).toMatchObject({ email: u.email, role: 'user', verified: true, sessions: 1 });
    expect(Object.keys(row).sort()).toEqual(['createdAt', 'email', 'id', 'lastSeenAt', 'name', 'role', 'sessions', 'verified']);
    expect((await adm.c.get('/api/admin/users?role=jefe')).status).toBe(422);

    const detail = await adm.c.get(`/api/admin/user?id=${uid}`);
    expect(detail.body.sessions[0]).toEqual(expect.objectContaining({ label: expect.any(String), userAgent: expect.any(String), lastSeenAt: expect.any(String), createdAt: expect.any(String) }));
    expect((await adm.c.get('/api/admin/user?id=999999')).status).toBe(404);

    // Cambiar el rol: contraseña obligatoria.
    expect((await adm.c.post('/api/admin/user/role', { id: uid, role: 'educator' })).status).toBe(403);
    const set = await adm.c.post('/api/admin/user/role', { id: uid, role: 'educator', password: PW });
    expect(set.status).toBe(200);
    expect(set.body.user.role).toBe('educator');
    expect((await u.c.get('/api/educator/catalog')).status).toBe(200);
    expect((await adm.c.post('/api/admin/user/role', { id: uid, role: 'user', password: PW })).body.user.role).toBe('user');

    // Verificar y cerrar sesiones.
    const v = await adm.c.post('/api/admin/user/verify', { id: uid, password: PW });
    expect(v.body.user.verified).toBe(true);
    const lo = await adm.c.post('/api/admin/user/logout-all', { id: uid, password: PW });
    expect(lo.body).toMatchObject({ ok: true, closed: 1 });
    expect((await u.c.get('/api/auth/me')).status).toBe(401);

    const audit = await adm.c.get('/api/admin/audit');
    expect(audit.status).toBe(200);
    const actions = audit.body.entries.map((e: any) => e.action);
    expect(actions).toEqual(expect.arrayContaining(['user_role', 'user_verify', 'user_logout_all']));
    expect(audit.body.entries[0]).toMatchObject({ actor: { id: expect.any(Number), email: adm.email }, target: { id: uid, email: u.email } });

    // Nunca aparece lo sincronizado ni hashes.
    for (const b of [stats.body, found.body, detail.body, audit.body, (await adm.c.get('/api/admin/requests?status=all')).body]) {
      const s = JSON.stringify(b);
      expect(s).not.toContain(secret);
      expect(s).not.toMatch(/password_hash|argon2|\$2y\$/);
    }
  });

  it('no hay autoescalado a admin: ni por web, ni a uno mismo, ni quitar admin', async () => {
    const adm = await makeAdmin('esc-adm');
    const adm2 = await makeAdmin('esc-adm2');
    const u = await verified('esc-user');
    const uid = await idOf(u.email);
    const admId = await idOf(adm.email);
    const adm2Id = await idOf(adm2.email);

    // Un usuario normal no puede ascenderse.
    expect((await u.c.post('/api/admin/user/role', { id: uid, role: 'admin', password: PW })).status).toBe(403);
    expect((await u.c.get('/api/auth/me')).body.user.role).toBe('user');
    // Ni siquiera un admin puede dar admin por web.
    const grant = await adm.c.post('/api/admin/user/role', { id: uid, role: 'admin', password: PW });
    expect(grant.status).toBe(403);
    expect((await u.c.get('/api/auth/me')).body.user.role).toBe('user');
    // Ni tocarse a sí mismo (ni para bajar), ni quitar admin a otro.
    expect((await adm.c.post('/api/admin/user/role', { id: admId, role: 'user', password: PW })).status).toBe(403);
    expect((await adm.c.post('/api/admin/user/role', { id: adm2Id, role: 'user', password: PW })).status).toBe(403);
    expect((await adm2.c.get('/api/auth/me')).body.user.role).toBe('admin');
    // Un educador tampoco llega a /admin ni a la decisión de solicitudes.
    cli(['user:set-role', u.email, 'educator']);
    expect((await u.c.get('/api/admin/users')).status).toBe(403);
    expect((await u.c.post('/api/admin/request/decide', { id: 1, approve: true, password: PW })).status).toBe(403);
    // Un campo role en /auth/register o en el cuerpo de la solicitud no cambia nada.
    const e = uniqueEmail('inj');
    const c = new Client(srv);
    expect((await c.post('/api/auth/register', { email: e, password: PW, role: 'admin' })).body.user.role).toBe('user');
  });

  it('el contenido: id con path traversal o desconocido no se sirve', async () => {
    const u = await verified('trav');
    cli(['user:set-role', u.email, 'educator']);
    for (const id of ['../index', '..%2Findex', '..%2f..%2fconfig', '....//index', 'ejemplo-tema%00', 'ejemplo-tema.md', 'EJEMPLO-TEMA', '%2e%2e%2f%2e%2e%2fsrc%2fApp.php', '/etc/passwd', 'items/ejemplo-tema']) {
      const r = await u.c.get(`/api/educator/item?id=${id}`);
      expect([404, 422], id).toContain(r.status);
      expect(JSON.stringify(r.body), id).not.toContain('<?php');
    }
    expect((await u.c.get('/api/educator/item')).status).toBe(422);
    expect((await u.c.get('/api/educator/item?id=no-existe')).status).toBe(404);
    expect((await u.c.get('/api/educator/item?id=ejemplo-tema')).status).toBe(200);
  });

  it('educator_content_dir inexistente: catálogo vacío, no error', async () => {
    const s2 = await startServer({ config: { educator_content_dir: join(srv.dir, 'no-existe') } });
    try {
      const u = await verified('nodir', s2);
      cli(['user:set-role', u.email, 'educator'], s2);
      const r = await u.c.get('/api/educator/catalog');
      expect(r.status).toBe(200);
      expect(r.body.items).toEqual([]);
      expect((await u.c.get('/api/educator/item?id=ejemplo-tema')).status).toBe(404);
    } finally {
      await s2.stop();
    }
  });

  it('el administrador tiene límite de peticiones', async () => {
    const s2 = await startServer({ config: { rate_limits: { admin_read: [2, 60] } } });
    try {
      const a = await verified('rl-adm', s2);
      cli(['user:set-role', a.email, 'admin'], s2);
      expect((await a.c.get('/api/admin/stats')).status).toBe(200);
      expect((await a.c.get('/api/admin/stats')).status).toBe(200);
      expect((await a.c.get('/api/admin/stats')).status).toBe(429);
    } finally {
      await s2.stop();
    }
  });

  it('borrar la cuenta elimina también sus solicitudes', async () => {
    const u = await verified('del');
    await u.c.post('/api/educator/request', { institution: 'a', level: 'b', reason: 'c' });
    expect((await u.c.del('/api/account', { password: PW })).status).toBe(204);
    const db = await openDb(srv);
    expect((db.prepare('SELECT COUNT(*) AS n FROM educator_requests WHERE user_id NOT IN (SELECT id FROM users)').get() as any).n).toBe(0);
    db.close();
  });
});

describe.skipIf(!phpAvailable())('tolerancia: migración 004 sin aplicar', () => {
  let srv: Server;
  beforeAll(async () => {
    srv = await startServer({ migrate: false });
    // Solo las migraciones 001-003, como un servidor que se desplegó antes de migrar.
    const dir = join(srv.dir, 'migrations-old');
    mkdirSync(dir);
    for (const f of ['001_init', '002_binary_keys', '003_must_change_password']) cpSync(join(API_DIR, 'migrations', `${f}.sqlite.sql`), join(dir, `${f}.sqlite.sql`));
    const m = spawnSync(
      PHP,
      ['-r', `require 'src/App.php'; Lux\\App::boot(getcwd()); Lux\\Migrator::run(${JSON.stringify(dir)});`],
      { cwd: API_DIR, env: { ...process.env, LUX_CONFIG: srv.configPath }, encoding: 'utf8' },
    );
    expect(m.status, m.stderr || m.stdout).toBe(0);
  });
  afterAll(async () => {
    await srv?.stop();
  });

  it('todo sigue funcionando y /auth/me da role=user', async () => {
    const email = uniqueEmail('old');
    const c = new Client(srv);
    const r = await c.register(email);
    expect(r.status).toBe(201);
    expect(r.body.user.role).toBe('user');
    const me = await c.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.role).toBe('user');
    expect((await c.login(email)).status).toBe(200);
    expect((await c.get('/api/sync?since=0')).status).toBe(200);
    expect((await c.get('/api/health')).status).toBe(200);
    expect(mailsFor(srv, email).length).toBeGreaterThanOrEqual(0);
  });

  it('/admin y /educator responden 503 migration_pending (y 401 sin sesión)', async () => {
    const c = new Client(srv);
    await c.register(uniqueEmail('old2'));
    for (const [m, p] of [['GET', '/api/admin/stats'], ['GET', '/api/admin/users'], ['GET', '/api/educator/catalog'], ['GET', '/api/educator/request'], ['POST', '/api/educator/request'], ['POST', '/api/admin/user/role']] as const) {
      const r = await c.req(m, p, m === 'POST' ? { institution: 'a', level: 'b', reason: 'c', password: PW } : undefined);
      expect(r.status, `${m} ${p}`).toBe(503);
      expect(r.body.error).toBe('migration_pending');
      expect((await new Client(srv).req(m, p, m === 'POST' ? {} : undefined)).status, `${p} sin sesión`).toBe(401);
    }
  });

  it('el CLI set-role avisa de que falta migrar', () => {
    const r = spawnSync(PHP, ['admin.php', 'user:set-role', 'a@example.com', 'admin'], { cwd: API_DIR, env: { ...process.env, LUX_CONFIG: srv.configPath }, encoding: 'utf8' });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('migración 004');
  });
});
