'use client';
/** /horas/: elige fecha y hora (sugerida por la hora local) y abre el reproductor paso a paso. */
import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HOURS_NOTICE, HOUR_IDS, HOUR_LABEL, hoursFor, suggestHour, type HourId } from '@bc/shared';
import { useSettings } from '@/hooks/useSettings';
import { formatLongDate, prayerDayIso, shiftIso } from '@/lib/daily/date';
import { ensureHoursPack } from '@/lib/hours/pack';
import { getHoursPrefs, getHoursProgress, setHoursPrefs, type HoursPrefs } from '@/lib/hours/prefs';
import { Banner, EmptyState, IconButton, ListGroup, PageHeader, PrayerScreen, Section, Tabs, Toggle } from '../ui';
import { ChevronLeft, ChevronRight } from '../Icons';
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
  return (
    <PrayerScreen>
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Oración de las Horas" subtitle={HOURS_NOTICE} className="!mb-5" />
        {pack.isLoading || !date ? <p className="text-muted">Preparando el breviario…</p> : !pack.data ? (
          <EmptyState title="El breviario aún no está disponible">El paquete de la Oración de las Horas no se ha instalado todavía en este dispositivo.</EmptyState>
        ) : (
          <>
            <div className="mb-4 flex items-center gap-1">
              <div className="min-w-0 flex-1">
                <p className="h-card">{formatLongDate(date)}</p>
                {plan && <p className="t-meta">{plan.title} · semana {['I', 'II', 'III', 'IV'][plan.psalterWeek - 1]} del salterio</p>}
              </div>
              <IconButton label="Día anterior" onClick={() => setDate(shiftIso(date, -1))}><ChevronLeft /></IconButton>
              <IconButton label="Día siguiente" onClick={() => setDate(shiftIso(date, 1))} className="-mr-2"><ChevronRight /></IconButton>
            </div>
            <Tabs className="mb-5" variant="underline" semantics="filter" bleed label="Hora" value={hour} onChange={setHour} options={HOUR_IDS.map((h) => ({ value: h, label: HOUR_LABEL[h] }))} />
            {plan && !plan.available && <Banner tone="warn">{plan.unavailableReason}</Banner>}
            {plan?.eve && <p className="mb-3 text-[13px] text-accent">I Vísperas de {plan.title}</p>}
            {plan?.notes.map((n) => <p key={n} className="t-meta mb-2">{n}</p>)}
            <div className="mt-4 flex flex-col gap-3">
              <button type="button" disabled={!plan?.available} onClick={() => setPlaying(true)} className="btn btn-primary !min-h-[56px] !rounded-lg text-base">
                {resume?.key === `${date}|${hour}` && resume.step > 0 ? 'Continuar' : 'Rezar'} {HOUR_LABEL[hour]}
              </button>
            </div>
            <Section title="Ajustes" className="mt-8">
              <Tabs className="mb-3" variant="segmented" semantics="filter" fill label="Idioma" value={prefs?.lang ?? 'es'} onChange={(v) => update({ lang: v })} options={[{ value: 'es', label: 'Español' }, { value: 'la', label: 'Latín' }, { value: 'both', label: 'Ambos' }]} />
              <ListGroup>
                <Toggle checked={!!prefs?.invitatory} onChange={(v) => update({ invitatory: v })} label="Invitatorio" />
                <Toggle checked={!!prefs?.complementary} onChange={(v) => update({ complementary: v })} label="Salmodia complementaria" />
              </ListGroup>
            </Section>
          </>
        )}
      </div>
    </PrayerScreen>
  );
}
