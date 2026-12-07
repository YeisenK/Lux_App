import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, mailsFor, phpAvailable, startServer, uniqueEmail, waitMail, type Server } from './helpers';

describe.skipIf(!phpAvailable())('límite de intentos (429)', () => {
  let srv: Server;
  beforeAll(async () => {
    srv = await startServer({
      config: {
        rate_limits: {
          login_ip: [1000, 60], login_email: [3, 60], register_ip: [4, 60],
          forgot_ip: [1000, 60], forgot_email: [2, 60], resend_cooldown: [1, 60], password_user: [3, 60],
        },
      },
    });
  });
  afterAll(async () => {
    await srv?.stop();
  });

  it('login: tras 3 fallos por correo responde 429 con Retry-After, incluso con la clave correcta', async () => {
    const email = uniqueEmail('rl');
    const c = new Client(srv);
    // el registro cuenta contra register_ip (4 en total); aquí gastamos 1
    expect((await c.register(email)).status).toBe(201);
    await c.post('/api/auth/logout');
    for (let i = 0; i < 3; i++) {
      expect((await c.login(email, 'mal-mal-mal-1')).status).toBe(401);
    }
    const blocked = await c.login(email, 'mal-mal-mal-1');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toBe('rate_limited');
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(typeof blocked.body.message).toBe('string');
    expect((await c.login(email, 'una-clave-larga-1')).status).toBe(429);
    // otro correo no queda afectado
    expect((await c.login(uniqueEmail('otro'), 'x-x-x-x-x-x-1')).status).toBe(401);
  });

  it('un acierto reinicia el contador de fallos del correo', async () => {
    const email = uniqueEmail('rl-reset');
    const c = new Client(srv);
    expect((await c.register(email)).status).toBe(201);
    for (let k = 0; k < 3; k++) {
      expect((await c.login(email, 'mal-mal-mal-1')).status).toBe(401);
      expect((await c.login(email, 'mal-mal-mal-1')).status).toBe(401);
      expect((await c.login(email, 'una-clave-larga-1')).status).toBe(200);
    }
  });

  it('registro: el límite por IP devuelve 429', async () => {
    // register_ip = 4 y este servidor ya ha registrado varias cuentas en las pruebas anteriores
    let last = 0;
    for (let i = 0; i < 5; i++) last = (await new Client(srv).register(uniqueEmail('many'))).status;
    expect(last).toBe(429);
  });

  it('olvido: límite por correo (429) sin revelar si existe; no se envían correos de más', async () => {
    const s2 = await startServer({ config: { rate_limits: { forgot_email: [2, 60], forgot_ip: [1000, 60] } } });
    try {
      const real = uniqueEmail('fg');
      await new Client(s2).register(real);
      await waitMail(s2, real, 1);
      const c = new Client(s2);
      const ghost = uniqueEmail('ghost');
      for (const e of [real, ghost]) {
        expect((await c.post('/api/auth/forgot', { email: e })).status).toBe(204);
        expect((await c.post('/api/auth/forgot', { email: e })).status).toBe(204);
        expect((await c.post('/api/auth/forgot', { email: e })).status).toBe(429);
      }
      await waitMail(s2, real, 3);
      await new Promise((r) => setTimeout(r, 200));
      expect(mailsFor(s2, real)).toHaveLength(3); // verificación + 2 de recuperación
      expect(mailsFor(s2, ghost)).toHaveLength(0);
    } finally {
      await s2.stop();
    }
  });

  it('límite por IP en el login', async () => {
    const s2 = await startServer({ config: { rate_limits: { login_ip: [3, 60] } } });
    try {
      const c = new Client(s2);
      const codes: number[] = [];
      for (let i = 0; i < 5; i++) codes.push((await c.login(uniqueEmail('ip'), 'x-x-x-x-x-x-1')).status);
      expect(codes).toEqual([401, 401, 401, 429, 429]);
    } finally {
      await s2.stop();
    }
  });

  it('reenviar verificación: enfriamiento entre peticiones (429)', async () => {
    const s2 = await startServer({ config: { rate_limits: { resend_cooldown: [1, 60] } } });
    try {
      const c = new Client(s2);
      await c.register(uniqueEmail('rs'));
      expect((await c.post('/api/auth/resend-verification')).status).toBe(204);
      const r = await c.post('/api/auth/resend-verification');
      expect(r.status).toBe(429);
      expect(r.body.error).toBe('rate_limited');
    } finally {
      await s2.stop();
    }
  });

  it('cambio de contraseña y borrado: los intentos fallidos con contraseña actual se limitan', async () => {
    const c = new Client(srv);
    const s2 = await startServer({ config: { rate_limits: { password_user: [3, 60] } } });
    try {
      const u = new Client(s2);
      await u.register(uniqueEmail('pwl'));
      for (let i = 0; i < 3; i++) expect((await u.del('/api/account', { password: 'mala-clave-123' })).status).toBe(403);
      expect((await u.del('/api/account', { password: 'una-clave-larga-1' })).status).toBe(429);
      expect((await u.post('/api/account/password', { current: 'una-clave-larga-1', password: 'nueva-clave-123' })).status).toBe(429);
    } finally {
      await s2.stop();
    }
    expect(c).toBeTruthy();
  });
});
