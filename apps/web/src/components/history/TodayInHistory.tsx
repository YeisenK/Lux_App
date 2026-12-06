'use client';

import { SectionRowsSkeleton } from '../home/HomeSkeletons';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { historyYearLabel, type HistoryPack } from '@bc/shared';
import { useToday } from '@/hooks/useToday';
import { entriesForIso, formatMonthDay, historyHref, loadHistoryEnsured, monthDayOf } from '@/lib/history/catalog';
import { ListGroup, Section } from '../ui';

/**
 * «Hoy en la historia»: efemérides de la fecha de hoy del paquete `history.es`.
 * No muestra nada si no hay paquete o ese día no tiene efemérides documentadas.
 * Para Inicio: `<TodayInHistory />` (opcional `limit`, `iso` y `initialPack` para pruebas).
 */
export function TodayInHistory({ limit = 3, iso, initialPack }: { limit?: number; iso?: string | null; initialPack?: HistoryPack | null }) {
  const today = useToday();
  const date = iso ?? today;
  const [pack, setPack] = useState<HistoryPack | null | undefined>(initialPack);

  useEffect(() => {
    if (initialPack !== undefined) return;
    let active = true;
    void loadHistoryEnsured()
      .then((p) => active && setPack(p))
      .catch(() => active && setPack(null));
    return () => {
      active = false;
    };
  }, [initialPack]);

  const all = useMemo(() => (pack ? entriesForIso(pack.entries, date) : []), [pack, date]);
  const md = monthDayOf(date);
  if (pack === undefined) return <SectionRowsSkeleton rows={limit} />;
  if (!md || all.length === 0) return null;
  const shown = all.slice(0, limit);

  return (
    <Section
      title="Hoy en la historia"
      action={<Link href="/historia/" className="inline-flex min-h-[44px] items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Ver todo</Link>}
      className="today-in-history"
    >
      <p className="mb-2 text-[13px] text-muted">{formatMonthDay(md)}</p>
      <ListGroup>
        <ul aria-label="Efemérides de la Iglesia">
          {shown.map((e) => (
            <li key={e.id} className="border-b border-line last:border-b-0">
              <Link
                href={historyHref(e.id, '/')}
                className="tap flex min-h-[56px] flex-col justify-center px-4 py-2 hover:bg-sunken/60 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
              >
                <span className="text-[13px] font-semibold tabular-nums text-accent">{historyYearLabel(e)}</span>
                <span className="text-[16px] font-medium leading-snug">{e.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </ListGroup>
      {all.length > shown.length && <p className="mt-2 text-[13px] text-muted">y {all.length - shown.length} más ese día</p>}
    </Section>
  );
}
