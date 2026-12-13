/**
 * Notificaciones litúrgicas: se generan siempre desde el calendario (liturgy.ts) y las temporadas
 * (lib/seasons), nunca con fechas escritas a mano. Categorías: santo del día, celebraciones,
 * inicio de tiempos, contenido de temporada, novenas y Rosario.
 *
 * Reglas para no saturar:
 *  - como máximo MAX_PER_DAY (2) de estas notificaciones por día, por orden de prioridad;
 *  - cada categoría se activa o desactiva por separado y tiene su hora;
 *  - «fiestas de mis santos» no repite el aviso del santo del día ni el de una solemnidad o fiesta ya avisada;
 *  - los momentos de gracia (Hora de Gracia, Porciúncula…) avisan 15 min antes de empezar, fuera de ese límite
 *    (tienen hora propia); se activan con «Inicio de tiempos» o con «Celebraciones»;
 *  - se programan con antelación (LITURGICAL_DAYS) para llegar sin conexión; la app reprograma al abrirse.
 */
import { celebrationsOfYear, easterSunday, liturgicalDay, liturgicalColorName, type LiturgyOptions } from '@bc/shared';
import { shiftIso, todayIso, zonedInstant, isTime } from '../daily/date';
import type { UserSettings } from '../settings';
import { activeSeasons, momentsStartingBetween, seasonsStartingOn } from '../seasons';
import type { PlannedNotification } from './plan';

export type LiturgicalKind = 'saint' | 'celebration' | 'season' | 'content' | 'novena' | 'rosary' | 'companion' | 'companionEve' | 'memorial';

/** Menor número = más prioridad cuando coinciden varias en un día. */
export const LITURGICAL_PRIORITY: Record<LiturgicalKind, number> = { season: 1, celebration: 2, companion: 2.2, memorial: 2.3, companionEve: 2.4, novena: 3, rosary: 4, saint: 5, content: 6 };
const SLOT: Record<LiturgicalKind, number> = { saint: 0, celebration: 1, season: 2, content: 3, novena: 4, rosary: 5, companion: 7, companionEve: 8, memorial: 9 };
export const MAX_PER_DAY = 2;
/** Momentos de gracia: minutos de antelación del aviso y casilla de id propia (0-5 son las categorías de arriba). */
export const MOMENT_LEAD_MIN = 15;
const MOMENT_SLOT = 6;
export const LITURGICAL_DAYS = 28;
export const LITURGICAL_ID_BASE = 1_000_000;
/** Novenas: empiezan 9 días antes de la fiesta (terminan la víspera). */
export const NOVENA_DAYS = 9;

export type LiturgicalSettings = Pick<UserSettings, 'timeZone'> &
  Partial<Pick<UserSettings, 'calendar' | 'epiphanySunday' | 'ascensionSunday' | 'corpusSunday' | 'notifyCompanions' | 'notifyCompanionsTime' | 'notifyCompanionsEve' | 'notifyMemorials' | 'notifyMemorialsTime' | 'notifyMemorialsEve' | 'notifyMemorialsNames' | 'notifySaint' | 'notifySaintTime' | 'notifyCelebrations' | 'notifyCelebrationsTime' | 'notifySeasons' | 'notifySeasonsTime' | 'notifySeasonContent' | 'notifyNovenas' | 'notifyNovenasTime' | 'notifyRosary' | 'notifyRosaryTime'>>;

export interface SaintMessage {
  title: string;
  body: string;
  path: string;
}
export interface NovenaRef {
  id: string;
  title: string;
  feast?: { month: number; day: number; label: string };
}
/** Fiesta de un santo elegido. `celebrated`: la liturgia de ese día lo celebra. `saintId` evita repetir el aviso del santo del día. */
export interface CompanionFeast {
  saintId: string;
  name: string;
  rankLabel: string | null;
  celebrated: boolean;
}
export type CompanionFor = (iso: string) => CompanionFeast[];

