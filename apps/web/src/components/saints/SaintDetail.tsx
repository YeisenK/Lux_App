'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useSaintCatalog } from '@/hooks/useSaints';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { useSettings } from '@/hooks/useSettings';
import { getDb } from '@/lib/db';
import { documentHref } from '@/lib/links';
import { celebrationsInCalendar } from '@/lib/saints/catalog';
import { Markdown } from '../Markdown';
import { ArtHeader, Banner, Loading, Section } from '../ui';

const STATUS: Record<string, string> = { saint: 'Santo', blessed: 'Beato', venerable: 'Venerable', servant: 'Siervo de Dios', mystery: 'Misterio de la fe', marian: 'Advocación mariana' };

import { SAINT_SITUATIONS, SAINT_VIRTUES } from '@bc/shared';
import { useCompanions } from '@/hooks/useCompanions';
import { useToday } from '@/hooks/useToday';
import type { CompanionRelation } from '@/lib/db';
import { currentYearSaint, RELATION_LABEL } from '@/lib/saints/companions';
import { celebrationLabel, canonicalSaint, saintArt, romanCentury } from '@/lib/saints/view';
import { shareText } from '@/lib/share';
import { toast, toastError } from '@/lib/toast';
import { ChooseSaintSheet } from './ChooseSaintSheet';
import { CommunionNote } from './SaintBits';
import { SaintExplorer } from './SaintExplorer';
import { SaintExtras } from './SaintExtras';
import { withBase } from '@/lib/base';
import { safeHttpUrl } from '@/lib/safeUrl';

