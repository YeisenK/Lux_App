import { MYSTERY_SET_LABEL, type MysterySet } from '@bc/shared';
import type { BibleVersion } from '../types';
import { artForAny } from '../art';
import { firstWords, verseText } from '../daily/select';
import { gospelOf, liturgyOptionsOf, loadMassPassage, massReadingsOf } from '../daily/mass';
import { prayerDayIso } from '../daily/date';
import { getDb } from '../db';
import { RANK_LABEL, type SaintCatalog } from '../saints/catalog';
import { calendarDay, saintOfDay } from '../calendar/day';
import { todaySet } from '../rosary/flow';
import type { UserSettings } from '../settings';
import { isNative } from './platform';

/**
 * Widgets Android «Santo del día», «Evangelio del día» y «Rosario de hoy». La web calcula los datos
 * (como con el versículo) y los deja al plugin nativo `LuxWidget`; el widget solo los pinta.
 * Los enlaces que abren (`href`) los valida `widgetLinkPath` (widget.ts).
 */
export interface WidgetSaint {
  date: string;
  /** Vacío si hoy no hay santo en el calendario elegido. */
  name: string;
  rank: string;
  /** Ruta pública de la imagen (`/art/saint-….webp`); el widget la lee del APK, sin red. */
  image: string;
  href: string;
}
export interface WidgetGospel {
  date: string;
  ref: string;
  text: string;
  version: string;
  href: string;
}
export interface WidgetRosary {
  /** Día de oración (cambia a las 4:00). */
  date: string;
  set: MysterySet;
  title: string;
  body: string;
  href: string;
}

const MAX_GOSPEL_CHARS = 200;
const ART_PATH = /^\/art\/[a-z0-9._-]+\.webp$/;

export function saintPayload(date: string, cat: SaintCatalog | null | undefined, settings: Partial<UserSettings>): WidgetSaint | null {
  if (!cat || cat.empty) return null;
  const found = saintOfDay(calendarDay(date, liturgyOptionsOf(settings), cat));
  if (!found) return { date, name: '', rank: '', image: '', href: '/calendario/' };
  const { entry, celebrated } = found;
  const { saint, celebration } = entry;
  const src = artForAny([saint.art ?? `saint:${saint.id}`])?.src ?? '';
  const rank = RANK_LABEL[celebration.rank] + (celebrated || celebration.rank === 'none' ? '' : ' (no se celebra hoy)');
  return { date, name: saint.name, rank, image: ART_PATH.test(src) ? src : '', href: `/santo/?id=${encodeURIComponent(saint.id)}` };
}

export async function gospelPayload(date: string, settings: Partial<UserSettings>, versions: BibleVersion[], preferred: string | null): Promise<WidgetGospel | null> {
  const gospel = gospelOf(massReadingsOf(date, settings));
  if (!gospel) return null;
  const p = await loadMassPassage(getDb(), gospel.ref, versions, preferred);
  if (!p) return null;
  const text = firstWords(verseText(p.verses), MAX_GOSPEL_CHARS);
  if (!text) return null;
  return { date, ref: p.label, text, version: p.version.code, href: '/hoy/' };
}

export function rosaryPayload(now: Date, tz: string | null, mysteryTitles: string[] = []): WidgetRosary {
  const set = todaySet(now, tz);
  const title = MYSTERY_SET_LABEL[set];
  const body = mysteryTitles.length ? mysteryTitles.map((t, i) => `${i + 1}. ${t}`).join('\n') : 'Hoy toca rezar estos misterios.';
  return { date: prayerDayIso(tz, now), set, title, body, href: '/rosario/' };
}

type LuxWidgetApi = {
  setSaint(p: WidgetSaint): Promise<void>;
  setGospel(p: WidgetGospel): Promise<void>;
  setRosary(p: WidgetRosary): Promise<void>;
};
const sent = new Map<string, string>();

async function push<K extends keyof LuxWidgetApi>(method: K, payload: Parameters<LuxWidgetApi[K]>[0] | null): Promise<void> {
  if (!payload || !(await isNative())) return;
  const key = JSON.stringify(payload);
  if (sent.get(method) === key) return;
  try {
    const { registerPlugin } = await import('@capacitor/core');
    const api = registerPlugin<LuxWidgetApi>('LuxWidget');
    await (api[method] as (p: unknown) => Promise<void>)(payload);
    sent.set(method, key);
  } catch {
    // versión nativa sin el plugin o sin ese widget: se ignora
  }
}

export const pushWidgetSaint = (p: WidgetSaint | null) => push('setSaint', p);
export const pushWidgetGospel = (p: WidgetGospel | null) => push('setGospel', p);
export const pushWidgetRosary = (p: WidgetRosary | null) => push('setRosary', p);
