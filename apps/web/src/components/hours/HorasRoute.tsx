'use client';
/**
 * /horas/: elige fecha y hora (sugerida por la hora local) y abre el reproductor paso a paso.
 * Cabecera con el día litúrgico, selector de hora en una fila y botón principal; los ajustes (idioma, invitatorio,
 * salmodia complementaria) viven en una hoja que se abre con el botón de la cabecera.
 */
import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HOURS_NOTICE, HOUR_IDS, HOUR_LABEL, hoursFor, suggestHour, type HourId } from '@bc/shared';
import { useSettings } from '@/hooks/useSettings';
import { formatLongDate, prayerDayIso, shiftIso } from '@/lib/daily/date';
import { ensureHoursPack } from '@/lib/hours/pack';
import { getHoursPrefs, getHoursProgress, setHoursPrefs, type HoursPrefs } from '@/lib/hours/prefs';
import { Banner, EmptyState, IconButton, ListGroup, PageHeader, PrayerScreen, Tabs, Toggle } from '../ui';
import { ChevronLeft, ChevronRight } from '../Icons';
import { PlayIcon } from '../icons/Sacred';
import { Modal } from '../Modal';
import { HoursPlayer } from './HoursPlayer';

export const HOURS_PACK_KEY = ['hours-pack'] as const;

export function HorasRoute() {
  const { settings } = useSettings();
  const qc = useQueryClient();
  const pack = useQuery({ queryKey: HOURS_PACK_KEY, queryFn: () => ensureHoursPack(), staleTime: Infinity });
  const [date, setDate] = useState<string | null>(null);
  const [hour, setHour] = useState<HourId>('lauds');
  const [prefs, setPrefs] = useState<HoursPrefs | null>(null);
  const [playing, setPlaying] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [resume, setResume] = useState<{ key: string; step: number } | null>(null);
  useEffect(() => {
    setDate(prayerDayIso(settings.timeZone));
    setHour(suggestHour(new Date().getHours()));
    setPrefs(getHoursPrefs());
    setResume(getHoursProgress());
  }, [settings.timeZone]);

  const plan = useMemo(() => (pack.data && date ? hoursFor(date, hour, settings.calendar, pack.data, { invitatory: prefs?.invitatory ?? true, complementary: prefs?.complementary ?? false }) : null), [pack.data, date, hour, settings.calendar, prefs]);
  const update = (p: Partial<HoursPrefs>) => { setHoursPrefs(p); setPrefs((x) => ({ ...(x as HoursPrefs), ...p })); };

  if (playing && plan && pack.data && prefs) {
    return <HoursPlayer plan={plan} pack={pack.data} prefs={prefs} onPrefs={update} startStep={resume?.key === `${date}|${hour}` ? resume.step : 0} onExit={() => { setPlaying(false); setResume(getHoursProgress()); void qc.invalidateQueries({ queryKey: HOURS_PACK_KEY }); }} />;
  }
  const today = prayerDayIso(settings.timeZone);
  const resuming = !!date && resume?.key === `${date}|${hour}` && resume.step > 0;
  const week = plan ? ['I', 'II', 'III', 'IV'][plan.psalterWeek - 1] : null;
  return (
    <PrayerScreen focus>
      <div className="mx-auto max-w-read">
        <PageHeader
          back="/orar/"
          title="Oración de las Horas"
          className="!mb-4"
          actions={<IconButton label="Ajustes de las Horas" onClick={() => setSettingsOpen(true)} className="-mr-2"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg></IconButton>}
        />
        {pack.isLoading || !date ? <p className="text-muted">Preparando el breviario…</p> : !pack.data ? (
          <EmptyState title="El breviario aún no está disponible">El paquete de la Oración de las Horas no se ha instalado todavía en este dispositivo.</EmptyState>
        ) : (
          <>
            {/* Día litúrgico */}
            <section aria-label="Día litúrgico" className="mb-5 flex items-center gap-1 rounded-lg bg-surface/60 py-3 pl-4 pr-1 ring-1 ring-line">
              <div className="min-w-0 flex-1">
                <p className="eyebrow">{date === today ? 'Hoy' : 'Otro día'}</p>
                <p className="h-card mt-0.5">{formatLongDate(date)}</p>
                {plan && <p className="mt-0.5 text-[14px] font-medium text-accent">{plan.title}</p>}
                {plan && <p className="t-meta mt-0.5">{plan.seasonName} · semana {week} del salterio</p>}
              </div>
              <div className="flex shrink-0 items-center">
                <IconButton label="Día anterior" onClick={() => setDate(shiftIso(date, -1))}><ChevronLeft /></IconButton>
                <IconButton label="Día siguiente" onClick={() => setDate(shiftIso(date, 1))}><ChevronRight /></IconButton>
              </div>
            </section>
            {date !== today && <button type="button" onClick={() => setDate(today)} className="tap -mt-3 mb-4 inline-flex min-h-[44px] items-center rounded-lg px-1 text-[14px] font-medium text-lit-text">Volver a hoy</button>}

            <Tabs className="mb-5" variant="underline" semantics="filter" bleed label="Hora" value={hour} onChange={setHour} options={HOUR_IDS.map((h) => ({ value: h, label: HOUR_LABEL[h] }))} />

            {plan && !plan.available && <Banner tone="warn">{plan.unavailableReason}</Banner>}
            {plan?.eve && <p className="mb-3 text-[13px] text-accent">I Vísperas de {plan.title}</p>}
            {plan?.notes.map((n) => <p key={n} className="t-meta mb-2">{n}</p>)}

            <button type="button" disabled={!plan?.available} onClick={() => setPlaying(true)} className="btn btn-primary mt-3 !min-h-[60px] w-full !rounded-lg text-[1.05rem] shadow-card">
              <PlayIcon size={20} /> {resuming ? 'Continuar' : 'Rezar'} {HOUR_LABEL[hour]}
            </button>
            {plan?.available && <p className="t-meta mt-2 text-center">{plan.parts.length} partes · {LANG_LABEL[prefs?.lang ?? 'es']}</p>}

            <p className="t-meta mt-10 text-[12px]">{HOURS_NOTICE}</p>
          </>
        )}
      </div>

      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Ajustes de las Horas">
        <p className="eyebrow mb-2">Idioma</p>
        <Tabs className="mb-5" variant="segmented" semantics="filter" fill label="Idioma" value={prefs?.lang ?? 'es'} onChange={(v) => update({ lang: v })} options={[{ value: 'es', label: 'Español' }, { value: 'la', label: 'Latín' }, { value: 'both', label: 'Ambos' }]} />
        <ListGroup>
          <Toggle checked={!!prefs?.invitatory} onChange={(v) => update({ invitatory: v })} label="Invitatorio" detail="Salmo de entrada en el Oficio de lectura y en Laudes" />
          <Toggle checked={!!prefs?.complementary} onChange={(v) => update({ complementary: v })} label="Salmodia complementaria" detail="Salmos extra en Tercia, Sexta y Nona" />
        </ListGroup>
      </Modal>
    </PrayerScreen>
  );
}

const LANG_LABEL = { es: 'en español', la: 'en latín', both: 'en español y latín' } as const;