export function SaintDetail() {
  const params = useSearchParams();
  const id = params.get('id');
  // Volver al sitio desde el que se abrió (Inicio, Hoy, santoral…); por defecto, al calendario.
  const from = params.get('from');
  const back = from && from.startsWith('/') && !from.startsWith('//') ? from : '/calendario/';
  const { settings } = useSettings();
  const cat = useSaintCatalog();
  const prayers = usePrayerCatalog().data;
  const rows = useCompanions() ?? [];
  const today = useToday();
  const [sheet, setSheet] = useState<CompanionRelation | null>(null);
  const installedDocs = useQuery({ queryKey: ['installed-doc-ids'], queryFn: async () => new Set((await getDb().documents.toArray()).map((d) => d.id)) }).data;
  if (!id) return <SaintExplorer />;
  if (cat.isLoading) return <Loading variant="article" header back />;
  const saint = id ? cat.data?.byId.get(id) : undefined;
  if (!saint)
    return (
      <div className="card-soft" data-testid="saint-missing">
        {id ? 'No se encontró este santo en el santoral instalado.' : 'Falta el santo.'} <Link className="text-accent underline" href="/calendario/">Ver el calendario</Link>
      </div>
    );
  const cels = celebrationsInCalendar(saint, settings.calendar);
  // San José Obrero y San José son la misma persona: se elige la ficha principal.
  const main = canonicalSaint(cat.data, saint.id) ?? saint;
  const isPerson = main.status === 'saint' || main.status === 'blessed';
  const year = today ? currentYearSaint(rows, today) : null;
  const mine = rows.filter((r) => r.saintId === main.id && (r.relation !== 'year' || r.id === year?.id));
  const share = async () => {
    const url = window.location.protocol.startsWith('http') && !['localhost', '127.0.0.1'].includes(window.location.hostname) ? `${window.location.origin}${withBase(`/santo/?id=${encodeURIComponent(saint.id)}`)}` : '';
    const r = await shareText([saint.name, saint.summary, main.profile?.teaching, url].filter(Boolean).join('\n\n'), saint.name);
    if (r === 'copied') toast('Copiado al portapapeles');
    if (r === 'failed') toastError('No se pudo compartir.');
  };
  // Oraciones y novenas del catálogo que nombran a este santo, además de las enlazadas en su ficha.
  const prayerIds = [...new Set([...(saint.prayers ?? []), ...(prayers?.prayers ?? []).filter((p) => p.saints?.includes(main.id)).map((p) => p.id)])];
  const novenaIds = [...new Set([...(saint.novenas ?? []), ...(prayers?.novenas ?? []).filter((n) => n.saints?.includes(main.id)).map((n) => n.id)])];
  const chip = 'tap inline-flex min-h-[36px] items-center rounded-lg border border-line px-3.5 text-[14px] hover:bg-sunken';
  const fact = (label: string, v?: string) => (v ? <div className="flex gap-2 text-[14px]"><dt className="w-28 shrink-0 text-muted">{label}</dt><dd>{v}</dd></div> : null);
  return (
    <article data-testid="saint-detail">
      <ArtHeader
        artKey={saintArt(saint, true)}
        back={back}
        eyebrow={STATUS[saint.status] ?? ''}
        title={saint.name}
        subtitle={saint.fullName && saint.fullName !== saint.name ? saint.fullName : undefined}
        meta={cels.length > 0 ? <p className="text-[13px] text-white/75">{cels.map(celebrationLabel).join(' · ')}</p> : undefined}
      />
      {isPerson && (
        <div className="mb-6" data-testid="saint-actions">
          {mine.length > 0 && <p className="mb-3 text-[14px] text-lit-text">{mine.map((r) => RELATION_LABEL[r.relation]).join(' · ')}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => setSheet('year')}>{year?.saintId === main.id ? 'Mi santo del año' : 'Elegir como santo del año'}</button>
            <button type="button" className="btn" onClick={() => setSheet('devotion')}>Agregar a mis santos</button>
            <a className="btn" href="#oraciones">Oraciones</a>
            <button type="button" className="btn" onClick={() => void share()}>Compartir</button>
          </div>
          <p className="mt-1 text-[14px]">
            <button type="button" className="tap min-h-[44px] pr-4 text-accent" onClick={() => setSheet('confirmation')}>Es mi santo de confirmación</button>
            <button type="button" className="tap min-h-[44px] text-accent" onClick={() => setSheet('baptism')}>Es mi santo de bautismo</button>
          </p>
          <ChooseSaintSheet saint={main} open={!!sheet} initial={sheet ?? 'year'} onClose={() => setSheet(null)} />
        </div>
      )}
      {saint.unverified && (
        <Banner tone="warn" className="mb-6">
          Algunos datos de esta ficha están pendientes de verificación. Contrástalos con las fuentes citadas antes de darlos por seguros.
        </Banner>
      )}
      <p className="mb-6 max-w-[68ch] font-serif text-[17px] leading-relaxed">{saint.summary}</p>
      {main.profile && <p className="mb-6 max-w-[68ch] border-l-2 border-lit pl-4 font-serif text-[17px] italic leading-relaxed" data-testid="saint-teaching">{main.profile.teaching}</p>}
      {(saint.categories.includes('doctor') || saint.categories.includes('church_father')) && (
        <p className="-mt-3 mb-6 text-[15px]">
          <Link className="text-accent underline" href={`/padres/?id=${encodeURIComponent(saint.id)}`}>
            {saint.categories.includes('doctor') ? 'Ver su ficha de Doctor de la Iglesia' : 'Ver su ficha entre los Padres de la Iglesia'}
          </Link>
        </p>
      )}

      <dl className="mb-8 flex flex-col gap-1.5">
        {fact('Nacimiento', [saint.born?.date, saint.born?.place].filter(Boolean).join(', '))}
        {fact('Muerte', [saint.died?.date, saint.died?.place].filter(Boolean).join(', '))}
        {fact('Orden', saint.order)}
        {fact('Canonización', [saint.canonization?.date, saint.canonization?.by, saint.canonization?.note].filter(Boolean).join(' · '))}
        {fact('Siglo', saint.century ? romanCentury(saint.century) : undefined)}
      </dl>

      <Section title="Biografía"><Markdown text={saint.biography} /></Section>
      {saint.context && <Section title="Contexto histórico"><Markdown text={saint.context} /></Section>}
      {main.profile ? (
        <Section title="Virtudes">
          <dl className="max-w-[68ch] space-y-3 text-[15px] leading-relaxed">
            {main.profile.virtues.map((v) => <div key={v}><dt className="font-semibold"><Link href={`/santos/explorar/?virtud=${v}`} className="text-accent">{SAINT_VIRTUES[v]}</Link></dt><dd>{main.profile!.evidence[`virtues:${v}`]}</dd></div>)}
          </dl>
          {main.profile.situations.length > 0 && <p className="mt-4 text-[14px] text-muted">Puede acompañarte si dices: {main.profile.situations.map((x) => `«${SAINT_SITUATIONS[x]}»`).join(', ')}.</p>}
        </Section>
      ) : !!saint.virtues?.length && (
        <Section title="Virtudes">
          <div className="flex flex-wrap gap-2">{saint.virtues.map((v) => <span key={v} className="rounded-md bg-sunken px-3.5 py-1.5 text-[14px]">{v}</span>)}</div>
        </Section>
      )}
      {saint.significance && <Section title="Importancia para la Iglesia"><p className="font-serif text-[16px] leading-relaxed">{saint.significance}</p></Section>}
      {!!saint.patronages?.length && (
        <Section title="Patronazgos">
          <ul className="list-disc pl-5 text-[15px]">{saint.patronages.map((p) => <li key={p}>{p}</li>)}</ul>
          <p className="mt-2 text-[12.5px] text-muted">Solo se indican patronazgos documentados; consulta las fuentes de la ficha.</p>
        </Section>
      )}
      {saint.iconography && <Section title="Iconografía"><p className="text-[15px] leading-relaxed">{saint.iconography}</p></Section>}
      {!!saint.works?.length && (
        <Section title="Obras">
          <ul className="flex flex-col gap-1 text-[15px]">
            {saint.works.map((w) => (
              <li key={w.title}>
                {w.docId && installedDocs?.has(w.docId) ? <Link className="text-accent underline" href={documentHref(w.docId)}>{w.title}</Link> : w.docId ? <Link className="text-accent underline" href="/descargas/">{w.title} (descargar en Contenido)</Link> : w.title}
              </li>
            ))}
          </ul>
        </Section>
      )}
      <div id="oraciones" className="scroll-mt-20">
        {(prayerIds.length > 0 || novenaIds.length > 0) && (
          <Section title="Oraciones y novenas">
            <div className="flex flex-wrap gap-2">
              {prayerIds.map((p) => <Link key={p} href={`/oracion/?id=${encodeURIComponent(p)}`} className={chip}>{prayers?.prayerById.get(p)?.title ?? p}</Link>)}
              {novenaIds.map((n) => <Link key={n} href={`/novena/?id=${encodeURIComponent(n)}`} className={chip}>Novena: {prayers?.novenaById.get(n)?.title ?? n}</Link>)}
            </div>
          </Section>
        )}
        <SaintExtras saint={main} />
      </div>
      <Section title="Fuentes">
        <ul className="flex flex-col gap-1 text-[14px]" data-testid="saint-sources">
          {saint.sources.map((s) => <li key={s.label}>{safeHttpUrl(s.url) ? <a className="text-accent underline" href={safeHttpUrl(s.url)!} target="_blank" rel="noreferrer noopener">{s.label}</a> : s.label}</li>)}
        </ul>
        <p className="mt-2 text-[12.5px] text-muted">Texto de redacción propia a partir de las fuentes citadas; no es texto litúrgico oficial.</p>
      </Section>
      {isPerson && <CommunionNote />}
    </article>
  );
}
