'use client';
/** Oraciones básicas del modo sencillo: una lista corta de botones grandes. */
import Link from 'next/link';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { SIMPLE_PRAYER_IDS } from '@/lib/settings';
import { ScreenHeader, Loading } from '../ui';
import { HandsIcon } from '../icons/Sacred';
import { BigButton } from './SimpleHome';

export function SimplePrayers() {
  const { data: cat, isLoading } = usePrayerCatalog();
  if (isLoading) return <div className="mx-auto max-w-xl"><Loading header back rows={5} /></div>;
  const list = cat ? SIMPLE_PRAYER_IDS.map((id) => cat.prayerById.get(id)).filter((p): p is NonNullable<typeof p> => !!p) : [];
  return (
    <div className="mx-auto max-w-xl">
      <ScreenHeader back="/" title="Oraciones" subtitle="Toca la oración que quieres rezar." />
      {list.length === 0 && <p>Las oraciones aún no están disponibles. Vuelve en unos instantes.</p>}
      <ul className="flex flex-col gap-4">
        {list.map((p) => (
          <li key={p.id}>
            <BigButton href={`/oracion/?id=${encodeURIComponent(p.id)}`} icon={<HandsIcon size={36} />} title={p.title} />
          </li>
        ))}
      </ul>
      <p className="mt-8 text-center">
        <Link href="/oraciones/?todas=1" className="btn">Ver todas las oraciones</Link>
      </p>
    </div>
  );
}
