import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { assertPack, type Shrine } from '@bc/shared';
import {
  buildShrinesPack,
  cleanCommonsArtist,
  cleanHtmlText,
  isAllowedFreeLicense,
  loadShrinesSources,
  parseWktPoint,
  runShrines,
  SHRINES_PACK_ID,
  validateShrines,
  type ShrineCurated,
  type WikidataRawFile,
} from '../src/shrines';

const VALID_DESC =
  'Santuario mariano histórico de peregrinación católica edificado junto al cerro del Tepeyac en la Ciudad de México.';

const makeShrine = (id: string, extra: Partial<Shrine> = {}): Shrine => {
  const wikidata = extra.wikidata ?? 'Q190098';
  return {
    id,
    name: `Santuario ${id}`,
    types: ['basilica-menor', 'santuario'],
    dedication: 'Nuestra Señora de Guadalupe',
    dedicationGroup: 'mariana',
    country: 'mx',
    region: 'Ciudad de México',
    city: 'Ciudad de México',
    lat: 19.48472,
    lon: -99.11778,
    description: VALID_DESC,
    feast: { label: 'Nuestra Señora de Guadalupe', date: '12-12' },
    wikidata,
    wikipedia: 'https://es.wikipedia.org/wiki/Bas%C3%ADlica_de_Santa_Mar%C3%ADa_de_Guadalupe',
    sources: [
      { label: `Wikidata (${wikidata}, CC0)`, url: `https://www.wikidata.org/wiki/${wikidata}` },
      { label: 'Wikipedia en español', url: 'https://es.wikipedia.org/wiki/Bas%C3%ADlica_de_Santa_Mar%C3%ADa_de_Guadalupe' },
    ],
    ...extra,
  };
};

const validateOne = (...shrines: Shrine[]) => validateShrines(shrines, { minTotal: 0, minMexico: 0, rawByQid: {} });

describe('utilidades de Wikidata y Commons', () => {
  it('parsea coordenadas WKT Point(lon lat) con redondeo a 5 decimales', () => {
    expect(parseWktPoint('Point(-99.1177777 19.4847222)')).toEqual({ lat: 19.48472, lon: -99.11778 });
    expect(parseWktPoint('invalid')).toBeNull();
  });

  it('limpia HTML y entidades de Artist', () => {
    expect(cleanHtmlText('<a href="//commons.wikimedia.org/wiki/User:Juan">Juan P&eacute;rez</a> &amp; Mar&#237;a')).toBe(
      'Juan Pérez & María',
    );
    expect(cleanHtmlText('<span>Ana &amp; Jos&#x00E9;</span>')).toBe('Ana & José');
  });

  it('normaliza autores ruidosos o desconocidos en Commons', () => {
    expect(cleanCommonsArtist('Unknown author Unknown author')).toBe('Autor desconocido');
    expect(cleanCommonsArtist('unknown')).toBe('Autor desconocido');
    expect(
      cleanCommonsArtist(
        'This illustration was made by Peter Potrowl . Please credit this with : © Peter Potrowl in the immediate vicinity of the image.',
      ),
    ).toBe('Peter Potrowl');
    expect(
      cleanCommonsArtist('No machine-readable author provided. Bantosh~commonswiki assumed (based on copyright claims).'),
    ).toBe('Bantosh');
  });

  it('distingue licencias libres permitidas y licencias no libres', () => {
    expect(isAllowedFreeLicense('Public domain')).toBe(true);
    expect(isAllowedFreeLicense('PD-old-100')).toBe(true);
    expect(isAllowedFreeLicense('CC0')).toBe(true);
    expect(isAllowedFreeLicense('CC BY 4.0')).toBe(true);
    expect(isAllowedFreeLicense('CC BY-SA 3.0')).toBe(true);
    expect(isAllowedFreeLicense('CC-BY-SA-4.0')).toBe(true);
    expect(isAllowedFreeLicense('CC BY-SA 3.0 de')).toBe(true);

    expect(isAllowedFreeLicense('Fair use')).toBe(false);
    expect(isAllowedFreeLicense('CC BY-NC 4.0')).toBe(false);
    expect(isAllowedFreeLicense('CC BY-ND 4.0')).toBe(false);
    expect(isAllowedFreeLicense('CC BY-NC-SA 3.0')).toBe(false);
    expect(isAllowedFreeLicense('All rights reserved')).toBe(false);
    expect(isAllowedFreeLicense('')).toBe(false);
  });
});

