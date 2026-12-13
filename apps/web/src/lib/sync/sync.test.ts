import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api as realApi, type SyncApi } from '../account/api';
import { AppDb, type SaintCompanionRow } from '../db';
import { runCycle, countPending } from './engine';
import { applyRecords, countPersonal, diffLocal, scanLocal } from './local';
import { createMockServer, type MockServer } from './mockServer';
import { clearAllState, getOwner, loadState, packEntry, setOwner } from './state';
import { getSyncStatus } from './status';
import { SPECS } from './tables';
import { prepare, resolveFirstTime, signOutFlow, startSync, stopSync } from './controller';

/** Almacenamiento en memoria (un «dispositivo» = una base Dexie + uno de estos). */
class MemStorage implements Storage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  getItem(k: string) { return this.m.get(k) ?? null; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
}

let n = 0;
interface Device { db: AppDb; storage: Storage; api: SyncApi; fetch: typeof fetch; login: (email: string, password?: string) => Promise<void>; register: (email: string) => Promise<void> }
function device(server: MockServer): Device {
  const f = server.client();
  const withFetch = <T,>(fn: () => Promise<T>) => async () => {
    const prev = globalThis.fetch;
    globalThis.fetch = f;
    try { return await fn(); } finally { globalThis.fetch = prev; }
  };
  const d: Device = {
    db: new AppDb(`sync-test-${++n}`),
    storage: new MemStorage(),
    fetch: f,
    api: {
      syncPull: (since) => withFetch(() => realApi.syncPull(since))(),
      syncPush: (changes) => withFetch(() => realApi.syncPush(changes))(),
    },
    login: async (email, password = 'secreta123') => { await withFetch(() => realApi.login({ email, password }))(); },
    register: async (email) => { await withFetch(() => realApi.register({ email, password: 'secreta123' }))(); },
  };
  return d;
}
const cycle = (d: Device, userId: string, now?: () => number) => runCycle({ db: d.db, storage: d.storage, api: d.api, userId, now });
const bm = (id: string, extra: object = {}) => ({ id, version: null, book: 'Gen', chapter: 1, verse: 1, label: null, createdAt: '2026-01-01T00:00:00.000Z', ...extra });

let server: MockServer;
beforeEach(() => {
  process.env.NEXT_PUBLIC_ACCOUNTS = 'optional';
  server = createMockServer();
});
afterEach(() => {
  stopSync();
  delete process.env.NEXT_PUBLIC_ACCOUNTS;
});

