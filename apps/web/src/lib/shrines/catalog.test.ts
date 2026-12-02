// @vitest-environment node
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { assertPack, type ShrinesPack } from '@bc/shared';
import { AppDb } from '../db';
import {
  countryName,
  directionsUrl,
  ensureBundledShrines,
  filterShrines,
  formatDistanceKm,
  formatFeastDate,
  haversineKm,
  isShrineFavorite,
  LATAM_COUNTRIES,
  loadShrines,
  loadShrinesEnsured,
  regionScopeOf,
  toggleShrineFavorite,
} from './catalog';

const packPath = join(__dirname, '../../../public/packs/shrines.es.pack');
const rawGz = readFileSync(packPath);
const pack = JSON.parse(gunzipSync(rawGz).toString('utf8')) as ShrinesPack;

let dbIndex = 0;
let db: AppDb;

beforeEach(() => {
  db = new AppDb(`test-shrines-${dbIndex++}`);
});

describe('paquete shrines.es', () => {
  it('carga y valida el paquete real con 250 santuarios', () => {
    expect(() => assertPack(pack)).not.toThrow();
    expect(pack.kind).toBe('shrines');
    expect(pack.id).toBe('shrines.es');
    expect(pack.shrines).toHaveLength(250);
    for (const s of pack.shrines) {
      expect(s.id).toBeTruthy();
      expect(s.name).toBeTruthy();
      expect(s.types.length).toBeGreaterThan(0);
      expect(s.wikidata).toMatch(/^Q\d+$/);
      expect(Number.isFinite(s.lat)).toBe(true);
      expect(Number.isFinite(s.lon)).toBe(true);
      expect(countryName(s.country)).not.toBe(s.country.toUpperCase());
    }
  });

  it('se instala en db.prayerPacks con colección Santuarios y respeta versiones', async () => {
    const fetcher = vi.fn(async () => new Response(new Uint8Array(rawGz), { status: 200 })) as unknown as typeof fetch;

    expect(await ensureBundledShrines(db, fetcher)).toBe(true);
    const loaded = await loadShrines(db);
    expect(loaded?.id).toBe('shrines.es');
    expect(loaded?.shrines).toHaveLength(250);

    const installed = await db.installedPacks.get('shrines.es');
    expect(installed?.kind).toBe('shrines');
    expect(installed?.collection).toBe('Santuarios');

    // Ya instalado con la misma versión → no reinstala
    expect(await ensureBundledShrines(db, fetcher)).toBe(false);
  });

  it('loadShrinesEnsured no falla sin red o ante 404', async () => {
    const offlineFetch = vi.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    const notFoundFetch = vi.fn(async () => new Response('', { status: 404 })) as unknown as typeof fetch;

    expect(await loadShrinesEnsured(db, offlineFetch)).toBeNull();
    expect(await ensureBundledShrines(db, notFoundFetch)).toBe(false);
  });
});

