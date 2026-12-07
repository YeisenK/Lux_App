'use client';
import { FlatCardSkeleton } from '../home/HomeSkeletons';
import Link from 'next/link';
import { useMemo } from 'react';
import { useSettings } from '@/hooks/useSettings';
import { useToday } from '@/hooks/useToday';
import { liturgyOptionsOf } from '@/lib/daily/mass';
import { formatLongDate } from '@/lib/daily/date';
import { activeSeasons, type ActiveSeason } from '@/lib/seasons';
import { ReadingLinks } from '../calendar/ReadingLinks';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { itemHref } from '@/lib/prayers/catalog';

/** Contenido destacado de una temporada (oraciones, novenas, devociones, lecturas, reflexión, libros). */
export function SeasonContentList({ season }: { season: ActiveSeason }) {
  const cat = usePrayerCatalog().data;
  const c = season.def.content;
  const prayers = c.prayers.map((id) => ({ id, title: cat?.prayerById.get(id)?.title })).filter((p) => p.title);
  const novenas = c.novenas.map((id) => ({ id, title: cat?.novenaById.get(id)?.title })).filter((p) => p.title);
  const chip = 'tap inline-flex min-h-[36px] items-center rounded-md border border-line px-3.5 text-[14px] hover:bg-sunken';
  return (
    <div className="flex flex-col gap-4" data-testid="season-content">
      <div>
        <p className="font-medium">{c.reflection.title}</p>
        <p className="mt-1 font-serif text-[15.5px] leading-relaxed text-muted">{c.reflection.text}</p>
      </div>
      {c.readings.length > 0 && (
        <div>
          <p className="mb-1 text-[13px] font-medium text-muted">Lecturas sugeridas</p>
          <ReadingLinks items={c.readings} />
        </div>
      )}
      {(prayers.length > 0 || novenas.length > 0 || c.devotions.length > 0) && (
        <div>
          <p className="mb-2 text-[13px] font-medium text-muted">Oraciones y devociones</p>
          <div className="flex flex-wrap gap-2">
            {prayers.map((p) => <Link key={p.id} href={itemHref(`prayer:${p.id}`)} className={chip}>{p.title}</Link>)}
            {novenas.map((n) => <Link key={n.id} href={itemHref(`novena:${n.id}`)} className={chip}>Novena: {n.title}</Link>)}
            {c.devotions.map((d) => <Link key={d.href} href={d.href} className={chip}>{d.title}</Link>)}
          </div>
        </div>
      )}
      {c.books.length > 0 && (
        <div>
          <p className="mb-2 text-[13px] font-medium text-muted">Para leer</p>
          <div className="flex flex-wrap gap-2">
            {c.books.map((id) => <Link key={id} href={`/documento/?id=${encodeURIComponent(id)}`} className={chip}>{id.replace(/^doc\./, '').replace(/-/g, ' ')}</Link>)}
          </div>
        </div>
      )}
    </div>
  );
}

/** Tarjeta plana de temporada: filete de su color y contenido destacado. */
export function SeasonHighlight({ date, className = '' }: { date?: string; className?: string }) {
  const today = useToday();
  const { settings } = useSettings();
  const iso = date ?? today;
  const seasons = useMemo(() => (iso ? activeSeasons(iso, liturgyOptionsOf(settings)) : []), [iso, settings]);
  const main = seasons[0];
  if (!iso) return <FlatCardSkeleton className={className} />;
  if (!main) return null;
  const { def } = main;
  const others = seasons.slice(1, 3);
  return (
    <section className={`mb-8 ${className}`} data-testid="season-highlight" data-season={def.id} aria-label={`Temporada: ${def.name}`}>
      <div className="rounded-md border border-line border-t-2 border-t-lit bg-surface p-5 shadow-card">
        <p className="text-[12px] text-muted">
          {main.length > 1 ? `Día ${main.dayIndex} de ${main.length}` : 'Hoy'} · hasta el {formatLongDate(main.range.end).split(',')[1]?.trim()}
        </p>
        <h2 className="mt-1 font-serif text-[1.45rem] font-semibold leading-tight">{def.name}</h2>
        <p className="mt-1.5 text-[14.5px] leading-snug text-muted">{def.summary}</p>
        <div className="mt-4 border-t border-line pt-4">
          <SeasonContentList season={main} />
        </div>
        {others.length > 0 && <p className="mt-3 text-[13px] text-muted">También: {others.map((o) => o.def.name).join(' · ')}</p>}
      </div>
    </section>
  );
}
