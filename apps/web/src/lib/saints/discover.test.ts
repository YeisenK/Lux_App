// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import type { Saint, SaintProfile } from '@bc/shared';
import { DISCOVERY_KEY, clearAnswers, eligibleSaints, hasAnswers, loadAnswers, recommend, saveAnswers, sanitizeAnswers } from './discover';

function mk(id: string, over: Partial<Saint> = {}, profile?: Partial<SaintProfile> | null): Saint {
  const p: SaintProfile | undefined = profile === null ? undefined : { virtues: [], situations: [], interests: [], witness: [], spirituality: [], teaching: 't', evidence: {}, ...profile };
  return { id, name: `San ${id}`, status: 'saint', celebrations: [], categories: ['lay'], century: 16, summary: 's', biography: 'b', sources: [], ...(p ? { profile: p } : {}), ...over };
}
const ev = (...tags: string[]) => Object.fromEntries(tags.map((t) => [t, `Hecho de ${t}`]));

/** 12 santos con tres épocas y estados; cuatro tienen paciencia con evidencia */
function pool(): Saint[] {
  const out: Saint[] = [];
  for (let i = 0; i < 12; i++) {
    const withPat = i < 6;
    out.push(mk(`s${i}`, { century: [3, 12, 17, 20][i % 4]!, categories: [(['priest', 'religious', 'lay', 'married'] as const)[i % 4]!] }, {
      virtues: withPat ? ['paciencia', 'fe'] : ['fe'],
      situations: i === 1 ? ['dificultades'] : [],
      evidence: ev('virtues:fe', ...(withPat ? ['virtues:paciencia'] : []), ...(i === 1 ? ['situations:dificultades'] : [])),
    }));
  }
  return out;
}

describe('eligibleSaints', () => {
  it('solo personas con perfil y sin aliasOf', () => {
    const list = [mk('a'), mk('b', {}, null), mk('c', { status: 'marian' }), mk('d', { status: 'mystery' }), mk('e', { aliasOf: 'a' }), mk('f', { status: 'blessed' }), mk('g', { status: 'venerable' })];
    expect(eligibleSaints(list).map((s) => s.id)).toEqual(['a', 'f']);
  });
});

