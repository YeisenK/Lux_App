'use client';
/** Momentos de gracia (lib/seasons/moments.ts): tarjeta de Inicio (víspera, «Ahora» y día) y pantalla de detalle. */
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useSettings } from '@/hooks/useSettings';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { liturgyOptionsOf } from '@/lib/daily/mass';
import { itemHref } from '@/lib/prayers/catalog';
import { momentById, momentPhase, momentWhen, occurrence, relevantMoments, type GraceMomentDef, type MomentOccurrence } from '@/lib/seasons/moments';
import { ReadingLinks } from '../calendar/ReadingLinks';
import { ArtCard, ArtHeader, EmptyState, Section } from '../ui';
import { guideHref } from './MomentGuide';

/** Reloj que se actualiza cada 30 s (null hasta montar: la hora no existe en el HTML exportado). */
function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export const momentHref = (id: string) => `/momento/?id=${encodeURIComponent(id)}`;

/** Tarjetas de Inicio: solo si hay un momento en curso o que empieza en las próximas 36 h. */
export function GraceMomentCards({ className = '' }: { className?: string }) {
  const now = useNow();
  const { settings } = useSettings();
  const tz = settings.timeZone;
  const calendar = liturgyOptionsOf(settings).calendar;
  const list = useMemo(() => (now ? relevantMoments(now, { tz, calendar }) : []), [now, tz, calendar]);
  if (!now || !list.length) return null;
  return (
    <div className={`flex flex-col gap-3 ${className}`} data-testid="grace-moments">
      {list.map((o) => {
        const live = momentPhase(o, now) === 'live';
        return (
          <ArtCard
            key={`${o.def.id}-${o.date}`}
            artKey={o.def.art}
            size="wide"
            label={
              <span className="inline-flex items-center gap-1.5">
                {live && <span className="h-2 w-2 animate-pulse rounded-full bg-lit" aria-hidden />}
                {momentWhen(o, now, tz)}
              </span>
            }
            title={o.def.name}
            subtitle={o.def.summary}
            href={live && o.def.guide ? guideHref(o.def.id) : momentHref(o.def.id)}
          />
        );
      })}
    </div>
  );
}

/** Pantalla /momento/?id=… */
export function GraceMomentDetail() {
  const id = useSearchParams().get('id') ?? '';
  const def = momentById(id);
  const now = useNow();
  const { settings } = useSettings();
  if (!def) {
    return (
      <div className="mx-auto max-w-read">
        <EmptyState icon="candle" title="No encontramos este momento" action={<Link href="/" className="btn">Volver a Inicio</Link>} />
      </div>
    );
  }
  const tz = settings.timeZone;
  const occ = now ? nextOccurrence(def, now, tz) : null;
  return (
    <div className="mx-auto max-w-read">
      <ArtHeader artKey={def.art} back eyebrow="Momento de gracia" title={def.name} subtitle={def.summary} meta={occ && now ? <span data-testid="moment-when">{momentWhen(occ, now, tz)}</span> : undefined} />
      {def.guide && (
        <Link href={guideHref(def.id)} className="mb-8 flex min-h-[56px] items-center justify-center rounded-lg bg-ink px-6 text-base font-semibold text-ink-fg" data-testid="moment-guide">
          Rezar guiado, paso a paso
        </Link>
      )}
      <MomentBody def={def} />
    </div>
  );
}

function nextOccurrence(def: GraceMomentDef, now: Date, tz?: string | null): MomentOccurrence {
  const y = now.getFullYear();
  for (const yy of [y - 1, y, y + 1]) {
    const o = occurrence(def, yy, tz);
    if (o.endAt > now) return o;
  }
  return occurrence(def, y + 1, tz);
}

function MomentBody({ def }: { def: GraceMomentDef }) {
  const cat = usePrayerCatalog().data;
  const prayers = def.prayers.map((id) => ({ id, title: cat?.prayerById.get(id)?.title })).filter((p) => p.title);
  const novenas = def.novenas.map((id) => ({ id, title: cat?.novenaById.get(id)?.title })).filter((p) => p.title);
  const chip = 'tap inline-flex min-h-[40px] items-center rounded-md border border-line px-3.5 text-[14px] hover:bg-sunken';
  return (
    <div className="flex flex-col gap-8 pb-10">
      <p className="font-serif text-[17px] leading-relaxed">{def.about}</p>
      <Section title="Cómo vivirlo" className="!mb-0">
        <ol className="flex flex-col gap-3" data-testid="moment-steps">
          {def.steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line text-[13px] font-medium text-muted">{i + 1}</span>
              <span className="text-[15.5px] leading-relaxed">{s}</span>
            </li>
          ))}
        </ol>
      </Section>
      {def.indulgence && (
        <Section title="Indulgencia plenaria" className="!mb-0">
          <p className="text-[15px] leading-relaxed text-muted">{def.indulgence}</p>
        </Section>
      )}
      {def.readings.length > 0 && (
        <Section title="Para rezar con la Biblia" className="!mb-0">
          <ReadingLinks items={def.readings} />
        </Section>
      )}
      {(prayers.length > 0 || novenas.length > 0) && (
        <Section title="Oraciones" className="!mb-0">
          <div className="flex flex-wrap gap-2">
            {prayers.map((p) => <Link key={p.id} href={itemHref(`prayer:${p.id}`)} className={chip}>{p.title}</Link>)}
            {novenas.map((n) => <Link key={n.id} href={itemHref(`novena:${n.id}`)} className={chip}>{/^novena/i.test(n.title ?? '') ? n.title : `Novena: ${n.title}`}</Link>)}
            <Link href="/rosario/" className={chip}>Santo Rosario</Link>
          </div>
        </Section>
      )}
      {def.note && <p className="rounded-lg border border-line p-4 text-[13.5px] leading-relaxed text-muted">{def.note}</p>}
    </div>
  );
}
