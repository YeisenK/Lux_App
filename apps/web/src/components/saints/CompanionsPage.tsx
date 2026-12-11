'use client';
/** /santos/: «Santos que te acompañan», el espacio personal (santo del año, personales, sacramentos, historial y próximas fiestas). */
import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { Saint } from '@bc/shared';
import { useCompanions } from '@/hooks/useCompanions';
import { useSaintCatalog } from '@/hooks/useSaints';
import { useSettings } from '@/hooks/useSettings';
import { useToday } from '@/hooks/useToday';
import { liturgyOptionsOf } from '@/lib/daily/mass';
import type { SaintCompanionRow } from '@/lib/db';
import { RANK_LABEL } from '@/lib/saints/catalog';
import {
  baptismOf, calendarYearPeriod, confirmationOf, currentYearSaint, deleteHistoryEntry, endYearSaint, otherCompanions, RELATION_LABEL, removeRelation, renewalNotice, renewYearSaint, twelveMonthsPeriod, yearHistory,
} from '@/lib/saints/companions';
import { activeSaintIds, canonicalSaint, feastLabel, periodLabel, saintArt, saintPageHref, upcomingFeasts } from '@/lib/saints/view';
import { toast, toastError } from '@/lib/toast';
import { Modal } from '../Modal';
import { ArtCard, EmptyState, ListGroup, ListRow, Loading, PageHeader, Section } from '../ui';
import { ChooseSaintSheet } from './ChooseSaintSheet';
import { FeastNotice } from './FeastNotice';
import { CommunionNote } from './SaintBits';

const HERE = '/santos/';
const longDay = (iso: string) => new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));

