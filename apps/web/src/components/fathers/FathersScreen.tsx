'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import type { Father, FathersPack } from '@bc/shared';
import {
  centuryLabel,
  filterFathers,
  GROUP_ORDER,
  GROUP_SHORT,
  groupFathers,
  isSafeUrl,
  lifeLabel,
  loadFathersEnsured,
  proclamationLabel,
  type GroupFilter,
} from '@/lib/fathers/catalog';
import { getDb } from '@/lib/db';
import { documentHref } from '@/lib/links';
import { Banner, Chip, EmptyState, ListGroup, ListRow, Loading, ScreenHeader, Section } from '../ui';
import { FatherAvatar, FatherPortraitFigure } from './FatherPortrait';

function safeInternalPath(raw: string | null): string | null {
  if (!raw) return null;
  return raw.startsWith('/') && !raw.startsWith('//') ? raw : null;
}

function FatherDetail({ father, back }: { father: Father; back: string }) {
  const installedDocs = useQuery({
    queryKey: ['installed-doc-ids'],
    queryFn: async () => new Set((await getDb().documents.toArray()).map((d) => d.id)),
  }).data;
  const chip = 'tap inline-flex min-h-[44px] items-center rounded-lg border border-line px-4 text-[14px] hover:bg-sunken';
  const groups = father.groups.map((g) => GROUP_SHORT[g]).join(' · ');

  return (
    <article data-testid="father-detail">
      <ScreenHeader
        back={back}
        eyebrow={`${groups} · ${centuryLabel(father.century)}`}
        title={father.name}
        subtitle={father.title ?? (father.fullName && father.fullName !== father.name ? father.fullName : undefined)}
      />

      {father.unverified && (
        <Banner tone="warn" className="mb-6">
          Algunos datos de esta ficha están pendientes de verificación. Contrástalos con las fuentes citadas antes de darlos por seguros.
        </Banner>
      )}

      <FatherPortraitFigure father={father} />

      <dl className="mb-6 flex flex-col gap-1.5 text-[14px]">
        {father.fullName && father.fullName !== father.name && (
          <div className="flex gap-2"><dt className="w-28 shrink-0 text-muted">Nombre</dt><dd>{father.fullName}</dd></div>
        )}
        {father.born && (father.born.date || father.born.place) && (
          <div className="flex gap-2"><dt className="w-28 shrink-0 text-muted">Nacimiento</dt><dd>{[father.born.date, father.born.place].filter(Boolean).join(', ')}</dd></div>
        )}
        {father.died && (father.died.date || father.died.place) && (
          <div className="flex gap-2"><dt className="w-28 shrink-0 text-muted">Muerte</dt><dd>{[father.died.date, father.died.place].filter(Boolean).join(', ')}</dd></div>
        )}
        {father.doctor && (
          <div className="flex gap-2">
            <dt className="w-28 shrink-0 text-muted">Doctor</dt>
            <dd data-testid="father-doctor">
              {proclamationLabel(father.doctor)} (n.º {father.doctor.order} de 38).
              {isSafeUrl(father.doctor.source.url) ? (
                <>
                  {' '}
                  <a href={father.doctor.source.url} target="_blank" rel="noopener noreferrer" className="text-accent underline">
                    {father.doctor.source.label}
                  </a>
                </>
              ) : (
                <> {father.doctor.source.label}</>
              )}
            </dd>
          </div>
        )}
      </dl>

      <Section title="Biografía">
        <p className="font-serif text-[16.5px] leading-relaxed">{father.bio}</p>
        <p className="mt-2 text-[12.5px] text-muted">Texto propio de Lux · CC BY-SA 4.0</p>
      </Section>

      <Section title="Ideas clave">
        <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed">
          {father.ideas.map((idea) => <li key={idea}>{idea}</li>)}
        </ul>
      </Section>

      <Section title="Obras">
        <ul className="space-y-2 text-[15px]">
          {father.works.map((w) => {
            const inLibrary = w.docId && installedDocs?.has(w.docId);
            return (
              <li key={`${w.title}-${w.date ?? ''}`} className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium">{w.title}</span>
                {w.original && <span className="italic text-muted">{w.original}</span>}
                {w.date && <span className="text-[13px] text-muted">({w.date})</span>}
                {w.docId && inLibrary && (
                  <Link href={documentHref(w.docId)} className="inline-flex min-h-[44px] items-center text-accent underline">
                    Leer en la Biblioteca
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </Section>

      {father.quotes.length > 0 && (
      <Section title="Citas">
        <div className="space-y-4">
          {father.quotes.map((q) => (
            <figure key={`${q.work}-${q.ref}`} className="card-soft" data-testid="father-quote">
              <blockquote className="font-serif text-[16.5px] leading-relaxed">«{q.text}»</blockquote>
              <figcaption className="mt-2 text-[13px] leading-snug text-muted">
                <cite className="not-italic">{q.work}, {q.ref}</cite>
                <span className="block">{q.translation}</span>
                {isSafeUrl(q.url) && (
                  <a href={q.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center text-accent underline">
                    Ver el texto
                  </a>
                )}
              </figcaption>
              {q.original && (
                <details className="mt-1 text-[13px]">
                  <summary className="min-h-[44px] cursor-pointer py-2 text-accent">Texto original</summary>
                  <p className="italic leading-relaxed text-muted">{q.original}</p>
                </details>
              )}
            </figure>
          ))}
        </div>
      </Section>
      )}

      {father.saintId && (
        <Section title="Santoral">
          <Link href={`/santo/?id=${encodeURIComponent(father.saintId)}&from=${encodeURIComponent(`/padres/?id=${father.id}`)}`} className={chip}>
            Ver su ficha en el santoral
          </Link>
        </Section>
      )}

      <Section title="Fuentes">
        <ul className="space-y-1 text-[14px]">
          {father.sources.map((s) => {
            const href = isSafeUrl(s.url);
            return (
              <li key={`${s.label}-${s.url ?? ''}`}>
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center text-accent underline">
                    {s.label}
                  </a>
                ) : (
                  s.label
                )}
              </li>
            );
          })}
        </ul>
      </Section>
    </article>
  );
}

function FathersList({ pack }: { pack: FathersPack }) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<GroupFilter>('all');
  const sections = useMemo(() => {
    const filtered = filterFathers(pack.fathers, { query, group });
    return groupFathers(filtered, group);
  }, [pack, query, group]);
  const total = sections.reduce((n, s) => n + s.fathers.length, 0);

  return (
    <div data-testid="fathers-list-screen">
      <ScreenHeader
        title="Padres y Doctores"
        subtitle={`${pack.fathers.length} Padres de la Iglesia y los 38 Doctores, en orden cronológico.`}
      />
      <div className="mb-4 space-y-3">
        <input
          type="search"
          className="input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nombre, título o lugar…"
          aria-label="Buscar Padres y Doctores"
        />
        <div role="group" aria-label="Filtrar por grupo" className="-mx-5 flex gap-3 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:px-0">
          <Chip active={group === 'all'} onClick={() => setGroup('all')}>Todos</Chip>
          {GROUP_ORDER.map((g) => (
            <Chip key={g} active={group === g} onClick={() => setGroup(g)}>{GROUP_SHORT[g]}</Chip>
          ))}
        </div>
      </div>
      <p className="sr-only" role="status" aria-live="polite">{total} resultados</p>
      {total === 0 ? (
        <EmptyState title="Sin resultados">Prueba con otro nombre o quita el filtro.</EmptyState>
      ) : (
        sections.map((s) => (
          <Section key={s.group} title={`${s.label} (${s.fathers.length})`}>
            <ListGroup>
              {s.fathers.map((f) => (
                <ListRow
                  key={f.id}
                  title={
                    <span className="flex items-center gap-3">
                      <FatherAvatar father={f} />
                      <span className="min-w-0 truncate">{f.name}</span>
                    </span>
                  }
                  detail={[f.title, lifeLabel(f) || centuryLabel(f.century)].filter(Boolean).join(' · ')}
                  href={`/padres/?id=${encodeURIComponent(f.id)}`}
                />
              ))}
            </ListGroup>
          </Section>
        ))
      )}
    </div>
  );
}

export function FathersScreen({ initialPack }: { initialPack?: FathersPack }) {
  const sp = useSearchParams();
  const id = sp.get('id');
  const from = safeInternalPath(sp.get('from'));
  const [pack, setPack] = useState<FathersPack | null | undefined>(() => (initialPack !== undefined ? initialPack : undefined));

  useEffect(() => {
    if (initialPack !== undefined) return;
    let active = true;
    void loadFathersEnsured()
      .then((p) => { if (active) setPack(p); })
      .catch(() => { if (active) setPack(null); });
    return () => { active = false; };
  }, [initialPack]);

  if (pack === undefined) return <Loading header search rows={6} />;
  if (!pack) {
    return (
      <>
        <ScreenHeader title="Padres y Doctores" />
        <Banner tone="warn">No se pudo cargar el catálogo de Padres y Doctores.</Banner>
      </>
    );
  }
  if (id) {
    const father = pack.fathers.find((f) => f.id === id);
    const back = from ?? '/padres/';
    if (!father) {
      return (
        <>
          <ScreenHeader back={back} title="Padre no encontrado" />
          <Banner tone="warn">No se encontró esa ficha en el catálogo instalado.</Banner>
          <div className="mt-4"><Link href="/padres/" className="btn">Ver todos los Padres y Doctores</Link></div>
        </>
      );
    }
    return <FatherDetail father={father} back={back} />;
  }
  return <FathersList pack={pack} />;
}

