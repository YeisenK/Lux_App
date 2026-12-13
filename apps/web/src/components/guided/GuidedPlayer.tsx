'use client';
/**
 * Reproductor de un rezo guiado (pantalla completa, un paso cada vez), como la rutina guiada y el Rosario:
 * la barra de arriba va marcando lo rezado, la voz lee cada paso (y avanza sola si así se eligió),
 * hay un modo TV con letra grande y se puede transmitir a la tele con Chromecast (lib/cast/cast.ts).
 */
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Prayer } from '@bc/shared';
import { useDefaultVersion, useVersions } from '@/hooks/useBible';
import { useSettings } from '@/hooks/useSettings';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { artForAny } from '@/lib/art';
import { onCastEvent, plainText, sendToCast, useCast } from '@/lib/cast/cast';
import { contentBase } from '@/lib/content';
import { loadMassPassage, type MassPassage } from '@/lib/daily/mass';
import { getDb } from '@/lib/db';
import { prayerText } from '@/lib/prayers/catalog';
import { guidedLabel, type GuidedStep } from '@/lib/guided/steps';
import { ChevronLeft, ChevronRight, CloseIcon } from '../Icons';
import { CheckIcon, PauseIcon, PlayIcon } from '../icons/Sacred';
import { PrayerAudioButton } from '../audio/PrayerAudio';
import { PrayerText } from '../prayer/PrayerText';
import { CastButton, TvHelp, TvToggle, isActivationOnControl, useTvMode } from './TvCast';
import { TextSizeControl } from '../ui';

const SAFE = { paddingTop: 'var(--sat)', paddingBottom: 'var(--sab)' } as const;
const H2 = 'tv-heading font-display text-[2rem] font-semibold leading-[1.12]';

export interface GuidedPlayerProps {
  title: string;
  steps: GuidedStep[];
  artKeys: string[];
  /** Al pulsar «Terminar» en el último paso */
  onFinish: () => void | Promise<void>;
  onExit: () => void;
  /** Pantalla final */
  closing: ReactNode;
  initialTv?: boolean;
}

function usePassage(ref: string | undefined) {
  const { settings } = useSettings();
  const version = useDefaultVersion();
  const versions = useVersions();
  const preferred = settings.dailyBible ?? version;
  return useQuery({
    queryKey: ['guided-passage', ref, preferred, versions.data?.length],
    enabled: !!ref && !!versions.data,
    queryFn: () => loadMassPassage(getDb(), ref!, versions.data!, preferred).catch(() => null),
  });
}

const passageText = (p: MassPassage) => p.verses.map((v) => v.text.trim()).join(' ');

function prayerOf(step: GuidedStep, byId: Map<string, Prayer> | undefined) {
  return step.prayerId ? byId?.get(step.prayerId) : undefined;
}