describe('filterShrines, distancia, direcciones y favoritos', () => {
  it('busca sin tildes ni mayúsculas en nombre, advocación, ciudad, región, país y reseña', () => {
    const byName = filterShrines(pack.shrines, { query: 'BASILICA DE GUADALUPE' });
    expect(byName.some((s) => s.id === 'basilica-de-guadalupe')).toBe(true);

    const byPlace = filterShrines(pack.shrines, { query: 'tepeyac' });
    expect(byPlace.some((s) => s.id === 'basilica-de-guadalupe')).toBe(true);

    const byCountry = filterShrines(pack.shrines, { query: 'vaticano' });
    expect(byCountry.some((s) => s.country === 'va')).toBe(true);

    const byRegion = filterShrines(pack.shrines, { query: 'corrientes' });
    expect(byRegion.some((s) => s.id === 'basilica-nuestra-senora-itati')).toBe(true);
  });

  it('filtra por ámbito macro, país, tipo y advocación', () => {
    const mx = filterShrines(pack.shrines, { regionScope: 'mx' });
    expect(mx.length).toBeGreaterThan(0);
    expect(mx.every((s) => s.country === 'mx')).toBe(true);

    const latam = filterShrines(pack.shrines, { regionScope: 'latam' });
    expect(latam.length).toBeGreaterThan(0);
    expect(latam.every((s) => LATAM_COUNTRIES.has(s.country))).toBe(true);

    const es = filterShrines(pack.shrines, { regionScope: 'es' });
    expect(es.length).toBeGreaterThan(0);
    expect(es.every((s) => s.country === 'es')).toBe(true);

    const world = filterShrines(pack.shrines, { regionScope: 'world' });
    expect(world.length).toBeGreaterThan(0);
    expect(world.every((s) => s.country !== 'mx' && s.country !== 'es' && !LATAM_COUNTRIES.has(s.country))).toBe(true);

    const va = filterShrines(pack.shrines, { country: 'va' });
    expect(va.length).toBeGreaterThan(0);
    expect(va.every((s) => s.country === 'va')).toBe(true);

    const mayor = filterShrines(pack.shrines, { type: 'basilica-mayor' });
    expect(mayor.length).toBeGreaterThan(0);
    expect(mayor.every((s) => s.types.includes('basilica-mayor'))).toBe(true);

    const marian = filterShrines(pack.shrines, { dedicationGroup: 'mariana' });
    expect(marian.length).toBeGreaterThan(0);
    expect(marian.every((s) => s.dedicationGroup === 'mariana')).toBe(true);
  });

  it('ordena por prioridad regional sin userCoords (mx → latam → es → mundo) y alfabéticamente', () => {
    const ordered = filterShrines(pack.shrines, {});
    const scopeRank = { mx: 0, latam: 1, es: 2, world: 3 };
    for (let i = 1; i < ordered.length; i++) {
      const prev = ordered[i - 1]!;
      const cur = ordered[i]!;
      const rPrev = scopeRank[regionScopeOf(prev.country)];
      const rCur = scopeRank[regionScopeOf(cur.country)];
      expect(rPrev).toBeLessThanOrEqual(rCur);
      if (rPrev === rCur) {
        expect(prev.name.localeCompare(cur.name, 'es')).toBeLessThanOrEqual(0);
      }
    }
  });

  it('calcula haversineKm (Guadalupe a Catedral CDMX ~6 km) y ordena por cercanía con userCoords', () => {
    const guadalupe = pack.shrines.find((s) => s.id === 'basilica-de-guadalupe')!;
    const catedral = pack.shrines.find((s) => s.id === 'catedral-metropolitana-cdmx')!;
    const dist = haversineKm(guadalupe.lat, guadalupe.lon, catedral.lat, catedral.lon);
    expect(dist).toBeGreaterThan(5);
    expect(dist).toBeLessThan(8);
    expect(haversineKm(guadalupe.lat, guadalupe.lon, guadalupe.lat, guadalupe.lon)).toBe(0);

    const nearGuadalupe = filterShrines(pack.shrines, {
      userCoords: { lat: guadalupe.lat, lon: guadalupe.lon },
    });
    expect(nearGuadalupe[0]!.id).toBe('basilica-de-guadalupe');
    for (let i = 1; i < Math.min(20, nearGuadalupe.length); i++) {
      const dPrev = haversineKm(guadalupe.lat, guadalupe.lon, nearGuadalupe[i - 1]!.lat, nearGuadalupe[i - 1]!.lon);
      const dCur = haversineKm(guadalupe.lat, guadalupe.lon, nearGuadalupe[i]!.lat, nearGuadalupe[i]!.lon);
      expect(dPrev).toBeLessThanOrEqual(dCur);
    }
  });

  it('formatea distancias y fechas fijas correctamente', () => {
    expect(formatDistanceKm(0.42)).toBe('420 m');
    expect(formatDistanceKm(5.84)).toBe('5.8 km');
    expect(formatDistanceKm(100)).toBe('100 km');
    expect(formatDistanceKm(245.7)).toBe('246 km');
    expect(formatFeastDate('12-12')).toBe('12 de diciembre');
    expect(formatFeastDate('07-09')).toBe('9 de julio');
  });

  it('genera directionsUrl para navegador y Android nativo (geo:)', () => {
    const shrine = { lat: 19.48444, lon: -99.11722, name: 'Basílica de Santa María de Guadalupe' };
    expect(directionsUrl(shrine, false)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=19.48444,-99.11722',
    );
    expect(directionsUrl(shrine, true)).toBe(
      `geo:19.48444,-99.11722?q=19.48444,-99.11722(${encodeURIComponent(shrine.name)})`,
    );
  });

  it('guarda y quita favoritos en db.luxFavorites con clave shrine:<id>', async () => {
    expect(await isShrineFavorite('basilica-de-guadalupe', db)).toBe(false);
    expect(await toggleShrineFavorite('basilica-de-guadalupe', 'Basílica de Santa María de Guadalupe', db)).toBe(true);
    expect(await isShrineFavorite('basilica-de-guadalupe', db)).toBe(true);
    expect((await db.luxFavorites.get('shrine:basilica-de-guadalupe'))?.title).toBe(
      'Basílica de Santa María de Guadalupe',
    );
    expect(await toggleShrineFavorite('basilica-de-guadalupe', 'Basílica de Santa María de Guadalupe', db)).toBe(false);
    expect(await isShrineFavorite('basilica-de-guadalupe', db)).toBe(false);
  });
});
