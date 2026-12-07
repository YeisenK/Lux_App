'use client';
/**
 * /misa/: la Santa Misa explicada.
 *  - sin parámetros: índice (qué es, partes, temas, librito).
 *  - ?parte=<id>: un momento de la Misa a fondo (texto, sentido, Biblia, historia, latín, fuentes).
 *  - ?tema=<id>: un tema complementario (preparación, gestos, objetos, colores, preguntas).
 *  - ?modo=seguir: el ordinario completo para seguirlo durante la celebración.
 */
import Link from 'next/link';
import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { MASS_PARTS, MASS_SECTIONS, partById, partsOf } from '@/lib/mass/ordinario';
import { MASS_JUSTIN, MASS_TOPICS, MASS_WHAT, type GuideTopic } from '@/lib/mass/guia';
import { POSTURE_LABEL, SPEAKER_LABEL, type MassLine, type MassPart } from '@/lib/mass/types';
import { massRefHref } from '@/lib/mass/refs';
import { ArtHeader, ListGroup, ListRow, Section } from '../ui';

const ART = ['prayer:intenciones-papa', 'category:sacramentos'];
const H2 = 'font-display text-[1.35rem] leading-tight';

export function MisaPage() {
  const sp = useSearchParams();
  const parte = sp.get('parte');
  const tema = sp.get('tema');
  const modo = sp.get('modo');
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [parte, tema, modo]);
  if (parte) {
    const p = partById(parte);
    if (p) return <PartView part={p} />;
  }
  if (tema) {
    const t = tema === MASS_WHAT.id ? MASS_WHAT : MASS_TOPICS.find((x) => x.id === tema);
    if (t) return <TopicView topic={t} />;
  }
  if (modo === 'seguir') return <FollowView />;
  return <IndexView />;
}

/* ───────────────────────────── Índice */

function IndexView() {
  return (
    <div className="mx-auto max-w-read">
      <ArtHeader artKey={ART} back="/orar/" eyebrow="Formación y oración" title="La Santa Misa" subtitle="Qué decimos, por qué lo decimos y de qué pasajes de la Biblia viene cada momento." />

      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/misa/?modo=seguir" className="btn btn-primary !min-h-[56px] text-base">Seguir la Misa</Link>
        <Link href="/misa/librito/" className="btn !min-h-[56px] text-base">Librito para imprimir</Link>
      </div>
      <p className="mt-2 text-[13px] text-muted">«Seguir la Misa» muestra las respuestas y las posturas para acompañar la celebración. El librito es para llevarlo impreso.</p>

      <Section title="Para empezar" className="mt-8">
        <ListGroup>
          <ListRow title={MASS_WHAT.title} detail={MASS_WHAT.summary} href={`/misa/?tema=${MASS_WHAT.id}`} />
          <ListRow title="Antes de ir a Misa" detail="Ayuno, cómo prepararse, qué hacer al llegar" href="/misa/?tema=preparacion" />
        </ListGroup>
      </Section>

      {MASS_SECTIONS.map((s, i) => (
        <Section key={s.id} title={`${i + 1}. ${s.title}`}>
          <p className="-mt-1 mb-3 text-[14px] text-muted">{s.summary}</p>
          <ListGroup>
            {partsOf(s.id).map((p) => (
              <ListRow key={p.id} title={p.title} detail={[(p.postureText ?? POSTURE_LABEL[p.posture]), p.when].filter(Boolean).join(' · ')} href={`/misa/?parte=${p.id}`} />
            ))}
          </ListGroup>
        </Section>
      ))}

      <Section title="Para entender más">
        <ListGroup>
          {MASS_TOPICS.filter((t) => t.id !== 'preparacion').map((t) => (
            <ListRow key={t.id} title={t.title} detail={t.summary} href={`/misa/?tema=${t.id}`} />
          ))}
        </ListGroup>
      </Section>

      <Section title="Oraciones para la Misa">
        <ListGroup>
          <ListRow title="Preparación para la Misa" href="/oracion/?id=oracion-antes-de-la-misa" />
          <ListRow title="Comunión espiritual" detail="Cuando no puedes comulgar" href="/oracion/?id=comunion-espiritual" />
          <ListRow title="Alma de Cristo" detail="Acción de gracias tradicional" href="/oracion/?id=anima-christi" />
          <ListRow title="Acción de gracias después de la comunión" href="/oracion/?id=accion-de-gracias-comunion" />
          <ListRow title="Lecturas de hoy" href="/hoy/" />
        </ListGroup>
      </Section>

      <Sources />
    </div>
  );
}

