'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { getCalendar, MASS_READING_LABEL } from '@bc/shared';
import { useSaintCatalog } from '@/hooks/useSaints';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { useSettings } from '@/hooks/useSettings';
import { useToday } from '@/hooks/useToday';
import { calendarDay, daysOfMonth, type CalendarDayInfo } from '@/lib/calendar/day';
import { formatLongDate, isIsoDate } from '@/lib/daily/date';
import { liturgyOptionsOf, massReadingsOf } from '@/lib/daily/mass';
import { RANK_LABEL, formatMonthDay } from '@/lib/saints/catalog';
import { activeSeasons } from '@/lib/seasons';
import { liturgyLine } from '../LiturgyHeader';
import { ChevronLeft, ChevronRight } from '../Icons';
import { ListGroup, ListRow, Loading, ScreenHeader, Section } from '../ui';
import { LITURGICAL_SWATCH } from './colors';
import { ReadingLinks } from './ReadingLinks';
import { SeasonContentList } from '../seasons/SeasonHighlight';

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const WEEK = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const TYPE: Record<string, string> = { solemnity: 'Solemnidad', feast: 'Fiesta', memorial: 'Memoria', optional: 'Memoria libre', sunday: 'Domingo', special: 'Día especial' };

export function CalendarView() {
  const sp = useSearchParams();
  const router = useRouter();
  const today = useToday();
  const { settings } = useSettings();
  const cat = useSaintCatalog().data;
  const dParam = sp.get('d');
  const selected = isIsoDate(dParam) ? dParam : today;
  const options = useMemo(() => liturgyOptionsOf(settings), [settings]);
  const [year, month] = (selected ?? '2000-01').split('-').map(Number) as [number, number];
  // Dirección del cambio de mes (1 = hacia delante, -1 = hacia atrás). Se deduce al renderizar, así sirve también
  // para el «atrás» del navegador. La primera vez (mes aún sin conocer) no anima.
  const ym = selected ? year * 12 + month : 0;
  const [shown, setShown] = useState<{ ym: number; dir: 0 | 1 | -1 }>({ ym, dir: 0 });
  if (shown.ym !== ym) setShown({ ym, dir: shown.ym === 0 ? 0 : ym > shown.ym ? 1 : -1 });
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const days = useMemo(() => (selected ? daysOfMonth(year, month).map((iso) => calendarDay(iso, options, cat)) : []), [selected, year, month, options, cat]);
  if (!selected || !today) return <Loading variant="calendar" header />;

  const go = (iso: string) => router.replace(`/calendario/?d=${iso}`, { scroll: false });
  const shiftMonth = (delta: number) => {
    const t = new Date(Date.UTC(year, month - 1 + delta, 1));
    const iso = `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-01`;
    go(iso === `${today.slice(0, 8)}01` ? today : iso);
  };
  const lead = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const info = days.find((d) => d.iso === selected) ?? calendarDay(selected, options, cat);
  const cal = getCalendar(settings.calendar);

  return (
    <div data-testid="calendar-view">
      <ScreenHeader title="Calendario litúrgico" subtitle={cal.id === 'general' ? 'Calendario Romano General' : `Propio de ${cal.name}`} />
      <div className="mb-3 flex items-center justify-between">
        <button type="button" className="btn !min-h-[44px] !w-11 !px-0" aria-label="Mes anterior" onClick={() => shiftMonth(-1)}><ChevronLeft /></button>
        <h2 key={ym} className="h-section cal-title" data-dir={shown.dir} aria-live="polite" data-testid="calendar-month">{MONTHS[month - 1]} {year}</h2>
        <button type="button" className="btn !min-h-[44px] !w-11 !px-0" aria-label="Mes siguiente" onClick={() => shiftMonth(1)}><ChevronRight /></button>
      </div>
      <ul className="mb-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[12px] text-muted" aria-label="Leyenda" data-testid="calendar-legend">
        <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-lit" aria-hidden />Color litúrgico</li>
        <li className="flex items-center gap-1.5"><span className="grid h-3.5 w-3.5 place-items-center rounded-full border border-fg/45" aria-hidden><span className="h-1.5 w-1.5 rounded-full bg-lit" /></span>Solemnidad</li>
        <li className="flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded-md bg-accent/15 ring-1 ring-accent/30" aria-hidden />Hoy</li>
      </ul>
      <div className="grid grid-cols-7 gap-1 text-center" aria-hidden>
        {WEEK.map((w) => <div key={w} className="pb-1 text-[12px] font-medium text-muted">{w}</div>)}
      </div>
      {/* Alto reservado para seis semanas: al cambiar de mes lo de debajo no salta. El deslizamiento solo mueve esta capa. */}
      <div
        className="-mx-1 min-h-[336px] touch-pan-y overflow-hidden px-1 pb-1"
        onPointerDown={(e: ReactPointerEvent) => { swipe.current = { x: e.clientX, y: e.clientY }; }}
        onPointerCancel={() => { swipe.current = null; }}
        onPointerUp={(e: ReactPointerEvent) => {
          const s0 = swipe.current;
          swipe.current = null;
          if (!s0) return;
          const dx = e.clientX - s0.x;
          const dy = e.clientY - s0.y;
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) shiftMonth(dx < 0 ? 1 : -1);
        }}
        data-testid="calendar-swipe"
      >
        <div key={ym} className="cal-grid grid grid-cols-7 gap-1 text-center" data-dir={shown.dir} role="grid" aria-label={`${MONTHS[month - 1]} ${year}`}>
          {Array.from({ length: lead }, (_, i) => <div key={`e${i}`} role="gridcell" aria-hidden />)}
          {days.map((d) => <DayCell key={d.iso} d={d} selected={d.iso === selected} isToday={d.iso === today} onPick={() => go(d.iso)} />)}
        </div>
      </div>
      {selected !== today && <div className="mt-2 text-center"><button type="button" className="btn" onClick={() => go(today)}>Ir a hoy</button></div>}
      <DayPanel info={info} />
    </div>
  );
}