export function GuidedPlayer({ title, steps, artKeys, onFinish, onExit, closing, initialTv = false }: GuidedPlayerProps) {
  const { settings, update } = useSettings();
  const { data: cat } = usePrayerCatalog();
  const cast = useCast();
  const total = steps.length;
  const [i, setI] = useState(0);
  const [done, setDone] = useState(false);
  const [paused, setPaused] = useState(false);
  const [tv, setTv] = useState(initialTv);
  const [help, setHelp] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const step = steps[Math.min(i, total - 1)]!;
  const prayer = prayerOf(step, cat?.prayerById);
  const passage = usePassage(step.kind === 'reading' ? step.ref : undefined);
  const art = artForAny(step.prayerId ? [`prayer:${step.prayerId}`, ...artKeys] : artKeys);
  const isLast = i >= total - 1;

  const go = useCallback((to: number) => setI(Math.max(0, Math.min(total - 1, to))), [total]);
  // La pantalla final sale enseguida; lo que haya que guardar (día de novena, historial) sigue en segundo plano.
  const finish = useCallback(() => {
    setDone(true);
    void Promise.resolve().then(onFinish).catch(() => undefined);
  }, [onFinish]);
  const next = useCallback(() => (isLast ? finish() : go(i + 1)), [isLast, finish, go, i]);
  const nextRef = useRef(next);
  nextRef.current = next;

  // Teclado y mando de la tele: ← → Intro, espacio; Esc pausa.
  useEffect(() => {
    if (done) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
      if (e.key === 'Escape') return setPaused((p) => !p);
      if (paused || isActivationOnControl(e)) return;
      // En la tele el texto largo se recorre con ↑ ↓ (o avanzar/retroceder página) sin tocar la pantalla.
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        const m = mainRef.current;
        if (m) { e.preventDefault(); m.scrollBy({ top: (e.key === 'ArrowDown' || e.key === 'PageDown' ? 1 : -1) * m.clientHeight * 0.6, behavior: 'smooth' }); }
        return;
      }
      if (e.key === 'ArrowRight' || (tv && (e.key === 'Enter' || e.key === ' ')) || e.key === 'MediaTrackNext') { e.preventDefault(); nextRef.current(); }
      else if (e.key === 'ArrowLeft' || e.key === 'MediaTrackPrevious') go(i - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done, paused, tv, go, i]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);
  useEffect(() => { mainRef.current?.scrollTo?.({ top: 0 }); }, [i]);

  const idle = useTvMode(tv, rootRef);

  // Chromecast: la tele muestra el paso y, si hay voz, la reproduce ella. Al terminar un clip, avanza (si se eligió).
  const voice = settings.prayerVoice;
  const stepText = step.kind === 'prayer' ? (prayer ? plainText(prayerText(prayer, settings.prayerVariants)) : '') : step.kind === 'reading' ? (passage.data ? passageText(passage.data) : step.ref ?? '') : plainText(step.text ?? '');
  useEffect(() => {
    if (!cast.connected || done) return;
    const base = new URL(contentBase() || '/content/', location.href).href;
    sendToCast({
      type: 'screen',
      title,
      eyebrow: step.eyebrow ?? (step.kind === 'prayer' ? 'Oración' : undefined),
      heading: step.kind === 'reading' ? (passage.data?.label ?? step.ref ?? step.title) : `${step.title}${step.times && step.times > 1 ? ` (${step.times} veces)` : ''}`,
      text: stepText,
      progress: { i, total },
      art: art?.src ? new URL(art.src, location.href).href : undefined,
      voice: voice && step.clip ? { pack: `${base}packs/${voice}.json.gz`, key: step.clip, autoplay: settings.rosaryAutoplay } : null,
    });
  }, [cast.connected, done, i, total, title, step, stepText, passage.data, art?.src, voice, settings.rosaryAutoplay]);
  useEffect(() => onCastEvent((e) => { if (e.type === 'ended' && settings.rosaryAutoplay && e.key === step.clip) nextRef.current(); }), [settings.rosaryAutoplay, step.clip]);
  useEffect(() => {
    if (done && cast.connected) sendToCast({ type: 'end', message: 'Que Dios te bendiga.' });
  }, [done, cast.connected]);

  if (done) return <>{closing}</>;

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touch.current = t ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current;
    const t = e.changedTouches[0];
    touch.current = null;
    if (!s || !t || paused) return;
    const dx = t.clientX - s.x;
    if (Math.abs(dx) > 72 && Math.abs(dx) > Math.abs(t.clientY - s.y) * 1.8) {
      if (dx < 0) next();
      else go(i - 1);
    }
  };

  const label = guidedLabel(i, total, step.title);
  const primary = isLast ? 'Amén' : step.kind === 'prayer' ? 'Amén' : 'Siguiente';

  return (
    <div ref={rootRef} className={`theme-prayer fixed inset-0 z-50 flex flex-col overflow-clip bg-bg text-fg ${tv ? 'tv-mode' : ''} ${idle ? 'tv-idle' : ''}`} style={SAFE} role="region" aria-label={title} data-testid="guided-player">
      {art && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={art.src} alt="" aria-hidden className={`pointer-events-none absolute inset-x-0 top-0 w-full scale-110 object-cover opacity-25 blur-2xl ${tv ? 'h-full' : 'h-56'}`} />
      )}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <header className="shrink-0 px-3 pt-2">
          <div className="tv-controls flex min-h-[48px] items-center gap-1">
            <button type="button" onClick={onExit} className="flex min-h-[44px] items-center gap-1 rounded-lg px-3 text-sm text-muted hover:text-fg" aria-label="Salir">
              <CloseIcon /> <span className="hidden sm:inline">Salir</span>
            </button>
            <div className="min-w-0 flex-1 text-center">
              <p className="truncate font-display text-[1.05rem] font-semibold leading-tight">{title}</p>
              <p className="truncate text-[12px] font-medium text-muted" aria-live="polite">{label}</p>
            </div>
            <CastButton />
            <TvToggle on={tv} onChange={setTv} />
            <button type="button" onClick={() => setHelp(true)} className="hidden min-h-[44px] rounded-lg px-2 text-sm text-muted hover:text-fg md:block">¿Cómo verlo en la tele?</button>
            <button type="button" onClick={() => setPaused(true)} className="grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-sunken hover:text-fg" aria-label="Pausar">
              <PauseIcon size={22} />
            </button>
          </div>
          <ol className="mx-1 mt-1 flex gap-1" aria-label={`Progreso: ${i + 1} de ${total}`} data-testid="guided-progress">
            {steps.map((s, n) => (
              <li key={s.id + n} className={`h-1 min-w-0 flex-1 rounded-full transition-colors duration-300 ${n < i ? 'bg-gold' : n === i ? 'bg-fg/70' : 'bg-line'}`} aria-current={n === i ? 'step' : undefined} data-done={n < i || undefined} />
            ))}
          </ol>
        </header>

        <div ref={mainRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} style={{ touchAction: 'pan-y' }}>
          <div key={i} className={`mx-auto w-full px-6 py-8 animate-rise-in ${tv ? 'max-w-6xl md:py-10' : 'max-w-2xl'} ${stepText.length > 600 ? 'tv-long' : ''}`}>
            <p className="eyebrow mb-2">{step.eyebrow ?? (step.kind === 'prayer' ? 'Oración' : '')}</p>
            {step.kind === 'reading' ? (
              <>
                <h2 className={H2}>{passage.data?.label ?? step.ref}</h2>
                <div className="mt-5">
                  {passage.data ? (
                    <p className="prayer-text">{passage.data.verses.map((v) => <span key={`${v.chapter}:${v.verse}`}><sup className="mr-1 font-sans text-[0.55em] text-muted">{v.verse}</sup>{v.text.trim()} </span>)}</p>
                  ) : !passage.isLoading ? (
                    <p className="text-muted">Instala una Biblia en español en Contenido para leer aquí el texto de {step.ref}.</p>
                  ) : null}
                </div>
              </>
            ) : (
              <>
                <h2 className={H2}>
                  {step.title}
                  {step.times && step.times > 1 && <span className="ml-3 rounded-md bg-gold-soft px-2.5 py-0.5 align-middle font-sans text-[14px] font-semibold text-gold">{step.times} veces</span>}
                </h2>
                {prayer?.rubric && <p className="mt-2 text-[14px] italic leading-relaxed text-muted">{prayer.rubric}</p>}
                <div className="mt-5">
                  {step.kind === 'prayer' ? (prayer ? <PrayerText text={prayerText(prayer, settings.prayerVariants)} /> : <p className="text-muted">Esta oración no está en el devocionario instalado.</p>) : <PrayerText text={step.text ?? ''} />}
                </div>
              </>
            )}
          </div>
        </div>

        <footer className="tv-controls shrink-0 border-t border-line/70 bg-bg/95 px-4 pb-3 pt-3">
          <div className={`mx-auto flex w-full items-center gap-2 min-[400px]:gap-3 ${tv ? 'max-w-6xl' : 'max-w-2xl'}`}>
            <button type="button" onClick={() => go(i - 1)} disabled={i === 0} className="btn shrink-0 !min-h-[56px] !rounded-lg !px-4 text-base min-[400px]:!px-5" aria-label="Paso anterior">
              <ChevronLeft /> <span className="hidden min-[440px]:inline">Anterior</span>
            </button>
            <div className="flex min-w-[44px] flex-1 justify-center">
              {cast.connected ? (
                step.clip && voice ? <button type="button" onClick={() => sendToCast({ type: 'play' })} className="tap inline-grid h-12 w-12 place-items-center rounded-full bg-sunken text-accent" aria-label="Escuchar en la tele"><PlayIcon size={20} /></button> : null
              ) : (
                !paused && step.clip && <PrayerAudioButton key={step.clip + i} clipKey={step.clip} autoPlay={settings.rosaryAutoplay} onEnded={() => settings.rosaryAutoplay && nextRef.current()} />
              )}
            </div>
            <button type="button" onClick={next} className="btn btn-primary shrink-0 whitespace-nowrap !min-h-[56px] !rounded-lg !px-5 text-base min-[400px]:!px-7" data-testid="guided-next">
              {isLast ? <><CheckIcon size={18} /> Terminar</> : <>{primary} <ChevronRight /></>}
            </button>
          </div>
        </footer>
      </div>

      {paused && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-bg/92 p-6 backdrop-blur-sm animate-fade-in" role="dialog" aria-modal="true" aria-label="En pausa">
          <div className="w-full max-w-sm text-center">
            <p className="eyebrow mb-2">En pausa</p>
            <p className="font-display text-[1.7rem] font-semibold leading-tight">{title}</p>
            <p className="mt-1 text-[14px] text-muted">{label}</p>
            <div className="mt-6 flex flex-col gap-3">
              <button type="button" autoFocus onClick={() => setPaused(false)} className="btn btn-primary !min-h-[56px] !rounded-lg text-base"><PlayIcon size={20} /> Seguir rezando</button>
              <button type="button" onClick={onExit} className="btn !min-h-[52px] !rounded-lg">Salir</button>
              <button type="button" onClick={() => { setPaused(false); setHelp(true); }} className="btn !min-h-[52px] !rounded-lg">¿Cómo verlo en la tele?</button>
            </div>
            <div className="mt-6 flex justify-center">
              <TextSizeControl value={settings.prayerFontScale} onChange={(v) => update({ prayerFontScale: v })} />
            </div>
          </div>
        </div>
      )}

      <TvHelp open={help} onClose={() => setHelp(false)} onTv={() => setTv(true)} />
    </div>
  );
}
