'use client';
/**
 * /santos/descubrir/: recorrido breve para conocer santos. No es un test: todo es opcional, no hay puntuación y cada
 * sugerencia explica qué respuesta la motivó y qué hecho de la vida del santo la respalda (lib/saints/discover.ts).
 */
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SAINT_ERAS, SAINT_INTERESTS, SAINT_SITUATIONS, SAINT_SPIRITUALITY, SAINT_VIRTUES, SAINT_WITNESS, type Saint } from '@bc/shared';
import { useSaintCatalog } from '@/hooks/useSaints';
import type { CompanionRelation } from '@/lib/db';
import { clearAnswers, hasAnswers, loadAnswers, recommend, roman, saveAnswers, type DiscoveryAnswers, type Reason, type Recommendation } from '@/lib/saints/discover';
import { saintArt, saintPageHref } from '@/lib/saints/view';
import { toast } from '@/lib/toast';
import { ArtCard, Chip, Loading, PageHeader, ProgressBar } from '../ui';
import { ChooseSaintSheet } from './ChooseSaintSheet';
import { CommunionNote } from './SaintBits';
import { SaintExtras } from './SaintExtras';

const HERE = '/santos/descubrir/';
type Key = keyof DiscoveryAnswers;
interface Question { key: Key; title: string; options: [string, string][] }
const opts = (o: Record<string, string>) => Object.entries(o);
const STEPS: { title: string; intro: string; questions: Question[] }[] = [
  { title: 'Virtudes', intro: 'Los santos no nacieron perfectos: dejaron que la gracia los fuera transformando.', questions: [
    { key: 'values', title: '¿Qué virtudes valoras especialmente?', options: opts(SAINT_VIRTUES) },
    { key: 'strengthen', title: '¿Cuáles te gustaría fortalecer ahora?', options: opts(SAINT_VIRTUES) },
  ] },
  { title: 'Formas de seguir a Cristo', intro: 'Hay muchos caminos hacia un mismo Señor. ¿Cuáles te inspiran?', questions: [
    { key: 'spirituality', title: '¿Qué te inspira más?', options: opts(SAINT_SPIRITUALITY) },
    { key: 'eras', title: '¿De qué época te gustaría conocer santos?', options: Object.entries(SAINT_ERAS).map(([k, v]) => [k, v.label]) },
  ] },
  { title: 'Tu momento', intro: 'Piensa en lo que estás viviendo. Tus respuestas son privadas.', questions: [
    { key: 'situations', title: '¿Qué te acerca hoy a los santos?', options: opts(SAINT_SITUATIONS) },
  ] },
  { title: 'Intereses y vocación', intro: 'También en el trabajo, el estudio y la familia se puede ser santo.', questions: [
    { key: 'interests', title: '¿Qué ámbitos te interesan?', options: opts(SAINT_INTERESTS) },
  ] },
  { title: 'Testigos', intro: 'La Iglesia reconoce testimonios muy distintos.', questions: [
    { key: 'witness', title: '¿A quiénes te gustaría conocer mejor?', options: opts(SAINT_WITNESS) },
  ] },
];

const FROM_TEXT: Record<Reason['from'], string> = {
  values: 'Valoras', strengthen: 'Quieres fortalecer', spirituality: 'Te inspira', eras: 'Te interesa la época', situations: 'Nos contaste', interests: 'Te interesa', witness: 'Querías conocer',
};

