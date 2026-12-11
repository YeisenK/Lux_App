/**
 * Explorar el catálogo de santos (puro): filtros, colecciones temáticas, «Conoce un santo» y búsqueda por nombre de bautismo.
 * Las advocaciones marianas y los misterios siguen en el catálogo con su propio tipo (`saintKind`), pero no cuentan como personas.
 */
import { SAINT_ERAS, SAINT_INTERESTS, SAINT_SITUATIONS, SAINT_VIRTUES, SAINT_WITNESS, saintEra } from '@bc/shared';
import type { Saint, SaintEraId, SaintInterestId, SaintSituationId, SaintVirtueId, SaintWitnessId } from '@bc/shared';
import { normalize, tokenize } from '../search/text';

// ── Tipo de ficha ──────────────────────────────────────────────────────────

export type SaintKind = 'person' | 'marian' | 'mystery';

/** Persona (santo, beato, venerable, siervo de Dios), advocación mariana o misterio/fiesta del Señor. */
export function saintKind(s: Saint): SaintKind {
  return s.status === 'marian' ? 'marian' : s.status === 'mystery' ? 'mystery' : 'person';
}
export const isPerson = (s: Saint): boolean => saintKind(s) === 'person';
export const KIND_LABEL: Record<SaintKind, string> = { person: 'Santos', marian: 'Advocaciones marianas', mystery: 'Misterios y fiestas del Señor' };

// ── Vocación ───────────────────────────────────────────────────────────────

export const VOCATIONS = {
  laico: 'Laicos', matrimonio: 'Matrimonio', sacerdote: 'Sacerdotes', obispo: 'Obispos', papa: 'Papas', religioso: 'Vida religiosa',
} as const;
export type VocationId = keyof typeof VOCATIONS;

export function vocationsOf(s: Saint): VocationId[] {
  const c = s.categories;
  const out: VocationId[] = [];
  if (c.includes('lay')) out.push('laico');
  if (c.includes('married')) out.push('matrimonio');
  if (c.includes('priest')) out.push('sacerdote');
  if (c.includes('bishop')) out.push('obispo');
  if (c.includes('pope')) out.push('papa');
  if (c.includes('religious')) out.push('religioso');
  return out;
}

/** Categorías de santidad (witness). Con `profile` manda el perfil; sin él solo se deduce lo inequívoco de `categories`. */
export function witnessOf(s: Saint): SaintWitnessId[] {
  if (s.profile) return s.profile.witness;
  const c = s.categories;
  const out: SaintWitnessId[] = [];
  if (c.includes('martyr')) out.push('martir');
  if (c.includes('doctor')) out.push('doctor');
  if (c.includes('founder')) out.push('fundador');
  if (c.includes('missionary')) out.push('misionero');
  return out;
}

// ── Filtros ────────────────────────────────────────────────────────────────

export interface SaintFilters {
  /** Texto libre, sin tildes */
  q?: string;
  /** Mes de cualquier celebración, 1-12 */
  month?: number;
  /** Fecha "MM-DD" de cualquier celebración */
  date?: string;
  virtue?: SaintVirtueId;
  era?: SaintEraId;
  vocation?: VocationId;
  witness?: SaintWitnessId;
  situation?: SaintSituationId;
  interest?: SaintInterestId;
  /** Texto contenido en algún patronazgo */
  patronage?: string;
  /** Sin indicar: todos los tipos */
  kind?: SaintKind;
}

const TITLES = new Set(['san', 'santo', 'santa', 'beato', 'beata', 'b']);
const FILLER = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'a', 'en', 'patrono', 'patrona', 'patronos', 'patronas', 'patronazgo', 'protector', 'protectora']);

/** Palabras de la consulta: sin relleno («patrono de los farmacéuticos» → farmaceuticos), salvo que no quede nada. */
function queryTokens(q: string): string[] {
  const all = tokenize(normalize(q));
  const core = all.filter((t) => !FILLER.has(t));
  return core.length ? core : all;
}

const wordsOf = (...texts: (string | undefined)[]): string[] => texts.flatMap((t) => (t ? tokenize(normalize(t)) : []));

