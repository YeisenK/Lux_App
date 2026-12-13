'use client';
/** Introducción al Santo Rosario: misterios del día, modalidad, ajustes rápidos e intención. */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { MissingVoiceCard } from '@/components/audio/VoiceDownload';
import { MYSTERY_SET_LABEL, type MysterySet } from '@bc/shared';
import { useQueryClient } from '@tanstack/react-query';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { useSettings } from '@/hooks/useSettings';
import { isValidTimeZone } from '@/lib/daily/date';
import { mysteriesOf } from '@/lib/prayers/catalog';
import { SET_ORDER, isSoulsExtra, mysteryHeading, optionsFromSettings, soulsModeOf, todaySet, withSouls, type SoulsMode } from '@/lib/rosary/flow';
import { createSession, planResume, realignSession } from '@/lib/rosary/sessions';
import { Markdown } from '../Markdown';
import { ChevronRight } from '../Icons';
import { ArtCard, ArtHeader, EmptyState, ListGroup, Rail, ScreenHeader, Section, Segmented, Tabs, TextSizeControl, Toggle } from '../ui';
import { ROSARY_ACTIVE_KEY, useActiveRosary } from './hooks';
import { RosaryLookPicker } from './RosaryLookPicker';


export function RosaryIntro() {
  const router = useRouter();
  const qc = useQueryClient();
  const { settings, update } = useSettings();
  const catalog = usePrayerCatalog();
  const active = useActiveRosary();
  // ?set=joyful|luminous|sorrowful|glorious abre directamente esos misterios (p. ej. desde Orar).
  const sp = useSearchParams();
  const setParam = sp.get('set');
  // ?difuntos=1|velorio llega desde «En memoria»: el Rosario se ofrece por los difuntos.
  const [souls, setSouls] = useState<SoulsMode>(() => soulsModeOf(sp.get('difuntos')));
  const [picked, setPicked] = useState<MysterySet | null>(SET_ORDER.includes(setParam as MysterySet) ? (setParam as MysterySet) : null);
  const [intention, setIntention] = useState(() => (soulsModeOf(sp.get('difuntos')) !== 'off' ? 'Por los fieles difuntos' : ''));
  const [busy, setBusy] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [moreOptions, setMoreOptions] = useState(false);

  const rosary = catalog.data?.rosary ?? null;
  if (catalog.isLoading) return <p className="text-muted">Preparando el Rosario…</p>;
  if (!rosary) {
    return (
      <>
        <ScreenHeader title="Rezar el Rosario" back="/orar/" />
        <EmptyState icon="rosary" title="El Rosario aún no está disponible" action={<Link href="/orar/" className="btn btn-primary">Ir a Orar</Link>}>
          El devocionario se instala al abrir la aplicación. Vuelve en un momento o revisa Contenido.
        </EmptyState>
      </>
    );
  }

  const today = todaySet(new Date(), settings.timeZone);
  const set = picked ?? today;
  const info = rosary.sets.find((s) => s.set === set);
  const mysteries = mysteriesOf(rosary, set);
  const opts = withSouls(optionsFromSettings(settings), souls);
  const session = active.data ?? null;
  const plan = session ? planResume(session, rosary, opts) : null;
  const weekday = new Intl.DateTimeFormat('es', { weekday: 'long', ...(settings.timeZone && isValidTimeZone(settings.timeZone) ? { timeZone: settings.timeZone } : {}) }).format(new Date());

  const toggleExtra = (id: string, on: boolean) => update({ rosaryExtras: on ? [...new Set([...settings.rosaryExtras, id])] : settings.rosaryExtras.filter((x) => x !== id) });

  const start = async () => {
    setBusy(true);
    try {
      const row = await createSession({ set, mode: settings.rosaryMode, options: opts, intention });
      void qc.invalidateQueries({ queryKey: ROSARY_ACTIVE_KEY });
      router.push(`/rosario/?s=${row.id}`);
    } finally {
      setBusy(false);
    }
  };
  const resume = () => session && plan?.kind === 'resume' && router.push(`/rosario/?s=${session.id}`);
  const resumeSameMystery = async () => {
    if (!session || plan?.kind !== 'ask') return;
    await realignSession(session.id, opts, plan.sameMysteryStep);
    void qc.invalidateQueries({ queryKey: ROSARY_ACTIVE_KEY });
    router.push(`/rosario/?s=${session.id}`);
  };

  const primaryBtn = 'bg-ink text-ink-fg';

  // Modo sencillo: un botón enorme para empezar, la voz a un toque y el resto de opciones escondidas.
  if (settings.simpleMode && !moreOptions) {
    const voiceOn = settings.prayerVoice !== null;
    return (
      <div className="mx-auto max-w-xl" data-testid="simple-rosary">
        <ScreenHeader back="/" title="Rezar el Rosario" subtitle={`Hoy, ${weekday}: ${MYSTERY_SET_LABEL[today]}.`} />
        {session && plan?.kind === 'resume' && (
          <button type="button" onClick={resume} className={`mb-4 flex min-h-[88px] w-full items-center justify-center gap-2 rounded-3xl px-6 text-[1.35rem] font-bold ${primaryBtn}`}>
            Continuar donde iba <ChevronRight />
          </button>
        )}
        <button type="button" disabled={busy} onClick={() => void start()} className={`flex min-h-[88px] w-full items-center justify-center rounded-3xl px-6 text-[1.35rem] font-bold disabled:opacity-60 ${session && plan?.kind === 'resume' ? 'border-2 border-fg' : primaryBtn}`}>
          Comenzar el Rosario de hoy
        </button>
        {souls !== 'off' && <p className="mt-3 text-center text-[1rem]">Por los difuntos: {souls === 'velorio' ? 'Rosario de velorio' : 'con «Dales, Señor, el descanso eterno»'}.</p>}
        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={voiceOn}
            onClick={() => update({ prayerVoice: voiceOn ? null : 'audio.oraciones.fraile', ...(voiceOn ? { rosaryAutoplay: false } : {}) })}
            className="flex min-h-[72px] w-full items-center justify-between gap-4 rounded-lg border-2 border-fg px-5 py-3 text-left"
          >
            <span>
              <span className="block text-[1.15rem] font-bold">Escuchar la voz</span>
              <span className="block text-[1rem]">{voiceOn ? 'Activada: una voz reza contigo.' : 'Desactivada. Toca para activarla.'}</span>
            </span>
            <span aria-hidden="true" className="rounded-md border-2 border-fg px-3 py-1 text-[1rem] font-bold">{voiceOn ? 'Sí' : 'No'}</span>
          </button>
          <MissingVoiceCard voice={settings.prayerVoice} />
          {voiceOn && (
            <button
              type="button"
              role="switch"
              aria-checked={settings.rosaryAutoplay}
              onClick={() => update({ rosaryAutoplay: !settings.rosaryAutoplay })}
              className="flex min-h-[72px] w-full items-center justify-between gap-4 rounded-lg border-2 border-fg px-5 py-3 text-left"
            >
              <span>
                <span className="block text-[1.15rem] font-bold">Avanzar solo con la voz</span>
                <span className="block text-[1rem]">{settings.rosaryAutoplay ? 'Activado: pasa solo a la siguiente oración.' : 'Desactivado: tú pulsas «Siguiente».'}</span>
              </span>
              <span aria-hidden="true" className="rounded-md border-2 border-fg px-3 py-1 text-[1rem] font-bold">{settings.rosaryAutoplay ? 'Sí' : 'No'}</span>
            </button>
          )}
          <button type="button" onClick={() => setMoreOptions(true)} className="btn">Más opciones del Rosario</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <ArtHeader
        artKey={`set:${set}`}
        back="/orar/"
        eyebrow={set === today ? `Santo Rosario · hoy, ${weekday}` : 'Santo Rosario'}
        title={MYSTERY_SET_LABEL[set]}
        subtitle={info?.description}
        actions={<Link href="/rosario/historial/" className="flex min-h-[44px] items-center rounded-lg px-3 text-sm text-white/80 hover:text-white">Historial</Link>}
      />

      <Tabs
        className="mb-6"
        variant="underline"
        semantics="filter"
        bleed
        label="Misterios"
        value={set}
        onChange={setPicked}
        options={SET_ORDER.map((s) => ({ value: s, label: `${MYSTERY_SET_LABEL[s].replace('Misterios ', '')}${s === today ? ' · hoy' : ''}` }))}
      />

      {/* Rezo en curso */}
      {session && plan && (
        <div className="card-soft mb-6 animate-rise-in">
          <p className="eyebrow mb-1">Rezo en curso</p>
          <p className="h-section">{MYSTERY_SET_LABEL[session.set]}</p>
          {plan.kind === 'resume' ? (
            <button type="button" onClick={resume} className={`mt-3 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-lg px-6 text-base font-semibold ${primaryBtn}`}>
              Continuar <ChevronRight />
            </button>
          ) : (
            <div className="mt-2 text-[14px] text-muted">
              <p>Cambiaste los ajustes del Rosario desde que lo dejaste, así que los pasos ya no coinciden exactamente.</p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <button type="button" onClick={() => void resumeSameMystery()} className={`flex min-h-[48px] flex-1 items-center justify-center rounded-lg px-5 text-[15px] font-semibold ${primaryBtn}`}>
                  {plan.phase >= 1 && plan.phase <= 5 ? `Seguir en el ${mysteryHeading(session.set, plan.phase).toLowerCase()}` : 'Seguir donde iba'}
                </button>
                <button type="button" onClick={() => void start()} className="btn !min-h-[48px] !rounded-lg flex-1">Empezar de nuevo</button>
              </div>
            </div>
          )}
        </div>
      )}

      <Section title="Los cinco misterios">
        <Rail>
          {mysteries.map((m) => (
            <ArtCard key={m.n} artKey={`mystery:${set}-${m.n}`} label={`${m.n}`} title={m.title} subtitle={m.ref} />
          ))}
        </Rail>
      </Section>

      <Section title="¿Cómo quieres rezar?">
        <Segmented
          label="Modalidad"
          value={settings.rosaryMode}
          options={[{ value: 'digital', label: 'Digital' }, { value: 'physical', label: 'Con mi rosario' }]}
          onChange={(v) => update({ rosaryMode: v })}
        />
        <p className="mt-2 px-1 text-[13px] text-muted">
          {settings.rosaryMode === 'digital' ? 'Un rosario en pantalla te acompaña cuenta a cuenta.' : 'Con tu rosario en la mano: cuentas tú las Ave Marías y solo pasas a lo siguiente al terminar cada decena.'}
        </p>
        {settings.rosaryMode === 'digital' && (
          <div className="mt-4">
            <p className="mb-2 px-1 text-[14px] font-medium">Tu rosario</p>
            <RosaryLookPicker value={settings.rosaryLook} onChange={(v) => update({ rosaryLook: v })} />
          </div>
        )}
        {settings.rosaryMode === 'physical' && (
          <>
            <ListGroup className="mt-3">
              <Toggle checked={settings.rosaryPhysicalGuide} onChange={(v) => update({ rosaryPhysicalGuide: v })} label="Guía para usar el rosario" detail="Indica qué cuenta tomar en cada momento" />
              {settings.prayerVoice !== null && (
                <Toggle checked={settings.rosaryRepeatAves} onChange={(v) => update({ rosaryRepeatAves: v })} label="Repetir el Ave María en audio" detail="Suena diez veces en cada decena (tres al comienzo)" />
              )}
            </ListGroup>
            {settings.rosaryPhysicalGuide && (
              <details className="mt-3 rounded-lg bg-sunken p-4">
                <summary className="min-h-[44px] cursor-pointer text-[15px] font-medium leading-[44px]">Cómo usar el rosario</summary>
                <ol className="mt-2 list-decimal space-y-2 pl-5 text-[14px] leading-relaxed text-muted">
                  <li>Toma el <b className="text-fg">crucifijo</b>: haz la señal de la cruz y reza el Credo.</li>
                  <li>En la <b className="text-fg">cuenta grande</b> que sigue reza el Padre Nuestro; en las <b className="text-fg">tres cuentas pequeñas</b>, tres Ave Marías (por la fe, la esperanza y la caridad), y después el Gloria.</li>
                  <li>Llegas a la <b className="text-fg">medalla</b>, donde se unen los dos lados. Desde ahí empiezan las cinco <b className="text-fg">decenas</b>.</li>
                  <li>En cada decena: anuncia el misterio y reza el Padre Nuestro en la cuenta grande; luego un Ave María en cada una de las <b className="text-fg">diez cuentas pequeñas</b>, contemplando el misterio; termina con el Gloria (y la jaculatoria de Fátima si la rezas).</li>
                  <li>Tras la quinta decena vuelves a la medalla: reza la Salve y termina con la señal de la cruz.</li>
                </ol>
                <p className="mt-3 text-[13px] text-muted">En la pantalla solo pulsas «Siguiente» al terminar cada grupo de Ave Marías, no en cada una.</p>
              </details>
            )}
          </>
        )}
      </Section>

      <Section title="Por los difuntos">
        <Segmented
          label="Rosario por los difuntos"
          value={souls}
          options={[{ value: 'off', label: 'No' }, { value: 'jaculatoria', label: 'Con jaculatoria' }, { value: 'velorio', label: 'De velorio' }]}
          onChange={setSouls}
        />
        <p className="mt-2 px-1 text-[13px] text-muted" data-testid="souls-help">
          {souls === 'off' ? 'Puedes ofrecer este Rosario por quienes nos precedieron.' : souls === 'jaculatoria' ? 'Tras cada misterio: «Dales, Señor, el descanso eterno, y brille para ellos la luz perpetua. Descansen en paz. Amén».' : 'Como en los velorios y novenarios: una oración por el difunto al comenzar, el «Descanso eterno» tras cada misterio y el De profundis al final.'}
        </p>
      </Section>

      <Section title="Ajustes del rezo">
        <MissingVoiceCard voice={settings.prayerVoice} className="mb-3" />
        <ListGroup>
          <Toggle checked={settings.rosaryLatin} onChange={(v) => update({ rosaryLatin: v })} label="Rezar en latín" detail="Oraciones y misterios en latín, con su audio; los pasajes y las reflexiones siguen en español" />
          <Toggle checked={settings.rosaryPassages} onChange={(v) => update({ rosaryPassages: v })} label="Leer el pasaje bíblico" detail="Al comenzar cada misterio" />
          <Toggle checked={settings.rosaryReflections} onChange={(v) => update({ rosaryReflections: v })} label="Reflexión breve" detail="Un momento de meditación en cada misterio" />
          {rosary.extras.filter((e) => !isSoulsExtra(e.id)).map((e) => (
            <Toggle key={e.id} checked={settings.rosaryExtras.includes(e.id)} onChange={(v) => toggleExtra(e.id, v)} label={e.title} detail={e.note ?? (e.place === 'after_decade' ? 'Al terminar cada decena' : e.place === 'final' ? 'Al final del Rosario' : 'Al comienzo')} />
          ))}
          {settings.prayerVoice !== null && <Toggle checked={settings.rosaryAutoplay} onChange={(v) => update({ rosaryAutoplay: v })} label="Avanzar solo con la voz" detail="Al terminar cada oración pasa a la siguiente" />}
          <div className="flex min-h-[56px] items-center justify-between gap-4 px-4 py-2">
            <span className="text-[15px]">Tamaño de la letra</span>
            <TextSizeControl value={settings.prayerFontScale} onChange={(v) => update({ prayerFontScale: v })} />
          </div>
        </ListGroup>
      </Section>

      <Section title="Tu intención" className="!mb-6">
        <label className="block">
          <span className="sr-only">Intención (opcional)</span>
          <input className="input" value={intention} onChange={(e) => setIntention(e.target.value.slice(0, 140))} placeholder="Opcional: ofrezco este Rosario por…" maxLength={140} />
        </label>
      </Section>

      {session && !confirmNew ? (
        <button type="button" onClick={() => setConfirmNew(true)} className="btn !min-h-[56px] w-full !rounded-lg text-base">Empezar un Rosario nuevo</button>
      ) : (
        <>
          {session && <p className="mb-2 text-center text-[13px] text-muted">Esto sustituye el rezo en curso.</p>}
          <button type="button" disabled={busy} onClick={() => void start()} className={`flex min-h-[56px] w-full items-center justify-center rounded-lg px-6 text-base font-semibold shadow-soft disabled:opacity-60 ${primaryBtn}`}>
            Comenzar
          </button>
        </>
      )}

      <details className="mt-8 rounded-lg border border-line bg-surface p-4">
        <summary className="min-h-[44px] cursor-pointer text-[15px] font-medium leading-[44px]">Sobre el Santo Rosario</summary>
        <div className="mt-2 text-muted"><Markdown text={rosary.introduction} /></div>
      </details>
    </>
  );
}
