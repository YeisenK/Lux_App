'use client';
/** Ficha ampliada de un santo (oraciones, reflexiones, citas y grado de certeza): se pide a la red, o a la copia guardada si lo has elegido. */
import type { Saint, SaintPrayerNature, SourceRef } from '@bc/shared';
import { useSaintDetail } from '@/hooks/useCompanions';
import { safeHttpUrl } from '@/lib/safeUrl';
import { Markdown } from '../Markdown';
import { Banner, NatureBadge, Section, SkeletonLines } from '../ui';

const NATURE: Record<SaintPrayerNature, [string, string]> = {
  traditional: ['Oración tradicional', 'Oración tradicional documentada'],
  saint: ['Escrita por el santo', 'Texto del propio santo, o atribuido a él según la fuente'],
  contemporary: ['Oración contemporánea', 'Oración de nuestro tiempo, con su fuente'],
  lux: ['Composición de Lux', 'Composición devocional propia de Lux; no es texto litúrgico ni tradicional'],
};

function Source({ s }: { s: SourceRef }) {
  const url = safeHttpUrl(s.url);
  return url ? <a className="underline" href={url} target="_blank" rel="noreferrer noopener">{s.label}</a> : <>{s.label}</>;
}

/** `only="prayer"`: solo la primera oración (sugerencias). */
export function SaintExtras({ saint, only }: { saint: Saint; only?: 'prayer' }) {
  const q = useSaintDetail(saint.id, !!saint.detail);
  const d = q.data?.detail;
  if (!saint.detail) return only ? null : <BriefPrayer saint={saint} />;
  if (q.isLoading) return <div className="my-6" role="status" aria-label="Cargando la ficha ampliada"><SkeletonLines lines={only ? 3 : 6} /></div>;
  if (!d)
    return only ? null : (
      <div className="mb-8">
        <Banner className="mb-3">Las reflexiones y otras oraciones de {saint.name} necesitan conexión. Si lo eliges entre tus santos, se guardarán en este dispositivo.</Banner>
        <button type="button" className="btn" onClick={() => void q.refetch()} disabled={q.isFetching}>Reintentar</button>
        <BriefPrayer saint={saint} className="mt-8" />
      </div>
    );
  const prayers = only ? d.prayers.slice(0, 1) : d.prayers;
  const prayerList = prayers.map((p) => (
    <article key={p.title} className="mb-6 max-w-[60ch]" data-testid="saint-prayer">
      <h3 className="mb-1 font-serif text-[18px] font-semibold">{p.title}</h3>
      <p className="mb-3"><NatureBadge label={NATURE[p.nature][0]} title={NATURE[p.nature][1]} /></p>
      <p className="whitespace-pre-line font-serif text-[17px] leading-[1.7]">{p.text}</p>
      {p.source && <p className="mt-2 text-[12.5px] text-muted"><Source s={p.source} /></p>}
    </article>
  ));
  if (only) return <details className="mt-4"><summary className="tap inline-flex min-h-[44px] cursor-pointer items-center text-[15px] font-semibold text-accent">Oración para pedir su intercesión</summary><div className="mt-2">{prayerList}</div></details>;
  const levels: [string, string[] | undefined][] = [
    ['Hechos documentados', d.certainty.documented], ['Tradición hagiográfica', d.certainty.tradition], ['Enseñanzas y escritos', d.certainty.writings], ['Devoción popular', d.certainty.devotion],
  ];
  return (
    <div data-testid="saint-extras">
      {d.spirituality && <Section title="Espiritualidad"><Markdown text={d.spirituality} /></Section>}
      {!!d.quotes?.length && (
        <Section title="Palabras y testimonios">
          {d.quotes.map((c) => (
            <figure key={c.text} className="mb-5 max-w-[60ch] border-l-2 border-lit pl-4">
              <blockquote className="font-serif text-[18px] leading-relaxed">«{c.text}»</blockquote>
              <figcaption className="mt-1.5 text-[13px] text-muted"><Source s={c.source} /></figcaption>
            </figure>
          ))}
        </Section>
      )}
      <Section title="Para pedir su intercesión">{prayerList}</Section>
      <Section title="Reflexiones">
        {d.reflections.map((r) => (
          <article key={r.title} className="mb-7 max-w-[68ch]">
            <h3 className="mb-2 font-serif text-[18px] font-semibold">{r.title}</h3>
            <Markdown text={r.text} />
            {r.practice && <p className="mt-3 rounded-md bg-sunken px-4 py-3 text-[15px] leading-relaxed"><span className="font-semibold">Para hoy:</span> {r.practice}</p>}
          </article>
        ))}
      </Section>
      <Section title="Qué sabemos y cómo lo sabemos">
        <dl className="max-w-[68ch] space-y-4">
          {levels.filter(([, l]) => l?.length).map(([t, l]) => (
            <div key={t}><dt className="text-[14px] font-semibold">{t}</dt><dd><ul className="mt-1 list-disc space-y-1 pl-5 text-[15px] leading-relaxed">{l!.map((x) => <li key={x}>{x}</li>)}</ul></dd></div>
          ))}
        </dl>
      </Section>
    </div>
  );
}

/** Oración común a cualquier santo mientras no hay una propia; se rotula como tal. */
function BriefPrayer({ saint, className = '' }: { saint: Saint; className?: string }) {
  if (saint.status !== 'saint' && saint.status !== 'blessed') return null;
  return (
    <Section title="Para pedir su intercesión" className={className}>
      <p className="mb-3"><NatureBadge label="Oración común de Lux" title="Texto breve igual para todos los santos; no es una oración tradicional de este santo" /></p>
      <p className="max-w-[60ch] whitespace-pre-line font-serif text-[17px] leading-[1.7]">{`Dios y Padre nuestro,\nte damos gracias por el testimonio de ${saint.name}.\nPor su intercesión, ayúdanos a seguir a tu Hijo\ncon un corazón sincero en la vida de cada día.\nPor Jesucristo, nuestro Señor. Amén.`}</p>
    </Section>
  );
}
