import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { assertPack, HISTORY_ERAS, type HistoryEntry, type HistoryEraInfo } from '@bc/shared';
import {
  HISTORY_PACK_ID,
  HISTORY_TAGS,
  buildHistoryPack,
  countSentences,
  loadHistoryRefs,
  loadHistorySources,
  runHistory,
  validMonthDay,
  validateHistory,
  type HistoryRefs,
  type HistorySources,
} from '../src/history';

const sampleSummary =
  'En el siglo cuarto la Iglesia formula con precisión la confesión trinitaria frente a las disputas doctrinales. Los obispos reunidos confirman la tradición apostólica recibida desde los orígenes.';

const makeEras = (): HistoryEraInfo[] =>
  HISTORY_ERAS.map((id, idx) => ({
    id,
    title: `Época ${id}`,
    from: idx === 5 ? 1493 : 30 + idx * 100,
    to: idx === 5 ? 1825 : idx === 7 ? 2026 : 100 + idx * 200,
    intro: 'Primera frase introductoria de la época histórica. Segunda frase descriptiva para completar el requisito.',
  }));

const makeEntry = (id: string, extra: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id,
  era: 'apostolica',
  year: 50,
  title: `Evento ${id}`,
  summary: sampleSummary,
  tags: ['mision'],
  countries: ['il'],
  links: [],
  sources: [{ label: 'Fuente histórica verificada', url: 'https://www.vatican.va/' }],
  ...extra,
});

const makeRefs = (): HistoryRefs => ({
  councilIds: new Set(['nicea-i']),
  churchDocIds: new Set(['rerum-novarum']),
  saintIds: new Set(['juan-diego']),
  workIds: new Set(['doc.ciudad-de-dios']),
  fatherIds: new Set(['agustin-de-hipona']),
  shrineIds: new Set(['basilica-de-guadalupe']),
});

const errsOf = (entries: HistoryEntry[], checkCounts = false) =>
  validateHistory({ eras: makeEras(), entries }, makeRefs(), { checkCounts });