export function CompanionsPage() {
  const rows = useCompanions();
  const cat = useSaintCatalog().data;
  const today = useToday();
  const { settings } = useSettings();
  const [edit, setEdit] = useState<{ saint: Saint; relation: SaintCompanionRow['relation'] } | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; text: string; action: string; run: () => Promise<unknown> } | null>(null);
  const feasts = useMemo(() => (rows && cat && today ? upcomingFeasts(cat, activeSaintIds(rows, today), today, liturgyOptionsOf(settings)).slice(0, 5) : []), [rows, cat, today, settings]);

  if (!rows || !cat || !today) return <Loading header rows={5} />;
  const year = currentYearSaint(rows, today);
  const yearSaint = year ? canonicalSaint(cat, year.saintId) : undefined;
  const renew = renewalNotice(rows, today);
  const history = yearHistory(rows, today);
  // Un santo con varias relaciones aparece una sola vez.
  const personal = new Map<string, SaintCompanionRow[]>();
  for (const r of otherCompanions(rows)) personal.set(r.saintId, [...(personal.get(r.saintId) ?? []), r]);

  const run = (p: Promise<unknown>, ok?: string) => void p.then(() => ok && toast(ok)).catch(() => toastError('No se pudo guardar. Inténtalo de nuevo.'));
  const sacrament = (kind: 'confirmation' | 'baptism', row: SaintCompanionRow | null) => (
    <ListRow
      icon={kind === 'confirmation' ? 'dove' : 'star'}
      title={row ? row.name : kind === 'confirmation' ? 'Mi santo de confirmación' : 'El santo de mi nombre'}
      detail={row ? RELATION_LABEL[kind] : kind === 'confirmation' ? 'Regístralo o descubre uno' : 'Según tu nombre de bautismo'}
      href={row ? saintPageHref(row.saintId, HERE) : `/santos/explorar/?para=${kind}`}
    />
  );

  return (
    <div data-testid="companions">
      <PageHeader back="/mas/" title="Santos que te acompañan" subtitle="Hermanos en la fe de quienes aprender y a quienes pedir que recen contigo." />

      {year ? (
        <Section title="Mi santo del año">
          <ArtCard artKey={yearSaint ? saintArt(yearSaint) : `saint:${year.saintId}`} size="wide" href={saintPageHref(year.saintId, HERE)} label={periodLabel(year)} title={year.name} subtitle={yearSaint ? feastLabel(yearSaint, settings.calendar) : undefined} />
          {yearSaint && (
            <div className="mt-4 max-w-[68ch]">
              <p className="font-serif text-[17px] leading-relaxed">{yearSaint.summary}</p>
              {yearSaint.profile && <p className="mt-3 border-l-2 border-lit pl-4 font-serif text-[16px] italic leading-relaxed">{yearSaint.profile.teaching}</p>}
            </div>
          )}
          {year.reason && <p className="mt-3 text-[14px] text-muted"><span className="font-semibold">Por qué lo elegí:</span> {year.reason}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`${saintPageHref(year.saintId, HERE)}#oraciones`} className="btn btn-primary">Rezar con {year.name}</Link>
            <Link href={saintPageHref(year.saintId, HERE)} className="btn">Su vida</Link>
            {yearSaint && <button type="button" className="btn" onClick={() => setEdit({ saint: yearSaint, relation: 'year' })}>Periodo y motivo</button>}
            <button type="button" className="btn" onClick={() => setConfirm({ title: `Terminar el año con ${year.name}`, text: 'Pasará a tu historial. Podrás elegir a otro santo cuando quieras.', action: 'Terminar', run: () => endYearSaint(year.id, undefined, today) })}>Terminar</button>
          </div>
        </Section>
      ) : renew ? (
        <Section title="Mi santo del año">
          <div className="card">
            <p className="font-serif text-[18px]">{renew.name} te ha acompañado hasta ahora.</p>
            <p className="mt-1 text-[14px] text-muted">{periodLabel(renew)}. ¿Quieres seguir caminando con él o ella, o conocer a otro santo?</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" onClick={() => run(renewYearSaint(renew.id, calendarYearPeriod(today)), 'Renovado')}>Renovar este año</button>
              <button type="button" className="btn" onClick={() => run(renewYearSaint(renew.id, twelveMonthsPeriod(today)), 'Renovado')}>Renovar doce meses</button>
              <Link href="/santos/descubrir/" className="btn">Descubrir a otro</Link>
            </div>
          </div>
        </Section>
      ) : (
        <Section>
          <EmptyState icon="star" title="Elige un santo para este año" action={<div className="flex flex-wrap justify-center gap-2"><Link href="/santos/descubrir/" className="btn btn-primary">Descubre a tu santo amigo</Link><Link href="/santos/explorar/" className="btn">Explorar el catálogo</Link></div>}>
            Conoce su vida, aprende de sus virtudes y pide su intercesión. Puedes cambiarlo cuando quieras.
          </EmptyState>
        </Section>
      )}

      {(year || renew) && (
        <Section>
          <ListGroup>
            <ListRow icon="star" title="Descubre a tu santo amigo" detail="Un recorrido breve por virtudes, situaciones e intereses" href="/santos/descubrir/" />
            <ListRow icon="book" title="Explorar santos" detail="Por nombre, fecha, virtud, época o vocación" href="/santos/explorar/" />
          </ListGroup>
        </Section>
      )}

      {personal.size > 0 && (
        <Section title="Mis santos personales">
          <ListGroup>
            {[...personal.entries()].map(([id, rs]) => {
              const s = canonicalSaint(cat, id);
              return (
                <div key={id} className="px-4 py-3" data-testid="personal-saint">
                  <Link href={saintPageHref(id, HERE)} className="tap block text-[16px] font-medium">{rs[0]!.name}{s && <span className="block text-[13px] font-normal text-muted">{feastLabel(s, settings.calendar)}</span>}</Link>
                  <ul className="mt-1">
                    {rs.map((r) => (
                      <li key={r.id} className="flex min-h-[44px] items-center justify-between gap-3 text-[14px]">
                        <span className="min-w-0">{RELATION_LABEL[r.relation]}{r.reason && <span className="block text-[13px] text-muted">{r.reason}</span>}</span>
                        <span className="flex shrink-0">
                          {s && <button type="button" className="tap min-h-[44px] px-2 text-[13px] text-accent" aria-label={`Editar: ${r.name}, ${RELATION_LABEL[r.relation]}`} onClick={() => setEdit({ saint: s, relation: r.relation })}>Editar</button>}
                          <button type="button" className="tap min-h-[44px] px-2 text-[13px] text-muted" aria-label={`Quitar: ${r.name}, ${RELATION_LABEL[r.relation]}`} onClick={() => setConfirm({ title: `Quitar a ${r.name}`, text: `Dejará de figurar como «${RELATION_LABEL[r.relation]}».`, action: 'Quitar', run: () => removeRelation(r.id) })}>Quitar</button>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </ListGroup>
        </Section>
      )}

      <Section title="Confirmación y bautismo">
        <ListGroup>
          {sacrament('confirmation', confirmationOf(rows))}
          {sacrament('baptism', baptismOf(rows))}
        </ListGroup>
        <p className="mt-2 text-[13px] text-muted">Forman parte de tu historia y no cambian al elegir otro santo del año.</p>
      </Section>

      {feasts.length > 0 && (
        <Section title="Próximas fiestas">
          <ListGroup>
            {feasts.map((f) => (
              <ListRow key={`${f.iso}-${f.saint.id}`} title={f.saint.name} href={saintPageHref(f.saint.id, HERE)}
                detail={`${longDay(f.iso)} · ${f.celebration.rank === 'none' ? 'Sin celebración en tu calendario litúrgico' : f.celebrated ? RANK_LABEL[f.celebration.rank] : 'Este año prevalece otra celebración'}`} />
            ))}
          </ListGroup>
          <FeastNotice />
        </Section>
      )}

      {history.length > 0 && (
        <Section title="Mi historial">
          <ListGroup>
            {history.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-3" data-testid="year-history">
                <Link href={saintPageHref(r.saintId, HERE)} className="tap min-w-0 flex-1">
                  <span className="block text-[16px] font-medium">{r.name}</span>
                  <span className="block text-[13px] text-muted">{periodLabel(r)}</span>
                  {r.reason && <span className="mt-0.5 block text-[13px] text-muted">{r.reason}</span>}
                </Link>
                <button type="button" className="tap min-h-[44px] px-2 text-[13px] text-muted" aria-label={`Borrar a ${r.name} del historial`} onClick={() => setConfirm({ title: `Borrar a ${r.name} del historial`, text: 'Se perderá este recuerdo, con su periodo y su motivo.', action: 'Borrar', run: () => deleteHistoryEntry(r.id, undefined, today) })}>Borrar</button>
              </div>
            ))}
          </ListGroup>
        </Section>
      )}

      <CommunionNote />

      {edit && <ChooseSaintSheet saint={edit.saint} initial={edit.relation} open onClose={() => setEdit(null)} />}
      <Modal open={!!confirm} onClose={() => setConfirm(null)} title={confirm?.title ?? ''} variant="dialog">
        <p className="mb-5 text-[15px]">{confirm?.text}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" onClick={() => { if (confirm) run(confirm.run()); setConfirm(null); }}>{confirm?.action}</button>
          <button type="button" className="btn" onClick={() => setConfirm(null)}>Cancelar</button>
        </div>
      </Modal>
    </div>
  );
}
