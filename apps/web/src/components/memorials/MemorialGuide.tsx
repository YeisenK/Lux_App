'use client';
/**
 * Rezo guiado de «En memoria» (/en-memoria/rezar/):
 * - `?que=hoy`: la oración de hoy por los difuntos de la lista.
 * - `?que=novenario[&en=<id>]`: el día que toca de la novena por los difuntos, con el nombre en lugar de «N.».
 *   Al terminar se marca el día (si la novena no estaba empezada, empieza con la intención «Por <nombre>»).
 * `&tv=1` abre directamente en modo TV.
 */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { useMemorials } from '@/hooks/useMemorials';
import { getDb } from '@/lib/db';
import { memorialTodaySteps, novenaDaySteps } from '@/lib/guided/steps';
import { joinNames, todayLocal } from '@/lib/memorials/memorials';
import { currentDay, markDayDone, startNovena } from '@/lib/prayers/novenas';
import { recordPrayed } from '@/lib/prayers/history';
import { useNovenaProgress } from '../prayer/RoutineData';
import { CheckIcon } from '../icons/Sacred';
import { GuidedPlayer } from '../guided/GuidedPlayer';
import { EmptyState, Loading } from '../ui';

export const NOVENARIO_ID = 'por-los-difuntos';
export const memorialGuideHref = (que: 'hoy' | 'novenario', en?: string) => `/en-memoria/rezar/?que=${que}${en ? `&en=${encodeURIComponent(en)}` : ''}`;

function Closing({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="theme-prayer fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-bg px-6 text-center" style={{ paddingTop: 'var(--sat)', paddingBottom: 'var(--sab)' }} role="region" aria-label="Rezo terminado" data-testid="guided-closing">
      <div className="my-auto flex max-w-md flex-col items-center py-10 animate-rise-in">
        <span className="mb-6 grid h-16 w-16 place-items-center rounded-full ring-2 ring-[rgb(var(--gold))] text-[rgb(var(--gold))]"><CheckIcon size={30} /></span>
        <h1 className="h-page">{title}</h1>
        {detail && <p className="mt-3 text-[15px] opacity-80">{detail}</p>}
        <p className="mt-4 font-display text-[1.15rem] opacity-80">Dales, Señor, el descanso eterno.</p>
        <div className="mt-9 flex w-full flex-col gap-3">
          <Link href="/en-memoria/" className="flex min-h-[56px] items-center justify-center rounded-lg bg-white px-6 text-base font-semibold text-[#0b0b12]">Volver a En memoria</Link>
          <Link href="/" className="flex min-h-[52px] items-center justify-center rounded-lg px-6 text-base ring-1 ring-white/25">Ir a Inicio</Link>
        </div>
      </div>
    </div>
  );
}

export function MemorialGuide() {
  const sp = useSearchParams();
  const router = useRouter();
  const que = sp.get('que') === 'novenario' ? 'novenario' : 'hoy';
  const tv = sp.get('tv') === '1';
  const memorialId = sp.get('en');
  const { data: cat, isLoading } = usePrayerCatalog();
  const rows = useMemorials();
  const person = useLiveQuery(async () => (memorialId ? ((await getDb().memorials.get(memorialId)) ?? null) : null), [memorialId]);
  const progress = useNovenaProgress(que === 'novenario' ? NOVENARIO_ID : null);
  const novena = cat?.novenaById.get(NOVENARIO_ID);
  const exit = () => router.push('/en-memoria/');
  // Día rezado: se fija al terminar (el progreso cambia en cuanto se marca y la pantalla final diría el siguiente).
  const [doneDay, setDoneDay] = useState<number | null>(null);

  const names = joinNames((rows ?? []).map((r) => r.name));
  const day = novena ? (currentDay(progress ?? undefined, novena.days.length) ?? 1) : 1;
  // El nombre: el de la persona elegida o, si no, el de la intención con la que se empezó la novena.
  const name = person?.name ?? progress?.intention?.replace(/^Por\s+/i, '') ?? null;

  const steps = useMemo(() => {
    if (!cat) return [];
    if (que === 'hoy') return memorialTodaySteps(cat, names);
    return novena ? novenaDaySteps(cat, novena, day, name) : [];
  }, [cat, que, names, novena, day, name]);

  if (isLoading || rows === undefined || progress === undefined || (memorialId && person === undefined)) return <Loading header rows={4} />;
  if (!cat || !steps.length) {
    return (
      <div className="mx-auto max-w-read">
        <EmptyState icon="candle" title="No se pudo preparar el rezo" action={<Link href="/en-memoria/" className="btn">Volver</Link>}>Puede que el devocionario todavía se esté instalando.</EmptyState>
      </div>
    );
  }

  if (que === 'hoy') {
    return (
      <GuidedPlayer
        title="Oración por los difuntos"
        steps={steps}
        artKeys={['saint:fieles-difuntos', 'category:difuntos']}
        initialTv={tv}
        onExit={exit}
        onFinish={async () => { await recordPrayed('prayer:requiem-aeternam', 'Oración por los difuntos').catch(() => undefined); }}
        closing={<Closing title="Oración terminada" detail={names ? `Por ${names}.` : undefined} />}
      />
    );
  }

  const total = novena!.days.length;
  return (
    <GuidedPlayer
      title={`Novenario · día ${day} de ${total}`}
      steps={steps}
      artKeys={[`novena:${NOVENARIO_ID}`, 'category:difuntos']}
      initialTv={tv}
      onExit={exit}
      onFinish={async () => {
        setDoneDay(day);
        if (!progress || progress.completedAt) await startNovena(NOVENARIO_ID, name ? `Por ${name}` : undefined);
        await markDayDone(novena!, day, { date: todayLocal(), title: novena!.title });
      }}
      closing={(() => { const d = doneDay ?? day; return <Closing title={d >= total ? 'Novenario completado' : `Día ${d} rezado`} detail={d < total ? `Mañana, el día ${d + 1}.` : name ? `Por ${name}.` : undefined} />; })()}
    />
  );
}