describe('validateHistory', () => {
  it('acepta entradas válidas con formato completo', () => {
    const e = makeEntry('evento-valido', {
      date: '02-29',
      links: [
        { kind: 'council', ref: 'nicea-i' },
        { kind: 'church-doc', ref: 'rerum-novarum' },
        { kind: 'saint', ref: 'juan-diego' },
        { kind: 'work', ref: 'doc.ciudad-de-dios' },
        { kind: 'bible', ref: 'Hch 2,1-13' },
        { kind: 'father', ref: 'agustin-de-hipona' },
        { kind: 'shrine', ref: 'basilica-de-guadalupe' },
      ],
    });
    expect(errsOf([e])).toEqual([]);
  });

  it('rechaza ids duplicados y no kebab-case', () => {
    expect(errsOf([makeEntry('dup-id'), makeEntry('dup-id')])).toContain('entrada duplicada: dup-id');
    expect(errsOf([makeEntry('Id_Malo')])[0]).toMatch(/kebab-case/);
  });

  it('valida año en rango, incoherencia con época y yearEnd >= year', () => {
    expect(errsOf([makeEntry('muy-temprano', { year: 27 })]).join('|')).toMatch(/fuera de rango/);
    expect(errsOf([makeEntry('futuro', { year: 2027 })]).join('|')).toMatch(/fuera de rango/);
    expect(errsOf([makeEntry('epoca-mal', { era: 'apostolica', year: 1500 })]).join('|')).toMatch(/incoherente con época/);
    expect(errsOf([makeEntry('fin-menor', { year: 60, yearEnd: 55 })]).join('|')).toMatch(/yearEnd no válido/);
  });

  it('valida fechas MM-DD (admite 02-29 y rechaza 02-30)', () => {
    expect(validMonthDay('02-29')).toBe(true);
    expect(validMonthDay('02-30')).toBe(false);
    expect(validMonthDay('13-01')).toBe(false);
    expect(validMonthDay('5-2')).toBe(false);
    expect(errsOf([makeEntry('fecha-mala', { date: '02-30' })]).join('|')).toMatch(/fecha no válida/);
  });

  it('exige etiquetas dentro del vocabulario cerrado HISTORY_TAGS', () => {
    expect(HISTORY_TAGS.length).toBeGreaterThanOrEqual(15);
    expect(errsOf([makeEntry('sin-tags', { tags: [] })]).join('|')).toMatch(/sin etiquetas/);
    expect(errsOf([makeEntry('tag-malo', { tags: ['inventada'] })]).join('|')).toMatch(/fuera de HISTORY_TAGS/);
  });

  it('exige resumen de 120-900 caracteres y 2-5 oraciones terminadas en punto', () => {
    expect(countSentences(sampleSummary)).toBe(2);
    expect(countSentences('Testimonio sobre Jesús. Segunda oración en español de México.')).toBe(2);
    expect(errsOf([makeEntry('corto', { summary: 'Muy corto.' })]).join('|')).toMatch(/se esperan 120-900/);
    expect(
      errsOf([
        makeEntry('una-frase', {
          summary:
            'Esta única oración supera ampliamente los ciento veinte caracteres reglamentarios pero no contiene una segunda oración separada por punto.',
        }),
      ]).join('|'),
    ).toMatch(/2 y 5 oraciones/);
    expect(
      errsOf([
        makeEntry('seis-frases', {
          summary:
            'Primera frase de prueba suficiente. Segunda frase de prueba suficiente. Tercera frase de prueba suficiente. Cuarta frase de prueba suficiente. Quinta frase de prueba suficiente. Sexta frase sobrante.',
        }),
      ]).join('|'),
    ).toMatch(/2 y 5 oraciones/);
  });

  it('exige sources con etiqueta y URL https:// válida', () => {
    expect(errsOf([makeEntry('sin-fuentes', { sources: [] })])).toContain('entrada sin-fuentes: sources vacío');
    expect(errsOf([makeEntry('http-malo', { sources: [{ label: 'X', url: 'http://example.org' }] })]).join('|')).toMatch(
      /URL de fuente no válida/,
    );
  });

  it('comprueba códigos ISO de país en minúsculas', () => {
    expect(errsOf([makeEntry('pais-malo', { countries: ['MX'] })]).join('|')).toMatch(/código de país/);
  });

  it('detecta enlaces rotos a concilio, santo, documento, obra, Biblia e historia', () => {
    const broken = makeEntry('rota', {
      links: [
        { kind: 'council', ref: 'concilio-inexistente' },
        { kind: 'saint', ref: 'santo-inexistente' },
        { kind: 'church-doc', ref: 'doc-inexistente' },
        { kind: 'work', ref: 'doc.inexistente' },
        { kind: 'bible', ref: 'LibroInventado 99,1' },
        { kind: 'history', ref: 'rota' },
        { kind: 'history', ref: 'otra-inexistente' },
        { kind: 'father', ref: 'padre-inexistente' },
        { kind: 'shrine', ref: 'santuario-inexistente' },
      ],
    });
    const e = errsOf([broken]).join('|');
    expect(e).toMatch(/concilio inexistente/);
    expect(e).toMatch(/santo inexistente/);
    expect(e).toMatch(/documento inexistente/);
    expect(e).toMatch(/obra inexistente/);
    expect(e).toMatch(/referencia bíblica no válida/);
    expect(e).toMatch(/apunta a sí mismo/);
    expect(e).toMatch(/entrada histórica inexistente/);
    expect(e).toMatch(/padre inexistente/);
    expect(e).toMatch(/santuario inexistente/);
  });

  it('exige mínimo 200-300 entradas y 15 por época cuando checkCounts está activo', () => {
    const errs = validateHistory({ eras: makeEras(), entries: [makeEntry('unica')] }, makeRefs());
    expect(errs.some((x) => x.includes('200 y 300'))).toBe(true);
    expect(errs.some((x) => x.includes('menos de 15') || x.includes('al menos 15'))).toBe(true);
  });
});

