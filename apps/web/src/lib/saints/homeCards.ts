/** Tarjetas de Inicio con los santos de la persona: qué relaciones reúne cada una y cuál toca hoy. */
import type { CompanionRelation, SaintCompanionRow } from '../db';
import { currentYearSaint } from './companions';

export type SaintCardId = 'companero' | 'santo-devocion' | 'santo-confirmacion' | 'santo-bautismo' | 'mis-santos';

/** `null` = todas las relaciones. */
export const SAINT_CARDS: Record<SaintCardId, { label: string; relation: CompanionRelation | null; empty: { title: string; detail: string; href: string } }> = {
  companero: { label: 'Mi santo del año', relation: 'year', empty: { title: 'Elige un santo para este año', detail: 'Conócelo y pide su intercesión', href: '/santos/descubrir/' } },
  'santo-devocion': { label: 'Santo de mi devoción', relation: 'devotion', empty: { title: 'Agrega a tus santos de devoción', detail: 'Búscalos en el catálogo', href: '/santos/explorar/' } },
  'santo-confirmacion': { label: 'Mi santo de confirmación', relation: 'confirmation', empty: { title: 'Registra a tu santo de confirmación', detail: 'O descubre uno', href: '/santos/explorar/?para=confirmation' } },
  'santo-bautismo': { label: 'Mi santo de bautismo', relation: 'baptism', empty: { title: 'Busca el santo de tu nombre', detail: 'Según tu nombre de bautismo', href: '/santos/explorar/?para=baptism' } },
  'mis-santos': { label: 'Te acompaña hoy', relation: null, empty: { title: 'Elige a tus santos', detail: 'Te acompañarán desde el Inicio', href: '/santos/' } },
};

/** Santos que puede mostrar la tarjeta, sin repetir. Del santo del año, solo el vigente (el historial no). */
export function saintsForCard(rows: readonly SaintCompanionRow[], card: SaintCardId, today: string): SaintCompanionRow[] {
  const rel = SAINT_CARDS[card].relation;
  const year = currentYearSaint(rows, today);
  const pool = [...(year && (rel === null || rel === 'year') ? [year] : []), ...rows.filter((r) => r.relation !== 'year' && (rel === null || r.relation === rel))];
  const seen = new Set<string>();
  return pool.filter((r) => !seen.has(r.saintId) && !!seen.add(r.saintId));
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** El fijado, si sigue entre sus santos; si no, uno distinto cada día, en orden barajado y sin repetir hasta completar la vuelta. */
export function pickForCard(list: readonly SaintCompanionRow[], today: string, fixed?: string | null): SaintCompanionRow | null {
  if (!list.length) return null;
  const f = fixed ? list.find((r) => r.saintId === fixed) : undefined;
  if (f) return f;
  const order = [...list].sort((a, b) => hash(a.saintId) - hash(b.saintId) || a.saintId.localeCompare(b.saintId));
  return order[Math.floor(Date.parse(`${today}T00:00:00Z`) / 86_400_000) % order.length]!;
}
