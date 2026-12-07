import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, PHP, mailsFor, openDb, phpAvailable, startServer, tokenOf, uniqueEmail, waitMail, type Server } from './helpers';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

describe.skipIf(!phpAvailable())('auth', () => {
  let srv: Server;
  beforeAll(async () => {
    srv = await startServer();
  });
  afterAll(async () => {
    await srv?.stop();
  });

  it('GET /api/health responde ok', async () => {
    const r = await new Client(srv).get('/api/health');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ ok: true, db: true });
  });

  it('registro: 201, usuario, cookie de sesión y correo de verificación en español', async () => {
    const c = new Client(srv);
    const email = uniqueEmail('reg');
    const r = await c.register(email, 'una-clave-larga-1', 'Teresa');
    expect(r.status).toBe(201);
    expect(r.body.user).toMatchObject({ email, name: 'Teresa', verified: false });
    expect(typeof r.body.user.id).toBe('number');
    expect(new Date(r.body.user.createdAt).getTime()).toBeGreaterThan(0);
    expect(c.session).toMatch(/^[a-f0-9]{64}$/);
    expect((await c.get('/api/auth/me')).body.user.email).toBe(email);

    const mail = await waitMail(srv, email);
    expect(mail.subject).toBe('Confirma tu correo en Lux');
    expect(mail.text).toContain(`${srv.origin}/verificar/?token=`);
    expect(mail.text).toContain('Hola, Teresa');
    expect(mail.html).toContain('<a href="' + srv.origin + '/verificar/?token=');
    expect(mail.html).toContain('Lux');
  });

  it('registro: el correo se normaliza y los duplicados dan 409', async () => {
    const email = uniqueEmail('dup');
    expect((await new Client(srv).register(email)).status).toBe(201);
    const r = await new Client(srv).register(email.toUpperCase());
    expect(r.status).toBe(409);
    expect(r.body.error).toBe('email_in_use');
    expect(typeof r.body.message).toBe('string');
  });

  it('registro: valida correo, longitud y contraseñas comunes (422)', async () => {
    const c = new Client(srv);
    for (const body of [
      { email: 'no-es-correo', password: 'una-clave-larga-1' },
      { email: uniqueEmail(), password: 'corta' },
      { email: uniqueEmail(), password: 'password' },
      { email: uniqueEmail(), password: '12345678' },
      { email: uniqueEmail(), password: 'x'.repeat(300) },
      { email: 42, password: 'una-clave-larga-1' },
      { email: uniqueEmail(), password: 'una-clave-larga-1', name: 'n'.repeat(500) },
    ]) {
      const r = await c.post('/api/auth/register', body);
      expect(r.status, JSON.stringify(body).slice(0, 60)).toBe(422);
      expect(r.body.error).toBe('validation_error');
    }
    expect((await c.post('/api/auth/register', 'no json')).status).toBe(400);
  });

  it('la contraseña se guarda con hash y la sesión solo con SHA-256 del token', async () => {
    const c = new Client(srv);
    const email = uniqueEmail('hash');
    await c.register(email, 'una-clave-larga-1');
    const db = await openDb(srv);
    const u = db.prepare('SELECT password_hash FROM users WHERE email = ?').get(email) as any;
    expect(u.password_hash).toMatch(/^\$(argon2id|2y)\$/);
    expect(u.password_hash).not.toContain('una-clave-larga-1');
    const rows = db.prepare('SELECT token_hash FROM sessions').all() as any[];
    expect(rows.some((r) => r.token_hash === sha256(c.session!))).toBe(true);
    expect(rows.some((r) => r.token_hash === c.session)).toBe(false);
    db.close();
  });

  it('login correcto regenera la sesión; logout la invalida (204)', async () => {
    const email = uniqueEmail('login');
    const c = new Client(srv);
    await c.register(email);
    const before = c.session;
    const r = await c.login(email);
    expect(r.status).toBe(200);
    expect(r.body.user.email).toBe(email);
    expect(c.session).not.toBe(before);
    // la sesión anterior ya no sirve
    const old = new Client(srv);
    old.jar.set('lux_session', before!);
    expect((await old.get('/api/auth/me')).status).toBe(401);

    const out = await c.post('/api/auth/logout');
    expect(out.status).toBe(204);
    expect(c.session).toBeUndefined();
    expect((await c.get('/api/auth/me')).status).toBe(401);
    // logout sin sesión también es 204
    expect((await c.post('/api/auth/logout')).status).toBe(204);
  });

  it('login incorrecto: 401 invalid_credentials idéntico para correo inexistente y clave errónea', async () => {
    const email = uniqueEmail('bad');
    await new Client(srv).register(email);
    const a = await new Client(srv).login(email, 'otra-clave-incorrecta');
    const b = await new Client(srv).login(uniqueEmail('nadie'), 'otra-clave-incorrecta');
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body).toEqual(b.body);
    expect(a.body.error).toBe('invalid_credentials');
    expect((await new Client(srv).post('/api/auth/login', { email })).status).toBe(401);
  });

  it('login en tiempo parecido exista o no el correo (se verifica contra un hash ficticio)', async () => {
    const email = uniqueEmail('timing');
    await new Client(srv).register(email);
    const time = async (e: string) => {
      const t = process.hrtime.bigint();
      await new Client(srv).login(e, 'otra-clave-incorrecta');
      return Number(process.hrtime.bigint() - t) / 1e6;
    };
    const known: number[] = [];
    const unknown: number[] = [];
    for (let i = 0; i < 5; i++) {
      known.push(await time(email));
      unknown.push(await time(uniqueEmail('x')));
    }
    const med = (a: number[]) => [...a].sort((x, y) => x - y)[2]!;
    // Con costes bajos las diferencias son de milisegundos; el hash ficticio no debe hacer el caso «no existe» mucho más rápido.
    expect(med(unknown)).toBeGreaterThan(med(known) * 0.3);
  });

  it('rehash: un hash con parámetros antiguos se actualiza al iniciar sesión', async () => {
    const email = uniqueEmail('rehash');
    await new Client(srv).register(email, 'clave-para-rehash-1');
    const old = spawnSync(PHP, ['-r', 'echo password_hash(base64_encode(hash("sha256", getenv("PW"), true)), PASSWORD_BCRYPT, ["cost" => 5]);'], {
      env: { ...process.env, PW: 'clave-para-rehash-1' },
      encoding: 'utf8',
    }).stdout;
    expect(old).toMatch(/^\$2y\$05\$/);
    const db = await openDb(srv);
    db.prepare('UPDATE users SET password_hash = ? WHERE email = ?').run(old, email);
    const r = await new Client(srv).login(email, 'clave-para-rehash-1');
    expect(r.status).toBe(200);
    const now = (db.prepare('SELECT password_hash FROM users WHERE email = ?').get(email) as any).password_hash as string;
    expect(now).not.toBe(old);
    expect(now).not.toMatch(/^\$2y\$05\$/);
    expect((await new Client(srv).login(email, 'clave-para-rehash-1')).status).toBe(200);
    db.close();
  });

  it('verificación: el token funciona una vez, sin sesión, y caduca', async () => {
    const email = uniqueEmail('ver');
    const c = new Client(srv);
    await c.register(email);
    const token = tokenOf(await waitMail(srv, email));
    const other = new Client(srv); // otro navegador sin sesión
    const r = await other.post('/api/auth/verify', { token });
    expect(r.status).toBe(200);
    expect(r.body.user.verified).toBe(true);
    expect((await c.get('/api/auth/me')).body.user.verified).toBe(true);
    const again = await other.post('/api/auth/verify', { token });
    expect(again.status).toBe(400);
    expect(again.body.error).toBe('invalid_token');

    // formato inválido y token inexistente
    expect((await other.post('/api/auth/verify', { token: 'abc' })).status).toBe(400);
    expect((await other.post('/api/auth/verify', { token: 'a'.repeat(64) })).status).toBe(400);

    // caducado
    const email2 = uniqueEmail('ver2');
    await new Client(srv).register(email2);
    const t2 = tokenOf(await waitMail(srv, email2));
    const db = await openDb(srv);
    db.prepare('UPDATE tokens SET expires_at = ? WHERE token_hash = ?').run(Math.floor(Date.now() / 1000) - 5, sha256(t2));
    expect((await other.post('/api/auth/verify', { token: t2 })).status).toBe(400);
    // en la base solo está el hash, nunca el token
    expect(db.prepare('SELECT COUNT(*) AS n FROM tokens WHERE token_hash = ?').get(t2)).toEqual({ n: 0 });
    db.close();
  });

  it('reenviar verificación: pide sesión, invalida el token anterior y no reenvía si ya está verificado', async () => {
    const email = uniqueEmail('resend');
    const c = new Client(srv);
    expect((await new Client(srv).post('/api/auth/resend-verification')).status).toBe(401);
    await c.register(email);
    const t1 = tokenOf(await waitMail(srv, email, 1));
    expect((await c.post('/api/auth/resend-verification')).status).toBe(204);
    const t2 = tokenOf(await waitMail(srv, email, 2));
    expect(t2).not.toBe(t1);
    expect((await c.post('/api/auth/verify', { token: t1 })).status).toBe(400);
    expect((await c.post('/api/auth/verify', { token: t2 })).status).toBe(200);
    expect((await c.post('/api/auth/resend-verification')).status).toBe(204);
    await new Promise((r) => setTimeout(r, 300));
    expect(mailsFor(srv, email)).toHaveLength(2);
  });

  it('olvido: 204 siempre y solo envía correo si la cuenta existe', async () => {
    const c = new Client(srv);
    const ghost = uniqueEmail('ghost');
    expect((await c.post('/api/auth/forgot', { email: ghost })).status).toBe(204);
    const real = uniqueEmail('forgot');
    await new Client(srv).register(real);
    await waitMail(srv, real, 1);
    expect((await c.post('/api/auth/forgot', { email: real })).status).toBe(204);
    const m = await waitMail(srv, real, 2);
    expect(m.subject).toBe('Restablece tu contraseña de Lux');
    expect(m.text).toContain(`${srv.origin}/restablecer/?token=`);
    expect(m.html).toContain('/restablecer/?token=');
    expect(mailsFor(srv, ghost)).toHaveLength(0);
  });

  it('restablecer: cambia la clave, cierra TODAS las sesiones y el token es de un solo uso', async () => {
    const email = uniqueEmail('reset');
    const d1 = new Client(srv);
    const d2 = new Client(srv);
    await d1.register(email, 'clave-original-1');
    await d2.login(email, 'clave-original-1');
    expect((await d2.get('/api/auth/me')).status).toBe(200);

    await new Client(srv).post('/api/auth/forgot', { email });
    const token = tokenOf(await waitMail(srv, email, 2));
    const anon = new Client(srv);
    // clave débil: 422 y el token NO se gasta
    expect((await anon.post('/api/auth/reset', { token, password: 'corta' })).status).toBe(422);
    expect((await anon.post('/api/auth/reset', { token, password: 'otra-clave-nueva-2' })).status).toBe(204);

    expect((await d1.get('/api/auth/me')).status).toBe(401);
    expect((await d2.get('/api/auth/me')).status).toBe(401);
    expect((await new Client(srv).login(email, 'clave-original-1')).status).toBe(401);
    expect((await new Client(srv).login(email, 'otra-clave-nueva-2')).status).toBe(200);
    const again = await anon.post('/api/auth/reset', { token, password: 'una-tercera-clave-3' });
    expect(again.status).toBe(400);
    expect(again.body.error).toBe('invalid_token');
  });

  it('restablecer: un token caducado o un forgot posterior invalidan el enlace', async () => {
    const email = uniqueEmail('reset2');
    await new Client(srv).register(email);
    const c = new Client(srv);
    await c.post('/api/auth/forgot', { email });
    const t1 = tokenOf(await waitMail(srv, email, 2));
    await c.post('/api/auth/forgot', { email });
    const t2 = tokenOf(await waitMail(srv, email, 3));
    expect(t2).not.toBe(t1);
    expect((await c.post('/api/auth/reset', { token: t1, password: 'una-clave-nueva-3' })).status).toBe(400);
    const db = await openDb(srv);
    db.prepare('UPDATE tokens SET expires_at = ? WHERE token_hash = ?').run(Math.floor(Date.now() / 1000) - 1, sha256(t2));
    db.close();
    expect((await c.post('/api/auth/reset', { token: t2, password: 'una-clave-nueva-3' })).status).toBe(400);
  });

  it('cambiar contraseña: exige la actual y cierra las demás sesiones (no la actual)', async () => {
    const email = uniqueEmail('pw');
    const a = new Client(srv);
    const b = new Client(srv);
    await a.register(email, 'clave-vieja-123');
    await b.login(email, 'clave-vieja-123');
    expect((await new Client(srv).post('/api/account/password', { current: 'x', password: 'y' })).status).toBe(401);
    const bad = await a.post('/api/account/password', { current: 'equivocada-123', password: 'clave-nueva-456' });
    expect(bad.status).toBe(403);
    expect(bad.body.error).toBe('invalid_password');
    expect((await a.post('/api/account/password', { current: 'clave-vieja-123', password: 'corta' })).status).toBe(422);
    expect((await a.post('/api/account/password', { current: 'clave-vieja-123', password: 'clave-nueva-456' })).status).toBe(204);
    expect((await a.get('/api/auth/me')).status).toBe(200);
    expect((await b.get('/api/auth/me')).status).toBe(401);
    expect((await new Client(srv).login(email, 'clave-vieja-123')).status).toBe(401);
    expect((await new Client(srv).login(email, 'clave-nueva-456')).status).toBe(200);
  });

  it('lista de sesiones: id, etiqueta, fechas y la actual marcada', async () => {
    const email = uniqueEmail('sess');
    const a = new Client(srv);
    const b = new Client(srv);
    await a.register(email);
    await b.login(email);
    const r = await b.get('/api/account/sessions');
    expect(r.status).toBe(200);
    expect(r.body.sessions).toHaveLength(2);
    for (const s of r.body.sessions) {
      expect(Object.keys(s).sort()).toEqual(['createdAt', 'current', 'id', 'label', 'lastSeenAt']);
    }
    expect(r.body.sessions.filter((s: any) => s.current)).toHaveLength(1);
    expect((await new Client(srv).get('/api/account/sessions')).status).toBe(401);
  });

  it('borrar cuenta: exige contraseña y elimina usuario, sesiones, tokens y datos', async () => {
    const email = uniqueEmail('del');
    const c = new Client(srv);
    await c.register(email);
    await c.post('/api/sync', { changes: [{ table: 'bookmarks', key: 'k1', data: { a: 1 }, updatedAt: Date.now() }] });
    expect((await c.del('/api/account', { password: 'mala-clave-123' })).status).toBe(403);
    expect((await c.get('/api/auth/me')).status).toBe(200);
    expect((await new Client(srv).del('/api/account', { password: 'una-clave-larga-1' })).status).toBe(401);
    expect((await c.del('/api/account', { password: 'una-clave-larga-1' })).status).toBe(204);
    expect((await c.get('/api/auth/me')).status).toBe(401);
    expect((await new Client(srv).login(email)).status).toBe(401);
    const db = await openDb(srv);
    const u = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    expect(u).toBeUndefined();
    expect(db.prepare("SELECT COUNT(*) AS n FROM records WHERE tbl = 'bookmarks' AND rkey = 'k1' AND user_id NOT IN (SELECT id FROM users)").get()).toEqual({ n: 0 });
    db.close();
    // se puede volver a registrar el mismo correo
    expect((await new Client(srv).register(email)).status).toBe(201);
  });

  it('me sin sesión: 401 unauthenticated con el formato de error del contrato', async () => {
    const r = await new Client(srv).get('/api/auth/me');
    expect(r.status).toBe(401);
    expect(r.body.error).toBe('unauthenticated');
    expect(typeof r.body.message).toBe('string');
  });
});