describe('recommend', () => {
  it('sin respuestas: selección variada declarada como tal, sin razones', () => {
    const r = recommend(pool(), {}, { seed: 'x' });
    expect(r.matched).toBe(false);
    expect(r.items.length).toBeGreaterThanOrEqual(3);
    expect(r.items.every((i) => i.reasons.length === 0)).toBe(true);
    expect(new Set(r.items.map((i) => i.saint.century)).size).toBeGreaterThan(1);
  });
  it('con una sola coincidencia, esa va primero con su razón y el resto completa', () => {
    const r = recommend(pool(), { situations: ['dificultades'] }, { seed: 'x' });
    expect(r.matched).toBe(false);
    expect(r.items[0]!.saint.id).toBe('s1');
    expect(r.items[0]!.reasons[0]!.evidence).toBe('Hecho de situations:dificultades');
    expect(r.items.length).toBe(4);
    expect(new Set(r.items.map((i) => i.saint.id)).size).toBe(4);
  });
  it('es determinista y la semilla solo desempata', () => {
    const a = recommend(pool(), { strengthen: ['paciencia'] }, { seed: '1' });
    expect(recommend(pool(), { strengthen: ['paciencia'] }, { seed: '1' })).toEqual(a);
    expect(a.matched).toBe(true);
    expect(a.items.every((i) => i.saint.profile!.virtues.includes('paciencia'))).toBe(true);
  });
  it('cantidad entre 3 y 5', () => {
    expect(recommend(pool(), { values: ['fe'] }, { count: 1 }).items).toHaveLength(3);
    expect(recommend(pool(), { values: ['fe'] }, { count: 99 }).items).toHaveLength(5);
  });
  it('una etiqueta sin evidencia no puntúa ni da razón', () => {
    const list = [mk('a', {}, { virtues: ['paciencia'] }), mk('b', {}, { virtues: ['paciencia'] }), mk('c', {}, { virtues: ['paciencia'] }), mk('d', {}, { virtues: ['paciencia'] })];
    const r = recommend(list, { strengthen: ['paciencia'] });
    expect(r.matched).toBe(false);
    expect(r.items.every((i) => i.reasons.length === 0)).toBe(true);
  });
  it('a fortalecer y la situación pesan más que lo valorado', () => {
    const list = [
      mk('valora', {}, { virtues: ['fe'], evidence: ev('virtues:fe') }),
      mk('fortalece', {}, { virtues: ['paciencia'], evidence: ev('virtues:paciencia') }),
      mk('tercero', {}, { virtues: ['fe'], evidence: ev('virtues:fe') }),
      mk('r1', {}, { virtues: ['humildad'], evidence: ev('virtues:humildad') }),
      mk('r2', {}, { virtues: ['humildad'], evidence: ev('virtues:humildad') }),
    ];
    const r = recommend(list, { values: ['fe'], strengthen: ['paciencia', 'humildad'] }, { count: 3 });
    expect(r.matched).toBe(true);
    expect(r.items.slice(0, 3).map((i) => i.saint.id)).toContain('fortalece');
    expect(r.items.map((i) => i.saint.id)).not.toContain('valora');
    const f = r.items.find((i) => i.saint.id === 'fortalece')!;
    expect(f.reasons[0]).toMatchObject({ facet: 'virtues', id: 'paciencia', from: 'strengthen', label: 'Paciencia', evidence: 'Hecho de virtues:paciencia' });
  });
  it('las etiquetas muy comunes pesan menos que las raras', () => {
    const list = [
      ...Array.from({ length: 8 }, (_, i) => mk(`c${i}`, { century: 3 }, { virtues: ['fe'], evidence: ev('virtues:fe') })),
      mk('rara', { century: 3 }, { virtues: ['fe', 'humildad'], evidence: ev('virtues:fe', 'virtues:humildad') }),
      mk('rara2', { century: 3 }, { virtues: ['humildad'], evidence: ev('virtues:humildad') }),
      mk('rara3', { century: 3 }, { virtues: ['humildad'], evidence: ev('virtues:humildad') }),
    ];
    const r = recommend(list, { values: ['fe', 'humildad'] }, { count: 3 });
    expect(r.matched).toBe(true);
    expect(r.items[0]!.saint.id).toBe('rara');
    expect(r.items[0]!.reasons.map((x) => x.id)).toEqual(['humildad', 'fe']);
    expect(r.items.slice(0, 3).map((i) => i.saint.id)).not.toContain('c0');
  });
  it('la época sale de century y la razón no inventa hechos', () => {
    const list = pool();
    const r = recommend(list, { eras: ['primitiva'], strengthen: ['paciencia'] }, { count: 3 });
    const era = r.items.flatMap((i) => i.reasons).find((x) => x.facet === 'era');
    expect(era).toMatchObject({ id: 'primitiva', label: 'Primeros siglos', from: 'eras', evidence: 'Vivió en el siglo III.' });
  });
  it('introduce variedad de época y estado sin perder afinidad', () => {
    const list = [
      ...Array.from({ length: 6 }, (_, i) => mk(`a${i}`, { century: 16, categories: ['lay'] }, { virtues: ['paciencia'], evidence: ev('virtues:paciencia') })),
      mk('b', { century: 3, categories: ['priest'] }, { virtues: ['paciencia'], evidence: ev('virtues:paciencia') }),
      mk('c', { century: 20, categories: ['married'] }, { virtues: ['paciencia'], evidence: ev('virtues:paciencia') }),
    ];
    const r = recommend(list, { strengthen: ['paciencia'] }, { count: 4 });
    const ids = r.items.map((i) => i.saint.id);
    expect(ids).toContain('b');
    expect(ids).toContain('c');
  });
  it('excluye lo ya visto', () => {
    const first = recommend(pool(), { values: ['fe'] }, { seed: 's' });
    const more = recommend(pool(), { values: ['fe'] }, { seed: 's', exclude: first.items.map((i) => i.saint.id) });
    const seen = new Set(first.items.map((i) => i.saint.id));
    expect(more.items.every((i) => !seen.has(i.saint.id))).toBe(true);
  });
  it('no expone puntuaciones', () => {
    const r = recommend(pool(), { values: ['fe'] });
    expect(JSON.stringify(r)).not.toMatch(/"(score|weight|w|percent)"/);
  });
});

describe('persistencia', () => {
  beforeEach(() => localStorage.clear());
  it('guarda, carga y borra', () => {
    expect(loadAnswers()).toEqual({});
    saveAnswers({ values: ['fe'], eras: ['moderna'] });
    expect(loadAnswers()).toEqual({ values: ['fe'], eras: ['moderna'] });
    clearAnswers();
    expect(localStorage.getItem(DISCOVERY_KEY)).toBeNull();
  });
  it('valida contra los vocabularios', () => {
    localStorage.setItem(DISCOVERY_KEY, JSON.stringify({ values: ['fe', 'inventada', 'fe', 3], eras: 'moderna', witness: ['martir'], extra: 1 }));
    expect(loadAnswers()).toEqual({ values: ['fe'], witness: ['martir'] });
    localStorage.setItem(DISCOVERY_KEY, '{roto');
    expect(loadAnswers()).toEqual({});
    expect(sanitizeAnswers(null)).toEqual({});
    expect(hasAnswers({})).toBe(false);
    expect(hasAnswers({ interests: ['arte'] })).toBe(true);
  });
});
