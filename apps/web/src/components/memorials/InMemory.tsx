'use client';
/**
 * «En memoria» (/en-memoria/): las personas difuntas que alguien encomienda, la oración de hoy por ellas,
 * los próximos aniversarios y los caminos para rezar (Rosario, novenario, Misa). Todo es privado.
 */
import Link from 'next/link';
import { useState } from 'react';
import { useToday } from '@/hooks/useToday';
import { useMemorials } from '@/hooks/useMemorials';
import type { MemorialRow } from '@/lib/db';
import { formatMemorialDate, isSoulsSeason, joinNames, upcomingAnniversaries, whenLabel, yearsLabel } from '@/lib/memorials/memorials';
import { momentHref } from '../seasons/GraceMoment';
import { ArtHeader, EmptyState, ListGroup, ListRow, Section } from '../ui';
import { memorialGuideHref } from './MemorialGuide';
import { MemorialNotice } from './MemorialNotice';
import { MemorialSheet } from './MemorialSheet';

const REQUIEM = 'Dales, Señor, el descanso eterno,\ny brille para ellos la luz perpetua.\nDescansen en paz. Amén.';

export function InMemory() {
  const rows = useMemorials();
  const today = useToday();
  const [editing, setEditing] = useState<MemorialRow | null | 'new'>(null);
  const list = rows ?? [];
  const upcoming = today ? upcomingAnniversaries(list, today, 60) : [];
  const names = joinNames(list.map((r) => r.name));
  const season = !!today && isSoulsSeason(today);

  return (
    <div className="mx-auto max-w-read">
      <ArtHeader
        artKey="saint:fieles-difuntos"
        back="/orar/"
        eyebrow="Orar"
        title="En memoria"
        subtitle="Quienes nos precedieron con el signo de la fe. Encomiéndalos a Dios: la oración por los difuntos es una obra de misericordia."
      />

      {season && (
        <Link href={momentHref('difuntos-octava')} className="card-soft tap mb-6 block" data-testid="souls-season">
          <p className="eyebrow mb-1">Mes de los difuntos</p>
          <p className="h-section">Indulgencia del 1 al 8 de noviembre</p>
          <p className="mt-1 text-[14px] text-muted">Visita un cementerio y reza por los difuntos. Toca para ver cómo.</p>
        </Link>
      )}

      {rows === undefined ? (
        <div className="skeleton mb-8 h-40 rounded-lg" aria-hidden />
      ) : list.length === 0 ? (
        <EmptyState icon="candle" title="Recuerda a quienes ya partieron" action={<button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>Añadir a alguien</button>}>
          Escribe el nombre de tus difuntos para rezar por ellos cada día y recordar su aniversario. Solo tú lo ves.
        </EmptyState>
      ) : (
        <>
          <section className="card mb-8" aria-labelledby="today-prayer" data-testid="today-prayer">
            <p className="eyebrow mb-2" id="today-prayer">Oración de hoy</p>
            <p className="mb-3 text-[15px]">Señor, te encomiendo a <strong>{names}</strong>.</p>
            <p className="prayer-text whitespace-pre-line">{REQUIEM}</p>
            <p className="mt-3 text-[12.5px] text-muted">Súplica tradicional de la Misa de difuntos. <Link href="/oracion/?id=requiem-aeternam" className="text-accent">En latín y su origen</Link></p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={memorialGuideHref('hoy')} className="btn btn-primary" data-testid="guided-today">Rezar guiado, con voz</Link>
              <Link href={`${memorialGuideHref('hoy')}&tv=1`} className="btn">En la tele</Link>
            </div>
          </section>

          <Section title="A quienes encomiendas" action={<button type="button" className="tap min-h-[44px] text-[14px] font-medium text-accent" onClick={() => setEditing('new')}>Añadir</button>}>
            <ListGroup>
              {list.map((r) => (
                <ListRow
                  key={r.id}
                  icon="candle"
                  title={r.name}
                  detail={[r.relation, r.date && formatMemorialDate(r.date)].filter(Boolean).join(' · ') || undefined}
                  onClick={() => setEditing(r)}
                />
              ))}
            </ListGroup>
          </Section>

          {upcoming.length > 0 && (
            <Section title="Próximos aniversarios">
              <ListGroup>
                {upcoming.map((a) => (
                  <ListRow key={a.row.id} icon="sun" title={a.row.name} detail={[whenLabel(a.inDays), yearsLabel(a.years)].filter(Boolean).join(' · ')} href={memorialGuideHref('novenario', a.row.id)} />
                ))}
              </ListGroup>
              <p className="mt-2 px-1 text-[13px] text-muted">Es costumbre encargar una Misa por el difunto en su aniversario.</p>
            </Section>
          )}

          <Section title="Avisos">
            <MemorialNotice />
          </Section>
        </>
      )}

      <Section title="Rezar por ellos">
        <ListGroup>
          <ListRow icon="rosary" title="Rosario por los difuntos" detail="Con «Dales, Señor, el descanso eterno» tras cada misterio" href="/rosario/?difuntos=1" />
          <ListRow icon="rosary" title="Rosario de velorio" detail="Oración por el difunto, descanso eterno y De profundis" href="/rosario/?difuntos=velorio" />
          <ListRow icon="candle" title="Novenario guiado" detail="El día que toca, paso a paso y con voz" href={memorialGuideHref('novenario')} />
          <ListRow icon="book" title="La novena por los difuntos" detail="Todos los días, su origen y tu progreso" href="/novena/?id=por-los-difuntos" />
          <ListRow icon="book" title="Oraciones por los difuntos" detail="Descanso eterno, De profundis, por un familiar…" href="/oraciones/?cat=difuntos" />
          <ListRow icon="hands" title="En el duelo" detail="Novena de consuelo y esperanza" href="/novena/?id=duelo-esperanza" />
        </ListGroup>
      </Section>

      <Section title="Para entender">
        <ListGroup>
          <ListRow icon="dove" title="¿Por qué rezamos por los difuntos?" detail="Purgatorio, sufragios, Misa, indulgencias, noviembre y Día de Muertos" href="/en-memoria/entender/" />
        </ListGroup>
      </Section>

      <MemorialSheet open={editing !== null} row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
    </div>
  );
}
