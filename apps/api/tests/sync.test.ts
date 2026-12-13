import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, phpAvailable, startServer, uniqueEmail, type Server } from './helpers';

export const TABLES = [
  'bookmarks', 'history', 'readingPosition', 'settings', 'repositories', 'dailyFavorites', 'dailyHistory', 'routines',
  'routineLog', 'prayerFavorites', 'novenaProgress', 'rosarySessions', 'prayerHistory', 'importedBooks', 'annotations',
  'userCollections', 'diaryEntries', 'luxFavorites', 'saintCompanions', 'memorials', 'local',
];

const QUOTA = 300_000;

describe.skipIf(!phpAvailable())('sincronización', () => {
  let srv: Server;
  beforeAll(async () => {
    srv = await startServer({ config: { quota_bytes: QUOTA } });
  });
  afterAll(async () => {
    await srv?.stop();
  });

  const fresh = async () => {
    const c = new Client(srv);
    await c.register(uniqueEmail('sy'));
    return c;
  };
  const ch = (table: string, key: string, data: unknown, updatedAt: number, deleted = false) => ({ table, key, data, updatedAt, deleted });
  const push = (c: Client, changes: unknown[]) => c.post('/api/sync', { changes });
  const pull = (c: Client, since = 0) => c.get(`/api/sync?since=${since}`);

  it('exige sesión en GET y POST', async () => {
    const c = new Client(srv);
    expect((await c.get('/api/sync?since=0')).status).toBe(401);
    expect((await c.post('/api/sync', { changes: [] })).status).toBe(401);
  });

  it('usuario nuevo: sin registros y rev 0', async () => {
    const c = await fresh();
    expect((await pull(c)).body).toEqual({ records: [], rev: 0, more: false });
    expect((await push(c, [])).body).toEqual({ rev: 0, applied: 0, rejected: [] });
  });

  it('subir y bajar conserva el JSON exacto (objetos vacíos, arrays, unicode, números)', async () => {
    const c = await fresh();
    const data = { a: {}, b: [], c: [1, 2.5, -3], d: 'ñandú ✝ “lux”', e: null, f: { nested: { x: true } }, g: 0 };
    const r = await push(c, [ch('settings', 'main', data, 1000)]);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ rev: 1, applied: 1, rejected: [] });
    const p = await pull(c);
    expect(p.body.records).toEqual([{ table: 'settings', key: 'main', data, updatedAt: 1000, deleted: false, rev: 1 }]);
    expect(p.body.rev).toBe(1);
    expect(p.body.more).toBe(false);
  });

  it('acepta todas las tablas de la lista blanca', async () => {
    const c = await fresh();
    const r = await push(c, TABLES.map((t, i) => ch(t, 'k', { t }, 1000 + i)));
    expect(r.body.applied).toBe(TABLES.length);
    expect(r.body.rejected).toEqual([]);
    const p = await pull(c);
    expect(p.body.records.map((x: any) => x.table).sort()).toEqual([...TABLES].sort());
  });

  it('rechaza tablas fuera de la lista blanca y cambios inválidos sin afectar al resto', async () => {
    const c = await fresh();
    const now = Date.now();
    const r = await push(c, [
      ch('users', 'k', { x: 1 }, now),
      ch('records', 'k', { x: 1 }, now),
      ch('../etc', 'k', { x: 1 }, now),
      ch('bookmarks', '', { x: 1 }, now),
      ch('bookmarks', 'k'.repeat(300), { x: 1 }, now),
      ch('bookmarks', 'sin-fecha', { x: 1 }, 0),
      ch('bookmarks', 'fecha-texto', { x: 1 }, 'ayer' as any),
      ch('bookmarks', 'futuro', { x: 1 }, now + 3 * 86400_000),
      { table: 'bookmarks', key: 'sin-data', updatedAt: now },
      { table: 'bookmarks', key: 'del-raro', data: {}, updatedAt: now, deleted: 'si' },
      'basura',
      ch('bookmarks', 'bueno', { ok: true }, now),
    ]);
    expect(r.status).toBe(200);
    expect(r.body.applied).toBe(1);
    expect(r.body.rejected.map((x: any) => x.reason)).toEqual([
      'table_not_allowed', 'table_not_allowed', 'table_not_allowed', 'invalid_key', 'invalid_key',
      'invalid_updatedAt', 'invalid_updatedAt', 'updatedAt_in_future', 'invalid_data', 'invalid', 'invalid',
    ]);
    expect(r.body.rejected[0]).toEqual({ table: 'users', key: 'k', reason: 'table_not_allowed' });
    expect((await pull(c)).body.records.map((x: any) => x.key)).toEqual(['bueno']);
  });

  it('último en escribir gana por updatedAt; a igualdad gana el servidor', async () => {
    const c = await fresh();
    await push(c, [ch('settings', 's', { v: 'servidor' }, 5000)]);
    const older = await push(c, [ch('settings', 's', { v: 'viejo' }, 4999)]);
    expect(older.body.applied).toBe(0);
    expect(older.body.rejected).toEqual([{ table: 'settings', key: 's', reason: 'stale' }]);
    const tie = await push(c, [ch('settings', 's', { v: 'empate' }, 5000)]);
    expect(tie.body.applied).toBe(0);
    expect(tie.body.rejected[0].reason).toBe('stale');
    expect((await pull(c)).body.records[0].data).toEqual({ v: 'servidor' });
    expect(tie.body.rev).toBe(1); // los rechazos no consumen revisiones
    const newer = await push(c, [ch('settings', 's', { v: 'nuevo' }, 5001)]);
    expect(newer.body).toMatchObject({ applied: 1, rev: 2 });
    const rec = (await pull(c)).body.records[0];
    expect(rec).toMatchObject({ data: { v: 'nuevo' }, updatedAt: 5001, rev: 2 });
  });

  it('en una misma petición los cambios se aplican en orden', async () => {
    const c = await fresh();
    const r = await push(c, [ch('settings', 'z', { v: 1 }, 100), ch('settings', 'z', { v: 2 }, 200), ch('settings', 'z', { v: 0 }, 150)]);
    expect(r.body.applied).toBe(2);
    expect(r.body.rejected).toHaveLength(1);
    expect(r.body.rev).toBe(2);
    expect((await pull(c)).body.records[0].data).toEqual({ v: 2 });
  });

  it('borrado con tombstone: los demás dispositivos lo reciben con su rev y data nula', async () => {
    const c = await fresh();
    const dev2 = new Client(srv);
    await dev2.login((await c.get('/api/auth/me')).body.user.email);
    await push(c, [ch('bookmarks', 'b1', { t: 'uno' }, 100), ch('bookmarks', 'b2', { t: 'dos' }, 100)]);
    const first = (await pull(dev2)).body;
    expect(first.records).toHaveLength(2);

    const del = await push(c, [ch('bookmarks', 'b1', null, 200, true)]);
    expect(del.body).toMatchObject({ applied: 1, rev: 3 });
    const delta = (await pull(dev2, first.rev)).body;
    expect(delta.records).toEqual([{ table: 'bookmarks', key: 'b1', data: null, updatedAt: 200, deleted: true, rev: 3 }]);
    expect(delta.rev).toBe(3);

    // un borrado más antiguo que el dato no lo borra
    const stale = await push(c, [ch('bookmarks', 'b2', null, 50, true)]);
    expect(stale.body.rejected[0].reason).toBe('stale');
    // un dato más reciente resucita el registro
    await push(c, [ch('bookmarks', 'b1', { t: 'otra vez' }, 300)]);
    const again = (await pull(dev2, 3)).body.records[0];
    expect(again).toMatchObject({ key: 'b1', deleted: false, data: { t: 'otra vez' }, rev: 4 });
    // borrar algo que nunca existió crea el tombstone (sincronización entre dispositivos fuera de orden)
    const ghost = await push(c, [ch('bookmarks', 'nunca', null, 400, true)]);
    expect(ghost.body.applied).toBe(1);
  });

  it('rev: crece por cambio aceptado y since devuelve solo lo posterior', async () => {
    const c = await fresh();
    await push(c, [ch('history', 'a', { n: 1 }, 10), ch('history', 'b', { n: 2 }, 10), ch('history', 'c', { n: 3 }, 10)]);
    const all = (await pull(c)).body;
    expect(all.records.map((r: any) => r.rev)).toEqual([1, 2, 3]);
    expect(all.rev).toBe(3);
    await push(c, [ch('history', 'b', { n: 22 }, 20)]);
    const d = (await pull(c, 3)).body;
    expect(d.records.map((r: any) => [r.key, r.rev])).toEqual([['b', 4]]);
    expect((await pull(c, 4)).body).toEqual({ records: [], rev: 4, more: false });
    expect((await pull(c, 0)).body.records.map((r: any) => r.key)).toEqual(['a', 'c', 'b']);
  });

  it('since inválido: 422', async () => {
    const c = await fresh();
    for (const s of ['abc', '-1', '1.5']) expect((await c.get(`/api/sync?since=${s}`)).status).toBe(422);
    expect((await c.get('/api/sync')).status).toBe(200); // sin since = desde el principio
  });

  it('las claves numéricas se aceptan y se devuelven como texto', async () => {
    const c = await fresh();
    await push(c, [{ table: 'history', key: 42, data: { x: 1 }, updatedAt: 10 }]);
    expect((await pull(c)).body.records[0].key).toBe('42');
  });

  it('paginación: páginas de 500 con more=true y rev de la última; sin repetidos ni huecos', async () => {
    const c = await fresh();
    const total = 1230;
    for (let off = 0; off < total; off += 600) {
      const n = Math.min(600, total - off);
      const r = await push(c, Array.from({ length: n }, (_, i) => ch('history', `h${off + i}`, { i: off + i }, 1000 + off + i)));
      expect(r.body.applied).toBe(n);
    }
    const seen = new Set<string>();
    let since = 0;
    const sizes: number[] = [];
    const flags: boolean[] = [];
    for (let guard = 0; guard < 10; guard++) {
      const { body } = await pull(c, since);
      sizes.push(body.records.length);
      flags.push(body.more);
      for (const r of body.records) {
        expect(seen.has(r.key)).toBe(false);
        seen.add(r.key);
      }
      if (body.more) expect(body.rev).toBe(body.records[body.records.length - 1].rev);
      since = body.rev;
      if (!body.more) break;
    }
    expect(sizes).toEqual([500, 500, 230]);
    expect(flags).toEqual([true, true, false]);
    expect(seen.size).toBe(total);
    expect(since).toBe(total);
  });

  it('límites: más de 1000 cambios (413), registro de más de 256 KB (rechazado) y cuerpo de más de 2 MB (413)', async () => {
    const c = await fresh();
    const many = await push(c, Array.from({ length: 1001 }, (_, i) => ch('history', `m${i}`, { i }, 10 + i)));
    expect(many.status).toBe(413);
    expect(many.body.error).toBe('too_many_changes');
    expect((await push(c, Array.from({ length: 1000 }, (_, i) => ch('history', `m${i}`, 1, 10 + i)))).body.applied).toBe(1000);

    const big = await push(c, [ch('importedBooks', 'grande', { blob: 'x'.repeat(262_144) }, 10), ch('importedBooks', 'justo', { blob: 'x'.repeat(200_000) }, 10)]);
    expect(big.body.rejected).toEqual([{ table: 'importedBooks', key: 'grande', reason: 'too_large' }]);
    expect(big.body.applied).toBe(1);

    const huge = await c.post('/api/sync', { changes: [ch('annotations', 'h', { blob: 'x'.repeat(2_200_000) }, 10)] });
    expect(huge.status).toBe(413);
    expect(huge.body.error).toBe('payload_too_large');
    expect((await c.post('/api/sync', {})).status).toBe(422);
    expect((await c.post('/api/sync', { changes: 'no' })).status).toBe(422);
  });

  it('cuota por usuario: se rechaza lo que excede, borrar libera espacio y reducir está permitido', async () => {
    const c = await fresh();
    const blob = (n: number) => ({ blob: 'y'.repeat(n) });
    expect((await push(c, [ch('importedBooks', 'a', blob(200_000), 10)])).body.applied).toBe(1);
    const over = await push(c, [ch('importedBooks', 'b', blob(200_000), 10)]);
    expect(over.body.applied).toBe(0);
    expect(over.body.rejected).toEqual([{ table: 'importedBooks', key: 'b', reason: 'quota_exceeded' }]);
    // lo pequeño sí cabe
    expect((await push(c, [ch('importedBooks', 'c', blob(1000), 10)])).body.applied).toBe(1);
    // crecer un registro existente por encima de la cuota también se rechaza
    expect((await push(c, [ch('importedBooks', 'c', blob(250_000), 20)])).body.rejected[0].reason).toBe('quota_exceeded');
    // borrar libera
    expect((await push(c, [ch('importedBooks', 'a', null, 30, true)])).body.applied).toBe(1);
    expect((await push(c, [ch('importedBooks', 'b', blob(200_000), 40)])).body.applied).toBe(1);
    // reducir está permitido aunque se esté en el límite
    expect((await push(c, [ch('importedBooks', 'b', blob(10), 50)])).body.applied).toBe(1);
  });

  it('la cuota es por usuario, no global', async () => {
    const a = await fresh();
    const b = await fresh();
    expect((await push(a, [ch('importedBooks', 'x', { blob: 'z'.repeat(250_000) }, 10)])).body.applied).toBe(1);
    expect((await push(b, [ch('importedBooks', 'x', { blob: 'z'.repeat(250_000) }, 10)])).body.applied).toBe(1);
  });

  it('concurrencia: peticiones simultáneas del mismo usuario obtienen revs únicos y contiguos', async () => {
    const c = await fresh();
    const rs = await Promise.all(
      Array.from({ length: 8 }, (_, w) => push(c, Array.from({ length: 10 }, (_, i) => ch('history', `w${w}-${i}`, { w, i }, 100 + i)))),
    );
    for (const r of rs) expect(r.body.applied).toBe(10);
    const all = (await pull(c)).body;
    expect(all.records).toHaveLength(80);
    expect(all.records.map((r: any) => r.rev)).toEqual(Array.from({ length: 80 }, (_, i) => i + 1));
    expect(all.rev).toBe(80);
  });
});