describe('diferencias locales', () => {
  it('detecta nuevos, cambiados y borrados (tombstones)', async () => {
    const d = device(server);
    await d.db.bookmarks.bulkPut([bm('a'), bm('b')]);
    const scan1 = await scanLocal(d.db, d.storage);
    const map: Record<string, string> = {};
    const c1 = diffLocal(scan1, map, 1000);
    expect(c1.map((c) => c.key).sort()).toEqual(['a', 'b']);
    expect(c1.every((c) => !c.deleted && c.updatedAt === 1000)).toBe(true);
    for (const c of c1) map[`${c.table}:${c.key}`] = packEntry(c.hash, c.updatedAt);
    expect(diffLocal(scan1, map, 2000)).toEqual([]);

    await d.db.bookmarks.put(bm('a', { label: 'nuevo' }));
    await d.db.bookmarks.delete('b');
    await d.db.bookmarks.put(bm('c'));
    const c2 = diffLocal(await scanLocal(d.db, d.storage), map, 3000);
    expect(c2.map((c) => `${c.key}:${c.deleted ? 'del' : 'put'}`).sort()).toEqual(['a:put', 'b:del', 'c:put']);
  });

  it('usa el updatedAt del registro si existe y Date.now() si no', async () => {
    const d = device(server);
    await d.db.routines.put({ id: 'r', title: 'Mañana', moment: 'morning', items: [], reminder: null, order: 0, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-02-01T10:00:00.000Z' });
    await d.db.bookmarks.put(bm('x'));
    const ch = diffLocal(await scanLocal(d.db, d.storage), {}, 5000);
    expect(ch.find((c) => c.table === 'routines')!.updatedAt).toBe(Date.parse('2026-02-01T10:00:00.000Z'));
    expect(ch.find((c) => c.table === 'bookmarks')!.updatedAt).toBe(5000);
  });

  it('no incluye bookFiles, coverBlob, repositorios integrados ni las claves de sincronización o de bienvenida', async () => {
    const d = device(server);
    await d.db.bookFiles.put({ bookId: 'user:1', blob: new Blob(['x']) });
    await d.db.importedBooks.put({ id: 'user:1', format: 'txt', title: 'T', bytes: 1, fileName: 't.txt', addedAt: 'a', updatedAt: '2026-01-01T00:00:00.000Z', coverBlob: new Blob(['c']) });
    await d.db.repositories.bulkPut([{ url: 'https://a', addedAt: 'x', builtin: true }, { url: 'https://b', addedAt: 'x', builtin: false }]);
    d.storage.setItem('bc.onboarding.v1', 'true');
    d.storage.setItem('lux.sync.owner', '1');
    d.storage.setItem('bc.scroll.v1', '{}');
    d.storage.setItem('bc.hours.prefs', '{"a":1}');
    d.storage.setItem('bc.lastRead', 'x');
    const keys = [...(await scanLocal(d.db, d.storage)).keys()].sort();
    expect(keys).toEqual(['importedBooks:user:1', 'local:bc.hours.prefs', 'local:bc.lastRead', 'repositories:https://b']);
    const book = (await scanLocal(d.db, d.storage)).get('importedBooks:user:1')!;
    expect(book.remote).not.toHaveProperty('coverBlob');
  });
});

describe('ciclo de sincronización', () => {
  it('sube lo local y otro dispositivo de la misma cuenta lo recibe', async () => {
    const a1 = device(server), a2 = device(server);
    await a1.register('a@x.es');
    await a2.login('a@x.es');
    await a1.db.bookmarks.put(bm('1'));
    await a1.db.prayerFavorites.put({ key: 'prayer:avemaria', title: 'Ave María', savedAt: '2026-01-02T00:00:00.000Z' });
    a1.storage.setItem('bc.adoracion.prefs.v1', '{"x":1}');
    const r1 = await cycle(a1, '1');
    expect(r1.pushed).toBe(3);
    const r2 = await cycle(a2, '1');
    expect(r2.applied).toBe(3);
    expect(await a2.db.bookmarks.get('1')).toMatchObject({ book: 'Gen' });
    expect(await a2.db.prayerFavorites.get('prayer:avemaria')).toBeTruthy();
    expect(a2.storage.getItem('bc.adoracion.prefs.v1')).toBe('{"x":1}');
    // Un ciclo sin cambios no envía nada.
    expect((await cycle(a1, '1')).pushed).toBe(0);
    expect((await cycle(a2, '1')).pushed).toBe(0);
  });

  it('propaga los borrados con tombstones', async () => {
    const a1 = device(server), a2 = device(server);
    await a1.register('a@x.es');
    await a2.login('a@x.es');
    await a1.db.bookmarks.put(bm('1'));
    await cycle(a1, '1');
    await cycle(a2, '1');
    expect(await a2.db.bookmarks.count()).toBe(1);
    await a1.db.bookmarks.delete('1');
    const r = await cycle(a1, '1');
    expect(r.pushed).toBe(1);
    expect(server.recordsOf('a@x.es').get('bookmarks:1')!.deleted).toBe(true);
    await cycle(a2, '1');
    expect(await a2.db.bookmarks.count()).toBe(0);
    expect(loadState(a2.storage, '1').map['bookmarks:1']).toBeUndefined();
  });

  it('último en escribir gana: lo local más reciente se conserva y se envía', async () => {
    const a1 = device(server), a2 = device(server);
    await a1.register('a@x.es');
    await a2.login('a@x.es');
    const row = (title: string, updatedAt: string) => ({ id: 'r', title, moment: 'any' as const, items: [], reminder: null, order: 0, createdAt: '2026-01-01T00:00:00.000Z', updatedAt });
    await a1.db.routines.put(row('Vieja', '2026-03-01T10:00:00.000Z'));
    await cycle(a1, '1');
    await cycle(a2, '1');
    // a2 edita más tarde; a1 edita antes pero aún no sincronizó la suya.
    await a2.db.routines.put(row('Más reciente', '2026-03-03T10:00:00.000Z'));
    await a1.db.routines.put(row('Intermedia', '2026-03-02T10:00:00.000Z'));
    await cycle(a2, '1');
    const r1 = await cycle(a1, '1');
    // a1 recibe la más reciente y descarta su cambio anterior.
    expect(r1.applied).toBe(1);
    expect((await a1.db.routines.get('r'))!.title).toBe('Más reciente');
    expect(server.recordsOf('a@x.es').get('routines:r')!.data).toMatchObject({ title: 'Más reciente' });
  });

  it('si el cambio local sin enviar es más reciente que el del servidor, se queda y gana', async () => {
    const a1 = device(server), a2 = device(server);
    await a1.register('a@x.es');
    await a2.login('a@x.es');
    const row = (title: string, updatedAt: string) => ({ id: 'r', title, moment: 'any' as const, items: [], reminder: null, order: 0, createdAt: '2026-01-01T00:00:00.000Z', updatedAt });
    await a1.db.routines.put(row('Base', '2026-03-01T10:00:00.000Z'));
    await cycle(a1, '1');
    await cycle(a2, '1');
    await a1.db.routines.put(row('Servidor', '2026-03-02T10:00:00.000Z'));
    await cycle(a1, '1');
    await a2.db.routines.put(row('Local nuevo', '2026-03-05T10:00:00.000Z'));
    const r = await cycle(a2, '1');
    expect(r.kept).toBe(1);
    expect((await a2.db.routines.get('r'))!.title).toBe('Local nuevo');
    expect(server.recordsOf('a@x.es').get('routines:r')!.data).toMatchObject({ title: 'Local nuevo' });
  });

  it('history y prayerHistory (++id) se sincronizan con clave derivada del contenido, sin duplicar', async () => {
    const a1 = device(server), a2 = device(server);
    await a1.register('a@x.es');
    await a2.login('a@x.es');
    await a1.db.history.add({ version: 'RV', book: 'John', chapter: 3, readAt: '2026-04-01T08:00:00.000Z' });
    await a1.db.prayerHistory.add({ key: 'prayer:padrenuestro', title: 'Padre Nuestro', at: '2026-04-01T09:00:00.000Z' });
    await a2.db.history.add({ version: 'RV', book: 'Gen', chapter: 1, readAt: '2026-04-02T08:00:00.000Z' });
    await cycle(a1, '1');
    await cycle(a2, '1');
    await cycle(a1, '1');
    expect(SPECS.history.keyOf({ version: 'RV', book: 'John', chapter: 3, readAt: 'T' })).toBe('T|RV|John|3');
    expect(await a1.db.history.count()).toBe(2);
    expect(await a2.db.history.count()).toBe(2);
    expect(await a2.db.prayerHistory.count()).toBe(1);
    // Ni el servidor ni el cuerpo llevan el id autonumérico.
    expect(server.recordsOf('a@x.es').get('history:2026-04-01T08:00:00.000Z|RV|John|3')!.data).not.toHaveProperty('id');
    // Otro ciclo no multiplica las filas.
    await cycle(a1, '1');
    await cycle(a2, '1');
    expect(await a1.db.history.count()).toBe(2);
    // El borrado de una fila `++id` llega al otro dispositivo.
    const first = (await a1.db.history.toArray()).find((h) => h.book === 'John')!;
    await a1.db.history.delete(first.id!);
    await cycle(a1, '1');
    await cycle(a2, '1');
    expect((await a2.db.history.toArray()).map((h) => h.book)).toEqual(['Gen']);
  });

  it('pagina el pull', async () => {
    const a1 = device(server), a2 = device(server);
    await a1.register('a@x.es');
    await a2.login('a@x.es');
    await a1.db.bookmarks.bulkPut(Array.from({ length: 12 }, (_, i) => bm(`m${i}`)));
    await cycle(a1, '1');
    server.pageSize = 5;
    const r = await cycle(a2, '1');
    expect(r.applied).toBe(12);
    expect(await a2.db.bookmarks.count()).toBe(12);
  });

  it('aplicar el pull conserva coverBlob y no sube blobs', async () => {
    const a1 = device(server);
    await a1.register('a@x.es');
    const cover = new Blob(['c']);
    await a1.db.importedBooks.put({ id: 'user:1', format: 'txt', title: 'Libro', bytes: 1, fileName: 'l.txt', addedAt: 'a', updatedAt: '2026-01-01T00:00:00.000Z', coverBlob: cover });
    await cycle(a1, '1');
    const stored = server.recordsOf('a@x.es').get('importedBooks:user:1')!.data as Record<string, unknown>;
    expect(stored).not.toHaveProperty('coverBlob');
    // El servidor cambia el título: la portada local sigue ahí.
    const now = Date.now() + 1000;
    server.recordsOf('a@x.es').set('importedBooks:user:1', { data: { ...stored, title: 'Libro 2' }, updatedAt: now, deleted: false, rev: 99 });
    await cycle(a1, '1');
    const row = (await a1.db.importedBooks.get('user:1'))!;
    expect(row.title).toBe('Libro 2');
    expect(row.coverBlob).toBeTruthy();
  });

  it('aplica registros desconocidos ignorándolos (lista blanca)', async () => {
    const d = device(server);
    const state = loadState(d.storage, '1');
    const r = await applyRecords(d.db, d.storage, [{ table: 'installedPacks', key: 'x', data: { id: 'x' }, updatedAt: 1, deleted: false }, { table: 'local', key: 'bc.onboarding.v1', data: { value: 'false' }, updatedAt: 1, deleted: false }], state, 10);
    expect(r.applied).toBe(0);
    expect(await d.db.installedPacks.count()).toBe(0);
    expect(d.storage.getItem('bc.onboarding.v1')).toBeNull();
  });
});

describe('aislamiento entre usuarios', () => {
  it('A guarda una favorita y B no la ve', async () => {
    const a = device(server), b = device(server);
    await a.register('a@x.es');
    await b.register('b@x.es');
    await a.db.luxFavorites.put({ key: 'saint:francisco', title: 'San Francisco', savedAt: '2026-01-01T00:00:00.000Z' });
    await cycle(a, '1');
    await b.db.luxFavorites.put({ key: 'saint:teresa', title: 'Santa Teresa', savedAt: '2026-01-01T00:00:00.000Z' });
    await cycle(b, '2');
    expect((await b.db.luxFavorites.toArray()).map((f) => f.key)).toEqual(['saint:teresa']);
    expect([...server.recordsOf('b@x.es').keys()]).toEqual(['luxFavorites:saint:teresa']);
    expect([...server.recordsOf('a@x.es').keys()]).toEqual(['luxFavorites:saint:francisco']);
  });

  it('si en el dispositivo entra otro usuario, los datos del anterior se borran y no se mezclan', async () => {
    const d = device(server);
    await d.register('a@x.es');
    await d.db.bookmarks.put(bm('de-a'));
    await d.db.installedPacks.put({ id: 'bible.X' } as never);
    setOwner(d.storage, '1');
    const deps = { db: d.db, storage: d.storage, api: d.api };
    expect(await prepare('2', deps)).toBe('ready');
    expect(await d.db.bookmarks.count()).toBe(0);
    expect(await d.db.installedPacks.count()).toBe(1);
    expect(getOwner(d.storage)).toBe('2');
  });
});

describe('primera vez en un dispositivo con datos locales', () => {
  it('pide elegir y «Unir» sube todo; «Usar lo de la cuenta» borra lo local y baja lo de la cuenta', async () => {
    const other = device(server);
    await other.register('a@x.es');
    await other.db.bookmarks.put(bm('de-cuenta'));
    await cycle(other, '1');

    const merge = device(server), remote = device(server);
    for (const d of [merge, remote]) {
      await d.login('a@x.es');
      await d.db.bookmarks.put(bm('local'));
      await d.db.luxFavorites.put({ key: d === merge ? 'art:1' : 'art:solo-aqui', title: 'Obra', savedAt: '2026-01-01T00:00:00.000Z' });
    }
    expect((await countPersonal(merge.db)).total).toBe(2);
    const depsM = { db: merge.db, storage: merge.storage, api: merge.api };
    const stopM = startSync('1', depsM);
    await vi.waitFor(() => expect(getSyncStatus().phase).toBe('choice'));
    expect(getSyncStatus().choice).toMatchObject({ bookmarks: 1, favorites: 1 });
    await resolveFirstTime('merge');
    expect(getSyncStatus().phase).toBe('idle');
    expect((await merge.db.bookmarks.toArray()).map((b) => b.id).sort()).toEqual(['de-cuenta', 'local']);
    expect([...server.recordsOf('a@x.es').keys()]).toContain('bookmarks:local');
    stopM();

    const depsR = { db: remote.db, storage: remote.storage, api: remote.api };
    const stopR = startSync('1', depsR);
    await vi.waitFor(() => expect(getSyncStatus().phase).toBe('choice'));
    await resolveFirstTime('remote');
    expect((await remote.db.bookmarks.toArray()).map((b) => b.id).sort()).toEqual(['de-cuenta', 'local']); // 'local' ya está en la cuenta por la unión anterior
    expect((await remote.db.luxFavorites.toArray()).map((f) => f.key)).toEqual(['art:1']); // lo suyo se borró; llegó lo de la cuenta
    stopR();
  });

  it('sin datos locales no pregunta', async () => {
    const d = device(server);
    expect(await prepare('1', { db: d.db, storage: d.storage, api: d.api })).toBe('ready');
    expect(getOwner(d.storage)).toBe('1');
  });
});

describe('disparadores', () => {
  it('escribir en una tabla programa un ciclo con debounce y lo sube', async () => {
    const d = device(server);
    await d.register('a@x.es');
    const stop = startSync('1', { db: d.db, storage: d.storage, api: d.api });
    await vi.waitFor(() => expect(getOwner(d.storage)).toBe('1'));
    await vi.waitFor(() => expect(getSyncStatus().phase).toBe('idle'));
    await d.db.bookmarks.put(bm('nuevo'));
    expect(server.recordsOf('a@x.es').has('bookmarks:nuevo')).toBe(false);
    await vi.waitFor(() => expect(server.recordsOf('a@x.es').has('bookmarks:nuevo')).toBe(true), { timeout: 5000, interval: 100 });
    stop();
    expect(getSyncStatus().phase).toBe('inactive');
  }, 10_000);

  it('sin conexión queda en «offline» y los cambios se conservan para después', async () => {
    const d = device(server);
    await d.register('a@x.es');
    await d.db.bookmarks.put(bm('x'));
    server.down = true;
    await expect(cycle(d, '1')).rejects.toMatchObject({ kind: 'network' });
    server.down = false;
    expect(await countPending({ db: d.db, storage: d.storage, userId: '1' })).toBe(1);
    expect((await cycle(d, '1')).pushed).toBe(1);
  });
});

describe('cerrar sesión', () => {
  it('sincroniza, cierra en el servidor y borra solo lo personal', async () => {
    const d = device(server);
    await d.register('a@x.es');
    setOwner(d.storage, '1');
    d.storage.setItem('bc.onboarding.v1', 'true');
    d.storage.setItem('bc.settings', '{"theme":"light"}');
    d.storage.setItem('lux.account', '{}');
    await d.db.bookmarks.put(bm('1'));
    await d.db.bookFiles.put({ bookId: 'user:1', blob: new Blob(['x']) });
    await d.db.diaryEntries.put({ id: 'd1', date: '2026-01-01', kind: 'note', text: 'privado', createdAt: 'a', updatedAt: '2026-01-01T00:00:00.000Z' });
    await d.db.installedPacks.put({ id: 'bible.RV' } as never);
    await d.db.prayerPacks.put({ id: 'es', pack: {} as never });
    await d.db.repositories.bulkPut([{ url: 'https://integrado', addedAt: 'x', builtin: true }, { url: 'https://mio', addedAt: 'x', builtin: false }]);
    const stop = startSync('1', { db: d.db, storage: d.storage, api: d.api });
    await vi.waitFor(() => expect(getSyncStatus().phase).toBe('idle'));
    const logout = vi.fn(async () => undefined);
    const res = await signOutFlow({ db: d.db, storage: d.storage, api: d.api, logoutRemote: logout });
    stop();
    expect(res).toEqual({ ok: true });
    expect(logout).toHaveBeenCalledOnce();
    // Lo pendiente llegó al servidor antes de borrar.
    expect(server.recordsOf('a@x.es').has('bookmarks:1')).toBe(true);
    expect(server.recordsOf('a@x.es').has('diaryEntries:d1')).toBe(true);
    // Local: sin datos personales...
    expect(await d.db.bookmarks.count()).toBe(0);
    expect(await d.db.bookFiles.count()).toBe(0);
    expect(await d.db.diaryEntries.count()).toBe(0);
    expect(d.storage.getItem('bc.settings')).toBeNull();
    expect((await d.db.repositories.toArray()).map((r) => r.url)).toEqual(['https://integrado']);
    // ...pero el contenido y los paquetes siguen, y la bienvenida no vuelve.
    expect(await d.db.installedPacks.count()).toBe(1);
    expect(await d.db.prayerPacks.count()).toBe(1);
    expect(d.storage.getItem('bc.onboarding.v1')).toBe('true');
    // Estado de sincronización limpio.
    expect(getOwner(d.storage)).toBeNull();
    expect(loadState(d.storage, '1').rev).toBe(0);
    expect(d.storage.getItem('lux.account')).toBeNull();
  });

  it('sin conexión y con cambios pendientes avisa y no borra (salvo force)', async () => {
    const d = device(server);
    await d.register('a@x.es');
    const stop = startSync('1', { db: d.db, storage: d.storage, api: d.api });
    await vi.waitFor(() => expect(getSyncStatus().phase).toBe('idle'));
    server.down = true;
    await d.db.bookmarks.put(bm('pendiente'));
    const res = await signOutFlow({ db: d.db, storage: d.storage, api: d.api, logoutRemote: async () => undefined, timeoutMs: 1500 });
    expect(res).toEqual({ ok: false, pending: 1 });
    expect(await d.db.bookmarks.count()).toBe(1);
    const forced = await signOutFlow({ db: d.db, storage: d.storage, api: d.api, logoutRemote: async () => undefined, force: true, timeoutMs: 1500 });
    stop();
    expect(forced).toEqual({ ok: true });
    expect(await d.db.bookmarks.count()).toBe(0);
  }, 10_000);
});

describe('santos que te acompañan', () => {
  const row = (id: string, extra: object = {}): SaintCompanionRow => ({ id, saintId: 'san-jose', name: 'San José', relation: 'year' as const, from: '2026-01-01', to: '2026-12-31', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', ...extra });

  it('dos dispositivos con elecciones distintas conservan ambas', async () => {
    const a1 = device(server), a2 = device(server);
    await a1.register('a@x.es');
    await a2.login('a@x.es');
    await a1.db.saintCompanions.put(row('year-1'));
    await a2.db.saintCompanions.put(row('year-2', { saintId: 'santa-teresa', name: 'Santa Teresa', createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-01T00:00:00.000Z' }));
    await cycle(a1, '1');
    await cycle(a2, '1');
    await cycle(a1, '1');
    expect((await a1.db.saintCompanions.toArray()).map((x) => x.id).sort()).toEqual(['year-1', 'year-2']);
    expect((await a2.db.saintCompanions.toArray()).map((x) => x.id).sort()).toEqual(['year-1', 'year-2']);
  });

  it('un servidor antiguo que rechaza la tabla no la marca como enviada y se reintenta después', async () => {
    const d = device(server);
    await d.register('a@x.es');
    server.unknownTables.add('saintCompanions');
    await d.db.saintCompanions.put(row('year-1'));
    const r1 = await cycle(d, '1');
    expect(r1.rejected).toBe(1);
    expect(loadState(d.storage, '1').map['saintCompanions:year-1']).toBeUndefined();
    expect(await d.db.saintCompanions.count()).toBe(1);
    expect((await countPending({ db: d.db, storage: d.storage, userId: '1' }))).toBe(1);
    server.unknownTables.clear();
    const r2 = await cycle(d, '1');
    expect(r2.pushed).toBe(1);
    expect(server.recordsOf('a@x.es').get('saintCompanions:year-1')).toBeTruthy();
  });

  it('cerrar sesión borra santos y fichas descargadas', async () => {
    const d = device(server);
    await d.db.saintCompanions.put(row('year-1'));
    await d.db.saintDetails.put({ id: 'san-jose', detail: { format: 1, id: 'san-jose', version: '1', prayers: [], reflections: [], certainty: { documented: [] }, sources: [] }, savedAt: '2026-01-01T00:00:00.000Z' });
    const { wipePersonal } = await import('./local');
    await wipePersonal(d.db, d.storage);
    expect(await d.db.saintCompanions.count()).toBe(0);
    expect(await d.db.saintDetails.count()).toBe(0);
  });
});

describe('En memoria', () => {
  const mr = (id: string, name = 'Rosa', updatedAt = '2026-01-01T00:00:00.000Z') => ({ id, name, createdAt: '2026-01-01T00:00:00.000Z', updatedAt });

  it('se sincroniza entre dispositivos y gana la edición más reciente', async () => {
    const a1 = device(server), a2 = device(server);
    await a1.register('a@x.es');
    await a2.login('a@x.es');
    await a1.db.memorials.put(mr('m1'));
    await cycle(a1, '1');
    await cycle(a2, '1');
    expect((await a2.db.memorials.get('m1'))?.name).toBe('Rosa');
    await a2.db.memorials.put(mr('m1', 'Rosa María', '2026-05-01T00:00:00.000Z'));
    await cycle(a2, '1');
    await cycle(a1, '1');
    expect((await a1.db.memorials.get('m1'))?.name).toBe('Rosa María');
  });

  it('cerrar sesión la borra', async () => {
    const d = device(server);
    await d.db.memorials.put(mr('m1'));
    const { wipePersonal } = await import('./local');
    await wipePersonal(d.db, d.storage);
    expect(await d.db.memorials.count()).toBe(0);
  });
});

describe('modo off', () => {
  it('el cliente no hace ninguna llamada de red', async () => {
    delete process.env.NEXT_PUBLIC_ACCOUNTS;
    const spy = vi.fn();
    vi.stubGlobal('fetch', spy);
    await expect(realApi.me()).rejects.toMatchObject({ kind: 'disabled' });
    await expect(realApi.syncPull(0)).rejects.toMatchObject({ kind: 'disabled' });
    expect(spy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

afterEach(() => clearAllState(localStorage));
