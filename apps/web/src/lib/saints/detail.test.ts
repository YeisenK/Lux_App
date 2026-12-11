import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDb } from '../db';
import {
  DETAIL_ERROR, ensureCompanionDetails, fetchSaintDetail, loadSaintDetail, parseSaintDetail, pruneSaintDetails, saintsContentBase, saveSaintDetail,
} from './detail';

let n = 0;
let db: AppDb;
beforeEach(() => {
  db = new AppDb(`detail-${++n}`);
  vi.restoreAllMocks();
});

const good = (id = 'san-jose', extra: object = {}) => ({
  format: 1, id, version: '1',
  prayers: [{ title: 'A san José', text: 'Texto', nature: 'traditional', source: { label: 'Tradición', url: 'https://x.org' } }, { title: 'Mía', text: 'T', nature: 'lux' }],
  reflections: [{ title: 'R', text: 'T', practice: 'P' }],
  quotes: [{ text: 'Q', source: { label: 'S' } }],
  certainty: { documented: ['a'], tradition: ['b'] },
  sources: [{ label: 'S' }],
  ...extra,
});
const image = { file: 'img/san-jose.webp', title: 'T', artist: 'A', license: 'CC0', sourceUrl: 'https://x.org/i' };
const chosen = (saintId: string) => db.saintCompanions.put({ id: `devotion:${saintId}`, saintId, name: saintId, relation: 'devotion', createdAt: 'x', updatedAt: 'x' });
const respond = (map: Record<string, unknown>): typeof fetch => (async (u: RequestInfo | URL) => {
  const url = String(u);
  const hit = Object.entries(map).find(([k]) => url.includes(k));
  if (!hit) return new Response('no', { status: 404 });
  const v = hit[1];
  return v instanceof Uint8Array ? new Response(v as BodyInit) : new Response(JSON.stringify(v));
}) as typeof fetch;

describe('parseSaintDetail', () => {
  it('acepta una ficha válida', () => {
    expect(parseSaintDetail(good(), 'san-jose')).toMatchObject({ id: 'san-jose', prayers: [{ nature: 'traditional' }, { nature: 'lux' }] });
    expect(parseSaintDetail(good('san-jose', { image }), 'san-jose')?.image?.file).toBe('img/san-jose.webp');
  });
  it('rechaza formato, id, forma y rutas de imagen inválidos', () => {
    expect(parseSaintDetail(good('san-jose', { format: 2 }), 'san-jose')).toBeNull();
    expect(parseSaintDetail(good('otro'), 'san-jose')).toBeNull();
    expect(parseSaintDetail(good('../x'), '../x')).toBeNull();
    expect(parseSaintDetail(null, 'san-jose')).toBeNull();
    expect(parseSaintDetail(good('san-jose', { prayers: 'x' }), 'san-jose')).toBeNull();
    expect(parseSaintDetail(good('san-jose', { prayers: [{ title: 'a', text: 'b', nature: 'saint' }] }), 'san-jose')).toBeNull();
    expect(parseSaintDetail(good('san-jose', { prayers: [{ title: 'a', text: 'b', nature: 'magia' }] }), 'san-jose')).toBeNull();
    expect(parseSaintDetail(good('san-jose', { quotes: [{ text: 'q' }] }), 'san-jose')).toBeNull();
    for (const file of ['../img/a.webp', 'img/a.png', 'https://evil.org/a.webp', 'img/A.webp', 'img/a/b.webp', '/img/a.webp', 'img/a.webp?x'])
      expect(parseSaintDetail(good('san-jose', { image: { ...image, file } }), 'san-jose')).toBeNull();
    expect(parseSaintDetail(good('san-jose', { image: { ...image, sourceUrl: 'javascript:alert(1)' } }), 'san-jose')).toBeNull();
    expect(parseSaintDetail(good('san-jose', { sources: [{ label: 'S', url: 'javascript:x' }] }), 'san-jose')).toBeNull();
  });
});