/** ¿Alguna palabra es el token (los tratamientos «san/santa» exigen palabra entera) o empieza por él? */
function hits(words: string[], t: string): 0 | 1 | 2 {
  const exact = TITLES.has(t);
  let best: 0 | 1 | 2 = 0;
  for (const w of words) {
    if (w === t) return 2;
    if (!exact && w.startsWith(t)) best = 1;
  }
  return best;
}

/** Nombre sin el tratamiento («San José» → «jose») */
function bareName(name: string): string[] {
  const w = tokenize(normalize(name));
  return TITLES.has(w[0] ?? '') ? w.slice(1) : w;
}

/**
 * Puntuación de texto de una ficha (0 = no coincide). Todas las palabras deben aparecer.
 * Prioriza el nombre; la coincidencia más directa («san josé» → «San José») va antes que «San José de Calasanz».
 */
export function saintTextScore(s: Saint, q: string): number {
  const tokens = queryTokens(q);
  if (!tokens.length) return 0;
  const name = wordsOf(s.name);
  const full = wordsOf(s.fullName);
  const patr = wordsOf(...(s.patronages ?? []));
  const order = wordsOf(s.order);
  const summary = wordsOf(s.summary);
  let total = 0;
  for (const t of tokens) {
    const best = Math.max(
      hits(name, t) * 10, hits(full, t) * 7, hits(patr, t) * 5, hits(order, t) * 3, hits(summary, t) * 1,
    );
    if (!best) return 0;
    total += best;
  }
  // Coincidencia directa con el nombre: igual (sin tratamiento) o comienzo; menos palabras sobrantes, mejor
  const qn = tokens.filter((t) => !TITLES.has(t));
  const bn = bareName(s.name);
  const isName = qn.length > 0 && bn.length > 0;
  if (isName && qn.length === bn.length && qn.every((t, i) => bn[i] === t)) total += 40;
  else if (isName && qn.every((t, i) => bn[i] === t)) total += 20 - Math.min(10, bn.length - qn.length);
  else if (isName && qn.every((t, i) => bn[i]?.startsWith(t))) total += 10;
  return total;
}

function eligibleForExplore(s: Saint): boolean {
  return !s.aliasOf;
}

export function filterSaints(saints: readonly Saint[], f: SaintFilters): Saint[] {
  const q = f.q?.trim() ?? '';
  const pat = f.patronage ? normalize(f.patronage.trim()) : '';
  const rows: { s: Saint; score: number; i: number }[] = [];
  saints.forEach((s, i) => {
    if (!eligibleForExplore(s)) return;
    if (f.kind && saintKind(s) !== f.kind) return;
    if (f.date && !s.celebrations.some((c) => c.date === f.date)) return;
    if (!f.date && f.month && !s.celebrations.some((c) => Number(c.date.slice(0, 2)) === f.month)) return;
    if (f.virtue && !s.profile?.virtues.includes(f.virtue)) return;
    if (f.era && saintEra(s.century) !== f.era) return;
    if (f.vocation && !vocationsOf(s).includes(f.vocation)) return;
    if (f.witness && !witnessOf(s).includes(f.witness)) return;
    if (f.situation && !s.profile?.situations.includes(f.situation)) return;
    if (f.interest && !s.profile?.interests.includes(f.interest)) return;
    if (pat && !(s.patronages ?? []).some((p) => normalize(p).includes(pat))) return;
    let score = 0;
    if (q) {
      score = saintTextScore(s, q);
      if (!score) return;
    }
    rows.push({ s, score, i });
  });
  if (q) rows.sort((a, b) => b.score - a.score || a.s.name.length - b.s.name.length || a.i - b.i);
  return rows.map((r) => r.s);
}

/** Patronazgos distintos del catálogo (texto sin la fecha entre paréntesis), para ofrecerlos como filtro. */
export function patronageOptions(saints: readonly Saint[]): string[] {
  const set = new Map<string, string>();
  for (const s of saints) {
    if (!eligibleForExplore(s) || !isPerson(s)) continue;
    for (const p of s.patronages ?? []) {
      const clean = p.replace(/\s*\([^)]*\)\s*$/, '').trim();
      if (clean && !set.has(normalize(clean))) set.set(normalize(clean), clean);
    }
  }
  return [...set.values()].sort((a, b) => a.localeCompare(b, 'es'));
}