export function DiscoverSaint() {
  const cat = useSaintCatalog().data;
  const [step, setStep] = useState(-1); // -1 = introducción; STEPS.length = resultados
  const [answers, setAnswers] = useState<DiscoveryAnswers>({});
  const [seen, setSeen] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const headRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  useEffect(() => { const a = loadAnswers(); setAnswers(a); setSaved(hasAnswers(a)); }, []);
  // Al cambiar de paso, el foco va al título nuevo (lector de pantalla y teclado) y la página sube.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    headRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);

  const result = useMemo(
    () => (cat && step === STEPS.length ? recommend(cat.saints, answers, { seed: 'lux', exclude: seen, count: 4 }) : null),
    [cat, step, answers, seen],
  );

  const toggle = (key: Key, id: string) => setAnswers((a) => {
    const cur = (a[key] ?? []) as string[];
    const next = { ...a, [key]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] } as DiscoveryAnswers;
    saveAnswers(next);
    return next;
  });
  const restart = () => { clearAnswers(); setAnswers({}); setSeen([]); setSaved(false); setStep(0); };

  if (!cat) return <Loading header back rows={5} />;

  if (step < 0)
    return (
      <div className="mx-auto max-w-read" data-testid="discover-intro">
        <PageHeader back="/santos/" title="Descubre a tu santo amigo" />
        <div className="space-y-4 font-serif text-[18px] leading-relaxed">
          <p>Los santos son hermanos nuestros en la fe. Vivieron en épocas y circunstancias muy distintas, y cada uno siguió a Cristo a su manera. Hoy rezan por nosotros y nos muestran que la santidad es posible.</p>
          <p>Unas pocas preguntas te ayudarán a conocer a algunos que pueden inspirarte. No hay respuestas correctas ni un santo asignado para ti: eliges tú, y puedes cambiar cuando quieras.</p>
        </div>
        <p className="mt-4 text-[14px] text-muted">Todas las preguntas son opcionales. Tus respuestas son privadas: nadie más las ve.</p>
        <div className="mt-8 flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" onClick={() => setStep(0)}>{saved ? 'Continuar' : 'Comenzar'}</button>
          {saved && <button type="button" className="btn" onClick={() => setStep(STEPS.length)}>Ver mis sugerencias</button>}
          <Link href="/santos/explorar/" className="btn">Explorar el catálogo</Link>
        </div>
        {saved && <button type="button" className="tap mt-4 min-h-[44px] text-[14px] text-accent" onClick={() => { clearAnswers(); setAnswers({}); setSaved(false); toast('Respuestas borradas'); }}>Borrar mis respuestas</button>}
        <CommunionNote className="mt-8" />
      </div>
    );

  if (step < STEPS.length) {
    const s = STEPS[step]!;
    const any = s.questions.some((q) => answers[q.key]?.length);
    return (
      <div className="mx-auto max-w-read" data-testid="discover-step">
        <div className="mb-6 flex items-center gap-4">
          <span className="shrink-0 text-[13px] text-muted" aria-live="polite">Paso {step + 1} de {STEPS.length}</span>
          <ProgressBar value={(step + 1) / STEPS.length} />
          <Link href="/santos/" className="tap inline-flex min-h-[44px] shrink-0 items-center text-[14px] text-muted">Salir</Link>
        </div>
        <h1 ref={headRef} tabIndex={-1} className="h-page outline-none">{s.title}</h1>
        <p className="mb-7 mt-2 font-serif text-[17px] leading-relaxed text-muted">{s.intro}</p>
        {s.questions.map((q) => (
          <fieldset key={q.key} className="mb-8">
            <legend className="mb-3 text-[16px] font-semibold">{q.title} <span className="text-[13px] font-normal text-muted">Puedes elegir varias</span></legend>
            <div className="flex flex-wrap gap-2">
              {q.options.map(([id, label]) => <Chip key={id} active={((answers[q.key] ?? []) as string[]).includes(id)} onClick={() => toggle(q.key, id)}>{label}</Chip>)}
            </div>
          </fieldset>
        ))}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => setStep(step - 1)}>Atrás</button>
          <button type="button" className="btn btn-primary" onClick={() => { setSeen([]); setStep(step + 1); }}>{!any ? 'Omitir' : step === STEPS.length - 1 ? 'Ver sugerencias' : 'Continuar'}</button>
        </div>
      </div>
    );
  }

  const items = result?.items ?? [];
  return (
    <div data-testid="discover-results">
      <div className="mb-8 max-w-read">
        <h1 ref={headRef} tabIndex={-1} className="h-page outline-none">Santos que podrían acompañarte</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          {result?.matched
            ? 'Los elegimos por lo que nos contaste y por hechos de su vida. Son una invitación a conocerlos, no una respuesta definitiva.'
            : items.some((i) => i.reasons.length)
              ? 'Pocos santos coinciden con lo que nos contaste. Los que sí, te explican por qué; los demás son una invitación a descubrir vidas muy distintas.'
              : 'Con tus respuestas no hay una coincidencia clara. Te proponemos santos muy distintos entre sí para que empieces a conocerlos.'}
        </p>
      </div>
      <div className="grid gap-10 lg:grid-cols-2">{items.map((r) => <Suggestion key={r.saint.id} rec={r} />)}</div>
      {items.length === 0 && <p className="text-muted">Ya has visto todas las sugerencias. Puedes volver a empezar o explorar el catálogo.</p>}
      <div className="mb-8 mt-10 flex flex-wrap gap-2 border-t border-line pt-6">
        {items.length > 0 && <button type="button" className="btn btn-primary" onClick={() => { setSeen((x) => [...x, ...items.map((i) => i.saint.id)]); window.scrollTo({ top: 0 }); }}>Conocer a otros</button>}
        <button type="button" className="btn" onClick={() => setStep(STEPS.length - 1)}>Revisar mis respuestas</button>
        <button type="button" className="btn" onClick={restart}>Empezar de nuevo</button>
        <Link href="/santos/explorar/" className="btn">Explorar el catálogo</Link>
      </div>
      <CommunionNote />
    </div>
  );
}

