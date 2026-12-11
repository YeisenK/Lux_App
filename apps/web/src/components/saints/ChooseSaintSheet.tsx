'use client';
/** Hoja para elegir a un santo: qué relación, durante cuánto tiempo (santo del año) y, si se quiere, por qué. */
import { useEffect, useId, useState } from 'react';
import type { Saint } from '@bc/shared';
import { useCompanions } from '@/hooks/useCompanions';
import { useToday } from '@/hooks/useToday';
import type { CompanionRelation } from '@/lib/db';
import {
  addRelation, calendarYearPeriod, chooseYearSaint, COMPANION_RELATIONS, currentYearSaint, customPeriod, RELATION_LABEL, setSacramentSaint, todayLocal, twelveMonthsPeriod,
  type FreeRelation, type Period,
} from '@/lib/saints/companions';
import { periodLabel } from '@/lib/saints/view';
import { toast } from '@/lib/toast';
import { Modal } from '../Modal';
import { Banner } from '../ui';

type Span = 'calendar' | 'twelve' | 'custom';

export function ChooseSaintSheet({ saint, open, onClose, initial = 'year' }: { saint: Saint; open: boolean; onClose: () => void; initial?: CompanionRelation }) {
  const rows = useCompanions() ?? [];
  const today = useToday() ?? todayLocal();
  const [relation, setRelation] = useState<CompanionRelation>(initial);
  const [span, setSpan] = useState<Span>('calendar');
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const uid = useId();
  const year = currentYearSaint(rows, today);
  const existing = relation === 'year' ? (year?.saintId === saint.id ? year : undefined) : rows.find((r) => r.saintId === saint.id && r.relation === relation);

  // Al abrir (o cambiar de relación) se parte de lo ya guardado: guardar sin tocar el motivo no lo borra.
  useEffect(() => {
    if (!open) return;
    const mine = year?.saintId === saint.id ? year : undefined;
    setRelation(initial);
    // En el último trimestre el año natural ya casi termina: se proponen doce meses.
    setSpan(mine ? 'custom' : Number(today.slice(5, 7)) >= 10 ? 'twelve' : 'calendar');
    setFrom(mine?.from ?? today);
    setTo(mine?.to ?? '');
    setError(null);
  }, [open, initial, year?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) setReason(existing?.reason ?? ''); }, [open, existing?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const replaced = relation === 'year' ? (year && year.saintId !== saint.id ? year.name : null)
    : relation === 'confirmation' || relation === 'baptism' ? (rows.find((r) => r.relation === relation && r.saintId !== saint.id)?.name ?? null) : null;

  const save = async () => {
    setError(null);
    setBusy(true);
    try {
      const base = { saintId: saint.id, name: saint.name, reason };
      if (relation === 'year') {
        const period: Period = span === 'calendar' ? calendarYearPeriod(today) : span === 'twelve' ? twelveMonthsPeriod(today) : customPeriod(from, to);
        if (period.to < today) throw new Error('El periodo ya ha terminado. Elige una fecha de fin posterior a hoy.');
        await chooseYearSaint({ ...base, period }, undefined, today);
      } else if (relation === 'confirmation' || relation === 'baptism') await setSacramentSaint(relation, base);
      else await addRelation({ ...base, relation: relation as FreeRelation });
      toast(`${saint.name}: ${RELATION_LABEL[relation].toLowerCase()}`);
      onClose();
    } catch (e) {
      setError((e as Error).message || 'No se pudo guardar. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  const radio = 'flex min-h-[48px] cursor-pointer items-center gap-3 px-4 py-2 text-[15px] hover:bg-sunken/60';
  return (
    <Modal open={open} onClose={onClose} title={`Elegir a ${saint.name}`}>
      <form onSubmit={(e) => { e.preventDefault(); void save(); }} data-testid="choose-saint">
        <fieldset className="mb-5">
          <legend className="mb-2 text-[14px] font-semibold">¿Qué lugar tiene en tu vida?</legend>
          <div className="divide-y divide-line overflow-hidden rounded-md border border-line">
            {COMPANION_RELATIONS.map((r) => (
              <label key={r} className={radio}>
                <input type="radio" name={`${uid}-rel`} value={r} checked={relation === r} onChange={() => setRelation(r)} className="h-5 w-5 accent-[rgb(var(--accent-fill))]" />
                {RELATION_LABEL[r]}
              </label>
            ))}
          </div>
        </fieldset>

        {relation === 'year' && (
          <fieldset className="mb-5">
            <legend className="mb-2 text-[14px] font-semibold">¿Durante cuánto tiempo?</legend>
            <div className="divide-y divide-line overflow-hidden rounded-md border border-line">
              {([['calendar', `Este año (${today.slice(0, 4)})`], ['twelve', 'Doce meses desde hoy'], ['custom', 'Otras fechas']] as [Span, string][]).map(([v, l]) => (
                <label key={v} className={radio}>
                  <input type="radio" name={`${uid}-span`} checked={span === v} onChange={() => setSpan(v)} className="h-5 w-5 accent-[rgb(var(--accent-fill))]" />
                  {l}
                </label>
              ))}
            </div>
            {span === 'custom' ? (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <label className="text-[13px] text-muted">Desde<input type="date" required className="input mt-1" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
                <label className="text-[13px] text-muted">Hasta<input type="date" required min={from} className="input mt-1" value={to} onChange={(e) => setTo(e.target.value)} /></label>
              </div>
            ) : <p className="mt-2 text-[13px] text-muted">{periodLabel(span === 'calendar' ? calendarYearPeriod(today) : twelveMonthsPeriod(today))}</p>}
          </fieldset>
        )}

        <label className="mb-1 block text-[14px] font-semibold" htmlFor={`${uid}-why`}>¿Por qué lo eliges? <span className="font-normal text-muted">(opcional)</span></label>
        <textarea id={`${uid}-why`} className="input mb-1 min-h-[88px] py-2.5" maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Quiero aprender de su humildad…" />
        <p className="mb-4 text-[12.5px] text-muted">Es privado: nunca aparece al compartir ni en los avisos.</p>

        {replaced && (
          <Banner className="mb-4">
            {relation === 'year' ? `${replaced} dejará de ser tu santo del año y pasará a tu historial.` : `Sustituirá a ${replaced}.`}
          </Banner>
        )}
        {error && <Banner tone="error" className="mb-4">{error}</Banner>}
        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <button type="submit" className="btn btn-primary flex-1" disabled={busy}>{existing ? 'Guardar cambios' : 'Elegir'}</button>
          <button type="button" className="btn flex-1" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </Modal>
  );
}
