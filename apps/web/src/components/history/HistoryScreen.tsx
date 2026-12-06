'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { historyYearLabel, type HistoryEntry, type HistoryEra, type HistoryPack } from '@bc/shared';
import {
  countryLabel,
  filterHistory,
  formatMonthDay,
  groupByEra,
  groupLinks,
  historyHref,
  LINK_KIND_LABEL,
  loadHistoryEnsured,
  resolveLink,
  safeBack,
  tagLabel,
  tagsInUse,
  type LinkRoutes,
} from '@/lib/history/catalog';
import { Banner, EmptyState, Loading, Rail, ScreenHeader, Section } from '../ui';
import { ROUTE_READY } from '../AppShell';
import { PackSourceInfo } from '../PackSource';
import { useLinkNames } from './useLinkNames';

const ROUTES: LinkRoutes = { fathers: ROUTE_READY['/padres/'] === true, shrines: true };

const pill = (active: boolean) =>
  `tap inline-flex min-h-[44px] shrink-0 items-center rounded-lg px-4 text-[14px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
    active ? 'bg-ink text-ink-fg' : 'border border-line bg-transparent text-fg hover:bg-sunken'
  }`;

const safeExternalUrl = (raw?: string) => (raw && /^https:\/\//i.test(raw) ? raw : null);

function EntryRow({ entry, from }: { entry: HistoryEntry; from: string }) {
  return (
    <li>
      <Link
        href={historyHref(entry.id, from)}
        className="tap flex min-h-[56px] items-start gap-4 px-4 py-3 hover:bg-sunken/60 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      >
        <span className="w-24 shrink-0 pt-0.5 text-[14px] font-semibold tabular-nums text-accent">{historyYearLabel(entry)}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-medium leading-snug">{entry.title}</span>
          <span className="mt-0.5 line-clamp-2 block text-[13px] leading-snug text-muted">{entry.summary}</span>
          {entry.date && <span className="mt-1 block text-[12px] text-muted">{formatMonthDay(entry.date)}</span>}
        </span>
      </Link>
    </li>
  );
}

function LinkList({ entry, pack, from }: { entry: HistoryEntry; pack: HistoryPack; from: string }) {
  const names = useLinkNames();
  const byId = useMemo(() => new Map(pack.entries.map((e) => [e.id, e])), [pack]);
  const groups = groupLinks(entry.links);
  if (groups.length === 0) return null;
  return (
    <Section title="Enlaces">
      <div className="space-y-4">
        {groups.map((g) => (
          <div key={g.kind}>
            <h3 className="eyebrow mb-1.5">{LINK_KIND_LABEL[g.kind]}</h3>
            <ul className="flex flex-wrap gap-2">
              {g.links.map((l) => {
                const r = resolveLink(l, { ...names, history: byId }, ROUTES, from);
                return (
                  <li key={`${l.kind}:${l.ref}`}>
                    {r.href ? (
                      <Link
                        href={r.href}
                        className="tap inline-flex min-h-[44px] items-center rounded-lg border border-line px-4 text-[14px] hover:bg-sunken focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        {r.label}
                      </Link>
                    ) : (
                      <span className="inline-flex min-h-[44px] items-center rounded-lg border border-dashed border-line px-4 text-[14px] text-muted">{r.label}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}

export function HistoryDetailView({ entry, pack, back }: { entry: HistoryEntry; pack: HistoryPack; back: string }) {
  const era = pack.eras.find((e) => e.id === entry.era);
  const from = `/historia/?id=${encodeURIComponent(entry.id)}`;
  return (
    <>
      <article data-testid="history-detail">
        <ScreenHeader back={back} eyebrow={era?.title} title={entry.title} subtitle={`${historyYearLabel(entry)}${entry.date ? ` · ${formatMonthDay(entry.date)}` : ''}`} />
        <p className="mb-6 text-[17px] leading-relaxed">{entry.summary}</p>

        <ul className="mb-8 flex flex-wrap gap-2" aria-label="Etiquetas">
          {entry.tags.map((t) => (
            <li key={t} className="rounded-md bg-sunken px-3 py-1 text-[13px] text-muted">{tagLabel(t)}</li>
          ))}
          {(entry.countries ?? []).map((c) => (
            <li key={c} className="rounded-md bg-sunken px-3 py-1 text-[13px] text-muted">{countryLabel(c)}</li>
          ))}
        </ul>

        <LinkList entry={entry} pack={pack} from={from} />

        <Section title="Fuentes">
          <ul className="space-y-2 text-[14px]">
            {entry.sources.map((s, i) => {
              const url = safeExternalUrl(s.url);
              return (
                <li key={i} className="min-h-[24px]">
                  {url ? (
                    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center text-accent underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                      {s.label}
                    </a>
                  ) : (
                    <span className="text-muted">{s.label}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </Section>

        <details className="mb-8 text-[13px] text-muted">
          <summary className="inline-flex min-h-[44px] cursor-pointer items-center">Sobre este texto</summary>
          <p className="mb-2">Resumen de redacción propia de Lux; las fuentes arriba respaldan los datos.</p>
          <PackSourceInfo source={pack.meta.source} />
        </details>
      </article>
    </>
  );
}

export function HistoryScreen({ initialPack }: { initialPack?: HistoryPack | null }) {
  const sp = useSearchParams();
  const id = sp.get('id');
  const from = sp.get('from');
  const [pack, setPack] = useState<HistoryPack | null | undefined>(initialPack);
  const [query, setQuery] = useState('');
  const [era, setEra] = useState<HistoryEra | 'all'>('all');
  const [tag, setTag] = useState<string>('all');

  useEffect(() => {
    if (initialPack !== undefined) return;
    let active = true;
    void loadHistoryEnsured()
      .then((p) => active && setPack(p))
      .catch(() => active && setPack(null));
    return () => {
      active = false;
    };
  }, [initialPack]);

  const tags = useMemo(() => (pack ? tagsInUse(pack.entries) : []), [pack]);
  const filtered = useMemo(() => (pack ? filterHistory(pack.entries, { era, tag, query }) : []), [pack, era, tag, query]);
  const groups = useMemo(() => (pack ? groupByEra(filtered, pack.eras) : []), [pack, filtered]);

  if (pack === undefined) return <Loading header search rows={6} />;
  if (!pack) {
    return (
      <>
        <ScreenHeader title="Historia de la Iglesia" />
        <Banner tone="warn">No se pudo cargar la Historia de la Iglesia. Revisa que el paquete «history.es» esté instalado en Descargas.</Banner>
      </>
    );
  }

  if (id) {
    const entry = pack.entries.find((e) => e.id === id);
    const back = safeBack(from);
    if (!entry) {
      return (
        <>
          <ScreenHeader back={back} title="Hecho no encontrado" />
          <Banner tone="warn">No se encontró ese hecho en la Historia de la Iglesia instalada.</Banner>
          <div className="mt-4">
            <Link href="/historia/" className="btn">Ver la línea de tiempo</Link>
          </div>
        </>
      );
    }
    return <HistoryDetailView entry={entry} pack={pack} back={back} />;
  }

  const filtering = era !== 'all' || tag !== 'all' || query.trim() !== '';
  const reset = () => {
    setQuery('');
    setEra('all');
    setTag('all');
  };

  return (
    <div data-testid="history-screen">
      <ScreenHeader title="Historia de la Iglesia" subtitle={`${pack.entries.length} hechos desde Pentecostés hasta hoy, con atención a México y América Latina.`} />

      <div className="mb-4 space-y-3">
        <input
          type="search"
          className="input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por tema, persona, lugar o año…"
          aria-label="Buscar en la historia"
        />
        <Rail>
          <div role="group" aria-label="Filtrar por época" className="flex gap-3">
            <button type="button" aria-pressed={era === 'all'} onClick={() => setEra('all')} className={pill(era === 'all')}>Todas las épocas</button>
            {pack.eras.map((e) => (
              <button key={e.id} type="button" aria-pressed={era === e.id} onClick={() => setEra(e.id)} className={pill(era === e.id)}>
                {e.title}
              </button>
            ))}
          </div>
        </Rail>
        <Rail>
          <div role="group" aria-label="Filtrar por etiqueta" className="flex gap-3">
            <button type="button" aria-pressed={tag === 'all'} onClick={() => setTag('all')} className={pill(tag === 'all')}>Todos los temas</button>
            {tags.map((t) => (
              <button key={t} type="button" aria-pressed={tag === t} onClick={() => setTag(t)} className={pill(tag === t)}>
                {tagLabel(t)}
              </button>
            ))}
          </div>
        </Rail>
        <p className="text-[13px] text-muted" role="status" aria-live="polite">
          {filtered.length === 1 ? '1 hecho' : `${filtered.length} hechos`}
        </p>
      </div>

      {groups.length === 0 ? (
        <EmptyState title="Sin resultados" action={filtering ? <button type="button" className="btn" onClick={reset}>Quitar filtros</button> : undefined}>
          Prueba con otra palabra o quita algún filtro.
        </EmptyState>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.era.id} aria-labelledby={`era-${g.era.id}`}>
              <h2
                id={`era-${g.era.id}`}
                className="sticky top-0 z-10 -mx-5 flex min-h-[44px] items-baseline gap-3 border-b border-line bg-bg/95 px-5 py-2 font-display text-[1.15rem] leading-tight backdrop-blur md:-mx-10 md:px-10"
              >
                <span>{g.era.title}</span>
                <span className="text-[13px] font-normal text-muted">{g.era.from}-{g.era.to}</span>
              </h2>
              {!filtering && <p className="mt-3 mb-3 text-[14px] leading-relaxed text-muted">{g.era.intro}</p>}
              <ol className="mt-3 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
                {g.entries.map((e) => (
                  <EntryRow key={e.id} entry={e} from="/historia/" />
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
