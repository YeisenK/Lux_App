'use client';
/**
 * Versiones compactas (media anchura) de las tarjetas de Inicio. Todas son mosaicos con el mismo
 * aspecto (`SmallTile`); los que dependen de datos propios los leen aquí con los mismos hooks que la tarjeta grande.
 */
import { useMemo } from 'react';
import { useSaintCatalog } from '@/hooks/useSaints';
import { useSettings } from '@/hooks/useSettings';
import { useToday } from '@/hooks/useToday';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { useNovenasInProgress } from '@/components/prayer/RoutineData';
import { calendarDay, saintOfDay } from '@/lib/calendar/day';
import { liturgyOptionsOf } from '@/lib/daily/mass';
import { activeSeasons } from '@/lib/seasons';
import { currentDay } from '@/lib/prayers/novenas';
import { useFavorites } from '@/lib/prayers/favorites';
import { itemHref } from '@/lib/prayers/catalog';
import { NATURE_LABEL } from '@bc/shared';
import type { ArtKey } from '@/lib/art';
import '../espacio/espacio.css';
import { ArtCard } from '../ui';

export function SmallTile({ title, subtitle, label, href, artKey = 'none:' }: { title: string; subtitle?: string; label?: string; href: string; artKey?: ArtKey }) {
  return <ArtCard fluid size="tile" artKey={artKey} title={title} subtitle={subtitle} label={label} href={href} className="esp-press !aspect-[5/4] !rounded-xl shadow-[0_1px_2px_rgb(0_0_0/0.1),0_6px_16px_-8px_rgb(0_0_0/0.35)]" />;
}

export function SmallSaint() {
  const today = useToday();
  const { settings } = useSettings();
  const cat = useSaintCatalog().data;
  const found = useMemo(() => (today && cat ? saintOfDay(calendarDay(today, liturgyOptionsOf(settings), cat)) : null), [today, cat, settings]);
  if (!found) return <SmallTile title="Santo del día" subtitle="Ver el calendario" href="/calendario/" />;
  const { saint } = found.entry;
  return <SmallTile artKey={[saint.art ?? `saint:${saint.id}`, 'category:santos']} label="Santo del día" title={saint.name} href={`/santo/?id=${encodeURIComponent(saint.id)}&from=%2F`} />;
}

export function SmallSeason() {
  const today = useToday();
  const { settings } = useSettings();
  const main = useMemo(() => (today ? activeSeasons(today, liturgyOptionsOf(settings))[0] : undefined), [today, settings]);
  if (!main) return <SmallTile title="Tiempo litúrgico" href="/calendario/" />;
  return <SmallTile label="Tiempo litúrgico" title={main.def.name} subtitle={main.def.summary} href="/calendario/" />;
}

export function SmallNovena() {
  const cat = usePrayerCatalog().data;
  const running = useNovenasInProgress();
  const first = running?.[0];
  const n = first ? cat?.novenaById.get(first.novenaId) : undefined;
  if (!first || !n) return <SmallTile title="Novenas" subtitle="Elige una para rezar" href="/novenas/" artKey="home:default" />;
  const day = currentDay(first, n.days.length) ?? n.days.length;
  return <SmallTile artKey={`novena:${n.id}`} label="En curso" title={n.title} subtitle={`Día ${day} de ${n.days.length}`} href={`/novena/?id=${encodeURIComponent(n.id)}&day=${day}`} />;
}

export function SmallFavorite() {
  const favs = useFavorites();
  const cat = usePrayerCatalog().data;
  const f = favs?.[0];
  if (!f) return <SmallTile title="Favoritas" subtitle="Toca el corazón en una oración" href="/oraciones/" />;
  const [kind, id = ''] = f.key.split(':');
  const prayer = kind === 'prayer' ? cat?.prayerById.get(id) : undefined;
  const novena = kind === 'novena' ? cat?.novenaById.get(id) : undefined;
  const artKey: string | string[] = kind === 'novena' ? `novena:${id}` : kind === 'mystery' ? id : [`prayer:${id}`, `category:${prayer?.categories[0] ?? 'default'}`, 'home:default'];
  return (
    <SmallTile
      artKey={artKey}
      label="Favorita"
      title={prayer?.title ?? novena?.title ?? f.title}
      subtitle={kind === 'novena' ? 'Novena' : kind === 'mystery' ? 'Misterio del Rosario' : prayer ? NATURE_LABEL[prayer.nature] : undefined}
      href={kind === 'mystery' ? '/rosario/' : itemHref(f.key)}
    />
  );
}