describe('buildHistoryPack y runHistory', () => {
  it('ordena épocas según HISTORY_ERAS y entradas por (year, date ?? 99-99, id)', () => {
    const reversedEras = [...makeEras()].reverse();
    const a = makeEntry('zeta', { year: 50, date: '05-01' });
    const b = makeEntry('alfa', { year: 50 });
    const c = makeEntry('beta', { year: 40, date: '12-01' });
    const d = makeEntry('gamma', { year: 50, date: '05-01' });
    const p1 = buildHistoryPack({ eras: reversedEras, entries: [a, b, c, d] }, '2026.12.02');
    const p2 = buildHistoryPack({ eras: makeEras(), entries: [d, c, b, a] }, '2026.12.02');
    expect(p1.eras.map((e) => e.id)).toEqual(HISTORY_ERAS);
    expect(p1.entries.map((e) => e.id)).toEqual(['beta', 'gamma', 'zeta', 'alfa']);
    expect(JSON.stringify(p1)).toBe(JSON.stringify(p2));
    expect(p1.meta.authority).toBe('reference');
    expect(p1.meta.source.license).toMatch(/CC BY-SA 4\.0/);
  });

  it('genera el paquete en un directorio temporal, copia .pack, actualiza catálogo y cumple assertPack', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'history-'));
    const packsDir = join(tmp, 'packs');
    const webDir = join(tmp, 'web');
    const catalogFile = join(tmp, 'catalog.json');
    writeFileSync(catalogFile, JSON.stringify({ format: 1, name: 'Test', updatedAt: '', packs: [] }));

    const res = await runHistory({ packsDir, webDir, catalogFile });
    expect(res.pack.id).toBe(HISTORY_PACK_ID);
    expect(res.pack.entries.length).toBeGreaterThanOrEqual(200);

    const gz = readFileSync(res.file);
    expect(readFileSync(res.webCopy).equals(gz)).toBe(true);

    const parsed = JSON.parse(gunzipSync(gz).toString('utf8'));
    assertPack(parsed);

    const cat = JSON.parse(readFileSync(catalogFile, 'utf8'));
    const entry = cat.packs.find((p: { id: string }) => p.id === HISTORY_PACK_ID);
    expect(entry).toBeDefined();
    expect(entry.sha256).toBe(res.sha256);
    expect(entry.bytes).toBe(res.bytes);
    expect(entry.authority).toBe('reference');
  });

  it('rechaza fuentes inválidas al ejecutar runHistory', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'history-bad-'));
    const dir = join(tmp, 'src');
    mkdirSync(dir);
    writeFileSync(join(dir, 'eras.json'), JSON.stringify(makeEras()));
    writeFileSync(join(dir, 'apostolica.json'), JSON.stringify([makeEntry('invalida', { sources: [] })]));
    await expect(
      runHistory({
        dir,
        packsDir: join(tmp, 'packs'),
        webDir: join(tmp, 'web'),
        catalogFile: join(tmp, 'catalog.json'),
      }),
    ).rejects.toThrow(/no válidas/);
  });
});

describe('datos reales de historia (tools/ingest/sources/history)', () => {
  it('son válidos contra concilios, documentos, santoral, obras y Biblia reales', () => {
    const sources = loadHistorySources();
    const refs = loadHistoryRefs();
    expect(validateHistory(sources, refs)).toEqual([]);
    expect(sources.entries.length).toBeGreaterThanOrEqual(220);
    expect(sources.entries.length).toBeLessThanOrEqual(280);

    for (const era of HISTORY_ERAS) {
      expect(sources.entries.filter((e) => e.era === era).length).toBeGreaterThanOrEqual(15);
    }

    // Presencia de hitos clave y cobertura «Hoy en la historia»
    const ids = new Set(sources.entries.map((e) => e.id));
    expect(ids.has('apariciones-guadalupe-1531')).toBe(true);
    expect(ids.has('guerra-cristera-mexico')).toBe(true);
    expect(ids.has('canonizacion-juan-diego-mexico-2002')).toBe(true);
    expect(ids.has('concilio-de-nicea-i')).toBe(true);
    expect(ids.has('clausura-vaticano-ii-y-reforma-liturgica')).toBe(true);

    // Enlaces cruzados reales con Padres/Doctores y Santuarios
    const allLinks = sources.entries.flatMap((e) => e.links);
    expect(allLinks.some((l) => l.kind === 'father')).toBe(true);
    expect(allLinks.some((l) => l.kind === 'shrine')).toBe(true);

    const dated = sources.entries.filter((e) => Boolean(e.date)).length;
    expect(dated).toBeGreaterThanOrEqual(90);
  });
});
