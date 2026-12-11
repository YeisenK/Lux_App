/**
 * Santos en el buscador general (puro). Reutiliza la puntuación de `lib/saints/explore.ts`:
 * nombre > nombre completo > patronazgos > orden > resumen, sin tildes; la coincidencia directa va primero.
 * Las fichas que son otra forma de la misma persona (`aliasOf`) llevan a la ficha principal.
 */
import type { Saint } from '@bc/shared';
import { KIND_LABEL, saintKind, saintTextScore } from '../saints/explore';

export interface SaintHit {
  /** id de la ficha a la que se enlaza */
  id: string;
  name: string;
  /** «Santo · 19 de marzo», «Advocación mariana»… */
  subtitle: string;
  href: string;
}

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const day = (md: string) => {
  const [m, d] = md.split('-').map(Number) as [number, number];
  return `${d} de ${MONTHS[m - 1]}`;
};

/** Enlace a la ficha; `from` vuelve al buscador */
export const saintHref = (id: string) => `/santo/?id=${encodeURIComponent(id)}&from=/buscar/`;

function subtitleOf(s: Saint): string {
  const kind = saintKind(s);
  const label = kind === 'person' ? (s.status === 'blessed' ? 'Beato' : s.status === 'saint' ? 'Santo' : 'Persona') : KIND_LABEL[kind].replace(/^Advocaciones/, 'Advocación').replace(/^Misterios y fiestas/, 'Fiesta');
  const md = s.celebrations[0]?.date;
  return md ? `${label} · ${day(md)}` : label;
}

export function searchSaints(saints: readonly Saint[] | null | undefined, q: string, limit = 4): SaintHit[] {
  if (!saints?.length || !q.trim()) return [];
  const byId = new Map(saints.map((s) => [s.id, s]));
  const scored: { hit: SaintHit; score: number; i: number }[] = [];
  const seen = new Map<string, number>();
  saints.forEach((s, i) => {
    const score = saintTextScore(s, q);
    if (!score) return;
    const target = s.aliasOf ? (byId.get(s.aliasOf) ?? s) : s;
    // Una forma alternativa pesa algo menos que la ficha principal
    const sc = score - (s.aliasOf ? 1 : 0);
    const prev = seen.get(target.id);
    if (prev !== undefined) {
      if (scored[prev]!.score >= sc) return;
      scored.splice(prev, 1, { hit: { id: target.id, name: target.name, subtitle: subtitleOf(target), href: saintHref(target.id) }, score: sc, i });
      return;
    }
    seen.set(target.id, scored.length);
    scored.push({ hit: { id: target.id, name: target.name, subtitle: subtitleOf(target), href: saintHref(target.id) }, score: sc, i });
  });
  scored.sort((a, b) => b.score - a.score || a.hit.name.length - b.hit.name.length || a.i - b.i);
  return scored.slice(0, limit).map((x) => x.hit);
}