// ── Filtros en la URL ──────────────────────────────────────────────────────

const PARAM = {
  q: 'q', month: 'mes', date: 'fecha', virtue: 'virtud', era: 'epoca', vocation: 'vocacion', witness: 'santidad',
  situation: 'situacion', interest: 'interes', patronage: 'patronazgo', kind: 'tipo',
} as const;

const MD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function filtersToParams(f: SaintFilters): URLSearchParams {
  const p = new URLSearchParams();
  const set = (k: keyof typeof PARAM, v: string | number | undefined) => {
    if (v !== undefined && v !== '') p.set(PARAM[k], String(v));
  };
  set('q', f.q?.trim());
  set('month', f.month);
  set('date', f.date);
  set('virtue', f.virtue);
  set('era', f.era);
  set('vocation', f.vocation);
  set('witness', f.witness);
  set('situation', f.situation);
  set('interest', f.interest);
  set('patronage', f.patronage?.trim());
  set('kind', f.kind);
  return p;
}

const inVocab = (v: object, x: string | null): x is string => x !== null && Object.hasOwn(v, x);

/** Lee los filtros de una URL descartando valores inválidos. */
export function filtersFromParams(sp: { get(name: string): string | null }): SaintFilters {
  const f: SaintFilters = {};
  const q = sp.get(PARAM.q)?.trim();
  if (q) f.q = q.slice(0, 80);
  const m = Number(sp.get(PARAM.month));
  if (Number.isInteger(m) && m >= 1 && m <= 12) f.month = m;
  const d = sp.get(PARAM.date);
  if (d && MD.test(d)) f.date = d;
  const virtue = sp.get(PARAM.virtue);
  if (inVocab(SAINT_VIRTUES, virtue)) f.virtue = virtue as SaintVirtueId;
  const era = sp.get(PARAM.era);
  if (inVocab(SAINT_ERAS, era)) f.era = era as SaintEraId;
  const voc = sp.get(PARAM.vocation);
  if (inVocab(VOCATIONS, voc)) f.vocation = voc as VocationId;
  const w = sp.get(PARAM.witness);
  if (inVocab(SAINT_WITNESS, w)) f.witness = w as SaintWitnessId;
  const sit = sp.get(PARAM.situation);
  if (inVocab(SAINT_SITUATIONS, sit)) f.situation = sit as SaintSituationId;
  const int = sp.get(PARAM.interest);
  if (inVocab(SAINT_INTERESTS, int)) f.interest = int as SaintInterestId;
  const pat = sp.get(PARAM.patronage)?.trim();
  if (pat) f.patronage = pat.slice(0, 80);
  const kind = sp.get(PARAM.kind);
  if (kind === 'person' || kind === 'marian' || kind === 'mystery') f.kind = kind;
  return f;
}

// ── Colecciones temáticas ──────────────────────────────────────────────────

export interface SaintCollection {
  id: string;
  title: string;
  description: string;
  /** Solo se aplica a personas */
  match: (s: Saint) => boolean;
}

/** Países de América Latina (ISO 3166-1 alfa-2) y México */
const LATAM = new Set(['MX', 'GT', 'SV', 'HN', 'NI', 'CR', 'PA', 'CU', 'DO', 'PR', 'CO', 'VE', 'EC', 'PE', 'BO', 'CL', 'AR', 'UY', 'PY', 'BR', 'HT']);

const tags = (s: Saint) => s.profile;
const has = <T extends string>(list: T[] | undefined, ...ids: T[]) => !!list && ids.some((i) => list.includes(i));