/** Aniversario de un difunto encomendado («En memoria»): nombre y años cumplidos (null si no se sabe el año). */
export interface MemorialDay {
  name: string;
  years: number | null;
}
export type MemorialFor = (iso: string) => MemorialDay[];

/**
 * Texto del aviso de aniversario. Por defecto no dice el nombre (se lee con la pantalla bloqueada); con `names`, sí.
 * Nunca incluye el parentesco ni la nota.
 */
export function memorialMessage(list: MemorialDay[], opts: { eve: boolean; names: boolean }): { title: string; body: string } {
  const who = list.map((x) => x.name);
  const joined = who.length <= 1 ? (who[0] ?? '') : `${who.slice(0, -1).join(', ')} y ${who[who.length - 1]}`;
  const prayer = 'Dales, Señor, el descanso eterno.';
  if (opts.eve) {
    return opts.names
      ? { title: `Mañana recordamos a ${joined}`, body: 'Puedes preparar una oración por su eterno descanso.' }
      : { title: list.length > 1 ? 'Mañana recordamos a personas que encomiendas' : 'Mañana recordamos a alguien que encomiendas', body: 'Puedes preparar una oración por su eterno descanso.' };
  }
  if (!opts.names) return { title: list.length > 1 ? 'Hoy recordamos a personas que encomiendas 🕯️' : 'Hoy recordamos a alguien que encomiendas 🕯️', body: `Un buen día para rezar por quienes nos precedieron. «${prayer}»` };
  const y = list.length === 1 ? list[0]!.years : null;
  const years = y === null ? '' : y === 1 ? 'Hoy se cumple 1 año de su partida. ' : `Hoy se cumplen ${y} años de su partida. `;
  return { title: `Hoy recordamos a ${joined} 🕯️`, body: `${years}«${prayer}»` };
}

export type SaintFor = (iso: string) => Promise<SaintMessage | null>;

/** Novenas de fiesta móvil: id de novena → cómo se calcula la fiesta desde el calendario. */
export const NOVENA_MOVABLE_FEASTS: Record<string, { celebration: string } | { easterOffset: number }> = {
  'sagrado-corazon': { celebration: 'sacred-heart' },
  'cristo-rey': { celebration: 'christ-king' },
  'espiritu-santo': { celebration: 'pentecost' },
  'divina-misericordia': { easterOffset: 7 },
};

const optionsOf = (s: LiturgicalSettings): LiturgyOptions => ({
  calendar: s.calendar ?? 'mx',
  ...(s.epiphanySunday != null ? { epiphanySunday: s.epiphanySunday } : {}),
  ...(s.ascensionSunday != null ? { ascensionSunday: s.ascensionSunday } : {}),
  ...(s.corpusSunday != null ? { corpusSunday: s.corpusSunday } : {}),
});

const pad = (n: number) => String(n).padStart(2, '0');

/** Fecha de la fiesta de una novena en un año civil, o null si no se puede calcular. */
export function novenaFeastDate(n: NovenaRef, year: number, options: LiturgyOptions): string | null {
  const mov = NOVENA_MOVABLE_FEASTS[n.id];
  if (mov) {
    if ('easterOffset' in mov) return shiftIso(easterSunday(year), mov.easterOffset);
    return celebrationsOfYear(year, options).find((c) => c.celebration.id === mov.celebration)?.date ?? null;
  }
  return n.feast ? `${year}-${pad(n.feast.month)}-${pad(n.feast.day)}` : null;
}

/** Novenas que empiezan en la fecha (fiesta − 9 días). */
export function novenasStartingOn(iso: string, novenas: NovenaRef[], options: LiturgyOptions): NovenaRef[] {
  const y = Number(iso.slice(0, 4));
  return novenas.filter((n) => [y, y + 1].some((yy) => novenaFeastDate(n, yy, options) === shiftIso(iso, NOVENA_DAYS)));
}

