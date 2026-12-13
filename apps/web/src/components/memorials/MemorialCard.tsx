'use client';
/** Tarjeta de Inicio «En memoria» (desactivada por defecto): el próximo aniversario o una invitación a rezar. */
import { useToday } from '@/hooks/useToday';
import { useMemorials } from '@/hooks/useMemorials';
import { upcomingAnniversaries, whenLabel } from '@/lib/memorials/memorials';
import { SmallTile } from '../home/SmallCards';
import { ArtCard } from '../ui';

const ART = ['saint:fieles-difuntos', 'category:difuntos'] as const;

function useNext() {
  const rows = useMemorials();
  const today = useToday();
  const next = rows && today ? upcomingAnniversaries(rows, today, 30)[0] : undefined;
  return { rows, next };
}

export function MemorialCard({ className = '' }: { className?: string }) {
  const { rows, next } = useNext();
  const subtitle = next ? `${whenLabel(next.inDays)}: aniversario de ${next.row.name}` : rows?.length ? 'Reza hoy por quienes encomiendas' : 'Recuerda a tus difuntos en la oración';
  return (
    <div className={className}>
      <ArtCard artKey={[...ART]} size="hero" label="En memoria" title="Dales, Señor, el descanso eterno" subtitle={subtitle} href="/en-memoria/" />
    </div>
  );
}

export function SmallMemorial() {
  const { next } = useNext();
  return <SmallTile artKey={[...ART]} label="En memoria" title={next ? next.row.name : 'Por los difuntos'} subtitle={next ? whenLabel(next.inDays) : 'Oración de hoy'} href="/en-memoria/" />;
}
