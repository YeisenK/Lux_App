'use client';
/** /novenas/: catálogo agrupado, novenas en curso y aviso de las que conviene empezar pronto. */
import { useState } from 'react';
import { NOVENA_GROUP_LABEL, type Novena, type NovenaGroup } from '@bc/shared';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { currentDay, feastHint, startingSoon } from '@/lib/prayers/novenas';
import { ArtCard, NineDays, Tabs, EmptyState, ScreenHeader, Section } from '../ui';
import { useSettings } from '@/hooks/useSettings';
import Link from 'next/link';
import { useFavorites } from '@/lib/prayers/favorites';
import { useNovenasInProgress, useNovenasScheduled, useToday } from './RoutineData';

const GROUPS = Object.keys(NOVENA_GROUP_LABEL) as NovenaGroup[];

export function NovenasPage() {
  const { data: cat, isLoading } = usePrayerCatalog();
  const { settings } = useSettings();
  const progress = useNovenasInProgress();
  const today = useToday();
  const scheduledRows = useNovenasScheduled();
  const favs = useFavorites();
  const [onlyFav, setOnlyFav] = useState(false);
  const favIds = new Set((favs ?? []).filter((f) => f.key.startsWith('novena:')).map((f) => f.key.slice(7)));
  const [group, setGroup] = useState<NovenaGroup | null>(null);

  const all = cat?.novenas ?? [];
  const novenas = onlyFav ? all.filter((n) => favIds.has(n.id)) : all;
  const running = new Map((progress ?? []).map((p) => [p.novenaId, p]));
  const present = GROUPS.filter((g) => novenas.some((n) => n.group === g));
  const soon = startingSoon(novenas.filter((n) => !running.has(n.id)), today);
  const visible = group ? [group] : present;
  const tile = (n: Novena) => (
    <ArtCard key={n.id} fluid artKey={`novena:${n.id}`} href={`/novena/?id=${encodeURIComponent(n.id)}`} title={n.title} />
  );

  return (
    <div>
      <ScreenHeader back="/orar/" title="Novenas" subtitle="Nueve días de oración perseverante. Una devoción libre, que no sustituye la liturgia ni los sacramentos." />

      {isLoading || !cat ? (
        <div className="skeleton h-40 rounded-lg" aria-hidden />
      ) : all.length === 0 ? (
        <EmptyState icon="candle" title="Aún no hay novenas">El devocionario todavía se está instalando o no incluye novenas. Vuelve en unos instantes.</EmptyState>
      ) : (
        <>
          {running.size > 0 && (
            <Section title="En curso">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {[...running.values()].map((p) => {
                  const n = cat.novenaById.get(p.novenaId);
                  if (!n) return null;
                  const total = n.days.length;
                  const day = currentDay(p, total) ?? total;
                  return <ArtCard key={p.novenaId} fluid artKey={`novena:${n.id}`} href={`/novena/?id=${encodeURIComponent(n.id)}&day=${day}`} title={n.title} subtitle={`Día ${day} de ${total}`} label="En curso"><NineDays className="mt-2 text-white" done={p.done} current={day} total={total} look={settings.rosaryLook} /></ArtCard>;
                })}
              </div>
            </Section>
          )}

          {scheduledRows && scheduledRows.length > 0 && (
            <Section title="Programadas">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {scheduledRows.map((p) => {
                  const n = cat.novenaById.get(p.novenaId);
                  if (!n) return null;
                  return <ArtCard key={p.novenaId} fluid artKey={`novena:${n.id}`} href={`/novena/?id=${encodeURIComponent(n.id)}`} title={n.title} subtitle={`Empieza el ${new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(p.startedAt))}`} label="Programada" />;
                })}
              </div>
            </Section>
          )}

          {soon.length > 0 && (
            <Section title="Conviene empezar pronto">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {soon.map(({ novena: n, timing }) => (
                  <ArtCard key={n.id} fluid artKey={`novena:${n.id}`} href={`/novena/?id=${encodeURIComponent(n.id)}`} title={n.title} subtitle={feastHint(timing)} />
                ))}
              </div>
            </Section>
          )}

          <div className="mb-6 flex items-center gap-1">
            <Tabs
              className="min-w-0 flex-1"
              variant="underline"
              semantics="filter"
              label="Filtrar por grupo"
              value={onlyFav ? 'fav' : group ?? 'all'}
              onChange={(v) => { setOnlyFav(v === 'fav'); setGroup(v === 'all' || v === 'fav' ? null : (v as NonNullable<typeof group>)); }}
              options={[{ value: 'all', label: 'Todas' }, { value: 'fav', label: <>Favoritas{favIds.size ? <span className="num font-normal opacity-70"> ({favIds.size})</span> : null}</> }, ...present.map((g) => ({ value: g as string, label: NOVENA_GROUP_LABEL[g] }))]}
            />
            <Link href="/oraciones/santos/" className="tap inline-flex min-h-[44px] shrink-0 items-center rounded-lg px-3 text-[14px] font-medium text-lit-text hover:bg-sunken">Por santo</Link>
          </div>

          {visible.map((g) => (
            <Section key={g} title={NOVENA_GROUP_LABEL[g]}>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">{novenas.filter((n) => n.group === g).map(tile)}</div>
            </Section>
          ))}
        </>
      )}
    </div>
  );
}
