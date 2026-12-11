// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { SAINT_ERAS, SAINT_FACETS, type Saint, type SaintsPack } from '@bc/shared';
import { describe, expect, it } from 'vitest';
import { buildSaintCatalog } from './catalog';
import { recommend, type DiscoveryAnswers } from './discover';
import { COLLECTIONS, filterSaints } from './explore';

// Con el paquete que se publica de verdad: los datos de prueba no detectaron un perfil sin una de sus listas.
const pack = JSON.parse(gunzipSync(readFileSync(path.resolve(__dirname, '../../../public/packs/saints.es.pack'))).toString()) as SaintsPack;
const FACET_OF: Record<Exclude<keyof DiscoveryAnswers, 'eras'>, keyof typeof SAINT_FACETS> = {
  values: 'virtues', strengthen: 'virtues', spirituality: 'spirituality', situations: 'situations', interests: 'interests', witness: 'witness',
};
const options: [keyof DiscoveryAnswers, string][] = [
  ...Object.entries(FACET_OF).flatMap(([k, f]) => Object.keys(SAINT_FACETS[f]).map((id) => [k, id] as [keyof DiscoveryAnswers, string])),
  ...Object.keys(SAINT_ERAS).map((id) => ['eras', id] as [keyof DiscoveryAnswers, string]),
];

describe('santoral publicado', () => {
  it('todos los perfiles traen todas sus listas', () => {
    const facets = Object.keys(SAINT_FACETS) as (keyof typeof SAINT_FACETS)[];
    expect(pack.saints.filter((s) => s.profile && facets.some((f) => !Array.isArray(s.profile![f]))).map((s) => s.id)).toEqual([]);
  });
  it.each([['tal como se publica', (s: Saint) => s], ['con un perfil incompleto ya instalado', (s: Saint) => (s.profile ? { ...s, profile: { ...s.profile, witness: undefined as never } } : s)]])('cada respuesta del recorrido da sugerencias: %s', (_, change) => {
    const { saints } = buildSaintCatalog([{ ...pack, saints: pack.saints.map(change) }]);
    for (const [k, id] of options) expect(recommend(saints, { [k]: [id] } as DiscoveryAnswers).items.length, `${k}:${id}`).toBeGreaterThanOrEqual(3);
    for (const c of COLLECTIONS) expect(() => saints.filter(c.match)).not.toThrow();
    for (const id of Object.keys(SAINT_FACETS.witness)) expect(() => filterSaints(saints, { witness: id as never })).not.toThrow();
  });
  it('todas las respuestas a la vez, hasta agotar el catálogo', () => {
    const { saints } = buildSaintCatalog([pack]);
    const all: Record<string, string[]> = {};
    for (const [k, id] of options) (all[k] ??= []).push(id);
    const seen: string[] = [];
    for (;;) {
      const { items } = recommend(saints, all as DiscoveryAnswers, { exclude: seen });
      if (!items.length) break;
      seen.push(...items.map((i) => i.saint.id));
    }
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.length).toBeGreaterThan(200);
  });
});