describe('descarga', () => {
  it('la base es la carpeta saints/', () => {
    expect(saintsContentBase()).toMatch(/\/saints\/$/);
  });
  it('codifica el id y valida', async () => {
    const f = vi.fn(respond({ 'san-jose.json': good() }));
    expect((await fetchSaintDetail('san-jose', f)).id).toBe('san-jose');
    expect(String(f.mock.calls[0]![0])).toMatch(/saints\/san-jose\.json$/);
  });
  it('sin red o con JSON inválido, errores propios', async () => {
    await expect(fetchSaintDetail('san-jose', (async () => { throw new TypeError('x'); }) as typeof fetch)).rejects.toThrow(DETAIL_ERROR);
    await expect(fetchSaintDetail('san-jose', respond({}))).rejects.toThrow(DETAIL_ERROR);
    await expect(fetchSaintDetail('san-jose', respond({ 'san-jose.json': { format: 9 } }))).rejects.toThrow();
    await expect(fetchSaintDetail('../etc', respond({}))).rejects.toThrow(DETAIL_ERROR);
  });
});

describe('loadSaintDetail', () => {
  it('red primero; si el santo está elegido guarda la copia con la imagen', async () => {
    await chosen('san-jose');
    const f = respond({ 'san-jose.json': good('san-jose', { image }), 'img/san-jose.webp': new Uint8Array([1, 2, 3]) });
    const r = await loadSaintDetail('san-jose', db, f);
    expect(r.fromLocal).toBe(false);
    expect(r.image?.size).toBe(3);
    expect((await db.saintDetails.get('san-jose'))?.image?.size).toBe(3);
  });
  it('si no está elegido no guarda nada', async () => {
    await loadSaintDetail('san-jose', db, respond({ 'san-jose.json': good() }));
    expect(await db.saintDetails.count()).toBe(0);
  });
  it('si la red falla usa la copia local; sin copia, error', async () => {
    await expect(loadSaintDetail('san-jose', db, respond({}))).rejects.toThrow(DETAIL_ERROR);
    await saveSaintDetail(parseSaintDetail(good(), 'san-jose')!, null, db);
    const r = await loadSaintDetail('san-jose', db, respond({}));
    expect(r.fromLocal).toBe(true);
    expect(r.detail.id).toBe('san-jose');
  });
});

describe('ensureCompanionDetails y prune', () => {
  it('descarga las que faltan, en serie, tolerando fallos', async () => {
    await chosen('san-jose');
    await chosen('santa-teresa');
    await chosen('san-pablo');
    await saveSaintDetail(parseSaintDetail(good('san-pablo'), 'san-pablo')!, null, db);
    const f = vi.fn(respond({ 'san-jose.json': good() })); // santa-teresa da 404
    expect(await ensureCompanionDetails(db, f)).toBe(1);
    expect((await db.saintDetails.toArray()).map((x) => x.id).sort()).toEqual(['san-jose', 'san-pablo']);
    expect(f.mock.calls.every(([u]) => !String(u).includes('san-pablo'))).toBe(true);
  });
  it('nunca lanza aunque todo falle', async () => {
    await chosen('san-jose');
    const f = (async () => { throw new Error('boom'); }) as typeof fetch;
    await expect(ensureCompanionDetails(db, f)).resolves.toBe(0);
  });
  it('prune borra las de santos sin relación pero conserva las del historial', async () => {
    await db.saintCompanions.put({ id: 'y1', saintId: 'san-jose', name: 'x', relation: 'year', from: '2020-01-01', to: '2020-12-31', createdAt: 'x', updatedAt: 'x' });
    await saveSaintDetail(parseSaintDetail(good(), 'san-jose')!, null, db);
    await saveSaintDetail(parseSaintDetail(good('san-pablo'), 'san-pablo')!, null, db);
    expect(await pruneSaintDetails(db)).toBe(1);
    expect((await db.saintDetails.toArray()).map((x) => x.id)).toEqual(['san-jose']);
  });
});
