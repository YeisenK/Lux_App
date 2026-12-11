import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { Saint, SaintDetail, SaintProfile } from '@bc/shared';
import {
  buildSaintsPack, canonicalJson, loadDetails, loadProfiles, loadSaintRefs, loadSaints, runSaints, saintWarnings, validMonthDay, validateDetails,
  validateProfiles, validateSaints, type SaintRefs,
} from '../src/saints';

const bio = Array.from({ length: 90 }, (_, i) => `palabra${i}`).join(' ');
const saint = (id: string, extra: Partial<Saint> = {}): Saint => ({
  id, name: id, status: 'saint', categories: ['martyr'], summary: 's', biography: bio,
  celebrations: [{ date: '01-02', rank: 'memorial', calendar: 'general', title: 'T' }],
  sources: [{ label: 'Fuente', url: 'https://example.org/x' }], ...extra,
});
const refs = (): SaintRefs => ({ prayerIds: new Set(['p1']), novenaIds: new Set(['n1']), docIds: new Set(['doc.x']) });
const errs = (...s: Saint[]) => validateSaints(s, refs());
const tmp = () => mkdtempSync(join(tmpdir(), 'saints-'));

const profile = (over: Partial<SaintProfile> = {}): SaintProfile => ({
  virtues: ['humildad', 'caridad'], situations: [], interests: [], witness: ['martir'], spirituality: [],
  teaching: 'Enseñanza breve para la vida.',
  evidence: { 'virtues:humildad': 'Vivió con humildad.', 'virtues:caridad': 'Atendió a los pobres.', 'witness:martir': 'Murió por la fe.' },
  ...over,
});

const detail = (id: string, over: Partial<SaintDetail> = {}): SaintDetail => ({
  format: 1, id,
  prayers: [{ title: 'Oración', text: 'Texto.', nature: 'traditional', source: { label: 'Misal' } }],
  reflections: [{ title: 'Reflexión', text: 'Texto.' }],
  certainty: { documented: ['Fecha de muerte'] },
  sources: [{ label: 'Fuente', url: 'https://example.org/x' }],
  ...over,
} as SaintDetail);

/** Directorio de contenido temporal con una imagen válida para `id`. */
const contentWithImage = (id: string) => {
  const dir = tmp();
  mkdirSync(join(dir, 'img'));
  writeFileSync(join(dir, 'img', `${id}.webp`), 'x');
  return dir;
};

/** Opciones de runSaints con todos los directorios dentro de un temporal (nunca el content/ real). */
const runOpts = (root: string, extra: Record<string, unknown> = {}) => {
  const catalogFile = join(root, 'catalog.json');
  writeFileSync(catalogFile, JSON.stringify({ format: 1, name: 'x', updatedAt: '', packs: [] }));
  return {
    dir: join(root, 'saints'), packsDir: join(root, 'packs'), webDir: join(root, 'web'), catalogFile,
    profilesDir: join(root, 'profiles'), detailsDir: join(root, 'details'), contentSaintsDir: join(root, 'content-saints'),
    ...extra,
  };
};

