'use client';
/** Biblioteca de oraciones: /oraciones/?cat=<id> (una categoría) o todas agrupadas por categoría. */
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import type { Prayer, PrayerMoment } from '@bc/shared';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { useSettings } from '@/hooks/useSettings';
import { SimplePrayers } from '../simple/SimplePrayers';
import { ArtHeader, Tabs, EmptyState, ListGroup, ListRow, Loading, MOMENT_LABEL, ScreenHeader, Section } from '../ui';
import { detailOf } from './PrayerReader';

const MOMENTS: PrayerMoment[] = ['morning', 'midday', 'afternoon', 'night'];

export function PrayerLibrary() {
  const params = useSearchParams();
  const catId = params.get('cat');
  const { settings } = useSettings();
  const { data: cat, isLoading } = usePrayerCatalog();
  const [moment, setMoment] = useState<PrayerMoment | null>(null);

  if (settings.simpleMode && !catId && !params.get('todas')) return <SimplePrayers />;
  if (isLoading) return <Loading header back rows={6} />;
  if (!cat || cat.empty) {
    return (
      <div className="mx-auto max-w-read">
        <ScreenHeader back="/orar/" title="Oraciones" actions={<Link href="/oraciones/santos/" className="tap inline-flex min-h-[44px] items-center rounded-lg px-4 text-[14px] ring-1 ring-line hover:bg-sunken">Por santo</Link>} />
        <EmptyState icon="candle" title="Preparando el devocionario…">Las oraciones aún no están disponibles. Vuelve en unos instantes.</EmptyState>
      </div>
    );
  }

  const current = catId ? cat.categories.find((c) => c.id === catId) : undefined;
  const visible = (p: Prayer) => !moment || (p.moments ?? []).some((m) => m === moment || m === 'any');
  const byCat = (id: string) => cat.prayers.filter((p) => p.categories.includes(id) && visible(p)).sort((a, b) => a.title.localeCompare(b.title, 'es'));
  const groups = (current ? [current] : cat.categories).map((c) => ({ c, list: byCat(c.id) })).filter((g) => g.list.length);

  return (
    <div className="mx-auto max-w-read">
      <ArtHeader
        artKey={current ? `category:${current.id}` : 'home:default'}
        back="/orar/"
        title={current?.title ?? 'Oraciones'}
        subtitle={current?.description ?? 'Todas las oraciones del devocionario, por categorías.'}
      />
      {catId && !current && <p className="mb-4 rounded-lg bg-sunken px-4 py-3 text-sm text-muted">No existe esa categoría; te mostramos todas.</p>}

      <Tabs
        className="mb-6"
        variant="underline"
        semantics="filter"
        bleed
        label="Filtrar por momento del día"
        value={moment ?? 'all'}
        onChange={(v) => setMoment(v === 'all' ? null : (v as NonNullable<typeof moment>))}
        options={[{ value: 'all', label: 'Todas' }, ...MOMENTS.map((m) => ({ value: m as string, label: MOMENT_LABEL[m] }))]}
      />

      {groups.length === 0 ? (
        <EmptyState icon="hands" title="Nada para este momento">Prueba con otro momento del día o elige «Todas».</EmptyState>
      ) : (
        groups.map(({ c, list }) => (
          <Section key={c.id} title={current ? undefined : c.title}>
            <ListGroup>
              {list.map((p) => (
                <ListRow key={p.id} title={p.title} detail={detailOf(p.nature, p.minutes)} href={`/oracion/?id=${encodeURIComponent(p.id)}`} />
              ))}
            </ListGroup>
          </Section>
        ))
      )}
    </div>
  );
}