describe('validateShrines', () => {
  it('acepta un santuario válido y exige mínimos por defecto', () => {
    const s = makeShrine('guadalupe');
    expect(validateOne(s)).toEqual([]);
    const errsDefault = validateShrines([s], { rawByQid: {} });
    expect(errsDefault.some((e) => e.includes('total insuficiente'))).toBe(true);
    expect(errsDefault.some((e) => e.includes('México insuficiente'))).toBe(true);
  });

  it('detecta QID mal formado o duplicado', () => {
    expect(validateOne(makeShrine('a', { wikidata: 'Q0' }))[0]).toMatch(/wikidata no válido/);
    expect(validateOne(makeShrine('a', { wikidata: '12345' }))[0]).toMatch(/wikidata no válido/);
    const dup = validateOne(makeShrine('a', { wikidata: 'Q100' }), makeShrine('b', { wikidata: 'Q100' }));
    expect(dup.some((e) => e.includes('wikidata duplicado'))).toBe(true);
  });

  it('detecta coordenadas fuera de rango o fuera de México para un santuario mx', () => {
    // Coordenadas de Madrid puestas en un santuario marcado como 'mx'
    const outMx = validateOne(makeShrine('a', { country: 'mx', lat: 40.41678, lon: -3.70379 }));
    expect(outMx[0]).toMatch(/fuera de la caja geográfica de «mx»/);

    // Coordenadas invertidas (lat=-99.11, lon=19.48)
    const swapped = validateOne(makeShrine('a', { country: 'mx', lat: -99.11, lon: 19.48 }));
    expect(swapped[0]).toMatch(/coordenadas fuera de rango/);

    // Canarias es válido dentro de España ('es')
    const tenerife = makeShrine('candelaria', { country: 'es', lat: 28.35111, lon: -16.37028 });
    expect(validateOne(tenerife)).toEqual([]);
  });

  it('valida coincidencia de país con Wikidata y excepciones explícitas (va/it, il/ps)', () => {
    const rawByQid = {
      Q100: { qid: 'Q100', lat: 19.48472, lon: -99.11778, countries: ['es'] },
      Q200: { qid: 'Q200', lat: 41.88583, lon: 12.50556, countries: ['it'] },
      Q300: { qid: 'Q300', lat: 31.77844, lon: 35.22975, countries: ['ps'] },
    };
    const mismatch = validateShrines([makeShrine('a', { country: 'mx', wikidata: 'Q100' })], {
      rawByQid,
      minTotal: 0,
      minMexico: 0,
    });
    expect(mismatch[0]).toMatch(/no coincide con Wikidata/);

    const vaExtraterritorial = makeShrine('letran', { country: 'va', lat: 41.88583, lon: 12.50556, wikidata: 'Q200' });
    const jerusalen = makeShrine('sepulcro', { country: 'il', lat: 31.77844, lon: 35.22975, wikidata: 'Q300' });
    expect(validateShrines([vaExtraterritorial, jerusalen], { rawByQid, minTotal: 0, minMexico: 0 })).toEqual([]);
  });

  it('rechaza licencias no libres o falta de artista en imagen', () => {
    const badLic = validateOne(
      makeShrine('a', {
        image: {
          file: 'Test.jpg',
          page: 'https://commons.wikimedia.org/wiki/File:Test.jpg',
          thumb: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Test.jpg/640px-Test.jpg',
          artist: 'Autor',
          license: 'Fair use',
        },
      }),
    );
    expect(badLic[0]).toMatch(/licencia de imagen no permitida/);

    const noArtist = validateOne(
      makeShrine('a', {
        image: {
          file: 'Test.jpg',
          page: 'https://commons.wikimedia.org/wiki/File:Test.jpg',
          thumb: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Test.jpg/640px-Test.jpg',
          artist: '',
          license: 'CC BY 4.0',
        },
      }),
    );
    expect(noArtist[0]).toMatch(/imagen sin artista/);
  });

  it('rechaza horarios, teléfonos y misas en descripción pero permite hechos históricos y rangos de años', () => {
    const withSchedule = validateOne(
      makeShrine('a', {
        description: 'Basílica mariana muy concurrida en México; horario de atención y celebraciones a las 12:00 todos los domingos.',
      }),
    );
    expect(withSchedule[0]).toMatch(/horario/);

    const withPhone = validateOne(
      makeShrine('a', {
        description: 'Basílica histórica de peregrinación católica en México; para informes marca al teléfono 55 1234 5678 en oficina.',
      }),
    );
    expect(withPhone[0]).toMatch(/palabra prohibida|telefónico/);

    const withMisa = validateOne(
      makeShrine('a', {
        description: 'Templo histórico de peregrinación donde se celebran misas diarias con gran devoción popular de los fieles.',
      }),
    );
    expect(withMisa[0]).toMatch(/misa/);

    const historicalOk = validateOne(
      makeShrine('a', {
        description: 'Templo levantado entre 1531-1540 donde se celebró la primera misa solemne de la comarca tras su fundación.',
      }),
    );
    expect(historicalOk).toEqual([]);
  });

  it('valida feast.date en formato MM-DD', () => {
    expect(validateOne(makeShrine('a', { feast: { label: 'Fiesta', date: '02-30' } }))[0]).toMatch(/feast\.date no válida/);
    expect(validateOne(makeShrine('a', { feast: { label: 'Fiesta', date: '13-01' } }))[0]).toMatch(/feast\.date no válida/);
    expect(validateOne(makeShrine('a', { feast: { label: 'Fiesta', date: '02-29' } }))).toEqual([]);
  });

  it('valida id kebab-case, types no vacío, longitud de descripción e URLs de imagen', () => {
    expect(validateOne(makeShrine('Bas_Guadalupe'))[0]).toMatch(/kebab-case/);
    expect(validateOne(makeShrine('a', { types: [] }))[0]).toMatch(/al menos un tipo/);
    expect(validateOne(makeShrine('a', { description: 'Muy corta.' }))[0]).toMatch(/fuera de rango/);
    expect(
      validateOne(
        makeShrine('a', {
          image: {
            file: 'Test.jpg',
            page: 'https://commons.wikimedia.org/wiki/File:Test.jpg',
            thumb: 'https://example.org/Test.jpg',
            artist: 'Autor',
            license: 'CC0',
          },
        }),
      )[0],
    ).toMatch(/upload\.wikimedia\.org/);
  });
});