function Sources() {
  return (
    <p className="mt-8 pb-4 text-[12px] leading-relaxed text-muted">
      Respuestas del pueblo según el Misal Romano en español en uso en México. De las oraciones del sacerdote solo se reproducen los diálogos y las palabras tomadas de la Escritura. Explicaciones redactadas por Lux a partir del Catecismo de la Iglesia Católica (CIC), la Instrucción General del Misal Romano (IGMR, 2002), la constitución Sacrosanctum Concilium y el Código de Derecho Canónico. Las costumbres de postura pueden variar entre diócesis: sigue a tu comunidad.
    </p>
  );
}

/* ───────────────────────────── Líneas del ordinario */

export function MassLines({ lines, compact }: { lines: MassLine[]; compact?: boolean }) {
  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      {lines.map((l, i) => {
        if (l.who === 'R') return <p key={i} className="text-[14px] italic leading-relaxed text-muted">{l.text}</p>;
        const people = l.who === 'P' || l.who === 'T';
        return (
          <div key={i} className="prayer-text">
            <span className={`mr-1.5 align-[0.15em] font-sans text-[10px] font-semibold uppercase tracking-[0.06em] ${people ? 'text-accent' : 'text-muted'}`}>{SPEAKER_LABEL[l.who]}</span>
            <span className={people ? 'font-semibold' : 'opacity-85'}>{l.text}</span>
          </div>
        );
      })}
    </div>
  );
}

function PostureChip({ part }: { part: MassPart }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-[12px] font-medium">
      <PostureIcon posture={part.posture} /> {(part.postureText ?? POSTURE_LABEL[part.posture])}
    </span>
  );
}