/**
 * Un único indicador por día: el punto del color litúrgico. Solo las solemnidades llevan un anillo alrededor del punto;
 * hoy se marca con fondo y el día elegido con un anillo de acento. Nada de bordes ni marcas de santo (van en el panel).
 */
function DayCell({ d, selected, isToday, onPick }: { d: CalendarDayInfo; selected: boolean; isToday: boolean; onPick: () => void }) {
  const c = d.day.celebration;
  const solemn = c?.type === 'solemnity';
  const label = `${formatLongDate(d.iso).replace(/ de \d{4}$/, '')}. ${d.day.title}. Color ${d.day.colorName.toLowerCase()}.${d.primary ? ` Santo: ${d.primary.saint.name}.` : ''}`;
  return (
    <button
      type="button"
      role="gridcell"
      aria-label={label}
      aria-selected={selected}
      aria-current={isToday ? 'date' : undefined}
      onClick={onPick}
      data-date={d.iso}
      data-color={d.day.color}
      data-solemn={solemn || undefined}
      className={`tap relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl text-[15px] ${isToday ? 'bg-accent/15 font-bold' : 'hover:bg-sunken'} ${selected ? 'ring-2 ring-accent' : ''}`}
    >
      <span>{Number(d.iso.slice(8))}</span>
      <span className={`grid h-3.5 w-3.5 place-items-center rounded-full border ${solemn ? 'border-fg/45' : 'border-transparent'}`} aria-hidden>
        <span className="h-2 w-2 rounded-full shadow-[inset_0_0_0_1px_rgb(var(--fg)/0.22)]" style={{ backgroundColor: LITURGICAL_SWATCH[d.day.color] }} />
      </span>
    </button>
  );
}