describe('validateSaints', () => {
  it('acepta un santo correcto', () => expect(errs(saint('a'))).toEqual([]));
  it('ids únicos y kebab-case', () => {
    expect(errs(saint('a'), saint('a'))).toContain('santo duplicado: a');
    expect(errs(saint('Santa_Ana'))[0]).toMatch(/kebab-case/);
  });
  it('fechas MM-DD válidas', () => {
    expect(validMonthDay('02-29')).toBe(true);
    expect(validMonthDay('02-30')).toBe(false);
    expect(validMonthDay('13-01')).toBe(false);
    expect(validMonthDay('1-5')).toBe(false);
    expect(errs(saint('a', { celebrations: [{ date: '04-31', rank: 'memorial', calendar: 'general', title: 'T' }] }))[0]).toMatch(/fecha no válida/);
  });
  it('exige sources', () => expect(errs(saint('a', { sources: [] }))).toContain('santo a: sources vacío'));
  it('exige biografía y categorías', () => {
    expect(errs(saint('a', { biography: 'corta' }))[0]).toMatch(/demasiado corta/);
    expect(errs(saint('a', { categories: [] }))).toContain('santo a: sin categorías');
  });
  it('comprueba referencias a oraciones, novenas y documentos', () => {
    expect(errs(saint('a', { prayers: ['p1'], novenas: ['n1'], works: [{ title: 'O', docId: 'doc.x' }] }))).toEqual([]);
    const e = errs(saint('a', { prayers: ['zz'], novenas: ['yy'], works: [{ title: 'O', docId: 'doc.no' }] })).join('|');
    expect(e).toMatch(/oración inexistente «zz»/);
    expect(e).toMatch(/novena inexistente «yy»/);
    expect(e).toMatch(/docId inexistente «doc.no»/);
  });
  it('rangos y colores válidos', () => {
    expect(errs(saint('a', { celebrations: [{ date: '01-02', rank: 'x' as never, calendar: 'general', title: 'T' }] }))[0]).toMatch(/rango/);
  });
  it('avisa de biografías fuera de 300-900 palabras', () => expect(saintWarnings([saint('a')])[0]).toMatch(/<300/));

  describe('santos remote', () => {
    it('admite una biografía corta si es igual a summary', () => {
      expect(errs(saint('a', { remote: true, summary: 'Resumen breve.', biography: 'Resumen breve.' }))).toEqual([]);
    });
    it('exige que la biografía corta sea igual a summary', () => {
      expect(errs(saint('a', { remote: true, summary: 'Resumen.', biography: 'Otro texto.' }))).toContain('santo a: con remote, la biografía debe ser igual a summary');
    });
    it('no avisa de longitud de biografía si es remote', () => {
      expect(saintWarnings([saint('a', { remote: true, summary: 'R.', biography: 'R.' })])).toEqual([]);
    });
  });

  describe('alias (aliasOf)', () => {
    it('acepta un alias que apunta a un santo existente no alias', () => {
      expect(errs(saint('san-jose'), saint('jose-obrero', { aliasOf: 'san-jose' }))).toEqual([]);
    });
    it('rechaza un alias de un santo inexistente', () => {
      expect(errs(saint('jose-obrero', { aliasOf: 'no-existe' }))).toContain('santo jose-obrero: aliasOf apunta a un santo inexistente «no-existe»');
    });
    it('rechaza un alias de sí mismo', () => {
      expect(errs(saint('a', { aliasOf: 'a' }))).toContain('santo a: aliasOf apunta a sí mismo');
    });
    it('rechaza un alias de otro alias', () => {
      expect(errs(saint('san-jose'), saint('b', { aliasOf: 'san-jose' }), saint('c', { aliasOf: 'b' }))).toContain('santo c: aliasOf apunta a otro alias «b»');
    });
  });
});

describe('build y publicación', () => {
  it('ordena por id de forma determinista', () => {
    const p = buildSaintsPack([saint('b'), saint('a')], '2026.01.01');
    expect(p.saints.map((s) => s.id)).toEqual(['a', 'b']);
    expect(p.kind).toBe('saints');
    expect(JSON.stringify(buildSaintsPack([saint('a'), saint('b')], '2026.01.01'))).toBe(JSON.stringify(p));
  });
  it('incorpora profile y marca detail solo en los santos con ficha', () => {
    const profiles = new Map([['a', profile()]]);
    const details = new Map([['a', detail('a')]]);
    const p = buildSaintsPack([saint('a'), saint('b')], '2026.01.01', undefined, { profiles, details });
    const [a, b] = p.saints;
    expect(a!.profile).toEqual(profile());
    expect(a!.detail).toBe(true);
    expect(b!.profile).toBeUndefined();
    expect(b!).not.toHaveProperty('detail');
  });
  it('lee, valida y publica en directorios temporales', () => {
    const root = tmp();
    const dir = join(root, 'saints');
    mkdirSync(dir);
    writeFileSync(join(dir, '01.json'), JSON.stringify([saint('a')]));
    writeFileSync(join(dir, '02.json'), JSON.stringify([saint('b', { celebrations: [{ date: '02-02', rank: 'feast', calendar: 'mx', title: 'T' }] })]));
    expect(loadSaints(dir)).toHaveLength(2);
    const opts = runOpts(root, { dir });
    const r = runSaints(opts);
    expect(r.pack.saints).toHaveLength(2);
    const pack = JSON.parse(gunzipSync(readFileSync(r.file)).toString('utf8'));
    expect(pack.kind).toBe('saints');
    expect(readFileSync(r.webCopy).equals(readFileSync(r.file))).toBe(true);
    const cat = JSON.parse(readFileSync(opts.catalogFile, 'utf8'));
    expect(cat.packs.find((p: { id: string }) => p.id === 'saints.es').sha256).toBe(r.sha256);
  });
  it('rechaza fuentes inválidas', () => {
    const root = tmp();
    mkdirSync(join(root, 's'));
    writeFileSync(join(root, 's', '01.json'), JSON.stringify([saint('a', { sources: [] })]));
    expect(() => runSaints(runOpts(root, { dir: join(root, 's') }))).toThrow(/sources vacío/);
  });
});