export function PostureIcon({ posture, size = 14 }: { posture: MassPart['posture']; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  if (posture === 'pie') return <svg {...common}><circle cx="12" cy="4" r="2" /><path d="M12 7v7M9 10h6M12 14l-3 7M12 14l3 7" /></svg>;
  if (posture === 'sentado') return <svg {...common}><circle cx="10" cy="4" r="2" /><path d="M10 7v7h6l1 7M7 11h5M6 21v-7" /></svg>;
  if (posture === 'rodillas') return <svg {...common}><circle cx="11" cy="4" r="2" /><path d="M11 7v7l-4 0 0 6M8 10h6M11 14h5" /></svg>;
  return <svg {...common}><path d="M7 7l-3 3 3 3M17 11l3 3-3 3M4 10h12M20 14H8" /></svg>;
}

/* ───────────────────────────── Un momento a fondo */

function PartView({ part }: { part: MassPart }) {
  const idx = MASS_PARTS.indexOf(part);
  const prev = MASS_PARTS[idx - 1];
  const next = MASS_PARTS[idx + 1];
  const section = MASS_SECTIONS.find((s) => s.id === part.section)!;
  const firstOfSection = partsOf(section.id)[0]?.id === part.id;
  return (
    <div className="mx-auto max-w-read">
      <ArtHeader
        artKey={ART}
        back="/misa/"
        eyebrow={`${section.title} · ${idx + 1} de ${MASS_PARTS.length}`}
        title={part.title}
        subtitle={part.latinName ? <span className="italic">{part.latinName}</span> : undefined}
        meta={
          <div className="flex flex-wrap items-center gap-2 text-white/85">
            <PostureChip part={part} />
            {part.when && <span className="text-[12px]">{part.when}</span>}
          </div>
        }
      />

      {firstOfSection && (
        <details className="card mb-6">
          <summary className="cursor-pointer text-[15px] font-semibold">Sobre esta parte de la Misa: {section.title}</summary>
          <div className="mt-3 space-y-3 text-[15px] leading-relaxed">
            {section.intro.map((t, i) => <p key={i}>{t}</p>)}
          </div>
        </details>
      )}

      <p className="mb-5 text-[16px] leading-relaxed">{part.brief}</p>
      {part.postureNote && <p className="-mt-2 mb-5 text-[13px] text-muted">{part.postureNote}</p>}

      <h2 className={H2}>Lo que se dice</h2>
      <div className="card mt-3"><MassLines lines={part.lines} /></div>
      {part.latin && (
        <details className="mt-2">
          <summary className="cursor-pointer text-[13px] text-muted">En latín</summary>
          <p className="prayer-text mt-2 italic opacity-80">{part.latin}</p>
        </details>
      )}

      <h2 className={`${H2} mt-8`}>Qué significa</h2>
      <div className="mt-3 space-y-4 text-[16px] leading-[1.7]">
        {part.meaning.map((t, i) => <p key={i}>{t}</p>)}
      </div>

      <h2 className={`${H2} mt-8`}>En la Biblia</h2>
      <ul className="mt-3 space-y-3">
        {part.bible.map((b) => <BibleItem key={b.ref} refText={b.ref} note={b.note} />)}
      </ul>

      {part.history && (
        <>
          <h2 className={`${H2} mt-8`}>Un poco de historia</h2>
          <div className="mt-3 space-y-4 text-[15px] leading-[1.7]">
            {part.history.map((t, i) => <p key={i}>{t}</p>)}
          </div>
        </>
      )}

      {part.tips && (
        <>
          <h2 className={`${H2} mt-8`}>Si estás empezando</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed">
            {part.tips.map((t, i) => <li key={i}>{t}</li>)}
          </ul>
        </>
      )}

      {(part.ccc || part.igmr) && (
        <p className="mt-8 text-[12px] text-muted">
          Para profundizar: {part.ccc && <Link href={`/catecismo/?n=${parseInt(part.ccc, 10)}`} className="underline underline-offset-2">Catecismo {part.ccc}</Link>}
          {part.ccc && part.igmr && ' · '}
          {part.igmr && <>IGMR {part.igmr}</>}
        </p>
      )}

      <nav className="mt-8 grid grid-cols-2 gap-3 pb-4">
        {prev ? <Link href={`/misa/?parte=${prev.id}`} className="card tap text-[14px]"><span className="eyebrow block">Anterior</span>{prev.title}</Link> : <span />}
        {next ? <Link href={`/misa/?parte=${next.id}`} className="card tap text-right text-[14px]"><span className="eyebrow block">Siguiente</span>{next.title}</Link> : <Link href="/misa/" className="card tap text-right text-[14px]"><span className="eyebrow block">Fin</span>Volver al índice</Link>}
      </nav>
    </div>
  );
}

function BibleItem({ refText, note }: { refText: string; note: string }) {
  const href = massRefHref(refText);
  return (
    <li className="flex gap-3">
      {href ? (
        <Link href={href} className="min-w-[5.5rem] shrink-0 font-semibold text-accent underline-offset-4 hover:underline">{refText}</Link>
      ) : (
        <span className="min-w-[5.5rem] shrink-0 font-semibold">{refText}</span>
      )}
      <span className="text-[15px] leading-relaxed">{note}</span>
    </li>
  );
}

/* ───────────────────────────── Temas */

function TopicView({ topic }: { topic: GuideTopic }) {
  return (
    <div className="mx-auto max-w-read">
      <ArtHeader artKey={ART} back="/misa/" eyebrow="La Santa Misa" title={topic.title} subtitle={topic.summary} />
      {topic.paragraphs && (
        <div className="space-y-4 text-[16px] leading-[1.7]">
          {topic.paragraphs.map((t, i) => <p key={i}>{t}</p>)}
        </div>
      )}
      {topic.id === MASS_WHAT.id && (
        <figure className="card mt-6">
          <p className="eyebrow mb-2">Así era la Misa hacia el año 155</p>
          <blockquote className="prayer-text italic opacity-90">«{MASS_JUSTIN.text}»</blockquote>
          <figcaption className="mt-3 text-[12px] text-muted">{MASS_JUSTIN.source}</figcaption>
        </figure>
      )}
      {topic.items && (
        <dl className="mt-6 space-y-5">
          {topic.items.map((it) => (
            <div key={it.term}>
              <dt className="text-[17px] font-semibold">{it.term}</dt>
              <dd className="mt-1 text-[15px] leading-relaxed">
                {it.text}
                {it.refs && (
                  <span className="mt-1 flex flex-wrap gap-x-3 text-[13px]">
                    {it.refs.map((r) => {
                      const href = massRefHref(r);
                      return href ? <Link key={r} href={href} className="text-accent underline underline-offset-2">{r}</Link> : <span key={r}>{r}</span>;
                    })}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {topic.id === MASS_WHAT.id && (
        <Link href="/misa/?parte=entrada" className="btn btn-primary mt-8 w-full">Recorrer la Misa paso a paso</Link>
      )}
      {topic.sources && <p className="mt-6 text-[12px] text-muted">Fuentes: {topic.sources}</p>}
      <div className="pb-6" />
    </div>
  );
}

/* ───────────────────────────── Seguir la Misa */

function FollowView() {
  return (
    <div className="mx-auto max-w-read">
      <ArtHeader artKey={ART} back="/misa/" eyebrow="La Santa Misa" title="Seguir la Misa" subtitle="Las respuestas de todos van en negrita. Junto a cada momento, la postura." />
      <nav aria-label="Partes" className="sticky top-[var(--sat)] z-10 -mx-5 mb-4 flex gap-2 overflow-x-auto border-b border-line bg-bg/95 px-5 py-2 backdrop-blur md:-mx-10 md:px-10">
        {MASS_SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="shrink-0 rounded-full border border-line px-3 py-1 text-[13px]">{s.title}</a>
        ))}
      </nav>
      {MASS_SECTIONS.map((s) => (
        <section key={s.id} id={s.id} className="scroll-mt-16">
          <h2 className="mb-1 mt-8 font-display text-[1.6rem] leading-tight">{s.title}</h2>
          <p className="mb-4 text-[14px] text-muted">{s.summary}</p>
          {partsOf(s.id).map((p) => (
            <article key={p.id} className="mb-6 border-l-2 border-line pl-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-[17px] font-semibold">{p.title}</h3>
                <span className="inline-flex items-center gap-1 text-[12px] text-muted"><PostureIcon posture={p.posture} /> {(p.postureText ?? POSTURE_LABEL[p.posture])}</span>
              </div>
              {p.when && <p className="text-[12px] text-muted">{p.when}</p>}
              <div className="mt-2"><MassLines lines={p.lines} compact /></div>
              <Link href={`/misa/?parte=${p.id}`} className="mt-2 inline-flex min-h-[36px] items-center text-[13px] text-accent underline underline-offset-4">¿Por qué?</Link>
            </article>
          ))}
        </section>
      ))}
      <div className="card mt-6">
        <p className="font-semibold">Si no puedes comulgar</p>
        <p className="mt-1 text-[15px] leading-relaxed">Haz la comunión espiritual: «Creo, Jesús mío, que estás realmente presente en el Santísimo Sacramento del altar. Te amo sobre todas las cosas y deseo recibirte en mi alma. Ya que ahora no puedo recibirte sacramentalmente, ven al menos espiritualmente a mi corazón. Como si ya hubieras venido, te abrazo y me uno todo a ti. No permitas que jamás me separe de ti. Amén».</p>
      </div>
      <Sources />
    </div>
  );
}
