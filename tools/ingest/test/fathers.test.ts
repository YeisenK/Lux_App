import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { assertPack, type Father } from '@bc/shared';
import { WORKS_FATHERS } from '../src/culture/works-fathers';
import {
  buildFathersPack,
  countSentences,
  DOCTORS_COUNT,
  FATHERS_PACK_ID,
  fatherWarnings,
  isValidIsoDate,
  loadFatherRefs,
  loadFathersSources,
  runFathers,
  validateFathers,
  type FatherRefs,
} from '../src/fathers';

const VALID_BIO_6 =
  'Pastor y teólogo cristiano del siglo IV en Oriente, c. 330, defensor infatigable de la fe de Nicea. Recibió formación clásica en letras y Escritura antes de ser llamado al ministerio episcopal. Sirvió a los pobres con hospitales y hospederías junto a las puertas de su ciudad. Escribió tratados decisivos sobre el Espíritu Santo y la vida comunitaria cristiana. Sus homilías unieron la exégesis bíblica con la exigencia concreta de caridad fraterna. Murió en paz tras dejar una huella duradera en toda la Iglesia.';

const makeFather = (id: string, extra: Partial<Father> = {}): Father => ({
  id,
  name: `San ${id}`,
  century: 4,
  groups: ['griego'],
  bio: VALID_BIO_6,
  ideas: [
    'Defensa clara de la consustancialidad trinitaria.',
    'Unión de oración contemplativa y servicio caritativo a los pobres.',
    'Lectura espiritual y eclesial de la Sagrada Escritura.',
  ],
  works: [{ title: 'Tratado sobre la fe', original: 'De fide', date: 'c. 375' }],
  quotes: [
    {
      text: 'El pan que no usas pertenece al hambriento.',
      work: 'Homilías sobre san Lucas',
      ref: 'Homilía 6, 7',
      translation: 'Traducción propia de Lux a partir del texto griego de dominio público',
    },
    {
      text: 'La caridad edifica la comunidad fraterna en la verdad de Cristo.',
      work: 'Reglas mayores',
      ref: 'Cuestión 7, 1',
      translation: 'Traducción propia de Lux a partir del texto griego de dominio público',
    },
  ],
  sources: [{ label: 'Catholic Encyclopedia (1907)', url: 'https://www.newadvent.org/cathen/02330b.htm' }],
  ...extra,
});

const emptyRefs = (over: Partial<FatherRefs> = {}): FatherRefs => ({
  saintIds: new Set(['agustin-de-hipona']),
  docIds: new Set(['doc.confesiones-agustin']),
  ...over,
});

const tempDirs: string[] = [];
const makeTempDir = (prefix: string): string => {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
};