export const COLLECTIONS: SaintCollection[] = [
  { id: 'familia', title: 'Familia', description: 'Matrimonios, madres y padres que vivieron la santidad en casa.',
    match: (s) => s.categories.includes('married') || has(witnessOf(s), 'familia') || has(tags(s)?.interests, 'matrimonio') || has(tags(s)?.situations, 'familia') },
  { id: 'jovenes', title: 'Jóvenes', description: 'Santos que lo fueron siendo jóvenes, o que acompañaron a la juventud.',
    match: (s) => has(witnessOf(s), 'joven') || has(tags(s)?.interests, 'juventud') },
  { id: 'intelectuales', title: 'Intelectuales', description: 'Doctores, padres de la Iglesia y estudiosos que pensaron la fe.',
    match: (s) => s.categories.includes('doctor') || s.categories.includes('church_father') || has(witnessOf(s), 'doctor') || has(tags(s)?.interests, 'ciencia', 'teologia') },
  { id: 'caridad', title: 'Caridad y servicio', description: 'Quienes se entregaron a los pobres, a los enfermos y a los olvidados.',
    match: (s) => has(tags(s)?.virtues, 'caridad', 'misericordia') || has(tags(s)?.interests, 'servicio', 'medicina', 'justicia') },
  { id: 'contemplativa', title: 'Vida contemplativa', description: 'La oración como centro de la vida: místicos y contemplativos.',
    match: (s) => s.categories.includes('mystic') || has(witnessOf(s), 'contemplativo') || has(tags(s)?.spirituality, 'contemplacion') },
  { id: 'misioneros', title: 'Misioneros', description: 'Quienes llevaron el Evangelio a otros pueblos.',
    match: (s) => s.categories.includes('missionary') || has(witnessOf(s), 'misionero') || has(tags(s)?.spirituality, 'evangelizar') },
  { id: 'cotidiana', title: 'Vida cotidiana', description: 'Santidad en lo ordinario: la casa, la calle y el día a día.',
    match: (s) => has(tags(s)?.spirituality, 'cotidiana') },
  { id: 'trabajo', title: 'Trabajo', description: 'Santos de oficios y profesiones, y su manera de santificar el trabajo.',
    match: (s) => has(tags(s)?.interests, 'trabajo') },
  { id: 'primitiva', title: 'Iglesia primitiva', description: 'Los primeros siglos: apóstoles, mártires y padres.',
    match: (s) => saintEra(s.century) === 'primitiva' || s.categories.includes('apostle') },
  { id: 'mexico-latinoamerica', title: 'México y América Latina', description: 'Santos de nuestra tierra o muy unidos a ella.',
    match: (s) => (s.countries ?? []).some((c) => LATAM.has(c.toUpperCase())) },
];

export function collectionSaints(saints: readonly Saint[], id: string): Saint[] {
  const c = COLLECTIONS.find((x) => x.id === id);
  return c ? saints.filter((s) => eligibleForExplore(s) && isPerson(s) && c.match(s)) : [];
}

// ── «Conoce un santo» ──────────────────────────────────────────────────────

/** Una persona al azar (`rnd` en [0,1), inyectable para probar). Evita `exclude` mientras queden otras. */
export function randomSaint(saints: readonly Saint[], exclude: Iterable<string> = [], rnd: () => number = Math.random): Saint | null {
  const people = saints.filter((s) => eligibleForExplore(s) && isPerson(s));
  const ex = new Set(exclude);
  const pool = people.filter((s) => !ex.has(s.id));
  const from = pool.length ? pool : people;
  if (!from.length) return null;
  return from[Math.min(from.length - 1, Math.floor(rnd() * from.length))]!;
}

// ── Nombre de bautismo ─────────────────────────────────────────────────────