describe('perfiles (loadProfiles y validateProfiles)', () => {
  it('carpeta ausente = vacío', () => expect(loadProfiles(join(tmp(), 'no-existe')).size).toBe(0));
  it('lee { "<id>": perfil } de cada archivo', () => {
    const dir = tmp();
    writeFileSync(join(dir, 'a.json'), JSON.stringify({ a: profile() }));
    writeFileSync(join(dir, 'b.json'), JSON.stringify({ b: profile() }));
    expect([...loadProfiles(dir).keys()]).toEqual(['a', 'b']);
  });
  it('error si un id de perfil se repite entre archivos', () => {
    const dir = tmp();
    writeFileSync(join(dir, 'a.json'), JSON.stringify({ a: profile() }));
    writeFileSync(join(dir, 'b.json'), JSON.stringify({ a: profile() }));
    expect(() => loadProfiles(dir)).toThrow(/perfil duplicado «a»/);
  });

  const check = (p: SaintProfile, id = 'a') => validateProfiles(new Map([[id, p]]), new Set(['a']));
  it('acepta un perfil correcto', () => expect(check(profile())).toEqual([]));
  it('el santo debe existir', () => expect(check(profile(), 'zz')).toContain('perfil zz: el santo no existe'));
  it('los ids van dentro de cada vocabulario', () => {
    expect(check(profile({ virtues: ['humildad', 'zzz' as never] }))).toContain('perfil a: virtues: id fuera del vocabulario «zzz»');
  });
  it('toda faceta es una lista, aunque esté vacía: la app las recorre sin más', () => {
    const { witness: _, ...rest } = profile();
    expect(check(rest as SaintProfile).join()).toContain('witness debe ser una lista');
  });
  it('los ids no se repiten', () => {
    expect(check(profile({ virtues: ['humildad', 'humildad'] }))).toContain('perfil a: virtues: id repetido «humildad»');
  });
  it('exige al menos 2 virtudes', () => {
    expect(check(profile({ virtues: ['humildad'] }))).toContain('perfil a: se exigen al menos 2 virtudes');
  });
  it('exige una enseñanza no vacía de 280 caracteres como máximo', () => {
    expect(check(profile({ teaching: '  ' }))).toContain('perfil a: sin enseñanza');
    expect(check(profile({ teaching: 'x'.repeat(280) }))).toEqual([]);
    expect(check(profile({ teaching: 'x'.repeat(281) }))[0]).toMatch(/más de 280 caracteres/);
  });
  it('cada etiqueta tiene su evidence no vacía', () => {
    const p = profile();
    delete p.evidence['virtues:caridad'];
    expect(check(p)).toContain('perfil a: etiqueta «virtues:caridad» sin evidence');
  });
  it('la evidence tiene como máximo 220 caracteres', () => {
    expect(check(profile({ evidence: { ...profile().evidence, 'virtues:humildad': 'x'.repeat(221) } }))[0]).toMatch(/más de 220/);
    expect(check(profile({ evidence: { ...profile().evidence, 'virtues:humildad': 'x'.repeat(220) } }))).toEqual([]);
  });
  it('no hay evidence de etiquetas ausentes', () => {
    expect(check(profile({ evidence: { ...profile().evidence, 'interests:ciencia': 'Estudió.' } }))).toContain('perfil a: evidence de una etiqueta ausente «interests:ciencia»');
  });
});

