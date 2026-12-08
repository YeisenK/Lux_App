'use client';
/**
 * Rezo guiado de un momento de gracia (/momento/rezar/?id=…): pantalla completa, un paso cada vez, como la rutina
 * guiada. Pasos: texto, oración del catálogo, salmo (de la Biblia instalada), Rosario (sale y vuelve), peticiones por
 * temas y su ofrecimiento. Posición y peticiones se guardan en el dispositivo (por momento y año).
 */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useDefaultVersion, useVersions } from '@/hooks/useBible';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { useSettings } from '@/hooks/useSettings';
import { useToday } from '@/hooks/useToday';
import { artForAny } from '@/lib/art';
import { loadMassPassage } from '@/lib/daily/mass';
import { getDb } from '@/lib/db';
import { createEntry } from '@/lib/diary/store';
import { setVolver } from '@/lib/routine/flow';
import { MYSTERY_SET_LABEL } from '@bc/shared';
import { todaySet } from '@/lib/rosary/flow';
import { INTENTION_AREAS, momentById, type GraceMomentDef, type GuideStep } from '@/lib/seasons/moments';
import { toast } from '@/lib/toast';
import { ChevronLeft, ChevronRight, CloseIcon } from '../Icons';
import { CheckIcon } from '../icons/Sacred';
import { PrayerStepBody } from '../routine/RoutineSteps';
import { EmptyState, TextSizeControl } from '../ui';

const SAFE = { paddingTop: 'var(--sat)', paddingBottom: 'var(--sab)' } as const;
const H2 = 'font-display text-[2rem] font-semibold leading-[1.12]';
const ghost = 'flex min-h-[52px] items-center justify-center rounded-lg px-6 text-[15px] font-medium ring-1 ring-line hover:bg-sunken';
const primary = 'flex min-h-[56px] items-center justify-center rounded-lg bg-ink px-6 text-base font-semibold text-ink-fg';

export const guideHref = (id: string, step?: number) => `/momento/rezar/?id=${encodeURIComponent(id)}${step ? `&paso=${step}` : ''}`;

// ── Estado guardado (por momento y año) ─────────────────────────────────────
type Intentions = Record<string, string>;
const year = () => new Date().getFullYear();
const posKey = (id: string) => `lux.momento.paso.${id}.${year()}`;
const intKey = (id: string) => `lux.momento.intenciones.${id}.${year()}`;
function readJson<T>(k: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* sin almacenamiento */
  }
}

export function MomentGuideRoute() {
  const params = useSearchParams();
  const def = momentById(params.get('id') ?? '');
  const paso = Number(params.get('paso'));
  if (!def?.guide?.length) {
    return (
      <div className="mx-auto max-w-read py-10">
        <EmptyState icon="candle" title="Este momento no tiene rezo guiado" action={<Link href="/" className="btn">Volver a Inicio</Link>} />
      </div>
    );
  }
  return <MomentGuide key={def.id} def={def} initial={Number.isFinite(paso) && paso > 0 ? paso : null} />;
}