describe('buildShrinesPack y runShrines en directorio temporal', () => {
  it('ordena de forma determinista por country, name, id y cumple assertPack', () => {
    const s1 = makeShrine('z-mx', { country: 'mx', name: 'Catedral de Zacatecas', wikidata: 'Q1' });
    const s2 = makeShrine('a-mx', { country: 'mx', name: 'Basílica de Guadalupe', wikidata: 'Q2' });
    const s3 = makeShrine('b-es', { country: 'es', name: 'Catedral de Burgos', lat: 42.34083, lon: -3.70444, wikidata: 'Q3' });
    const s4 = makeShrine('a-mx-dupname', { country: 'mx', name: 'Basílica de Guadalupe', wikidata: 'Q4' });

    const p1 = buildShrinesPack([s1, s2, s3, s4], '2026.12.02');
    const p2 = buildShrinesPack([s4, s3, s1, s2], '2026.12.02');
    expect(p1.shrines.map((s) => s.id)).toEqual(['b-es', 'a-mx', 'a-mx-dupname', 'z-mx']);
    expect(JSON.stringify(p1)).toBe(JSON.stringify(p2));
    assertPack(p1);
  });

  it('ejecuta runShrines sin red usando un directorio temporal', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'shrines-'));
    const srcDir = join(tmp, 'sources');
    mkdirSync(srcDir, { recursive: true });

    const curated: ShrineCurated[] = [
      {
        id: 'basilica-de-guadalupe',
        name: 'Basílica de Santa María de Guadalupe',
        types: ['basilica-menor', 'santuario'],
        dedication: 'Nuestra Señora de Guadalupe',
        dedicationGroup: 'mariana',
        country: 'mx',
        region: 'Ciudad de México',
        city: 'Ciudad de México',
        description: VALID_DESC,
        feast: { label: 'Nuestra Señora de Guadalupe', date: '12-12' },
        wikidata: 'Q190098',
      },
    ];
    const raw: WikidataRawFile = {
      retrievedAt: '2026-12-02T12:00:00.000Z',
      byQid: {
        Q190098: {
          qid: 'Q190098',
          lat: 19.4847222,
          lon: -99.1177777,
          countries: ['mx'],
          wikipedia: 'https://es.wikipedia.org/wiki/Bas%C3%ADlica_de_Santa_Mar%C3%ADa_de_Guadalupe',
        },
      },
    };
    writeFileSync(join(srcDir, 'curated.json'), JSON.stringify(curated));
    writeFileSync(join(srcDir, 'wikidata-raw.json'), JSON.stringify(raw));

    const catalogFile = join(tmp, 'catalog.json');
    writeFileSync(catalogFile, JSON.stringify({ format: 1, name: 'Test', updatedAt: '', packs: [] }));

    const res = await runShrines({
      dir: srcDir,
      packsDir: join(tmp, 'packs'),
      webDir: join(tmp, 'web'),
      catalogFile,
      minTotal: 0,
      minMexico: 0,
    });

    expect(res.pack.id).toBe(SHRINES_PACK_ID);
    expect(res.pack.shrines[0]!.lat).toBe(19.48472);
    expect(res.pack.shrines[0]!.lon).toBe(-99.11778);
    const unpacked = JSON.parse(gunzipSync(readFileSync(res.file)).toString('utf8'));
    assertPack(unpacked);
    expect(readFileSync(res.webCopy).equals(readFileSync(res.file))).toBe(true);
    const catalog = JSON.parse(readFileSync(catalogFile, 'utf8'));
    expect(catalog.packs.find((p: { id: string }) => p.id === SHRINES_PACK_ID).sha256).toBe(res.sha256);
  });
});

