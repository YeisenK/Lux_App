import { afterEach, describe, expect, it } from 'vitest';
import { Client, phpAvailable, startServer, uniqueEmail, type Server } from './helpers';

/** Publicación detrás de Cloudflare y en una subcarpeta (yeisen.dev/lux). */
describe.skipIf(!phpAvailable())('proxy de confianza y subcarpeta', () => {
  let srv: Server | undefined;
  afterEach(async () => {
    await srv?.stop();
    srv = undefined;
  });

  const registerFrom = (c: Client, ip: string) =>
    c.req('POST', '/api/auth/register', { email: uniqueEmail('px'), password: 'una-clave-larga-1' }, { headers: { 'CF-Connecting-IP': ip } });

  it('ignora CF-Connecting-IP si la conexión no viene de Cloudflare (no se puede falsificar para saltar el límite)', async () => {
    srv = await startServer({ config: { ip_header: 'HTTP_CF_CONNECTING_IP', trusted_proxies: ['cloudflare'], rate_limits: { register_ip: [2, 60] } } });
    const c = new Client(srv);
    expect((await registerFrom(c, '203.0.113.1')).status).toBe(201);
    expect((await registerFrom(new Client(srv), '203.0.113.2')).status).toBe(201);
    expect((await registerFrom(new Client(srv), '203.0.113.3')).status).toBe(429);
  });

  it('lee la IP real cuando el proxy es de confianza (cada usuario tiene su propio límite)', async () => {
    srv = await startServer({ config: { ip_header: 'HTTP_CF_CONNECTING_IP', trusted_proxies: ['127.0.0.0/8', '::1/128'], rate_limits: { register_ip: [2, 60] } } });
    for (const ip of ['203.0.113.1', '203.0.113.2', '203.0.113.3']) expect((await registerFrom(new Client(srv), ip)).status).toBe(201);
  });

  it('responde igual bajo /lux/api/ y pone la cookie con la ruta configurada', async () => {
    srv = await startServer({ config: { cookie_path: '/lux/' } });
    const c = new Client(srv);
    const health = await c.req('GET', '/lux/api/health');
    expect(health.status).toBe(200);
    const reg = await c.req('POST', '/lux/api/auth/register', { email: uniqueEmail('sub'), password: 'una-clave-larga-1' });
    expect(reg.status).toBe(201);
    expect(reg.setCookies.join(';')).toMatch(/lux_session=[^;]+;.*path=\/lux\//i);
  });
});
