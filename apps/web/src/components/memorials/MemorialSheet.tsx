'use client';
/** Hoja para añadir o editar a una persona difunta. Todo es privado; solo el nombre es obligatorio. */
import Link from 'next/link';
import { useEffect, useId, useState } from 'react';
import type { MemorialRow } from '@/lib/db';
import { addMemorial, isMemorialDate, NAME_MAX, NOTE_MAX, RELATION_MAX, removeMemorial, todayLocal, updateMemorial, validateMemorial } from '@/lib/memorials/memorials';
import { toast } from '@/lib/toast';
import { Modal } from '../Modal';
import { memorialGuideHref } from './MemorialGuide';
import { Banner } from '../ui';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function MemorialSheet({ open, onClose, row }: { open: boolean; onClose: () => void; row?: MemorialRow | null }) {
  const uid = useId();
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');
  const [note, setNote] = useState('');
  const [noYear, setNoYear] = useState(false);
  const [full, setFull] = useState('');
  const [month, setMonth] = useState('');
  const [day, setDay] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const today = todayLocal();

  useEffect(() => {
    if (!open) return;
    setName(row?.name ?? '');
    setRelation(row?.relation ?? '');
    setNote(row?.note ?? '');
    const d = row?.date ?? '';
    setNoYear(d.startsWith('--'));
    setFull(d && !d.startsWith('--') ? d : '');
    setMonth(d ? String(Number(d.slice(5, 7))) : '');
    setDay(d ? String(Number(d.slice(8, 10))) : '');
    setError(null);
    setConfirmDelete(false);
  }, [open, row]);

  const date = noYear ? (month && day ? `--${month.padStart(2, '0')}-${day.padStart(2, '0')}` : null) : full || null;

  const save = async () => {
    const input = { name, relation, note, date };
    const msg = validateMemorial(input, today) ?? (noYear && (month || day) && !(date && isMemorialDate(date)) ? 'Elige el día y el mes.' : null);
    if (msg) return setError(msg);
    setBusy(true);
    try {
      if (row) await updateMemorial(row.id, input);
      else await addMemorial(input);
      toast(row ? 'Cambios guardados' : `${name.trim()} está en «En memoria»`);
      onClose();
    } catch {
      setError('No se pudo guardar. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!row) return;
    await removeMemorial(row.id);
    toast(`${row.name} ya no está en la lista`);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={row ? `Editar: ${row.name}` : 'Añadir a alguien'}>
      <form onSubmit={(e) => { e.preventDefault(); void save(); }} data-testid="memorial-form">
        <label className="mb-1 block text-[14px] font-semibold" htmlFor={`${uid}-name`}>Nombre</label>
        <input id={`${uid}-name`} className="input mb-4" value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} autoComplete="off" data-autofocus placeholder="Como lo nombras al rezar" />

        <label className="mb-1 block text-[14px] font-semibold" htmlFor={`${uid}-rel`}>Quién era para ti <span className="font-normal text-muted">(opcional)</span></label>
        <input id={`${uid}-rel`} className="input mb-4" value={relation} maxLength={RELATION_MAX} onChange={(e) => setRelation(e.target.value)} autoComplete="off" placeholder="Mi abuela, un amigo, mi padre…" />

        <fieldset className="mb-4">
          <legend className="mb-1 text-[14px] font-semibold">Fecha de su partida <span className="font-normal text-muted">(opcional, para recordar el aniversario)</span></legend>
          {noYear ? (
            <div className="grid grid-cols-2 gap-3">
              <label className="text-[13px] text-muted">Día
                <select className="input mt-1" value={day} onChange={(e) => setDay(e.target.value)}>
                  <option value="">—</option>
                  {Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
                </select>
              </label>
              <label className="text-[13px] text-muted">Mes
                <select className="input mt-1" value={month} onChange={(e) => setMonth(e.target.value)}>
                  <option value="">—</option>
                  {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
              </label>
            </div>
          ) : (
            <input type="date" className="input" value={full} max={today} min="1850-01-01" onChange={(e) => setFull(e.target.value)} aria-label="Fecha de su partida" />
          )}
          <label className="mt-2 flex min-h-[44px] cursor-pointer items-center gap-3 text-[14px]">
            <input type="checkbox" checked={noYear} onChange={(e) => setNoYear(e.target.checked)} className="h-5 w-5 accent-[rgb(var(--accent-fill))]" />
            No recuerdo el año
          </label>
        </fieldset>

        <label className="mb-1 block text-[14px] font-semibold" htmlFor={`${uid}-note`}>Nota <span className="font-normal text-muted">(opcional)</span></label>
        <textarea id={`${uid}-note`} className="input mb-1 min-h-[88px] py-2.5" maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Un recuerdo, una intención…" />
        <p className="mb-4 text-[12.5px] text-muted">Todo es privado: no se comparte y los avisos no dicen su nombre salvo que lo actives.</p>

        {error && <Banner tone="error" className="mb-4">{error}</Banner>}
        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <button type="submit" className="btn btn-primary flex-1" disabled={busy}>{row ? 'Guardar cambios' : 'Añadir'}</button>
          <button type="button" className="btn flex-1" onClick={onClose}>Cancelar</button>
        </div>
        {row && (
          <div className="mt-6 border-t border-line pt-4">
            <Link href={memorialGuideHref('novenario', row.id)} className="btn w-full">Rezar el novenario por {row.name}</Link>
            {confirmDelete ? (
              <div className="mt-3 rounded-lg bg-sunken p-3">
                <p className="mb-2 text-[14px]">¿Quitar a {row.name} de la lista? Se borran también la fecha y la nota.</p>
                <div className="flex gap-2">
                  <button type="button" className="btn btn-danger flex-1" onClick={() => void remove()}>Quitar</button>
                  <button type="button" className="btn flex-1" onClick={() => setConfirmDelete(false)}>Cancelar</button>
                </div>
              </div>
            ) : (
              <button type="button" className="tap mt-2 min-h-[44px] w-full text-[14px] text-danger" onClick={() => setConfirmDelete(true)}>Quitar de la lista</button>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}
