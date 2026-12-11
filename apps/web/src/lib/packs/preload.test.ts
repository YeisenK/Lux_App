import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Catalog, CatalogEntry } from '@bc/shared';
import { AppDb } from '../db';
import { getPreloadStatus, planPreload, preloadAll, resetPreloadStatus } from './preload';

const entry = (id: string, kind: CatalogEntry['kind'], version = '1', bytes = 100): CatalogEntry =>
  ({ id, kind, version, title: id, language: 'es', url: `packs/${id}.json.gz`, bytes, sha256: 'x', authority: 'scripture', source: { name: 's', license: 'l', provenanceUrl: 'u', retrievedAt: 'r' } }) as CatalogEntry;
const catalog = (packs: CatalogEntry[]): Catalog => ({ format: 1, name: 'c', updatedAt: 't', packs });
const noSleep = () => Promise.resolve();

let n = 0;
async function dbWith(installed: [string, string][] = []) {
  const db = new AppDb(`test-preload-${n++}`);
  for (const [id, version] of installed) await db.installedPacks.put({ id, version } as never);
  return db;
}

beforeEach(() => resetPreloadStatus());

describe('planPreload', () => {
  it('omite lo instalado al día, incluye lo que falta o está desactualizado; las voces solo se actualizan, no se precargan', () => {
    const c = catalog([entry('audio.a', 'audio'), entry('bible.A', 'bible', '2'), entry('doc.b', 'document'), entry('bible.C', 'bible', '1'), entry('doc.d', 'document'), entry('audio.b', 'audio'), entry('audio.c', 'audio', '2')]);
    const plan = planPreload(c, new Map([['bible.A', '1'], ['bible.C', '1'], ['audio.b', '2026.12.06-r2'], ['audio.c', '1']]));
    expect(plan.map((e) => e.id)).toEqual(['bible.A', 'doc.b', 'doc.d', 'audio.c']);
  });
  it('respeta lo que la persona quitó a propósito', () => {
    expect(planPreload(catalog([entry('a', 'bible'), entry('b', 'bible')]), new Map(), new Set(['a'])).map((e) => e.id)).toEqual(['b']);
  });
});

describe('preloadAll', () => {
  const base = { skipEnvChecks: true, sleep: noSleep, catalogUrl: '/lux/content/catalog.json' };

  it('instala de uno en uno: texto primero y audio al final, con progreso', async () => {
    const c = catalog([entry('audio.a', 'audio', '1', 300), entry('bible.A', 'bible', '1', 100), entry('doc.b', 'document', '1', 100)]);
    const calls: string[] = [];
    let inFlight = 0;
    let maxInFlight = 0;
    const installed: string[] = [];
    const st = await preloadAll({
      ...base,
      db: await dbWith([['audio.a', '0']]),
      fetchCatalogImpl: async () => c,
      install: async (e, url, cb) => {
        expect(url).toBe('/lux/content/catalog.json');
        calls.push(e.id);
        maxInFlight = Math.max(maxInFlight, ++inFlight);
        cb(0.5);
        await Promise.resolve();
        inFlight--;
      },
      onInstalled: (e) => installed.push(e.id),
    });
    expect(calls).toEqual(['bible.A', 'doc.b', 'audio.a']);
    expect(installed).toEqual(calls);
    expect(maxInFlight).toBe(1);
    expect(st).toMatchObject({ phase: 'done', total: 3, done: 3, failed: 0, progress: 1 });
  });

  it('reanuda sin repetir: lo ya instalado en una pasada anterior no se pide otra vez', async () => {
    const c = catalog([entry('bible.A', 'bible'), entry('doc.b', 'document'), entry('doc.z', 'document')]);
    const db = await dbWith([['bible.A', '1']]);
    const calls: string[] = [];
    const install = vi.fn(async (e: CatalogEntry) => {
      calls.push(e.id);
      await db.installedPacks.put({ id: e.id, version: e.version } as never);
    });
    // primera pasada: la pestaña «se cierra» tras el primer paquete
    await preloadAll({ ...base, db, fetchCatalogImpl: async () => c, install, shouldContinue: () => calls.length < 1 });
    expect(calls).toEqual(['doc.b']);
    expect(getPreloadStatus().phase).toBe('paused');
    // segunda pasada (otra visita): solo lo que falta
    await preloadAll({ ...base, db, fetchCatalogImpl: async () => c, install });
    expect(calls).toEqual(['doc.b', 'doc.z']);
    expect(getPreloadStatus()).toMatchObject({ phase: 'done', total: 1 });
    // tercera: nada que hacer
    await preloadAll({ ...base, db, fetchCatalogImpl: async () => c, install });
    expect(calls.length).toBe(2);
    expect(getPreloadStatus()).toMatchObject({ phase: 'done', total: 0 });
  });

  it('reintenta con espera y sigue con el resto si un paquete no se puede instalar', async () => {
    const c = catalog([entry('bible.A', 'bible'), entry('bible.B', 'bible')]);
    const tries: Record<string, number> = {};
    const waits: number[] = [];
    const st = await preloadAll({
      ...base,
      db: await dbWith(),
      sleep: async (ms) => void waits.push(ms),
      backoff: (k) => k * 10,
      attempts: 3,
      fetchCatalogImpl: async () => c,
      install: async (e) => {
        tries[e.id] = (tries[e.id] ?? 0) + 1;
        if (e.id === 'bible.A') throw new Error('red');
        if (tries[e.id]! < 2) throw new Error('intermitente');
      },
    });
    expect(tries).toEqual({ 'bible.A': 3, 'bible.B': 2 });
    expect(waits.filter((w) => w > 0)).toEqual([10, 20, 10]);
    expect(st).toMatchObject({ phase: 'error', reason: 'packs', done: 1, failed: 1 });
  });

  it('si el catálogo no responde, queda en error sin instalar nada', async () => {
    const install = vi.fn();
    const st = await preloadAll({ ...base, db: await dbWith(), fetchCatalogImpl: async () => Promise.reject(new Error('bloqueado')), install });
    expect(st).toMatchObject({ phase: 'error', reason: 'catalog' });
    expect(install).not.toHaveBeenCalled();
  });

  it('no arranca con ahorro de datos', async () => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true });
    const install = vi.fn();
    const fetchCatalogImpl = vi.fn(async () => catalog([entry('a', 'bible')]));
    const st = await preloadAll({ db: await dbWith(), install, fetchCatalogImpl, sleep: noSleep });
    delete (navigator as unknown as Record<string, unknown>).connection;
    expect(st).toMatchObject({ phase: 'paused', reason: 'saveData' });
    expect(fetchCatalogImpl).not.toHaveBeenCalled();
  });

  it('se detiene si no queda espacio en el dispositivo', async () => {
    Object.defineProperty(navigator, 'storage', { value: { estimate: async () => ({ quota: 1000, usage: 990 }), persisted: async () => true }, configurable: true });
    const install = vi.fn();
    const st = await preloadAll({ db: await dbWith(), install, fetchCatalogImpl: async () => catalog([entry('a', 'bible')]), sleep: noSleep });
    delete (navigator as unknown as Record<string, unknown>).storage;
    expect(st).toMatchObject({ phase: 'paused', reason: 'storage' });
    expect(install).not.toHaveBeenCalled();
  });

  it('una sola pasada a la vez', async () => {
    const install = vi.fn(async () => undefined);
    const o = { ...base, db: await dbWith(), fetchCatalogImpl: async () => catalog([entry('a', 'bible')]), install };
    await Promise.all([preloadAll(o), preloadAll(o)]);
    expect(install).toHaveBeenCalledTimes(1);
  });
});