/** Grupos de variantes (sin tildes): cada nombre se expande a su grupo; no es transitivo entre grupos. */
const NAME_GROUPS: string[][] = [
  ['jose', 'josefa', 'josefina', 'pepe', 'pepa', 'chema', 'pepito', 'joseph'],
  ['santiago', 'jaime', 'diego', 'jacobo', 'yago', 'iago', 'tiago', 'diegote'],
  ['francisco', 'francisca', 'paco', 'paca', 'pancho', 'paquita', 'fran', 'frasco'],
  ['teresa', 'teresita', 'tere', 'teresina', 'theresa'],
  ['isabel', 'elisa', 'isabela', 'isabella', 'elisabet', 'elizabeth', 'isabelita', 'maribel'],
  ['juan', 'juana', 'juanito', 'juanita', 'joan', 'jean', 'ioannes', 'johan'],
  ['maria', 'mari', 'marie', 'mary', 'miriam', 'marilu', 'maruja', 'mariquita'],
  ['antonio', 'antonia', 'toño', 'tono', 'toni', 'antoñito'],
  ['pedro', 'petra', 'perico', 'pere', 'pedrito'],
  ['miguel', 'miguela', 'miguelito', 'miquel'],
  ['manuel', 'manuela', 'manolo', 'manolito', 'manoli'],
  ['ana', 'anita', 'anna', 'hana', 'ania'],
  ['catalina', 'cata', 'caterina', 'catherine', 'katia'],
  ['margarita', 'rita', 'marguerite', 'margot', 'maite'],
  ['lucia', 'lucy', 'luci', 'lucila'],
  ['luis', 'luisa', 'luisito', 'ludovico', 'lucho'],
  ['carlos', 'carla', 'carolina', 'carlitos', 'carlota', 'charles'],
  ['pablo', 'paula', 'paulina', 'paulo', 'pavlo'],
  ['andres', 'andrea', 'andresito'],
  ['guillermo', 'guillermina', 'memo', 'william'],
  ['enrique', 'enriqueta', 'quique', 'henrique'],
  ['ignacio', 'ignacia', 'nacho', 'inigo'],
  ['joaquin', 'joaquina', 'quino'],
  ['agustin', 'agustina', 'tino'],
  ['dolores', 'lola', 'lolita', 'loles'],
  ['concepcion', 'concha', 'conchita', 'conxita'],
  ['guadalupe', 'lupe', 'lupita', 'lupe'],
  ['jesus', 'chucho', 'suso', 'jesusa'],
  ['alejandro', 'alejandra', 'alex', 'alexandra'],
  ['rosa', 'rosita', 'rosalia', 'rosario'],
  ['mateo', 'matias', 'matilde'],
  ['sebastian', 'sebas', 'bastian'],
  ['gregorio', 'goyo', 'gregoria'],
  ['ramon', 'raimundo', 'moncho'],
  ['fernando', 'fernanda', 'nando', 'hernando'],
  ['ines', 'agnes', 'inesita'],
  ['barbara', 'barbarita'],
];
const GROUP_OF = new Map<string, string[]>();
for (const g of NAME_GROUPS) for (const n of g) GROUP_OF.set(n, [...(GROUP_OF.get(n) ?? []), ...g]);

/** El nombre y sus variantes (ya normalizados) */
export function nameVariants(name: string): string[] {
  const n = bareName(name).filter((w) => !FILLER.has(w))[0] ?? '';
  return n ? [...new Set([n, ...(GROUP_OF.get(n) ?? [])])] : [];
}

/**
 * Santos cuyo nombre coincide con un nombre de pila, con variantes («Pepe» → José, «Jaime» → Santiago).
 * Orden: coincidencia directa y más sencilla («San José») antes que «San José de Calasanz»; luego variantes; luego nombres secundarios.
 * Un nombre de pila no equivale a un santo de devoción: es solo una forma de explorar.
 */
export function findByBaptismName(saints: readonly Saint[], name: string): Saint[] {
  const variants = nameVariants(name);
  if (!variants.length) return [];
  const direct = variants[0]!;
  const rows: { s: Saint; score: number; i: number }[] = [];
  saints.forEach((s, i) => {
    if (!eligibleForExplore(s) || !isPerson(s)) return;
    const words = bareName(s.name).filter((w) => !FILLER.has(w));
    const nExtra = Math.max(0, words.length - 1);
    let score = 0;
    if (words[0] === direct) score = 100 - nExtra;
    else if (words[0] && variants.includes(words[0])) score = 60 - nExtra;
    else if (words.slice(1).includes(direct)) score = 20 - nExtra;
    if (score > 0) rows.push({ s, score, i });
  });
  rows.sort((a, b) => b.score - a.score || a.i - b.i);
  return rows.map((r) => r.s);
}