describe('fichas ampliadas (loadDetails y validateDetails)', () => {
  it('carpeta ausente = vacío y clave = nombre de archivo', () => {
    expect(loadDetails(join(tmp(), 'no-existe')).size).toBe(0);
    const dir = tmp();
    writeFileSync(join(dir, 'a.json'), JSON.stringify(detail('a')));
    expect([...loadDetails(dir).keys()]).toEqual(['a']);
  });

  it('acepta una ficha correcta', () => {
    expect(validateDetails(new Map([['a', detail('a')]]), [saint('a')], { contentSaintsDir: tmp() })).toEqual([]);
  });
  it('el nombre de archivo debe ser el id', () => {
    expect(validateDetails(new Map([['b', detail('a')]]), [saint('a')], { contentSaintsDir: tmp() })).toContain('ficha b: el id «a» no coincide con el nombre de archivo');
  });
  it('format debe ser 1', () => {
    expect(validateDetails(new Map([['a', detail('a', { format: 2 as never })]]), [saint('a')], { contentSaintsDir: tmp() })).toContain('ficha a: format debe ser 1');
  });
  it('el santo debe existir', () => {
    expect(validateDetails(new Map([['zz', detail('zz')]]), [saint('a')], { contentSaintsDir: tmp() })).toContain('ficha zz: el santo no existe');
  });
  it('exige al menos una oración y una reflexión', () => {
    const e = validateDetails(new Map([['a', detail('a', { prayers: [], reflections: [] })]]), [saint('a')], { contentSaintsDir: tmp() }).join('|');
    expect(e).toMatch(/sin oraciones/);
    expect(e).toMatch(/sin reflexiones/);
  });
  it('toda oración que no sea lux lleva fuente con etiqueta', () => {
    const sin = [{ title: 'O', text: 'T', nature: 'traditional' as const }];
    expect(validateDetails(new Map([['a', detail('a', { prayers: sin })]]), [saint('a')], { contentSaintsDir: tmp() })[0]).toMatch(/sin fuente con etiqueta/);
    const lux = [{ title: 'O', text: 'T', nature: 'lux' as const }];
    expect(validateDetails(new Map([['a', detail('a', { prayers: lux })]]), [saint('a')], { contentSaintsDir: tmp() })).toEqual([]);
  });
  it('toda cita lleva fuente con etiqueta', () => {
    const q = [{ text: 'Palabras.', source: { label: '' } }];
    expect(validateDetails(new Map([['a', detail('a', { quotes: q })]]), [saint('a')], { contentSaintsDir: tmp() })[0]).toMatch(/cita sin fuente con etiqueta/);
  });
  it('certainty.documented no vacío', () => {
    expect(validateDetails(new Map([['a', detail('a', { certainty: { documented: [] } })]]), [saint('a')], { contentSaintsDir: tmp() })).toContain('ficha a: certainty.documented vacío');
  });
  it('sources no vacío', () => {
    expect(validateDetails(new Map([['a', detail('a', { sources: [] })]]), [saint('a')], { contentSaintsDir: tmp() })).toContain('ficha a: sources vacío');
  });
  it('las URL son http(s)', () => {
    const e = validateDetails(new Map([['a', detail('a', { sources: [{ label: 'x', url: 'ftp://example.org' }] })]]), [saint('a')], { contentSaintsDir: tmp() });
    expect(e[0]).toMatch(/URL no válida/);
  });
  it('la imagen es img/<id>.webp y debe existir en content/saints/', () => {
    const img = { title: 't', artist: 'a', license: 'CC0', sourceUrl: 'https://example.org/i' };
    const dir = contentWithImage('a');
    expect(validateDetails(new Map([['a', detail('a', { image: { file: 'img/a.webp', ...img } })]]), [saint('a')], { contentSaintsDir: dir })).toEqual([]);
    expect(validateDetails(new Map([['a', detail('a', { image: { file: 'otra.webp', ...img } })]]), [saint('a')], { contentSaintsDir: dir })[0]).toMatch(/image.file debe ser «img\/a.webp»/);
    expect(validateDetails(new Map([['a', detail('a', { image: { file: 'img/b.webp', ...img } })]]), [saint('a')], { contentSaintsDir: dir })[0]).toMatch(/image.file debe ser/);
    expect(validateDetails(new Map([['a', detail('a', { image: { file: 'img/a.webp', ...img } })]]), [saint('a')], { contentSaintsDir: tmp() })[0]).toMatch(/imagen inexistente/);
  });

  describe('santos remote', () => {
    const remoteSaint = saint('a', { remote: true, summary: 'Resumen.', biography: 'Resumen.' });
    it('un santo remote exige ficha', () => {
      expect(validateDetails(new Map(), [remoteSaint], { contentSaintsDir: tmp() })).toContain('santo a: remote sin ficha ampliada');
    });
    it('la ficha de un remote trae biografía de 80 palabras o más', () => {
      expect(validateDetails(new Map([['a', detail('a', { biography: bio })]]), [remoteSaint], { contentSaintsDir: tmp() })).toEqual([]);
      expect(validateDetails(new Map([['a', detail('a', { biography: 'corta' })]]), [remoteSaint], { contentSaintsDir: tmp() })[0]).toMatch(/80 palabras o más/);
      expect(validateDetails(new Map([['a', detail('a')]]), [remoteSaint], { contentSaintsDir: tmp() })[0]).toMatch(/80 palabras o más/);
    });
    it('si el santo no es remote, la ficha no trae biography', () => {
      expect(validateDetails(new Map([['a', detail('a', { biography: bio })]]), [saint('a')], { contentSaintsDir: tmp() })).toContain('ficha a: biography solo puede venir si el santo es remote');
    });
  });
});

