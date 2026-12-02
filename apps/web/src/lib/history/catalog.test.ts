// @vitest-environment node
import 'fake-indexeddb/auto';
import { gzipSync } from 'node:zlib';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { assertPack } from '@bc/shared';
import { AppDb } from '../db';
import { removePack } from '../packs/install';
import { sampleHistoryPack } from '@/test/historyFixture';
import {
  entriesForDate,
  entriesForIso,
  ensureBundledHistory,
  filterHistory,
  formatMonthDay,
  groupByEra,
  groupLinks,
  historyHref,
  loadHistory,
  monthDayOf,
  norm,
  resolveLink,
  safeBack,
  tagsInUse,
} from './catalog';

let n = 0;
let db: AppDb;
beforeEach(() => {
  db = new AppDb(`test-history-${n++}`);
});
const fetcherFor = (version: string) =>
  vi.fn(async () => new Response(new Uint8Array(gzipSync(Buffer.from(JSON.stringify(sampleHistoryPack(version))))), { status: 200 })) as unknown as typeof fetch;

const pack = sampleHistoryPack();

describe('filtros', () => {
  it('sin filtros devuelve todo', () => {
    expect(filterHistory(pack.entries)).toHaveLength(4);
    expect(filterHistory(pack.entries, { era: 'all', tag: 'all', query: '  ' })).toHaveLength(4);
  });
  it('por época', () => {
    expect(filterHistory(pack.entries, { era: 'america' }).map((e) => e.id)).toEqual(['apariciones-guadalupe-1531', 'misa-del-12-de-diciembre-2']);
    expect(filterHistory(pack.entries, { era: 'padres' })).toHaveLength(1);
  });
  it('por etiqueta', () => {
    expect(filterHistory(pack.entries, { tag: 'concilio' }).map((e) => e.id)).toEqual(['concilio-de-nicea-i']);
    expect(filterHistory(pack.entries, { tag: 'mariano' })).toHaveLength(2);
  });
  it('época y etiqueta se combinan', () => {
    expect(filterHistory(pack.entries, { era: 'america', tag: 'papado' }).map((e) => e.id)).toEqual(['misa-del-12-de-diciembre-2']);
    expect(filterHistory(pack.entries, { era: 'padres', tag: 'papado' })).toEqual([]);
  });
});

describe('búsqueda', () => {
  it('ignora tildes y mayúsculas', () => {
    expect(norm('Época Apostólica')).toBe('epoca apostolica');
    expect(filterHistory(pack.entries, { query: 'EPOCA' })).toEqual([]);
    expect(filterHistory(pack.entries, { query: 'espiritu santo' }).map((e) => e.id)).toEqual(['pentecostes']);
    expect(filterHistory(pack.entries, { query: 'Nicéa' }).map((e) => e.id)).toEqual(['concilio-de-nicea-i']);
    expect(filterHistory(pack.entries, { query: 'nicea' })).toHaveLength(1);
  });
  it('exige todas las palabras', () => {
    expect(filterHistory(pack.entries, { query: 'virgen mexico' }).map((e) => e.id)).toEqual(['apariciones-guadalupe-1531']);
    expect(filterHistory(pack.entries, { query: 'virgen nicea' })).toEqual([]);
  });
  it('busca por año, etiqueta legible y país', () => {
    expect(filterHistory(pack.entries, { query: '1531' }).map((e) => e.id)).toEqual(['apariciones-guadalupe-1531']);
    expect(filterHistory(pack.entries, { query: 'doctrina' })).toEqual([]);
    expect(filterHistory(pack.entries, { query: 'misiones' }).map((e) => e.id)).toEqual(['pentecostes']);
    expect(filterHistory(pack.entries, { query: 'méxico' }).length).toBeGreaterThan(0);
  });
});

describe('épocas y etiquetas', () => {
  it('agrupa por época en el orden de las épocas y cronológicamente', () => {
    const g = groupByEra(pack.entries, pack.eras);
    expect(g.map((x) => x.era.id)).toEqual(['apostolica', 'padres', 'america']);
    expect(g[2]!.entries.map((e) => e.year)).toEqual([1531, 1754]);
  });
  it('omite las épocas sin entradas', () => {
    expect(groupByEra(filterHistory(pack.entries, { era: 'padres' }), pack.eras).map((x) => x.era.id)).toEqual(['padres']);
  });
  it('etiquetas por frecuencia', () => {
    const t = tagsInUse(pack.entries);
    expect(t[0]).toBe('mariano');
    expect(new Set(t).size).toBe(t.length);
  });
});

