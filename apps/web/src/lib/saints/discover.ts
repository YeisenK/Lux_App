/**
 * Descubrimiento de santos (puro: sin red, sin azar; la «semilla» solo desempata).
 * Puntúa las respuestas de la persona contra `Saint.profile`. Reglas:
 *  - «A fortalecer» y la situación actual pesan más; las etiquetas muy comunes en el catálogo, menos.
 *  - Una etiqueta sin `evidence` no puntúa ni se muestra.
 *  - La época sale de `century`.
 *  - Los resultados varían en época y estado de vida sin sacrificar mucha afinidad.
 *  - Con pocas coincidencias, la selección es variada y se declara (`matched: false`); nunca se inventan razones.
 *  - Nunca se expone una puntuación: solo las razones, ordenadas por peso.
 */
import { SAINT_ERAS, SAINT_FACETS, SAINT_INTERESTS, SAINT_SITUATIONS, SAINT_SPIRITUALITY, SAINT_VIRTUES, SAINT_WITNESS, saintEra } from '@bc/shared';
import type { Saint, SaintEraId, SaintFacet, SaintInterestId, SaintSituationId, SaintSpiritualityId, SaintVirtueId, SaintWitnessId } from '@bc/shared';
import { lsGet, lsSet } from '../storage';

export const DISCOVERY_KEY = 'lux.saints.discovery.v1';

/** Respuestas del cuestionario: todo opcional y serializable. */
export interface DiscoveryAnswers {
  /** Virtudes que la persona valora */
  values?: SaintVirtueId[];
  /** Virtudes que quiere fortalecer */
  strengthen?: SaintVirtueId[];
  spirituality?: SaintSpiritualityId[];
  eras?: SaintEraId[];
  situations?: SaintSituationId[];
  interests?: SaintInterestId[];
  witness?: SaintWitnessId[];
}

/** Respuesta de la que viene una razón */
export type ReasonFrom = 'values' | 'strengthen' | 'spirituality' | 'eras' | 'situations' | 'interests' | 'witness';

export interface Reason {
  facet: SaintFacet | 'era';
  id: string;
  label: string;
  from: ReasonFrom;
  /** Hecho de su vida que respalda la etiqueta (para la época, el siglo) */
  evidence: string;
}

export interface Recommendation {
  saint: Saint;
  /** Ordenadas por peso (la más relevante primero). Vacía en una selección variada sin coincidencias. */
  reasons: Reason[];
}

export interface RecommendResult {
  /** false: no hubo coincidencias suficientes y se ofrece una selección variada */
  matched: boolean;
  items: Recommendation[];
}

// ── Persistencia (localStorage, privada) ───────────────────────────────────

const VOCAB = {
  values: SAINT_VIRTUES, strengthen: SAINT_VIRTUES, spirituality: SAINT_SPIRITUALITY, eras: SAINT_ERAS,
  situations: SAINT_SITUATIONS, interests: SAINT_INTERESTS, witness: SAINT_WITNESS,
} as const;
const ANSWER_KEYS = Object.keys(VOCAB) as (keyof DiscoveryAnswers)[];

/** Valida contra los vocabularios: descarta lo desconocido y los repetidos. */
export function sanitizeAnswers(raw: unknown): DiscoveryAnswers {
  const out: Record<string, string[]> = {};
  if (!raw || typeof raw !== 'object') return {};
  for (const k of ANSWER_KEYS) {
    const v = (raw as Record<string, unknown>)[k];
    if (!Array.isArray(v)) continue;
    const ids = [...new Set(v.filter((x): x is string => typeof x === 'string' && Object.hasOwn(VOCAB[k], x)))];
    if (ids.length) out[k] = ids;
  }
  return out as DiscoveryAnswers;
}

export function hasAnswers(a: DiscoveryAnswers): boolean {
  return ANSWER_KEYS.some((k) => (a[k]?.length ?? 0) > 0);
}

export function loadAnswers(): DiscoveryAnswers {
  return sanitizeAnswers(lsGet<unknown>(DISCOVERY_KEY, null));
}
export function saveAnswers(a: DiscoveryAnswers): void {
  lsSet(DISCOVERY_KEY, sanitizeAnswers(a));
}
export function clearAnswers(): void {
  try {
    localStorage.removeItem(DISCOVERY_KEY);
  } catch {
    /* ignorar */
  }
}

// ── Elegibles ──────────────────────────────────────────────────────────────