describe('integridad de contenido publicado', () => {
  it('runSaints publica cada ficha en content/saints/ compacta, con version, y borra las huérfanas sin tocar img/', () => {
    const root = tmp();
    const dir = join(root, 'saints');
    mkdirSync(dir);
    writeFileSync(join(dir, '01.json'), JSON.stringify([saint('a')]));
    const detailsDir = join(root, 'details');
    mkdirSync(detailsDir);
    writeFileSync(join(detailsDir, 'a.json'), JSON.stringify(detail('a')));
    const content = join(root, 'content-saints');
    mkdirSync(join(content, 'img'), { recursive: true });
    writeFileSync(join(content, 'img', 'a.webp'), 'x');
    writeFileSync(join(content, 'huerfana.json'), '{}');
    const r = runSaints(runOpts(root, { dir, detailsDir, contentSaintsDir: content, version: '2026.01.01' }));
    expect(r.details).toEqual([join(content, 'a.json')]);
    expect(r.removed).toEqual([join(content, 'huerfana.json')]);
    expect(existsSync(join(content, 'huerfana.json'))).toBe(false);
    expect(existsSync(join(content, 'img', 'a.webp'))).toBe(true);
    const text = readFileSync(join(content, 'a.json'), 'utf8');
    expect(text).toBe(canonicalJson({ ...detail('a'), version: '2026.01.01' }));
    expect(JSON.parse(text).version).toBe('2026.01.01');
  });
  it('runSaints rechaza un perfil de un santo inexistente y no escribe nada', () => {
    const root = tmp();
    const dir = join(root, 'saints');
    mkdirSync(dir);
    writeFileSync(join(dir, '01.json'), JSON.stringify([saint('a')]));
    const profilesDir = join(root, 'profiles');
    mkdirSync(profilesDir);
    writeFileSync(join(profilesDir, 'p.json'), JSON.stringify({ zz: profile() }));
    const content = join(root, 'content-saints');
    expect(() => runSaints(runOpts(root, { dir, profilesDir, contentSaintsDir: content }))).toThrow(/perfil zz: el santo no existe/);
    expect(existsSync(content)).toBe(false);
  });
  it('runSaints exige ficha para los santos remote', () => {
    const root = tmp();
    const dir = join(root, 'saints');
    mkdirSync(dir);
    writeFileSync(join(dir, '01.json'), JSON.stringify([saint('a', { remote: true, summary: 'R.', biography: 'R.' })]));
    expect(() => runSaints(runOpts(root, { dir }))).toThrow(/remote sin ficha ampliada/);
  });
  it('canonicalJson ordena las claves y no añade espacios', () => {
    expect(canonicalJson({ b: 1, a: { d: [{ z: 1, y: 2 }], c: 'x' } })).toBe('{"a":{"c":"x","d":[{"y":2,"z":1}]},"b":1}');
  });
});

describe('datos reales del santoral', () => {
  it('son válidos contra las oraciones y el catálogo reales', () => {
    const saints = loadSaints();
    expect(saints.length).toBeGreaterThan(0);
    expect(validateSaints(saints, loadSaintRefs())).toEqual([]);
  });
});