const ROSARY_BY_WEEKDAY = ['gloriosos', 'gozosos', 'dolorosos', 'gloriosos', 'luminosos', 'dolorosos', 'gozosos'];
const TYPE_LABEL: Record<string, string> = { solemnity: 'Solemnidad', feast: 'Fiesta', memorial: 'Memoria', optional: 'Memoria libre', special: 'Día especial', sunday: 'Domingo' };

interface Cand {
  kind: LiturgicalKind;
  time: string;
  title: string;
  body: string;
  path: string;
}

const firstSentence = (t: string) => {
  const m = /^.*?[.!?](\s|$)/.exec(t);
  return (m ? m[0] : t).trim();
};

export async function buildLiturgicalPlan(input: { now: Date; settings: LiturgicalSettings; days?: number; saintFor?: SaintFor; companionFor?: CompanionFor; memorialFor?: MemorialFor; novenas?: NovenaRef[] }): Promise<PlannedNotification[]> {
  const { now, settings: s } = input;
  const on = {
    companion: !!s.notifyCompanions,
    memorial: !!s.notifyMemorials,
    saint: !!s.notifySaint,
    celebration: !!s.notifyCelebrations,
    season: !!s.notifySeasons,
    content: !!s.notifySeasonContent,
    novena: !!s.notifyNovenas,
    rosary: !!s.notifyRosary,
  };
  if (!Object.values(on).some(Boolean)) return [];
  const options = optionsOf(s);
  const days = input.days ?? LITURGICAL_DAYS;
  const start = todayIso(s.timeZone, now);
  const times: Record<LiturgicalKind, string> = {
    companion: s.notifyCompanionsTime ?? '08:00',
    companionEve: s.notifyCompanionsTime ?? '08:00',
    memorial: s.notifyMemorialsTime ?? '08:00',
    saint: s.notifySaintTime ?? '07:30',
    celebration: s.notifyCelebrationsTime ?? '08:00',
    season: s.notifySeasonsTime ?? '08:00',
    content: s.notifySeasonsTime ?? '08:00',
    novena: s.notifyNovenasTime ?? '09:00',
    rosary: s.notifyRosaryTime ?? '19:00',
  };
  const out: PlannedNotification[] = [];
  for (let i = 0; i < days; i++) {
    const iso = shiftIso(start, i);
    const cands: Cand[] = [];
    const day = liturgicalDay(iso, options);
    const path = `/calendario/?d=${iso}`;

    if (on.season) {
      for (const a of seasonsStartingOn(iso, options)) cands.push({ kind: 'season', time: times.season, title: a.def.start.title, body: a.def.start.body, path });
    }
    if (on.celebration) {
      const c = day.celebration;
      const major = c && ((c.type !== 'sunday' && c.rank <= 8 && c.type !== 'memorial' && c.type !== 'optional') || c.id === 'palm-sunday');
      if (c && major) cands.push({ kind: 'celebration', time: times.celebration, title: `${c.name} ⛪`, body: `Hoy la Iglesia celebra esta ${(TYPE_LABEL[c.type] ?? 'celebración').toLowerCase()}. ${day.seasonName}, color ${liturgicalColorName(c.color).toLowerCase()}.`, path });
    }
    if (on.novena && input.novenas?.length) {
      for (const n of novenasStartingOn(iso, input.novenas, options)) cands.push({ kind: 'novena', time: times.novena, title: `Empieza hoy una novena 🙏`, body: `${n.title}: nueve días de oración para preparar ${n.feast ? n.feast.label.replace(/^(Fiesta|Memoria|Solemnidad) de /, '') : 'la fiesta'}.`, path: `/novena/?id=${encodeURIComponent(n.id)}` });
    }
    if (on.rosary) cands.push({ kind: 'rosary', time: times.rosary, title: 'Recemos el Rosario 📿', body: `Hoy meditamos los misterios ${ROSARY_BY_WEEKDAY[day.weekday]}. ¿Te unes?`, path: '/rosario/' });
    // El texto no dice qué relación tiene la persona con el santo ni por qué lo eligió (se ve con la pantalla bloqueada).
    const mine = on.companion && input.companionFor ? input.companionFor(iso) : [];
    if (mine.length) {
      const f = mine[0]!;
      const said = cands.some((c) => c.kind === 'celebration') && f.celebrated;
      if (!said) cands.push({ kind: 'companion', time: times.companion, title: `Hoy recordamos a ${mine.map((x) => x.name).join(' y ')} 🕯️`, body: `${f.celebrated && f.rankLabel ? `${f.rankLabel}. ` : ''}Un buen día para conocer su vida y pedir su intercesión.`, path: `/santo/?id=${encodeURIComponent(f.saintId)}&from=/santos/` });
    }
    const eve = on.companion && s.notifyCompanionsEve && input.companionFor ? input.companionFor(shiftIso(iso, 1)) : [];
    if (eve.length) cands.push({ kind: 'companionEve', time: times.companionEve, title: `Mañana recordamos a ${eve.map((x) => x.name).join(' y ')}`, body: 'Puedes prepararte con una de sus oraciones.', path: `/santo/?id=${encodeURIComponent(eve[0]!.saintId)}&from=/santos/` });
    // «En memoria»: el aniversario de hoy o, si se pidió, el de mañana (uno solo al día; gana el de hoy).
    if (on.memorial && input.memorialFor) {
      const names = !!s.notifyMemorialsNames;
      const today = input.memorialFor(iso);
      const tomorrow = s.notifyMemorialsEve ? input.memorialFor(shiftIso(iso, 1)) : [];
      if (today.length) cands.push({ kind: 'memorial', time: times.memorial, ...memorialMessage(today, { eve: false, names }), path: '/en-memoria/' });
      else if (tomorrow.length) cands.push({ kind: 'memorial', time: times.memorial, ...memorialMessage(tomorrow, { eve: true, names }), path: '/en-memoria/' });
    }
    if (on.saint && input.saintFor) {
      const m = await input.saintFor(iso);
      if (m && !mine.some((f) => m.path.includes(`id=${encodeURIComponent(f.saintId)}&`))) cands.push({ kind: 'saint', time: times.saint, ...m });
    }
    if (on.content) {
      const a = activeSeasons(iso, options).find((x) => x.dayIndex > 1 && (x.dayIndex - 1) % 7 === 0 && x.length > 14);
      if (a) cands.push({ kind: 'content', time: times.content, title: `${a.def.name}: ${a.def.content.reflection.title}`, body: firstSentence(a.def.content.reflection.text), path });
    }

    cands.sort((a, b) => LITURGICAL_PRIORITY[a.kind] - LITURGICAL_PRIORITY[b.kind]);
    const dn = Math.round(Date.parse(iso) / 86400000);
    for (const c of cands.slice(0, MAX_PER_DAY)) {
      if (!isTime(c.time)) continue;
      const at = zonedInstant(iso, c.time, s.timeZone);
      if (at <= now) continue;
      out.push({ id: LITURGICAL_ID_BASE + dn * 10 + SLOT[c.kind], kind: c.kind, at, title: c.title, body: c.body, path: c.path });
    }
  }
  if (on.season || on.celebration) {
    const until = zonedInstant(shiftIso(start, days), '00:00', s.timeZone);
    for (const o of momentsStartingBetween(now, until, { tz: s.timeZone, calendar: options.calendar })) {
      // Todo el día: a la hora de los avisos de tiempos; con hora: 15 min antes.
      const at = o.allDay ? zonedInstant(o.date, times.season, s.timeZone) : new Date(o.startAt.getTime() - MOMENT_LEAD_MIN * 60_000);
      if (at <= now) continue;
      const dn = Math.round(Date.parse(o.date) / 86400000);
      const body = o.allDay ? o.def.summary : `${o.def.summary} Empieza en ${MOMENT_LEAD_MIN} minutos.`;
      out.push({ id: LITURGICAL_ID_BASE + dn * 10 + MOMENT_SLOT, kind: 'moment', at, title: `${o.def.name} ✨`, body, path: `/momento/?id=${encodeURIComponent(o.def.id)}` });
    }
  }
  return out;
}
