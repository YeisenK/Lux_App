/** Utilidades de presentación compartidas por las pantallas de santos (sin React). */
import type { LiturgyOptions, Saint, SaintCelebration } from '@bc/shared';
import { calendarDay } from '../calendar/day';
import type { SaintCompanionRow } from '../db';
import { celebrationsInCalendar, formatMonthDay, RANK_LABEL, type SaintCatalog } from './catalog';
import { currentYearSaint } from './companions';

/** Claves de arte de un santo. Sin cuadro propio: el de la categoría solo en cabeceras (`generic`), nunca como si fuera su retrato. */
export const saintArt = (s: Pick<Saint, 'id' | 'art'>, generic = false): string[] => [s.art ?? `saint:${s.id}`, `saint:${s.id}`, ...(generic ? ['category:santos'] : [])];

export const saintPageHref = (id: string, from?: string) => `/santo/?id=${encodeURIComponent(id)}${from ? `&from=${encodeURIComponent(from)}` : ''}`;

/** Ficha principal: los alias (San José Obrero) llevan a la persona (San José). */
export function canonicalSaint(cat: SaintCatalog | undefined, id: string): Saint | undefined {
  const s = cat?.byId.get(id);
  return s?.aliasOf ? (cat!.byId.get(s.aliasOf) ?? s) : s;
}

/** «19 de marzo · 1 de mayo» según el calendario elegido. */
export const feastLabel = (s: Saint, calendar: string) => [...new Set(celebrationsInCalendar(s, calendar).map((c) => formatMonthDay(c.date)))].join(' · ');

/** «del 1 de enero de 2027 al 31 de diciembre de 2027» */
export function periodLabel(r: Pick<SaintCompanionRow, 'from' | 'to' | 'endedAt'>): string {
  const f = (iso: string) => new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));
  const to = r.endedAt && (!r.to || r.endedAt < r.to) ? r.endedAt : r.to;
  return [r.from && f(r.from), to && f(to)].filter(Boolean).join(' – ');
}

export interface UpcomingFeast {
  iso: string;
  saint: Saint;
  celebration: SaintCelebration;
  /** false: ese año la liturgia del día da paso a otra celebración, o no tiene celebración litúrgica */
  celebrated: boolean;
}

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Santos cuyas fiestas interesan a la persona: el del año vigente y los personales (el historial no). */
export function activeSaintIds(rows: readonly SaintCompanionRow[], today: string): string[] {
  const cur = currentYearSaint(rows, today);
  return [...new Set([...(cur ? [cur.saintId] : []), ...rows.filter((r) => r.relation !== 'year').map((r) => r.saintId)])];
}

/** Fiestas de esos santos entre `today` y `today + days`, según el calendario litúrgico. */
export function upcomingFeasts(cat: SaintCatalog, ids: readonly string[], today: string, options: LiturgyOptions, days = 365): UpcomingFeast[] {
  const want = new Set(ids);
  // El alias comparte fiesta con su ficha principal.
  const dates = new Set(cat.saints.filter((s) => want.has(s.aliasOf ?? s.id)).flatMap((s) => s.celebrations.map((c) => c.date)));
  if (!dates.size) return [];
  // Los que no están en el calendario elegido (de otro país, de su orden…) también tienen su día, sin celebración litúrgica aquí.
  const outside = [...want].map((id) => cat.byId.get(id)).filter((s): s is Saint => !!s && !s.celebrations.some((c) => c.calendar === 'general' || c.calendar === (options.calendar ?? 'general')));
  const out: UpcomingFeast[] = [];
  for (let i = 0; i <= days; i++) {
    const iso = addDays(today, i);
    if (!dates.has(iso.slice(5))) continue;
    const seen = new Set<string>();
    for (const e of calendarDay(iso, options, cat).saints) {
      const id = e.saint.aliasOf ?? e.saint.id;
      if (!want.has(id) || seen.has(id)) continue;
      seen.add(id);
      out.push({ iso, saint: cat.byId.get(id) ?? e.saint, celebration: e.celebration, celebrated: e.celebrated });
    }
    for (const s of outside) {
      const c = s.celebrations.find((x) => x.date === iso.slice(5));
      if (c && !seen.has(s.id)) out.push({ iso, saint: s, celebration: { ...c, rank: 'none' }, celebrated: false });
    }
  }
  return out;
}

const CALENDAR_NAME: Record<string, string> = { mx: 'México', es: 'España', us: 'Estados Unidos', cl: 'Chile', co: 'Colombia', ec: 'Ecuador', gt: 'Guatemala', sv: 'El Salvador', ve: 'Venezuela' };
/** «3 de noviembre · Memoria obligatoria (México)». `proper`: santos que no están en los calendarios de la app (fecha de su orden, país o diócesis). */
export function celebrationLabel(c: SaintCelebration): string {
  if (c.calendar === 'proper') return `${formatMonthDay(c.date)} · Fiesta propia, fuera del calendario general`;
  return `${formatMonthDay(c.date)} · ${RANK_LABEL[c.rank]}${c.calendar === 'general' ? '' : ` (${CALENDAR_NAME[c.calendar] ?? c.calendar})`}`;
}

/** 15 → «XV». Los siglos se escriben en números romanos. */
export function romanCentury(n: number): string {
  const tens = Math.floor(n / 10);
  return 'X'.repeat(tens) + ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][n % 10];
}