function Suggestion({ rec: { saint, reasons } }: { rec: Recommendation }) {
  const [sheet, setSheet] = useState<CompanionRelation | null>(null);
  const p = saint.profile!;
  return (
    <article data-testid="suggestion" aria-label={saint.name}>
      <ArtCard artKey={saintArt(saint)} size="wide" title={saint.name} subtitle={lifeLine(saint)} href={saintPageHref(saint.id, HERE)} />
      <p className="mt-4 font-serif text-[17px] leading-relaxed">{saint.summary}</p>
      {reasons.length > 0 && (
        <section className="mt-4" aria-label="Por qué te lo sugerimos">
          <h2 className="label-lit mb-2">Por qué te lo sugerimos</h2>
          <ul className="space-y-2.5 text-[15px] leading-relaxed">
            {reasons.slice(0, 4).map((r) => <li key={`${r.facet}:${r.id}`}><span className="text-muted">{FROM_TEXT[r.from]}: «{r.label}».</span> {r.evidence}</li>)}
          </ul>
        </section>
      )}
      <dl className="mt-4 space-y-2 text-[15px] leading-relaxed">
        <div><dt className="inline font-semibold">Virtudes: </dt><dd className="inline">{p.virtues.map((v) => SAINT_VIRTUES[v]).join(', ')}</dd></div>
        {saint.context && <div><dt className="inline font-semibold">Su tiempo: </dt><dd className="inline">{saint.context}</dd></div>}
      </dl>
      <p className="mt-4 border-l-2 border-lit pl-4 font-serif text-[17px] italic leading-relaxed">{p.teaching}</p>
      <SaintExtras saint={saint} only="prayer" />
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={() => setSheet('year')}>Elegir para este año</button>
        <button type="button" className="btn" onClick={() => setSheet('devotion')}>Guardar</button>
        <button type="button" className="btn" onClick={() => setSheet('stage')}>Para una etapa</button>
        <Link href={saintPageHref(saint.id, HERE)} className="btn">Su ficha</Link>
      </div>
      <ChooseSaintSheet saint={saint} open={!!sheet} initial={sheet ?? 'year'} onClose={() => setSheet(null)} />
    </article>
  );
}

/** Fechas de vida; si son inciertas o muy largas, basta el siglo. */
function lifeLine(s: Saint): string | undefined {
  const d = [s.born?.date, s.died?.date].filter(Boolean).join(' – ');
  if (d && d.length <= 60 && !d.includes('sin fecha')) return d;
  return s.century ? `Siglo ${roman(s.century)}` : undefined;
}