function DayPanel({ info }: { info: CalendarDayInfo }) {
  const { settings } = useSettings();
  const prayers = usePrayerCatalog().data;
  const { day, iso } = info;
  const mass = massReadingsOf(iso, settings);
  const seasons = activeSeasons(iso, liturgyOptionsOf(settings));
  const celebrated = info.saints.filter((e) => e.celebrated);
  const omitted = info.saints.filter((e) => !e.celebrated);
  const md = iso.slice(5);
  // Devociones: oraciones y novenas de los santos del día + novenas cuya fiesta es hoy
  const devotions = new Map<string, { href: string; title: string }>();
  for (const e of info.saints) {
    for (const p of e.saint.prayers ?? []) devotions.set(`p:${p}`, { href: `/oracion/?id=${encodeURIComponent(p)}`, title: prayers?.prayerById.get(p)?.title ?? p });
    for (const n of e.saint.novenas ?? []) devotions.set(`n:${n}`, { href: `/novena/?id=${encodeURIComponent(n)}`, title: `Novena: ${prayers?.novenaById.get(n)?.title ?? n}` });
  }
  for (const n of prayers?.novenas ?? []) if (n.feast && `${String(n.feast.month).padStart(2, '0')}-${String(n.feast.day).padStart(2, '0')}` === md) devotions.set(`n:${n.id}`, { href: `/novena/?id=${encodeURIComponent(n.id)}`, title: `Novena: ${n.title}` });
  const dev = [...devotions.values()];

  return (
    <div className="mt-6" data-testid="day-panel" data-date={iso}>
      <div className="relative overflow-hidden rounded-md border border-line border-t-2 border-t-lit bg-surface shadow-card">
        <div className="p-5">
          <p className="text-[12px] text-muted">{formatLongDate(iso)}</p>
          <h2 className="mt-1 font-serif text-[1.5rem] font-semibold leading-[1.15]" data-testid="day-title">{day.title}</h2>
          <p className="mt-2 text-[13px] text-muted">
            {liturgyLine(day)}
          </p>
          <p className="mt-1 flex items-center gap-2 text-[13px] text-muted">
            <span className="inline-block h-2.5 w-2.5 rounded-sm ring-1 ring-fg/30" style={{ backgroundColor: LITURGICAL_SWATCH[day.color] }} aria-hidden />
            {day.celebration && TYPE[day.celebration.type] ? `${TYPE[day.celebration.type]} · ` : ''}Color litúrgico: {day.colorName.toLowerCase()}
          </p>
        </div>
      </div>

      {seasons.length > 0 && (
        <Section title={seasons[0]!.def.name} className="mt-6">
          <p className="mb-3 text-[14px] text-muted">{seasons[0]!.length > 1 ? `Día ${seasons[0]!.dayIndex} de ${seasons[0]!.length}. ` : ''}{seasons[0]!.def.summary}</p>
          <details className="rounded-lg border border-line bg-surface p-4">
            <summary className="cursor-pointer text-[15px] font-medium">Contenido de la temporada</summary>
            <div className="mt-3"><SeasonContentList season={seasons[0]!} /></div>
          </details>
        </Section>
      )}

      {celebrated.length > 0 && (
        <Section title={celebrated.length > 1 ? 'Santos del día' : 'Santo del día'} className="mt-6">
          <ListGroup>
            {celebrated.map((e) => (
              <ListRow key={e.saint.id} href={`/santo/?id=${encodeURIComponent(e.saint.id)}`} title={e.saint.name} detail={`${RANK_LABEL[e.celebration.rank]} · ${e.saint.summary}`} />
            ))}
          </ListGroup>
        </Section>
      )}
      {omitted.length > 0 && (
        <Section title={celebrated.length ? 'Otros santos de este día' : 'Santos de esta fecha'} className="mt-6">
          <ListGroup>
            {omitted.map((e) => (
              <ListRow key={e.saint.id} href={`/santo/?id=${encodeURIComponent(e.saint.id)}`} title={e.saint.name} detail={
                  e.celebration.rank === 'none'
                    ? e.saint.status === 'marian' ? 'Devoción popular (sin celebración en el calendario litúrgico)' : 'Martirologio Romano (sin celebración en el calendario)'
                    : `${RANK_LABEL[e.celebration.rank]} (${formatMonthDay(e.celebration.date)}) · no se celebra hoy: ${day.celebration && day.celebration.rank <= e.rank ? day.title : day.dayName}`
                } />
            ))}
          </ListGroup>
        </Section>
      )}

      <Section title="Lecturas de la Misa" className="mt-6">
        {mass ? (
          <>
            <ReadingLinks testId="day-readings" items={mass.readings.map((r) => ({ label: MASS_READING_LABEL[r.type], ref: r.ref }))} />
            <p className="mt-2 text-xs text-muted">Referencias: {mass.source}. El texto se lee de tu Biblia instalada.</p>
          </>
        ) : (
          <p className="text-[14px] text-muted">Las lecturas de este día aún no están disponibles.</p>
        )}
      </Section>

      {dev.length > 0 && (
        <Section title="Devociones relacionadas" className="mt-6">
          <div className="flex flex-wrap gap-2">
            {dev.map((d) => <Link key={d.href} href={d.href} className="tap inline-flex min-h-[36px] items-center rounded-lg border border-line px-3.5 text-[14px] hover:bg-sunken">{d.title}</Link>)}
          </div>
        </Section>
      )}
    </div>
  );
}
