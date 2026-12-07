import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, openDb, phpAvailable, startServer, uniqueEmail, type Server } from './helpers';

describe.skipIf(!phpAvailable())('aislamiento entre usuarios', () => {
  let srv: Server;
  let A: Client;
  let B: Client;
  let emailA: string;
  let emailB: string;
  let idA: number;
  let idB: number;
  const NOW = Date.now();
  const ch = (table: string, key: string, data: unknown, updatedAt = NOW, deleted = false) => ({ table, key, data, updatedAt, deleted });

  beforeAll(async () => {
    srv = await startServer();
    A = new Client(srv);
    B = new Client(srv);
    emailA = uniqueEmail('a');
    emailB = uniqueEmail('b');
    idA = (await A.register(emailA)).body.user.id;
    idB = (await B.register(emailB)).body.user.id;
    await A.post('/api/sync', {
      changes: [
        ch('bookmarks', 'compartida', { dueno: 'A' }),
        ch('diaryEntries', 'secreto', { texto: 'solo para A' }),
        ch('settings', 'main', { tema: 'oscuro-de-A' }),
        ch('local', 'bc.settings', { x: 'A' }),
      ],
    });
  });
  afterAll(async () => {
    await srv?.stop();
  });

  const pullAll = async (c: Client) => (await c.get('/api/sync?since=0')).body;

  it('B no puede leer los registros de A', async () => {
    const p = await pullAll(B);
    expect(p.records).toEqual([]);
    expect(p.rev).toBe(0);
    expect(JSON.stringify(p)).not.toContain('solo para A');
    expect((await pullAll(A)).records).toHaveLength(4);
  });

  it('B no puede escribir sobre los registros de A, ni siquiera con la misma clave y updatedAt posterior', async () => {
    const r = await B.post('/api/sync', {
      changes: [ch('bookmarks', 'compartida', { dueno: 'B' }, NOW + 5000), ch('diaryEntries', 'secreto', { texto: 'hackeado' }, NOW + 5000)],
    });
    expect(r.body).toMatchObject({ applied: 2, rev: 2 }); // B escribe en SU espacio: revisiones propias
    const a = (await pullAll(A)).records;
    expect(a.find((x: any) => x.key === 'compartida').data).toEqual({ dueno: 'A' });
    expect(a.find((x: any) => x.key === 'secreto').data).toEqual({ texto: 'solo para A' });
    const b = (await pullAll(B)).records;
    expect(b.map((x: any) => x.data)).toEqual([{ dueno: 'B' }, { texto: 'hackeado' }]);
  });

  it('el borrado de B no convierte en tombstone el registro de A', async () => {
    await B.post('/api/sync', { changes: [ch('settings', 'main', null, NOW + 9000, true)] });
    const a = (await pullAll(A)).records.find((x: any) => x.table === 'settings');
    expect(a).toMatchObject({ deleted: false, data: { tema: 'oscuro-de-A' } });
  });

  it('un user_id mandado por el cliente se ignora (en consulta, cabeceras y cuerpo)', async () => {
    const q = await B.get(`/api/sync?since=0&user_id=${idA}&userId=${idA}`, { headers: { 'X-User-Id': String(idA) } });
    expect(JSON.stringify(q.body)).not.toContain('solo para A');
    await B.post('/api/sync', { user_id: idA, userId: idA, changes: [{ ...ch('bookmarks', 'inyectado', { x: 1 }), user_id: idA, userId: idA }] });
    expect((await pullAll(A)).records.some((x: any) => x.key === 'inyectado')).toBe(false);
    const db = await openDb(srv);
    expect((db.prepare('SELECT user_id FROM records WHERE rkey = ?').get('inyectado') as any).user_id).toBe(idB);
    db.close();
  });

  it('cada usuario tiene su propio contador rev', async () => {
    const db = await openDb(srv);
    const rev = (id: number) => (db.prepare('SELECT rev FROM users WHERE id = ?').get(id) as any).rev;
    expect(rev(idA)).toBe(4);
    expect(rev(idB)).toBeGreaterThanOrEqual(3);
    db.close();
  });

  it('las sesiones y la lista de sesiones son privadas', async () => {
    const a = (await A.get('/api/account/sessions')).body.sessions;
    const b = (await B.get('/api/account/sessions')).body.sessions;
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);
    expect(a[0].id).not.toBe(b[0].id);
    // el id de sesión no es un token: no sirve como cookie
    const x = new Client(srv);
    x.jar.set('lux_session', a[0].id);
    expect((await x.get('/api/auth/me')).status).toBe(401);
  });

  it('logout-all de B no toca a A, y el cambio de contraseña de B tampoco', async () => {
    const B2 = new Client(srv);
    await B2.login(emailB);
    await B.post('/api/account/password', { current: 'una-clave-larga-1', password: 'nueva-de-B-123' });
    await B.post('/api/auth/logout-all');
    expect((await B2.get('/api/auth/me')).status).toBe(401);
    expect((await A.get('/api/auth/me')).body.user.email).toBe(emailA);
    expect((await new Client(srv).login(emailA)).status).toBe(200);
  });

  it('B no puede borrar la cuenta de A (la contraseña y la sesión son de B) y al borrar B los datos de A quedan intactos', async () => {
    const B3 = new Client(srv);
    expect((await B3.login(emailB, 'nueva-de-B-123')).status).toBe(200);
    expect((await B3.del('/api/account', { password: 'una-clave-larga-1' })).status).toBe(403); // la de A no vale
    expect((await B3.del('/api/account', { password: 'nueva-de-B-123' })).status).toBe(204);
    const db = await openDb(srv);
    expect(db.prepare('SELECT COUNT(*) AS n FROM records WHERE user_id = ?').get(idB)).toEqual({ n: 0 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM records WHERE user_id = ?').get(idA)).toEqual({ n: 4 });
    db.close();
    expect((await pullAll(A)).records).toHaveLength(4);
  });

  it('un usuario nuevo no hereda datos del anterior aunque reutilice el correo', async () => {
    const B4 = new Client(srv);
    expect((await B4.register(emailB)).status).toBe(201);
    expect((await pullAll(B4)).records).toEqual([]);
  });
});