afterEach(() => {
  while (tempDirs.length) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('utilidades de Padres y Doctores', () => {
  it('valida fechas ISO YYYY-MM-DD reales incluidos años bisiestos', () => {
    expect(isValidIsoDate('1298-03-03')).toBe(true);
    expect(isValidIsoDate('2020-02-29')).toBe(true);
    expect(isValidIsoDate('2025-11-01')).toBe(true);

    expect(isValidIsoDate('2022-02-29')).toBe(false);
    expect(isValidIsoDate('2022-02-30')).toBe(false);
    expect(isValidIsoDate('2022-13-01')).toBe(false);
    expect(isValidIsoDate('2022-00-10')).toBe(false);
    expect(isValidIsoDate('21-01-2022')).toBe(false);
  });

  it('cuenta oraciones sin confundir abreviaturas patrísticas ni tildes finales', () => {
    const sample =
      'Nació c. 354 y escribió sobre el canon (n.º 5, cap. 2). Vivió hasta el 430 d. C. en Hipona. ' +
      'Comentó, p. ej., los Salmos y san Juan. Ingresó en la Compañía de Jesús. ' +
      'Murió en paz durante el asedio.';
    expect(countSentences(sample)).toBe(5);
    expect(countSentences(VALID_BIO_6)).toBe(6);
  });
});

describe('validateFathers', () => {
  it('acepta una ficha válida y exige 38 doctores cuando checkDoctorCount está activo', () => {
    const f = makeFather('atanasio-prueba');
    expect(validateFathers([f], emptyRefs(), { checkDoctorCount: false })).toEqual([]);
    const errs = validateFathers([f], emptyRefs());
    expect(errs.some((e) => e.includes(`deben ser exactamente ${DOCTORS_COUNT}`))).toBe(true);
  });

  it('rechaza ids inválidos o duplicados, siglos fuera de rango y grupos incoherentes', () => {
    const errs = validateFathers(
      [
        makeFather('Bad_Id', { century: 21, groups: [] }),
        makeFather('dup', { groups: ['doctor'] }),
        makeFather('dup', {
          groups: ['latino'],
          doctor: {
            order: 1,
            year: 1298,
            pope: 'Bonifacio VIII',
            source: { label: 'Bula' },
          },
        }),
      ],
      emptyRefs(),
      { checkDoctorCount: false },
    );
    expect(errs.some((e) => e.includes('kebab-case'))).toBe(true);
    expect(errs.some((e) => e.includes('siglo no válido'))).toBe(true);
    expect(errs.some((e) => e.includes('sin grupos'))).toBe(true);
    expect(errs.some((e) => e.includes('padre duplicado: dup'))).toBe(true);
    expect(errs.some((e) => e.includes('falta el objeto doctor'))).toBe(true);
    expect(errs.some((e) => e.includes('falta «doctor» en groups'))).toBe(true);
  });

  it('valida metadatos de doctor, longitud de biografía, citas y referencias cruzadas', () => {
    const errs = validateFathers(
      [
        makeFather('f1', {
          groups: ['doctor'],
          doctor: {
            order: 1,
            year: 2022,
            date: '2022-02-30',
            pope: 'Francisco',
            source: { label: 'Decreto', url: 'no-url' },
          },
          bio: 'Una sola frase.',
          ideas: ['Una idea', 'Dos ideas'],
          works: [{ title: 'Obra', docId: 'doc.no-existe' }],
          quotes: [
            { text: 'Solo una cita', work: 'Obra', ref: '', translation: '' },
          ],
          saintId: 'santo-inexistente',
          sources: [],
        }),
        makeFather('f2', {
          groups: ['doctor'],
          doctor: {
            order: 1,
            year: 2025,
            pope: 'León XIV',
            source: { label: 'Quirógrafo' },
          },
        }),
      ],
      emptyRefs(),
      { checkDoctorCount: false },
    );

    expect(errs.some((e) => e.includes('fecha de proclamación no válida'))).toBe(true);
    expect(errs.some((e) => e.includes('URL de doctor.source no válida'))).toBe(true);
    expect(errs.some((e) => e.includes('orden de doctor duplicado 1'))).toBe(true);
    expect(errs.some((e) => e.includes('biografía debe tener 5-8 frases'))).toBe(true);
    expect(errs.some((e) => e.includes('ideas insuficientes'))).toBe(true);
    expect(errs.some((e) => e.includes('docId inexistente'))).toBe(true);
    expect(errs.some((e) => e.includes('quotes debe tener 0-4'))).toBe(false);
    expect(errs.some((e) => e.includes('cita sin referencia exacta'))).toBe(true);
    expect(errs.some((e) => e.includes('cita sin declaración de traducción'))).toBe(true);
    expect(errs.some((e) => e.includes('saintId inexistente'))).toBe(true);
    expect(errs.some((e) => e.includes('sources vacío'))).toBe(true);
  });
});

describe('buildFathersPack y runFathers en directorio temporal', () => {
  it('ordena de forma determinista por (century, id) y cumple assertPack', () => {
    const a = makeFather('ireneo-de-lyon', { century: 2 });
    const b = makeFather('agustin-de-hipona', { century: 5, saintId: 'agustin-de-hipona' });
    const c = makeFather('atanasio-de-alejandria', { century: 4 });
    const d = makeFather('basilio-magno', { century: 4 });

    const p1 = buildFathersPack([b, d, a, c], '2026.12.02');
    const p2 = buildFathersPack([c, a, d, b], '2026.12.02');
    expect(p1.fathers.map((f) => f.id)).toEqual([
      'ireneo-de-lyon',
      'atanasio-de-alejandria',
      'basilio-magno',
      'agustin-de-hipona',
    ]);
    expect(p1.meta.authority).toBe('patristic');
    expect(JSON.stringify(p1)).toBe(JSON.stringify(p2));
    assertPack(p1);
  });

  it('ejecuta runFathers en directorio temporal sin tocar archivos del repositorio', async () => {
    const tmp = makeTempDir('fathers-unit-');
    const srcDir = join(tmp, 'sources');
    mkdirSync(srcDir, { recursive: true });

    const fixtures: Father[] = Array.from({ length: DOCTORS_COUNT }, (_, idx) => {
      const order = idx + 1;
      const id = `doctor-${String(order).padStart(2, '0')}`;
      return makeFather(id, {
        century: (idx % 10) + 1,
        groups: idx < 17 ? ['doctor', 'latino'] : ['doctor'],
        doctor: {
          order,
          year: 1298 + idx,
          pope: 'Papa histórico',
          source: { label: `Documento ${order}` },
        },
        works:
          order === 1
            ? [{ title: 'Confesiones', original: 'Confessiones', docId: 'doc.confesiones-agustin' }]
            : [{ title: `Tratado ${order}` }],
        saintId: order === 1 ? 'agustin-de-hipona' : undefined,
      });
    });

    writeFileSync(join(srcDir, 'doctors.json'), JSON.stringify(fixtures));
    const catalogFile = join(tmp, 'catalog.json');
    const refsCatalogFile = join(tmp, 'refs-catalog.json');
    const emptyCatalog = { format: 1, name: 'Test', updatedAt: '', packs: [] };
    writeFileSync(catalogFile, JSON.stringify(emptyCatalog));
    writeFileSync(
      refsCatalogFile,
      JSON.stringify({
        format: 1,
        name: 'Refs',
        updatedAt: '',
        packs: [
          {
            id: 'doc.confesiones-agustin',
            kind: 'document',
            version: '1.0',
            title: 'Confesiones',
            description: 'Confesiones',
            language: 'es',
            url: 'packs/doc.confesiones-agustin.json.gz',
            bytes: 100,
            sha256: 'abc',
          },
        ],
      }),
    );

    const res = await runFathers({
      dir: srcDir,
      packsDir: join(tmp, 'packs'),
      webDir: join(tmp, 'web'),
      catalogFile,
      refsCatalogFile,
    });

    expect(res.pack.id).toBe(FATHERS_PACK_ID);
    expect(res.pack.fathers.length).toBe(DOCTORS_COUNT);
    const unpacked = JSON.parse(gunzipSync(readFileSync(res.file)).toString('utf8'));
    assertPack(unpacked);
    expect(readFileSync(res.webCopy).equals(readFileSync(res.file))).toBe(true);
    const cat = JSON.parse(readFileSync(catalogFile, 'utf8'));
    const entry = cat.packs.find((p: { id: string }) => p.id === FATHERS_PACK_ID);
    expect(entry.authority).toBe('patristic');
    expect(entry.sha256).toBe(res.sha256);
  });
});

describe('datos reales de Padres y Doctores (doctors.json + fathers-extra.json)', () => {
  it('validan los 38 Doctores y los Padres no Doctores con referencias reales y sin retratos aún', async () => {
    const fathers = loadFathersSources();
    const refs = loadFatherRefs();

    expect(fathers.length).toBeGreaterThanOrEqual(60);
    expect(fathers.length).toBeLessThanOrEqual(68);
    expect(validateFathers(fathers, refs)).toEqual([]);
    expect(fatherWarnings(fathers)).toEqual([]);

    // Exactamente 38 Doctores con orden 1..38
    const doctors = fathers.filter((f) => f.groups.includes('doctor'));
    expect(doctors.length).toBe(DOCTORS_COUNT);
    expect(doctors.map((d) => d.doctor!.order).sort((a, b) => a - b)).toEqual(
      Array.from({ length: DOCTORS_COUNT }, (_, i) => i + 1),
    );

    // Doctores recientes hasta 2025/2026
    const ireneo = fathers.find((f) => f.id === 'ireneo-de-lyon');
    expect(ireneo?.doctor?.year).toBe(2022);
    expect(ireneo?.doctor?.date).toBe('2022-01-21');
    expect(ireneo?.title).toContain('Doctor unitatis');

    const newman = fathers.find((f) => f.id === 'john-henry-newman');
    expect(newman?.doctor?.year).toBe(2025);
    expect(newman?.doctor?.date).toBe('2025-11-01');
    expect(newman?.doctor?.pope).toBe('León XIV');
    expect(newman?.saintId).toBe('john-henry-newman');

    // Cobertura de las 4 tradiciones patrísticas
    for (const g of ['apostolico', 'griego', 'latino', 'sirio'] as const) {
      expect(fathers.some((f) => f.groups.includes(g)), `Falta tradición «${g}»`).toBe(true);
    }

    // Todos los santos no Doctores presentes en saints.es están enlazados
    expect(fathers.find((f) => f.id === 'hipolito-de-roma')?.saintId).toBe('ponciano-e-hipolito');
    expect(fathers.find((f) => f.id === 'benito-de-nursia')?.saintId).toBe('benito-de-nursia');

    // Sin retratos todavía (los gestionará una fase posterior)
    expect(fathers.every((f) => f.portrait === undefined)).toBe(true);

    // Sin formas de «vosotros» en redacción propia (bio e ideas)
    const vosotrosRe = /(?<![\p{L}\p{N}])(?:vosotros|vosotras|vuestro|vuestra|vuestros|vuestras|os)(?![\p{L}\p{N}])/iu;
    for (const f of fathers) {
      expect(vosotrosRe.test(f.bio), `${f.id} bio usa vosotros`).toBe(false);
      for (const idea of f.ideas) {
        expect(vosotrosRe.test(idea), `${f.id} idea usa vosotros`).toBe(false);
      }
    }

    // Ejecución completa de runFathers sobre datos reales en directorio temporal
    const tmp = makeTempDir('fathers-real-');
    const catalogFile = join(tmp, 'catalog.json');
    writeFileSync(catalogFile, JSON.stringify({ format: 1, name: 'Test', updatedAt: '', packs: [] }));

    const result = await runFathers({
      packsDir: join(tmp, 'packs'),
      webDir: join(tmp, 'web'),
      catalogFile,
    });
    expect(result.pack.fathers.length).toBe(fathers.length);
    assertPack(result.pack);
  });

  it('WORKS_FATHERS contiene lecturas patrísticas con traductor PD verificado', () => {
    expect(WORKS_FATHERS.length).toBeGreaterThanOrEqual(1);
    for (const w of WORKS_FATHERS) {
      expect(w.slug).toMatch(/^[a-z0-9-]+$/);
      expect(w.title.trim().length).toBeGreaterThan(0);
      expect(w.language).toBe('es');
      expect(w.mainPage.trim().length).toBeGreaterThan(0);
      expect(w.edition.trim().length).toBeGreaterThan(0);
      expect(w.parts.length).toBeGreaterThanOrEqual(1);
    }
  });
});