describe('efemérides', () => {
  it('fecha MM-DD de una ISO', () => {
    expect(monthDayOf('2026-12-12')).toBe('12-12');
    expect(monthDayOf('hoy')).toBeNull();
    expect(monthDayOf(null)).toBeNull();
  });
  it('devuelve las del día, de la más reciente a la más antigua', () => {
    expect(entriesForDate(pack.entries, '12-12').map((e) => e.year)).toEqual([1754, 1531]);
    expect(entriesForIso(pack.entries, '2026-05-20').map((e) => e.id)).toEqual(['concilio-de-nicea-i']);
  });
  it('sin fecha o sin coincidencias, vacío', () => {
    expect(entriesForDate(pack.entries, '01-01')).toEqual([]);
    expect(entriesForDate(pack.entries, null)).toEqual([]);
    expect(entriesForIso(pack.entries, null)).toEqual([]);
  });
  it('formatea día y mes', () => {
    expect(formatMonthDay('12-12')).toBe('12 de diciembre');
    expect(formatMonthDay('02-24')).toBe('24 de febrero');
    expect(formatMonthDay('xx')).toBe('xx');
  });
});

describe('enlaces internos', () => {
  const names = {
    saints: new Map([['juan-diego', { name: 'San Juan Diego' }]]),
    shrines: new Map([['basilica-de-guadalupe', { name: 'Basílica de Guadalupe' }]]),
    councils: new Map([['concilio-de-trento', { name: 'Concilio de Trento' }]]),
    history: new Map([['concilio-de-nicea-i', { title: 'Primer Concilio de Nicea' }]]),
  };
  const links = pack.entries[0]!.links;
  it('santos, santuarios, concilios, historia y Biblia', () => {
    expect(resolveLink(links[0]!, names, undefined, '/historia/')).toMatchObject({ label: 'San Juan Diego', href: '/santo/?id=juan-diego&from=%2Fhistoria%2F' });
    expect(resolveLink(links[1]!, names, { fathers: false, shrines: true })).toMatchObject({ label: 'Basílica de Guadalupe', href: '/santuarios/?id=basilica-de-guadalupe&from=%2Fhistoria%2F' });
    expect(resolveLink(links[3]!, names)).toMatchObject({ label: 'Concilio de Trento', href: '/documentos/' });
    expect(resolveLink(links[5]!, names, undefined, null)).toMatchObject({ label: 'Primer Concilio de Nicea', href: '/historia/?id=concilio-de-nicea-i' });
    expect(resolveLink(links[4]!, names).href).toMatch(/^\/leer\/\?.*b=John/i);
  });
  it('un padre sin ruta se queda como texto', () => {
    expect(resolveLink(links[2]!, names, { fathers: false, shrines: true })).toEqual({ kind: 'father', label: 'Agustin de hipona', href: null });
    expect(resolveLink(links[2]!, names, { fathers: true, shrines: true }).href).toBe('/padres/?id=agustin-de-hipona');
  });
  it('agrupa por tipo en orden estable', () => {
    expect(groupLinks(links).map((g) => g.kind)).toEqual(['bible', 'council', 'saint', 'father', 'shrine', 'history']);
  });
  it('rutas de vuelta seguras', () => {
    expect(historyHref('a b', '/')).toBe('/historia/?id=a%20b&from=%2F');
    expect(safeBack('/santo/')).toBe('/santo/');
    expect(safeBack('//evil.com')).toBe('/historia/');
    expect(safeBack('https://evil.com')).toBe('/historia/');
    expect(safeBack(null)).toBe('/historia/');
  });
});

describe('paquete history.es', () => {
  it('assertPack lo valida', () => {
    expect(() => assertPack(sampleHistoryPack())).not.toThrow();
  });
  it('se instala, se carga y se quita', async () => {
    expect(await loadHistory(db)).toBeNull();
    expect(await ensureBundledHistory(db, fetcherFor('1'))).toBe(true);
    expect((await loadHistory(db))?.entries).toHaveLength(4);
    expect((await db.installedPacks.get('history.es'))?.kind).toBe('history');
    await removePack(db, 'history.es');
    expect(await loadHistory(db)).toBeNull();
  });
  it('solo reinstala si la versión incluida es más nueva', async () => {
    expect(await ensureBundledHistory(db, fetcherFor('2026.11.25'))).toBe(true);
    expect(await ensureBundledHistory(db, fetcherFor('2026.11.25'))).toBe(false);
    expect(await ensureBundledHistory(db, fetcherFor('2026.11.9'))).toBe(false);
    expect(await ensureBundledHistory(db, fetcherFor('2026.12.1'))).toBe(true);
  });
  it('sin red o 404 no rompe', async () => {
    expect(await ensureBundledHistory(db, vi.fn(async () => { throw new Error('off'); }) as unknown as typeof fetch)).toBe(false);
    expect(await ensureBundledHistory(db, vi.fn(async () => new Response('', { status: 404 })) as unknown as typeof fetch)).toBe(false);
  });
});
