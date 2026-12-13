'use client';
import { TodaySkeleton } from './home/HomeSkeletons';
import { Skeleton } from './ui';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { formatReference } from '@bc/shared';
import { effectiveVerseMode, gospelOf, liturgyOptionsOf, loadMassPassage, massReadingsOf, spanOfPassage } from '@/lib/daily/mass';
import { readerHref } from '@/lib/links';
import { useDefaultVersion, useVersions } from '@/hooks/useBible';
import { useSettings } from '@/hooks/useSettings';
import { useLiturgicalDay, useToday } from '@/hooks/useToday';
import { firstWords, getDailyEntry, loadDailyVerse, verseText } from '@/lib/daily/select';
import { getDb } from '@/lib/db';
import { pushWidgetVerse } from '@/lib/native/widget';
import { LiturgyHeader } from './LiturgyHeader';

/** Tarjeta de Inicio: cabecera litúrgica y versículo del día. */
export function TodayCard() {
  const today = useToday();
  const day = useLiturgicalDay(today);
  const { settings } = useSettings();
  const versions = useVersions();
  const def = useDefaultVersion();
  const preferred = settings.dailyBible ?? def;
  const q = useQuery({
    queryKey: ['home-daily', today, preferred, settings.verseMode, settings.calendar, settings.epiphanySunday, settings.ascensionSunday, settings.corpusSunday, versions.data?.map((v) => v.code).join(',')],
    enabled: !!today && !!versions.data,
    queryFn: async () => {
      const mass = massReadingsOf(today!, settings);
      const gospel = gospelOf(mass);
      if (gospel && effectiveVerseMode(settings.verseMode, mass) === 'gospel') {
        const g = await loadMassPassage(getDb(), gospel.ref, versions.data!, preferred);
        return { gospel: { ref: gospel.ref, passage: g } };
      }
      const found = await getDailyEntry(getDb(), today!, liturgyOptionsOf(settings));
      if (!found) return null;
      const verse = await loadDailyVerse(getDb(), found.entry, versions.data!, preferred);
      void pushWidgetVerse(today!, verse);
      return { found, verse };
    },
  });
  if (!day) return <TodaySkeleton />;
  const g = q.data?.gospel ?? null;
  const r = q.data?.found ? { found: q.data.found, verse: q.data.verse ?? null } : null;
  const title = g ? (g.passage ? g.passage.label : g.ref) : r ? (r.verse ? formatReference(r.verse.ref, { long: true }) : r.found.entry.ref) : null;
  const text = g ? (g.passage ? firstWords(verseText(g.passage.verses), 150) : '') : r ? (r.verse ? firstWords(verseText(r.verse.verses), 150) : r.found.entry.title) : '';
  // Tocar el pasaje abre el lector en ese pasaje; si aún no hay texto, la página Hoy.
  const span = g?.passage ? spanOfPassage(g.passage) : null;
  const href = g?.passage && span
    ? readerHref({ v: g.passage.version.code, b: span.book, c: span.chapter, vs: span.verseStart ?? null, ve: span.chapterEnd ? null : (span.verseEnd ?? null) })
    : r?.verse
      ? readerHref({ v: r.verse.version.code, b: r.verse.ref.book, c: r.verse.ref.chapter, vs: r.verse.ref.verseStart ?? null, ve: r.verse.ref.chapterEnd ? null : (r.verse.ref.verseEnd ?? null) })
      : '/hoy/';
  return (
    <section className="mb-8" data-testid="today-card" aria-label="Evangelio del día">
      <LiturgyHeader day={day} compact />
      <Link href={href} className="tap mt-3 block rounded-md border border-line bg-surface p-4 shadow-card" aria-label={href === '/hoy/' ? 'Abrir Hoy' : `Leer ${title ?? ''}`}>
        <p className="label-lit">{g ? 'Evangelio del día' : 'Versículo del día'}</p>
        {title ? (
          <>
            <p className="mt-1 font-serif text-[1.2rem] font-semibold leading-snug">{title}</p>
            {text && <p className="mt-1.5 font-serif text-[16.5px] leading-relaxed text-fg/90">{text}</p>}
            <p className="mt-3 text-[14px] font-semibold text-lit-text">Leer</p>
          </>
        ) : (
          q.isSuccess ? (
            <p className="mt-1.5 text-[14px] text-muted">Descarga el ciclo del versículo del día en Contenido.</p>
          ) : (
            // Misma altura que la tarjeta cargada (título + 4 líneas de texto + «Leer»), para que el Inicio no salte.
            <span role="status" className="block">
              <span className="sr-only">Cargando…</span>
              <span className="mt-1 flex h-[1.65rem] items-center"><Skeleton className="h-[1.1rem] w-28 rounded-md" /></span>
              <span className="mt-1.5 block">
                {['w-full', 'w-full', 'w-11/12', 'w-2/3'].map((w, i) => (
                  <span key={i} className="flex h-[1.625em] items-center font-serif text-[16.5px] leading-relaxed"><Skeleton className={`h-[0.7em] ${w}`} /></span>
                ))}
              </span>
              <span className="mt-3 flex h-[21px] items-center"><Skeleton className="h-3.5 w-12" /></span>
            </span>
          )
        )}
      </Link>
    </section>
  );
}
