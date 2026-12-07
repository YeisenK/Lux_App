import { describe, expect, it } from 'vitest';
import { AppDb } from '../db';
import { applyRecords } from './local';
import { cleanJson, sanitizeRecord, sanitizeRecords, validRepoUrl } from './sanitize';
import { emptyState } from './state';

const rec = (table: string, key: string, data: unknown, extra: object = {}) => ({ table, key, data, updatedAt: 10, deleted: false, ...extra });
const bm = { id: 'b1', version: null, book: 'Gen', chapter: 1, verse: 1, label: null, createdAt: '2026-01-01T00:00:00.000Z' };

describe('cleanJson', () => {
  it('quita __proto__, constructor y prototype en cualquier nivel (sin contaminar Object.prototype)', () => {
    const evil = JSON.parse('{"a":{"__proto__":{"polluted":1},"constructor":{"prototype":{"p2":1}},"ok":1},"list":[{"__proto__":{"x":1}}]}');
    const out = cleanJson(evil) as { a: Record<string, unknown>; list: Record<string, unknown>[] };
    expect(Object.keys(out.a)).toEqual(['ok']);
    expect(Object.keys(out.list[0]!)).toEqual([]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).p2).toBeUndefined();
  });
  it('rechaza demasiada profundidad, textos enormes y tipos no JSON', () => {
    let deep: unknown = 1;
    for (let i = 0; i < 40; i++) deep = { a: deep };
    expect(cleanJson(deep)).toBeUndefined();
    expect(cleanJson('x'.repeat(1_000_001))).toBeUndefined();
    expect(cleanJson({ f: () => 1 })).toBeUndefined();
    expect(cleanJson({ n: Infinity })).toBeUndefined();
    expect(cleanJson(new Date())).toBeUndefined();
  });
});

describe('sanitizeRecord', () => {
  it('acepta un registro correcto', () => {
    expect(sanitizeRecord(rec('bookmarks', 'b1', bm))).toMatchObject({ table: 'bookmarks', key: 'b1', deleted: false });
  });
  it('descarta tablas no permitidas, claves vacías o envenenadas y fechas inválidas', () => {
    expect(sanitizeRecord(rec('installedPacks', 'x', {}))).toBeNull();
    expect(sanitizeRecord(rec('__proto__', 'x', {}))).toBeNull();
    expect(sanitizeRecord(rec('bookmarks', '__proto__', { id: '__proto__' }))).toBeNull();
    expect(sanitizeRecord(rec('bookmarks', '', bm))).toBeNull();
    expect(sanitizeRecord(rec('bookmarks', 'b1', bm, { updatedAt: 'ayer' }))).toBeNull();
    expect(sanitizeRecord(rec('bookmarks', 'b1', ['no', 'objeto']))).toBeNull();
    expect(sanitizeRecord(rec('bookmarks', 'k'.repeat(600), { ...bm, id: 'k'.repeat(600) }))).toBeNull();
  });
  it('descarta filas cuya clave real no coincide con la anunciada (no pueden pisar otro registro)', () => {
    expect(sanitizeRecord(rec('bookmarks', 'b1', { ...bm, id: 'otro' }))).toBeNull();
  });
  it('repositorios: solo https (o http en local), sin credenciales, y nunca «integrado»', () => {
    expect(validRepoUrl('https://raw.githubusercontent.com/a/b/main/catalog.json')).toBe(true);
    expect(validRepoUrl('http://localhost:5000/catalog.json')).toBe(true);
    for (const u of ['http://evil.com/c.json', 'javascript:alert(1)', 'data:text/json,{}', 'https://u:p@evil.com/c.json', 'ftp://x/y', '//evil.com', 'no es url']) expect(validRepoUrl(u), u).toBe(false);
    const ok = sanitizeRecord(rec('repositories', 'https://x.org/c.json', { url: 'https://x.org/c.json', name: 'X', addedAt: 'a', builtin: true }));
    expect((ok?.data as { builtin: boolean }).builtin).toBe(false);
    expect(sanitizeRecord(rec('repositories', 'http://evil.com/c.json', { url: 'http://evil.com/c.json', name: 'X', addedAt: 'a', builtin: false }))).toBeNull();
  });
  it('libros importados: se ignora una portada «blob» remota', () => {
    const r = sanitizeRecord(rec('importedBooks', 'i1', { id: 'i1', title: 'T', coverBlob: { x: 1 } }));
    expect((r?.data as Record<string, unknown>).coverBlob).toBeUndefined();
  });
  it('localStorage: solo claves de usuario, valores de texto acotados y bc.settings con forma de objeto', () => {
    expect(sanitizeRecord(rec('local', 'lux.account', { value: '{}' }))).toBeNull();
    expect(sanitizeRecord(rec('local', 'cualquier', { value: 'x' }))).toBeNull();
    expect(sanitizeRecord(rec('local', 'bc.settings', { value: 'no json' }))).toBeNull();
    expect(sanitizeRecord(rec('local', 'bc.settings', { value: '[1]' }))).toBeNull();
    expect(sanitizeRecord(rec('local', 'bc.settings', { value: 'x'.repeat(300_000) }))).toBeNull();
    expect(sanitizeRecord(rec('local', 'bc.settings', { value: '{"theme":"light"}' }))).not.toBeNull();
  });
  it('sanitizeRecords tolera basura', () => {
    expect(sanitizeRecords([null, 5, 'x', rec('bookmarks', 'b1', bm)] as never)).toHaveLength(1);
    expect(sanitizeRecords(undefined as never)).toEqual([]);
  });
});

describe('applyRecords con datos hostiles', () => {
  it('no escribe lo inválido ni contamina prototipos', async () => {
    const db = new AppDb(`san-${Math.random()}`);
    const store = new Map<string, string>();
    const storage = { get length() { return store.size; }, key: (i: number) => [...store.keys()][i] ?? null, getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), clear: () => store.clear() } as Storage;
    const evil = JSON.parse('{"id":"b1","version":null,"book":"Gen","chapter":1,"verse":1,"label":null,"createdAt":"x","__proto__":{"polluted":true}}');
    const res = await applyRecords(db, storage, [
      rec('bookmarks', 'b1', evil),
      rec('installedPacks', 'p', { id: 'p' }),
      rec('bookmarks', 'b2', { ...bm, id: 'distinto' }),
      rec('local', 'lux.account', { value: '{"email":"x"}' }),
      rec('repositories', 'http://evil.com/c.json', { url: 'http://evil.com/c.json', name: 'x', addedAt: 'a', builtin: false }),
    ], emptyState(), 1000);
    expect(res.applied).toBe(1);
    expect(await db.bookmarks.count()).toBe(1);
    expect(await db.installedPacks.count()).toBe(0);
    expect(await db.repositories.count()).toBe(0);
    expect(store.has('lux.account')).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    const row = (await db.bookmarks.get('b1')) as unknown as Record<string, unknown>;
    expect(Object.keys(row)).not.toContain('__proto__');
  });
});