/** Solo personas (santo o beato) con perfil y que no sean otra ficha de la misma persona. */
export function eligibleSaints(saints: readonly Saint[]): Saint[] {
  return saints.filter((s) => (s.status === 'saint' || s.status === 'blessed') && !!s.profile && !s.aliasOf);
}

/** Estado de vida (para variar): se deduce de `categories`. */
export type LifeState = 'papa' | 'obispo' | 'sacerdote' | 'matrimonio' | 'religioso' | 'laico' | 'otro';
export function lifeState(s: Saint): LifeState {
  const c = s.categories;
  if (c.includes('pope')) return 'papa';
  if (c.includes('bishop')) return 'obispo';
  if (c.includes('priest')) return 'sacerdote';
  if (c.includes('married')) return 'matrimonio';
  if (c.includes('religious') || c.includes('founder')) return 'religioso';
  if (c.includes('lay')) return 'laico';
  return 'otro';
}

// ── Puntuación ─────────────────────────────────────────────────────────────

const BASE: Record<ReasonFrom, number> = { strengthen: 3, situations: 3, values: 2, spirituality: 1.5, interests: 1.5, witness: 1.5, eras: 1 };
/** Por debajo de esto, una coincidencia (con etiquetas muy comunes y de poco peso) no basta para decir que «encaja» */
const MIN_MATCH = 0.5;

interface Wanted {
  facet: SaintFacet | 'era';
  id: string;
  from: ReasonFrom;
  base: number;
}

function wantedOf(a: DiscoveryAnswers): Wanted[] {
  const map = new Map<string, Wanted>();
  const add = (w: Wanted) => {
    const k = `${w.facet}:${w.id}`;
    const cur = map.get(k);
    if (!cur || w.base > cur.base) map.set(k, w);
  };
  for (const id of a.values ?? []) add({ facet: 'virtues', id, from: 'values', base: BASE.values });
  for (const id of a.strengthen ?? []) add({ facet: 'virtues', id, from: 'strengthen', base: BASE.strengthen });
  for (const id of a.spirituality ?? []) add({ facet: 'spirituality', id, from: 'spirituality', base: BASE.spirituality });
  for (const id of a.situations ?? []) add({ facet: 'situations', id, from: 'situations', base: BASE.situations });
  for (const id of a.interests ?? []) add({ facet: 'interests', id, from: 'interests', base: BASE.interests });
  for (const id of a.witness ?? []) add({ facet: 'witness', id, from: 'witness', base: BASE.witness });
  for (const id of a.eras ?? []) add({ facet: 'era', id, from: 'eras', base: BASE.eras });
  return [...map.values()];
}

const ROMAN: [number, string][] = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
export function roman(n: number): string {
  let out = '';
  for (const [v, r] of ROMAN) while (n >= v) { out += r; n -= v; }
  return out;
}

/** Evidencia utilizable de una etiqueta: solo si el santo la tiene Y hay hecho que la respalde. */
function tagEvidence(s: Saint, facet: SaintFacet, id: string): string | null {
  const p = s.profile;
  if (!p) return null;
  const has = (p[facet] as string[]).includes(id);
  const ev = p.evidence[`${facet}:${id}`];
  return has && typeof ev === 'string' && ev.trim() ? ev.trim() : null;
}

function labelOf(facet: SaintFacet | 'era', id: string): string {
  if (facet === 'era') return SAINT_ERAS[id as SaintEraId].label;
  return (SAINT_FACETS[facet] as Record<string, string>)[id] ?? id;
}

/** Cuántos santos elegibles llevan cada etiqueta (con evidencia): las comunes pesan menos. */
function frequencies(pool: Saint[], wanted: Wanted[]): Map<string, number> {
  const df = new Map<string, number>();
  for (const w of wanted) {
    const k = `${w.facet}:${w.id}`;
    let n = 0;
    for (const s of pool) n += w.facet === 'era' ? (saintEra(s.century) === w.id ? 1 : 0) : tagEvidence(s, w.facet, w.id) ? 1 : 0;
    df.set(k, n);
  }
  return df;
}

/** 1 = rara, ~0,35 = presente en casi todos */
function rarity(df: number, n: number): number {
  if (df <= 0 || n <= 1) return 1;
  const r = Math.log((n + 1) / df) / Math.log(n + 1);
  return Math.min(1, 0.35 + 0.65 * r);
}

interface Scored {
  saint: Saint;
  score: number;
  reasons: (Reason & { w: number })[];
}

