// Recorrido de extremo a extremo que se ejecuta idéntico sobre SQLite y sobre MariaDB/MySQL,
// para comprobar que ambos dialectos (migraciones, transacciones, bloqueos) se comportan igual.
import { expect, it } from 'vitest';
import { Client, tokenOf, uniqueEmail, waitMail, type Server } from './helpers';

export function registerDialectTests(getSrv: () => Server): void {
  const NOW = Date.now();
  const ch = (table: string, key: string, data: unknown, updatedAt = NOW, deleted = false) => ({ table, key, data, updatedAt, deleted });

  it('cuentas: registro, verificación por correo, login, logout y logout-all', async () => {
    const srv = getSrv();
    const email = uniqueEmail('d');
    const c = new Client(srv);
    expect((await c.register(email, 'una-clave-larga-1', 'Ñandú')).body.user).toMatchObject({ email, name: 'Ñandú', verified: false });
    const token = tokenOf(await waitMail(srv, email));
    expect((await new Client(srv).post('/api/auth/verify', { token })).body.user.verified).toBe(true);
    expect((await new Client(srv).post('/api/auth/verify', { token })).status).toBe(400);
    const d2 = new Client(srv);
    expect((await d2.login(email)).status).toBe(200);
    expect((await new Client(srv).login(email, 'incorrecta-123')).status).toBe(401);
    expect((await c.post('/api/auth/logout-all')).status).toBe(204);
    expect((await d2.get('/api/auth/me')).status).toBe(401);
    expect((await new Client(srv).register(email)).status).toBe(409);
  });

  it('recuperación de contraseña cierra todas las sesiones', async () => {
    const srv = getSrv();
    const email = uniqueEmail('dr');
    const c = new Client(srv);
    await c.register(email);
    await new Client(srv).post('/api/auth/forgot', { email });
    const token = tokenOf(await waitMail(srv, email, 2));
    expect((await new Client(srv).post('/api/auth/reset', { token, password: 'nueva-clave-987' })).status).toBe(204);
    expect((await c.get('/api/auth/me')).status).toBe(401);
    expect((await new Client(srv).login(email, 'nueva-clave-987')).status).toBe(200);
  });

  it('sincronización: LWW, empate para el servidor, tombstones, paginación y cuota', async () => {
    const srv = getSrv();
    const c = new Client(srv);
    await c.register(uniqueEmail('ds'));
    const push = (changes: unknown[]) => c.post('/api/sync', { changes });
    expect((await push([ch('settings', 's', { v: 1, o: {}, a: [] }, 100)])).body).toEqual({ rev: 1, applied: 1, rejected: [] });
    expect((await push([ch('settings', 's', { v: 'viejo' }, 99), ch('settings', 's', { v: 'empate' }, 100)])).body.rejected.map((r: any) => r.reason)).toEqual(['stale', 'stale']);
    expect((await c.get('/api/sync?since=0')).body.records[0].data).toEqual({ v: 1, o: {}, a: [] });
    await push([ch('bookmarks', 'b', { x: 1 }, 10)]);
    await push([ch('bookmarks', 'b', null, 20, true)]);
    const tomb = (await c.get('/api/sync?since=2')).body;
    expect(tomb.records).toEqual([{ table: 'bookmarks', key: 'b', data: null, updatedAt: 20, deleted: true, rev: 3 }]);

    for (let off = 0; off < 1100; off += 550) {
      await push(Array.from({ length: 550 }, (_, i) => ch('history', `h${off + i}`, { i: off + i }, 1000 + i)));
    }
    let since = 0;
    let n = 0;
    const sizes: number[] = [];
    for (let g = 0; g < 10; g++) {
      const { body } = await c.get(`/api/sync?since=${since}`);
      sizes.push(body.records.length);
      n += body.records.length;
      since = body.rev;
      if (!body.more) break;
    }
    expect(sizes).toEqual([500, 500, 102]);
    expect(n).toBe(1102);
  });

  it('cuota por usuario', async () => {
    const srv = getSrv();
    const c = new Client(srv);
    await c.register(uniqueEmail('dq'));
    const blob = (n: number) => ({ blob: 'q'.repeat(n) });
    const quota = Number(srv.config.quota_bytes);
    let applied = 0;
    let rejected = '';
    for (let i = 0; i < Math.ceil(quota / 200_000) + 1 && !rejected; i++) {
      const r = await c.post('/api/sync', { changes: [ch('importedBooks', `q${i}`, blob(200_000), 10)] });
      applied += r.body.applied;
      rejected = r.body.rejected[0]?.reason ?? '';
    }
    expect(rejected).toBe('quota_exceeded');
    expect(applied).toBeGreaterThan(0);
  });

  it('concurrencia: revs únicos y contiguos con peticiones simultáneas (bloqueo por usuario)', async () => {
    const srv = getSrv();
    const c = new Client(srv);
    await c.register(uniqueEmail('dc'));
    const rs = await Promise.all(
      Array.from({ length: 8 }, (_, w) => c.post('/api/sync', { changes: Array.from({ length: 10 }, (_, i) => ch('history', `w${w}-${i}`, { w, i })) })),
    );
    for (const r of rs) expect(r.body.applied).toBe(10);
    const all = (await c.get('/api/sync?since=0')).body;
    expect(all.records.map((r: any) => r.rev)).toEqual(Array.from({ length: 80 }, (_, i) => i + 1));
  });

  it('aislamiento: B no lee ni escribe lo de A, y borrar la cuenta de B no toca a A', async () => {
    const srv = getSrv();
    const A = new Client(srv);
    const B = new Client(srv);
    await A.register(uniqueEmail('dA'));
    await B.register(uniqueEmail('dB'));
    await A.post('/api/sync', { changes: [ch('diaryEntries', 'k', { t: 'de A' }, 100)] });
    expect((await B.get('/api/sync?since=0')).body.records).toEqual([]);
    await B.post('/api/sync', { changes: [ch('diaryEntries', 'k', { t: 'de B' }, 999999999999)] });
    expect((await A.get('/api/sync?since=0')).body.records[0].data).toEqual({ t: 'de A' });
    expect((await B.del('/api/account', { password: 'una-clave-larga-1' })).status).toBe(204);
    expect((await A.get('/api/sync?since=0')).body.records).toHaveLength(1);
  });

  it('límites de intentos en la base de datos (429)', async () => {
    const srv = getSrv();
    const email = uniqueEmail('dl');
    const c = new Client(srv);
    await c.register(email);
    const codes: number[] = [];
    for (let i = 0; i < 12; i++) codes.push((await c.login(email, 'incorrecta-123')).status);
    expect(codes.slice(0, 8)).toEqual(Array(8).fill(401));
    expect(codes.slice(8)).toEqual(Array(4).fill(429));
  });
}
