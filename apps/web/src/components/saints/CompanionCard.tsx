'use client';
/** Los santos de la persona fuera de su sección: tarjetas de Inicio (opcionales) y fila discreta en Mi espacio. */
import Link from 'next/link';
import { useId, useState } from 'react';
import { useCompanions } from '@/hooks/useCompanions';
import { useSaintCatalog } from '@/hooks/useSaints';
import { useSettings } from '@/hooks/useSettings';
import { useToday } from '@/hooks/useToday';
import { currentYearSaint } from '@/lib/saints/companions';
import { pickForCard, SAINT_CARDS, saintsForCard, type SaintCardId } from '@/lib/saints/homeCards';
import { canonicalSaint, saintArt, saintPageHref } from '@/lib/saints/view';
import { SmallTile } from '../home/SmallCards';
import { Modal } from '../Modal';
import { ArtCard, ListGroup, ListRow } from '../ui';

function useCardSaint(card: SaintCardId) {
  const rows = useCompanions();
  const cat = useSaintCatalog().data;
  const today = useToday();
  const { settings, update } = useSettings();
  const fixed = settings.homeSaints?.[card] ?? null;
  const list = rows && today ? saintsForCard(rows, card, today) : [];
  const row = today ? pickForCard(list, today, fixed) : null;
  const choose = (id: string | null) => {
    const next = { ...settings.homeSaints };
    if (id) next[card] = id;
    else delete next[card];
    update({ homeSaints: next });
  };
  return { ready: !!rows && !!today, list, row, fixed: list.some((r) => r.saintId === fixed) ? fixed : null, choose, saint: row ? canonicalSaint(cat, row.saintId) : undefined };
}

export function CompanionCard({ card = 'companero', className = '' }: { card?: SaintCardId; className?: string }) {
  const { ready, list, row, fixed, choose, saint } = useCardSaint(card);
  const [open, setOpen] = useState(false);
  const name = useId();
  if (!ready) return null;
  const def = SAINT_CARDS[card];
  if (!row) return <div className={className}><ListGroup><ListRow icon="star" title={def.empty.title} detail={def.empty.detail} href={def.empty.href} /></ListGroup></div>;
  const option = 'flex min-h-[48px] cursor-pointer items-center gap-3 px-4 py-2 text-[15px] hover:bg-sunken/60';
  return (
    <section className={className} aria-label={def.label} data-testid={`saint-card-${card}`}>
      <ArtCard artKey={saint ? saintArt(saint) : `saint:${row.saintId}`} size="wide" label={def.label} title={row.name} subtitle={saint?.profile?.teaching ?? saint?.summary} href={saintPageHref(row.saintId, '/')} />
      <div className="mt-1 flex items-center justify-between text-[13px]">
        {list.length > 1 ? <button type="button" className="tap min-h-[44px] pr-4 text-accent" onClick={() => setOpen(true)}>{fixed ? 'Cambiar de santo' : 'Uno distinto cada día'}</button> : <span />}
        <Link href="/santos/" className="tap inline-flex min-h-[44px] items-center text-accent">Mis santos</Link>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="¿A quién mostrar aquí?">
        <fieldset className="divide-y divide-line overflow-hidden rounded-md border border-line">
          <legend className="sr-only">Santo de esta tarjeta</legend>
          {[{ saintId: null, name: 'Uno distinto cada día' }, ...list].map((r) => (
            <label key={r.saintId ?? 'auto'} className={option}>
              <input type="radio" name={name} checked={fixed === r.saintId} onChange={() => choose(r.saintId)} className="h-5 w-5 accent-[rgb(var(--accent-fill))]" />
              {r.name}
            </label>
          ))}
        </fieldset>
        <button type="button" className="btn btn-primary mt-5 w-full" onClick={() => setOpen(false)}>Listo</button>
      </Modal>
    </section>
  );
}

export function SmallCompanion({ card }: { card: SaintCardId }) {
  const { ready, row, saint } = useCardSaint(card);
  const def = SAINT_CARDS[card];
  if (!ready || !row) return <SmallTile title={def.empty.title} subtitle={def.empty.detail} href={def.empty.href} />;
  return <SmallTile artKey={saint ? saintArt(saint) : `saint:${row.saintId}`} label={def.label} title={row.name} href={saintPageHref(row.saintId, '/')} />;
}

export function CompanionRow() {
  const rows = useCompanions();
  const today = useToday();
  const row = rows && today ? currentYearSaint(rows, today) : null;
  if (!row) return null;
  return <div className="mb-6"><ListGroup><ListRow icon="star" title={row.name} detail="Te acompaña este año" href="/santos/" /></ListGroup></div>;
}