describe('datos reales de santuarios (curated.json + wikidata-raw.json)', () => {
  it('validan sin errores y contienen los grandes santuarios esperados', async () => {
    const shrines = loadShrinesSources();
    expect(shrines.length).toBeGreaterThanOrEqual(160);
    expect(shrines.filter((s) => s.country === 'mx').length).toBeGreaterThanOrEqual(70);
    expect(shrines.filter((s) => s.image).length).toBeGreaterThanOrEqual(150);
    expect(shrines.some((s) => s.website?.includes('sslip.io'))).toBe(false);
    expect(shrines.some((s) => /unknown author/i.test(s.image?.artist ?? ''))).toBe(false);
    expect(shrines.every((s) => !s.image || s.image.artist.length <= 120)).toBe(true);
    expect(validateShrines(shrines)).toEqual([]);

    const names = shrines.map((s) => s.name.toLowerCase());
    const expectedPatterns = [
      /guadalupe/,
      /san juan de los lagos/,
      /zapopan/,
      /talpa/,
      /ocotl[aá]n/,
      /juquila/,
      /pilar/,
      /santiago de compostela/,
      /san pedro/,
      /santo sepulcro/,
      /lourdes/,
      /f[aá]tima/,
      /aparecida/,
      /luj[aá]n/,
      /las lajas/,
    ];
    for (const pat of expectedPatterns) {
      expect(names.some((n) => pat.test(n)), `Falta santuario que coincida con ${pat}`).toBe(true);
    }

    // Prueba completa de runShrines sobre los datos reales en directorio temporal
    const tmp = mkdtempSync(join(tmpdir(), 'shrines-real-'));
    const catalogFile = join(tmp, 'catalog.json');
    writeFileSync(catalogFile, JSON.stringify({ format: 1, name: 'Test', updatedAt: '', packs: [] }));
    const r = await runShrines({
      packsDir: join(tmp, 'packs'),
      webDir: join(tmp, 'web'),
      catalogFile,
    });
    expect(r.pack.shrines.length).toBe(shrines.length);
    assertPack(r.pack);
  });
});