function scoreAll(pool: Saint[], wanted: Wanted[]): Scored[] {
  const df = frequencies(pool, wanted);
  return pool.map((saint) => {
    const reasons: (Reason & { w: number })[] = [];
    for (const w of wanted) {
      const k = `${w.facet}:${w.id}`;
      let evidence: string | null;
      if (w.facet === 'era') {
        const c = saint.century;
        evidence = c && saintEra(c) === w.id ? `Vivió en el siglo ${roman(c)}.` : null;
      } else evidence = tagEvidence(saint, w.facet, w.id);
      if (!evidence) continue;
      reasons.push({ facet: w.facet, id: w.id, label: labelOf(w.facet, w.id), from: w.from, evidence, w: w.base * rarity(df.get(k) ?? 0, pool.length) });
    }
    reasons.sort((a, b) => b.w - a.w || a.id.localeCompare(b.id));
    return { saint, score: reasons.reduce((t, r) => t + r.w, 0), reasons };
  });
}

/** Hash estable (FNV-1a) → [0,1): desempata sin azar. */
function unit(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

/** Escoge con variedad: cada repetición de época o de estado de vida resta un 18 % al valor. */
function pickVaried(cands: { saint: Saint; value: number }[], count: number): Saint[] {
  const left = [...cands];
  const out: Saint[] = [];
  const eras = new Map<string, number>();
  const states = new Map<string, number>();
  while (out.length < count && left.length) {
    let bi = 0;
    let bv = -Infinity;
    for (let i = 0; i < left.length; i++) {
      const c = left[i]!;
      const e = saintEra(c.saint.century) ?? '?';
      const v = c.value * 0.82 ** (eras.get(e) ?? 0) * 0.82 ** (states.get(lifeState(c.saint)) ?? 0);
      if (v > bv) { bv = v; bi = i; }
    }
    const [c] = left.splice(bi, 1);
    out.push(c!.saint);
    const e = saintEra(c!.saint.century) ?? '?';
    eras.set(e, (eras.get(e) ?? 0) + 1);
    const st = lifeState(c!.saint);
    states.set(st, (states.get(st) ?? 0) + 1);
  }
  return out;
}

export interface RecommendOptions {
  /** Desempata de forma estable (p. ej. la fecha o un contador de «Ver más») */
  seed?: string;
  /** Ids ya mostrados */
  exclude?: Iterable<string>;
  /** 3 a 5 (por defecto 4) */
  count?: number;
}

export function recommend(saints: readonly Saint[], answers: DiscoveryAnswers, opts: RecommendOptions = {}): RecommendResult {
  const count = Math.max(3, Math.min(5, Math.round(opts.count ?? 4)));
  const seed = opts.seed ?? '';
  const exclude = new Set(opts.exclude ?? []);
  const all = eligibleSaints(saints);
  const wanted = wantedOf(sanitizeAnswers(answers));
  // La rareza se mide sobre todo el catálogo elegible, no solo sobre lo que queda
  const scored = scoreAll(all, wanted).filter((x) => !exclude.has(x.saint.id));
  const tie = (id: string) => unit(`${seed}|${id}`) * 0.01;

  const strong = scored.filter((x) => x.score >= MIN_MATCH);
  if (wanted.length && strong.length >= 3) {
    const byId = new Map(strong.map((x) => [x.saint.id, x]));
    const picks = pickVaried(strong.map((x) => ({ saint: x.saint, value: x.score + tie(x.saint.id) })), count);
    return { matched: true, items: picks.map((s) => ({ saint: s, reasons: strip(byId.get(s.id)!.reasons) })) };
  }
  // Sin respuestas o casi sin coincidencias: selección variada, declarada como tal
  const byId = new Map(scored.map((x) => [x.saint.id, x]));
  // Si uno o dos encajan de verdad, van primero con sus razones; el resto completa la selección
  const first = wanted.length ? [...strong].sort((x, y) => y.score - x.score).map((x) => x.saint) : [];
  const firstIds = new Set(first.map((x) => x.id));
  const rest = scored.filter((x) => !firstIds.has(x.saint.id)).map((x) => ({ saint: x.saint, value: 0.5 + unit(`${seed}|${x.saint.id}`) }));
  const picks = [...first, ...pickVaried(rest, Math.max(0, count - first.length))];
  return { matched: false, items: picks.map((s) => ({ saint: s, reasons: strip(byId.get(s.id)!.reasons) })) };
}

function strip(rs: (Reason & { w: number })[]): Reason[] {
  return rs.map(({ facet, id, label, from, evidence }) => ({ facet, id, label, from, evidence }));
}