function MomentGuide({ def, initial }: { def: GraceMomentDef; initial: number | null }) {
  const steps = def.guide!;
  const total = steps.length;
  const router = useRouter();
  const { settings, update } = useSettings();
  const [i, setI] = useState(0);
  const [ready, setReady] = useState(false);
  const [intentions, setIntentions] = useState<Intentions>({});
  const dir = useRef<1 | -1>(1);
  const mainRef = useRef<HTMLDivElement>(null);

  // Posición: la de la URL (vuelta del Rosario) o la guardada.
  useEffect(() => {
    const saved = readJson<number>(posKey(def.id), 0);
    setI(Math.max(0, Math.min(total, initial ?? saved)));
    setIntentions(readJson<Intentions>(intKey(def.id), {}));
    setReady(true);
  }, [def.id, initial, total]);
  useEffect(() => {
    if (ready) writeJson(posKey(def.id), i >= total ? 0 : i);
  }, [i, ready, def.id, total]);

  const go = useCallback((to: number) => {
    setI((cur) => {
      dir.current = to >= cur ? 1 : -1;
      return Math.max(0, Math.min(total, to));
    });
  }, [total]);
  const next = useCallback(() => go(i + 1), [go, i]);
  const back = useCallback(() => go(i - 1), [go, i]);
  const exit = useCallback(() => router.push(`/momento/?id=${encodeURIComponent(def.id)}`), [router, def.id]);

  const setIntention = (area: string, text: string) => {
    setIntentions((cur) => {
      const nextVal = { ...cur, [area]: text };
      writeJson(intKey(def.id), nextVal);
      return nextVal;
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, back]);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  useEffect(() => {
    mainRef.current?.scrollTo?.({ top: 0 });
  }, [i]);

  const art = artForAny(def.art)?.src;
  if (!ready) return <Shell art={art}><div className="flex-1" /></Shell>;
  if (i >= total) return <Closing def={def} intentions={intentions} onAgain={() => go(0)} />;

  const step = steps[i]!;
  const openRosary = () => {
    writeJson(posKey(def.id), i + 1);
    setVolver(guideHref(def.id, i + 1));
    router.push('/rosario/');
  };
  const isLast = i === total - 1;
  const primaryLabel = isLast ? 'Terminar' : step.kind === 'prayer' || step.kind === 'psalm' || step.kind === 'offer' ? 'Amén' : step.kind === 'rosary' ? 'Saltar' : 'Siguiente';

  return (
    <Shell art={art}>
      <header className="shrink-0 px-3 pt-2">
        <div className="flex min-h-[48px] items-center gap-1">
          <button type="button" onClick={exit} className="flex min-h-[44px] items-center gap-1 rounded-lg px-3 text-sm text-muted hover:text-fg" aria-label="Salir y guardar dónde voy">
            <CloseIcon /> <span className="hidden sm:inline">Salir</span>
          </button>
          <div className="min-w-0 flex-1 text-center">
            <p className="truncate font-display text-[1.05rem] font-semibold leading-tight">{def.name}</p>
            <p className="truncate text-[12px] font-medium text-muted" aria-live="polite" data-testid="guide-step">Paso {i + 1} de {total}</p>
          </div>
          <div className="hidden md:block">
            <TextSizeControl value={settings.prayerFontScale} onChange={(v) => update({ prayerFontScale: v })} />
          </div>
          <span className="w-11" aria-hidden />
        </div>
        <ol className="mx-1 mt-1 flex gap-1" aria-label={`Progreso: ${i + 1} de ${total}`}>
          {steps.map((_, n) => (
            <li key={n} className={`h-1 min-w-0 flex-1 rounded-full transition-colors duration-300 ${n < i ? 'bg-gold' : n === i ? 'bg-fg/70' : 'bg-line'}`} aria-current={n === i ? 'step' : undefined} />
          ))}
        </ol>
      </header>

      <div ref={mainRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div key={i} className={`mx-auto w-full max-w-2xl px-6 py-8 ${dir.current === 1 ? 'animate-rise-in' : 'animate-fade-in'}`}>
          <StepBody step={step} intentions={intentions} setIntention={setIntention} onRosary={openRosary} onSkip={next} def={def} />
        </div>
      </div>

      <footer className="shrink-0 border-t border-line/70 bg-bg/95 px-4 pb-3 pt-3">
        <div className="mx-auto flex w-full max-w-2xl items-center gap-3">
          <button type="button" onClick={back} disabled={i === 0} className="btn !min-h-[56px] !rounded-lg !px-5 text-base" aria-label="Paso anterior">
            <ChevronLeft /> <span className="hidden min-[400px]:inline">Anterior</span>
          </button>
          <div className="flex-1" />
          <button type="button" onClick={next} className="btn btn-primary !min-h-[56px] !rounded-lg !px-7 text-base" data-testid="guide-next">
            {primaryLabel} {primaryLabel === 'Siguiente' && <ChevronRight />}
          </button>
        </div>
      </footer>
    </Shell>
  );
}

function Paragraphs({ text, className = '' }: { text: string; className?: string }) {
  return (
    <div className={`prayer-text flex flex-col gap-4 ${className}`}>
      {text.split(/\n{2,}/).map((p, n) => <p key={n}>{p}</p>)}
    </div>
  );
}
const Rubric = ({ text }: { text?: string }) => (text ? <p className="mt-2 text-[14px] italic leading-relaxed text-muted">{text}</p> : null);

function StepBody({ step, intentions, setIntention, onRosary, onSkip, def }: {
  step: GuideStep;
  intentions: Intentions;
  setIntention: (area: string, text: string) => void;
  onRosary: () => void;
  onSkip: () => void;
  def: GraceMomentDef;
}) {
  const { settings } = useSettings();
  const cat = usePrayerCatalog().data;
  switch (step.kind) {
    case 'text':
      return (
        <>
          <p className="eyebrow mb-2">{step.eyebrow}</p>
          <h2 className={H2}>{step.title}</h2>
          <Rubric text={step.rubric} />
          <Paragraphs text={step.text} className="mt-5" />
        </>
      );
    case 'prayer': {
      const prayer = cat?.prayerById.get(step.id);
      return (
        <>
          {step.rubric && <p className="mb-4 text-[14px] italic leading-relaxed text-muted">{step.rubric}</p>}
          <PrayerStepBody prayer={prayer} title={prayer?.title ?? (cat ? step.id : '…')} variants={settings.prayerVariants} showLatin={false} />
        </>
      );
    }
    case 'psalm':
      return <PsalmStep step={step} />;
    case 'rosary': {
      const set = todaySet(new Date(), settings.timeZone);
      return (
        <>
          <p className="eyebrow mb-2">Oración</p>
          <h2 className={H2}>Santo Rosario</h2>
          <p className="mt-2 text-muted">{MYSTERY_SET_LABEL[set]}</p>
          <Rubric text={step.rubric} />
          <p className="prayer-text mt-5 text-muted">Ofrece cada misterio por una de tus peticiones. El Rosario guiado te acompaña cuenta a cuenta.</p>
          <div className="mt-6 flex flex-col gap-3">
            <button type="button" onClick={onRosary} className={primary} data-testid="guide-rosary">Rezar el Rosario ahora</button>
            <button type="button" onClick={onSkip} className={ghost}>Ya lo recé / saltar</button>
          </div>
        </>
      );
    }
    case 'intentions':
      return (
        <>
          <p className="eyebrow mb-2">Tus peticiones</p>
          <h2 className={H2}>Pide las gracias que necesitas</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            Este es el corazón de la hora. Ve tema por tema: piensa en lo que necesitas y escríbelo, con nombres si quieres. No hace falta escribir en todos. Lo que escribas se queda solo en tu dispositivo.
          </p>
          <div className="mt-6 flex flex-col gap-6" data-testid="guide-intentions">
            {INTENTION_AREAS.map((a) => (
              <label key={a.id} className="block">
                <span className="block font-display text-[1.2rem] font-semibold">{a.title}</span>
                <span className="mt-0.5 block text-[14px] text-muted">{a.hint}</span>
                <textarea
                  value={intentions[a.id] ?? ''}
                  onChange={(e) => setIntention(a.id, e.target.value)}
                  rows={2}
                  maxLength={600}
                  placeholder="Escribe aquí (opcional)"
                  className="mt-2 w-full resize-y rounded-lg border border-line bg-surface p-3 text-[16px] leading-relaxed outline-none focus:border-fg/40"
                />
                <span className="mt-1.5 block font-serif text-[14.5px] italic leading-relaxed text-muted">Puedes decir: «{a.prayer}»</span>
              </label>
            ))}
          </div>
        </>
      );
    case 'offer': {
      const filled = INTENTION_AREAS.filter((a) => intentions[a.id]?.trim());
      return (
        <>
          <p className="eyebrow mb-2">Ofrecimiento</p>
          <h2 className={H2}>{step.title}</h2>
          <Rubric text="Reza despacio. Detente en cada petición." />
          <div className="prayer-text mt-5 flex flex-col gap-4" data-testid="guide-offer">
            <p>{step.before}</p>
            {filled.length ? (
              filled.map((a) => (
                <div key={a.id} className="border-l-2 border-gold/60 pl-4">
                  <p className="text-[0.8em] font-sans font-medium uppercase tracking-wide text-muted">{a.title}</p>
                  <p className="whitespace-pre-line">{intentions[a.id]!.trim()}</p>
                  <p className="mt-1 italic text-muted">{a.prayer}</p>
                </div>
              ))
            ) : (
              <p className="italic text-muted">Las necesidades que llevo en el corazón y que tú ya conoces: mi conversión, mi familia, los enfermos, la Iglesia y el mundo, y mis difuntos.</p>
            )}
            <p>{step.after}</p>
          </div>
          {def.id && filled.length === 0 && <p className="mt-4 text-[13px] text-muted">Puedes volver atrás y escribir tus peticiones.</p>}
        </>
      );
    }
  }
}

function PsalmStep({ step }: { step: Extract<GuideStep, { kind: 'psalm' }> }) {
  const { settings } = useSettings();
  const versions = useVersions();
  const def = useDefaultVersion();
  const preferred = settings.dailyBible ?? def;
  const q = useQuery({
    queryKey: ['moment-psalm', step.ref, preferred, versions.data?.map((v) => v.code).join(',')],
    enabled: !!versions.data,
    queryFn: () => loadMassPassage(getDb(), step.ref, versions.data!, preferred).catch(() => null),
  });
  const noBibles = versions.isSuccess && versions.data.length === 0;
  const passage = q.data;
  return (
    <>
      <p className="eyebrow mb-2">Miserere · {step.ref.replace(',', ', ')}</p>
      <h2 className={H2}>{step.title}</h2>
      <Rubric text={step.rubric} />
      {q.isLoading || versions.isLoading ? (
        <div className="mt-5 h-60 animate-pulse rounded-lg bg-sunken" aria-hidden />
      ) : passage ? (
        <>
          <p className="prayer-text mt-5" data-testid="guide-psalm">
            {passage.verses.map((v) => (
              <span key={`${v.chapter}:${v.verse}`}>
                <sup className="mr-1 font-sans text-[0.6em] text-muted">{v.verse}</sup>
                {v.text.trim()}{' '}
              </span>
            ))}
          </p>
          <p className="mt-3 text-[13px] text-muted">{passage.version.name ?? passage.version.code}</p>
        </>
      ) : (
        <>
          <p className="mt-5 text-muted" data-testid="guide-psalm-missing">{noBibles ? 'Instala una Biblia para leer aquí el salmo.' : 'Ninguna de tus Biblias instaladas contiene este salmo.'} Mientras, puedes rezarlo desde tu Biblia impresa.</p>
          <Link href="/descargas/" className={`${ghost} mt-5 !min-h-[44px] w-fit`}>Ir a Contenido</Link>
        </>
      )}
    </>
  );
}

function Shell({ children, art }: { children: React.ReactNode; art?: string }) {
  return (
    <div className="theme-prayer fixed inset-0 z-50 flex flex-col overflow-hidden bg-bg text-fg" style={SAFE} role="region" aria-label="Rezo guiado">
      {art && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={art} alt="" aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-56 w-full scale-110 object-cover opacity-25 blur-2xl" />
      )}
      <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}

function Closing({ def, intentions, onAgain }: { def: GraceMomentDef; intentions: Intentions; onAgain: () => void }) {
  const today = useToday();
  const [saved, setSaved] = useState(false);
  const filled = INTENTION_AREAS.filter((a) => intentions[a.id]?.trim());
  const save = async () => {
    if (!today || !filled.length) return;
    try {
      await createEntry({ date: today, kind: 'intention', title: `${def.name} ${today.slice(0, 4)}`, text: filled.map((a) => `${a.title}: ${intentions[a.id]!.trim()}`).join('\n\n'), status: 'encomendada' });
      setSaved(true);
      toast('Peticiones guardadas en tu diario', { tone: 'ok' });
    } catch {
      toast('No se pudieron guardar', { tone: 'error' });
    }
  };
  return (
    <div className="theme-prayer fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-bg px-6 text-center" style={SAFE} role="region" aria-label="Rezo terminado">
      <div className="my-auto flex max-w-md flex-col items-center py-10 animate-rise-in">
        <span className="mb-6 grid h-16 w-16 place-items-center rounded-full text-[rgb(var(--gold))] ring-2 ring-[rgb(var(--gold))]"><CheckIcon size={30} /></span>
        <h1 className="h-page">{def.name}</h1>
        <p className="mt-3 text-[15px] opacity-80">Que la Virgen guarde en su corazón todo lo que le has confiado.</p>
        <div className="mt-9 flex w-full flex-col gap-3">
          {filled.length > 0 && (
            <button type="button" onClick={save} disabled={saved} className="flex min-h-[56px] items-center justify-center rounded-lg bg-white px-6 text-base font-semibold text-[#0b0b12] disabled:opacity-60" data-testid="guide-save-diary">
              {saved ? 'Guardadas en tu diario' : 'Guardar mis peticiones en el diario'}
            </button>
          )}
          <Link href="/" className={`flex min-h-[52px] items-center justify-center rounded-lg px-6 text-base ${filled.length ? 'ring-1 ring-white/25' : 'bg-white font-semibold text-[#0b0b12]'}`}>Volver a Inicio</Link>
          <button type="button" onClick={onAgain} className="min-h-[44px] text-[14px] opacity-70">Volver a empezar</button>
        </div>
      </div>
    </div>
  );
}
