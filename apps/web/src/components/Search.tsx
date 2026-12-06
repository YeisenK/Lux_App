'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { CANON, formatReference } from '@bc/shared';
import { searchBible, searchDocuments, type SearchMode } from '@/lib/search/engine';
import { SEARCH_GROUPS } from '@/lib/search/groups';
import { lookupPassages, referencesIn } from '@/lib/search/passages';
import { documentHref, readerHref } from '@/lib/links';
import { useDefaultVersion, useVersions } from '@/hooks/useBible';
import { NoBibles } from './NoBibles';
import { Modal } from './Modal';
import { SearchIcon } from './Icons';
import { PrayerResults } from './prayer/PrayerSearch';
import { PassageList, QuoteButtons } from './search/SearchBible';
import { Banner, EmptyState, Loading, ScreenHeader } from './ui';

const MODES: { id: SearchMode; label: string }[] = [
  { id: 'words', label: 'Todas' },
  { id: 'any', label: 'Cualquiera' },
  { id: 'exact', label: 'Frase exacta' },
  { id: 'fuzzy', label: 'Aproximada' },
];
const PAGE_SIZE = 25;

export function Search() {
  const sp = useSearchParams();
  const router = useRouter();
  const versionsQ = useVersions();
  const defV = useDefaultVersion();
  const q = sp.get('q') ?? '';
  // Buscador global: sin ámbito («Todo») busca a la vez en la Biblia, las oraciones y la biblioteca y reparte
  // los resultados por secciones. Las pestañas solo filtran el resultado. Enlaces antiguos con filtros bíblicos → Biblia.
  const sParam = sp.get('s');
  const legacyBible = !sParam && ['t', 'g', 'b', 'o', 'sv', 'v', 'm'].some((k) => sp.has(k));
  const scope: 'all' | 'bible' | 'prayers' | 'docs' =
    sParam === 'docs' ? 'docs' : sParam === 'oraciones' ? 'prayers' : sParam === 'biblia' || legacyBible ? 'bible' : 'all';
  const all = scope === 'all';
  const mode: SearchMode = MODES.some((x) => x.id === sp.get('m')) ? (sp.get('m') as SearchMode) : 'words';
  const group = sp.get('g') ?? '';
  const byRelevance = sp.get('o') === 'rel';
  const variants = sp.get('sv') !== '0';
  const picked = (sp.get('v') ?? '').split(',').filter(Boolean);
  const versions = picked.length ? picked : defV ? [defV] : [];
  const testament = (sp.get('t') as 'OT' | 'NT' | null) ?? '';
  const book = sp.get('b') ?? '';
  const docId = sp.get('d') ?? '';
  const page = Number(sp.get('p') ?? 1) || 1;
  const [text, setText] = useState(q);
  const [filtersOpen, setFiltersOpen] = useState(false);
  useEffect(() => setText(q), [q]);

  const push = (patch: Record<string, string | null>) => {
    const n = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) v ? n.set(k, v) : n.delete(k);
    if (!('p' in patch)) n.delete('p');
    router.push(`/buscar/?${n.toString()}`);
  };

  const refs = q && (scope === 'bible' || all) ? referencesIn(q) : null;
  const passagesQ = useQuery({
    queryKey: ['search-passages', q, versions.join(',')],
    queryFn: () => lookupPassages(refs!, versions),
    enabled: !!refs && versions.length > 0,
  });
  const bibleQ = useQuery({
    queryKey: ['search-bible', q, mode, versions.join(','), testament, group, book, page, byRelevance, variants, all],
    queryFn: () => searchBible({ q, mode, versions, testament, group, book, page: all ? 1 : page, pageSize: all ? 4 : PAGE_SIZE, variants, order: all || byRelevance ? 'relevance' : 'canon' }),
    enabled: (scope === 'bible' || all) && !!q.trim() && !refs && versions.length > 0,
  });
  const docsQ = useQuery({
    queryKey: ['search-docs', q, mode, docId, page, all],
    queryFn: () => searchDocuments({ q, mode, page: all ? 1 : page, ...(all ? { pageSize: 3 } : {}), ...(docId && !all ? { docId } : {}) }),
    enabled: (scope === 'docs' || all) && !!q.trim(),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    push({ q: text.trim() || null });
  };
  const bookName = (osis: string) => CANON.find((b) => b.osis === osis)?.names.es ?? osis;
  const metaOf = (code: string) => versionsQ.data?.find((v) => v.code === code) ?? { code };
  const toggleVersion = (code: string) => push({ v: (versions.includes(code) ? versions.filter((c) => c !== code) : [...versions, code]).join(',') || null });

  const activeFilters = (scope === 'bible' ? (testament ? 1 : 0) + (group ? 1 : 0) + (book ? 1 : 0) + (byRelevance ? 1 : 0) + (variants ? 0 : 1) + (picked.length ? 1 : 0) : 0) + (mode !== 'words' ? 1 : 0);

  const filterControls = (modeCls: string) => (
    <>
      <div role="group" aria-label="Modo de búsqueda" className={`${modeCls} rounded-md bg-sunken p-1`}>
        {MODES.map((m) => (
          <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => push({ m: m.id === 'words' ? null : m.id })} className={`min-h-[38px] rounded-lg px-3 text-[13px] font-medium transition-colors ${mode === m.id ? 'bg-accent/20 text-fg ring-1 ring-accent/60' : 'text-muted'}`}>
            {m.label}
          </button>
        ))}
      </div>
      {scope === 'bible' && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <select className="input !w-auto max-w-full" aria-label="Testamento" value={testament} onChange={(e) => push({ t: e.target.value || null, b: null })}>
              <option value="">Ambos testamentos</option>
              <option value="OT">Antiguo Testamento</option>
              <option value="NT">Nuevo Testamento</option>
            </select>
            <select className="input !w-auto max-w-full" aria-label="Grupo de libros" value={group} onChange={(e) => push({ g: e.target.value || null, b: null })}>
              <option value="">Todos los grupos</option>
              {SEARCH_GROUPS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
            <select className="input !w-auto max-w-full" aria-label="Libro" value={book} onChange={(e) => push({ b: e.target.value || null })}>
              <option value="">Todos los libros</option>
              {CANON.filter((b) => (!testament || b.testament === testament) && (!group || SEARCH_GROUPS.find((g) => g.id === group)?.match(b) !== false)).map((b) => (
                <option key={b.osis} value={b.osis}>
                  {b.names.es}
                </option>
              ))}
            </select>
            <select className="input !w-auto max-w-full" aria-label="Orden" value={byRelevance ? 'rel' : ''} onChange={(e) => push({ o: e.target.value || null })}>
              <option value="">Orden bíblico</option>
              <option value="rel">Por relevancia</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-[13px] text-muted">
            <input type="checkbox" checked={variants} onChange={(e) => push({ sv: e.target.checked ? null : '0' })} /> Incluir singular y plural
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-2" role="group" aria-label="Versiones">
            {versionsQ.data?.map((v) => (
              <button key={v.code} type="button" aria-pressed={versions.includes(v.code)} onClick={() => toggleVersion(v.code)} className={`btn ${versions.includes(v.code) ? '!border-accent !bg-sunken' : ''}`}>
                {v.code}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );

  if (versionsQ.isSuccess && versionsQ.data.length === 0 && scope === 'bible') return <NoBibles />;

  const SCOPES = [['all', 'Todo'], ['bible', 'Biblia'], ['prayers', 'Oraciones'], ['docs', 'Biblioteca']] as const;
  const scopeParam = (id: string) => (id === 'docs' ? 'docs' : id === 'prayers' ? 'oraciones' : id === 'bible' ? 'biblia' : null);
  const clearBible = { t: null, g: null, b: null, o: null, sv: null, v: null, d: null };
  const scopeToggle = (
    <div role="group" aria-label="Mostrar resultados de" className="flex w-full rounded-md bg-sunken p-1 md:w-fit">
      {SCOPES.map(([id, label]) => (
        <button key={id} type="button" aria-pressed={scope === id} onClick={() => { if (scope === 'prayers' && text.trim() !== q) push({ s: scopeParam(id), q: text.trim() || null }); else push(id === 'all' ? { s: null, ...clearBible } : { s: scopeParam(id) }); }} className={`min-h-[38px] flex-1 rounded-lg px-4 text-[13px] font-medium transition-colors md:flex-none ${scope === id ? 'bg-accent/20 text-fg ring-1 ring-accent/60' : 'text-muted'}`}>
          {label}
        </button>
      ))}
    </div>
  );

  const bd = bibleQ.data;
  const dd = docsQ.data;
  const total = all ? 0 : scope === 'bible' ? bd?.total : dd?.total;
  const pages = total ? Math.max(1, Math.ceil(total / PAGE_SIZE)) : 1;
  const err = (scope === 'bible' ? bibleQ.error ?? passagesQ.error : docsQ.error) as Error | null;
  const loading = all ? false : scope === 'bible' ? bibleQ.isFetching || passagesQ.isFetching : docsQ.isFetching;
  const bibleHits = (hits: NonNullable<typeof bd>['hits']) => (
    <ul className="flex flex-col gap-2">
      {hits.map((h) => (
        <li key={`${h.version}-${h.book}-${h.chapter}-${h.verse}`} className="card-soft">
          <Link href={readerHref({ v: h.version, b: h.book, c: h.chapter, vs: h.verse })} className="tap block">
            <span className="text-[13px] font-semibold text-accent">
              {formatReference({ book: h.book, chapter: h.chapter, verseStart: h.verse })} <span className="font-normal text-muted">· {h.version}</span>
            </span>
            <span className="reading mt-1 block !text-base" dangerouslySetInnerHTML={{ __html: h.snippet }} />
          </Link>
          <div className="mt-1 flex justify-end">
            <QuoteButtons verses={[{ book: h.book, chapter: h.chapter, verse: h.verse, text: h.text }]} meta={metaOf(h.version)} reference={formatReference({ book: h.book, chapter: h.chapter, verseStart: h.verse })} />
          </div>
        </li>
      ))}
    </ul>
  );
  const docHits = (hits: NonNullable<typeof dd>['hits']) => (
    <ul className="flex flex-col gap-2">
      {hits.map((h) => (
        <li key={`${h.docId}-${h.path}`}>
          <Link href={documentHref(h.docId, h.path)} className="tap card-soft block hover:bg-sunken/60">
            <span className="text-[13px] font-semibold text-accent">
              {h.docTitle}
              {h.sectionTitle ? ` · ${h.sectionTitle}` : ` · ${h.path}`}
            </span>
            <span className="reading mt-1 block !text-base" dangerouslySetInnerHTML={{ __html: h.snippet }} />
          </Link>
        </li>
      ))}
    </ul>
  );
  const groupHead = (title: string, n: number | undefined, to: 'bible' | 'prayers' | 'docs', label: string) => (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <h2 className="h-section">{title}{n ? <span className="ml-2 text-sm font-normal text-muted">{n}</span> : null}</h2>
      <button type="button" className="tap min-h-[44px] text-[14px] font-medium text-accent" onClick={() => push({ s: scopeParam(to) })}>{label}</button>
    </div>
  );
  const docsEmpty = dd?.total === 0;

  return (
    <div className="mx-auto max-w-3xl">
      <ScreenHeader title="Buscar" subtitle="Versículos, oraciones, novenas y obras de tu biblioteca, a la vez." />
      {(
        <form onSubmit={submit} role="search" className="mb-4 flex gap-2">
          <label className="relative block min-w-0 flex-1">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"><SearchIcon /></span>
            <input className="min-h-[48px] w-full rounded-lg bg-surface py-2 pl-12 pr-4 text-[15px] shadow-soft ring-1 ring-line placeholder:text-muted" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={scope === 'docs' ? 'Buscar en la biblioteca' : scope === 'prayers' ? 'Oraciones, novenas, santos…' : 'Palabras, «frase» o cita (Jn 3,16)'} aria-label="Consulta" enterKeyHint="search" autoComplete="off" />
          </label>
          <button className="btn btn-primary !rounded-lg" type="submit">
            Buscar
          </button>
        </form>
      )}
      {(q || scope !== 'all') && <div className="mb-4">{scopeToggle}</div>}

      {all && q.trim() && (
        <div className="stagger space-y-8" aria-live="polite">
          {versionsQ.data && versionsQ.data.length > 0 && (
            <section>
              {groupHead('Biblia', refs ? undefined : bd?.total, 'bible', refs ? 'Abrir en Biblia' : 'Ver todos')}
              {refs ? (
                passagesQ.data ? (passagesQ.data.length ? <PassageList passages={passagesQ.data} metaOf={metaOf} /> : <p className="text-sm text-muted">Ese pasaje no está en tus versiones.</p>) : <Loading rows={2} />
              ) : bd ? (
                bd.total ? bibleHits(bd.hits) : <p className="text-sm text-muted">Ningún versículo con «{q}».</p>
              ) : (
                <Loading rows={2} />
              )}
            </section>
          )}
          {/* Con una cita bíblica, las oraciones solo darían coincidencias sueltas («Jn» → Judas). */}
          {!refs && (
            <section>
              {groupHead('Oraciones y novenas', undefined, 'prayers', 'Ver todas')}
              <PrayerResults q={q} limit={4} count={false} />
            </section>
          )}
          {!docsEmpty && (
            <section>
              {groupHead('Biblioteca', dd?.total, 'docs', 'Ver todo')}
              {dd ? docHits(dd.hits) : <Loading rows={2} />}
            </section>
          )}
        </div>
      )}
      {all && !q.trim() && <EmptyState icon="search" title="Busca en todo Lux">Escribe una cita como «Jn 3,16», unas palabras del Evangelio, el nombre de una oración o de un santo.</EmptyState>}
      {scope === 'prayers' && <PrayerResults q={text} />}

      {(scope === 'bible' || scope === 'docs') && (
        <div className="mb-4 flex items-center justify-between gap-2 md:hidden">
          <button type="button" className="btn !rounded-lg" aria-haspopup="dialog" onClick={() => setFiltersOpen(true)}>
            Filtros{activeFilters ? ` (${activeFilters})` : ''}
          </button>
        </div>
      )}
      <div className={`mb-4 hidden gap-3 sm:grid-cols-2 ${scope === 'bible' || scope === 'docs' ? 'md:grid' : ''}`}>{filterControls('flex w-fit')}</div>
      <Modal open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filtros de búsqueda">
        <div className="flex flex-col gap-3">
          {filterControls('grid w-full grid-cols-2')}
          <button type="button" className="btn btn-primary" onClick={() => setFiltersOpen(false)}>
            Ver resultados
          </button>
        </div>
      </Modal>

      {loading && <Loading>Buscando…</Loading>}
      {!all && scope !== 'prayers' && err && <Banner tone="error">No se pudo buscar. {err.message}</Banner>}
      {scope === 'docs' && dd && dd.total === 0 && <EmptyState icon="book" title="Sin resultados">¿Hay obras instaladas en Contenido?</EmptyState>}
      {scope === 'bible' && refs && passagesQ.data && (passagesQ.data.length ? <PassageList passages={passagesQ.data} metaOf={metaOf} /> : <EmptyState icon="book" title="Pasaje no disponible">Ninguna de las versiones elegidas tiene ese pasaje.</EmptyState>)}
      {scope === 'bible' && bd && bd.total === 0 && <EmptyState icon="book" title="Sin resultados">Prueba con otra palabra, con «Cualquiera» o con la búsqueda aproximada.</EmptyState>}

      {scope === 'bible' && bd && bd.total > 0 && (
        <section aria-live="polite">
          <p className="mb-3 text-sm text-muted">
            {bd.total} {bd.total === 1 ? 'resultado' : 'resultados'}
          </p>
          {bd.byBook.length > 1 && (
            <ul className="mb-4 flex flex-wrap gap-2" aria-label="Resultados por libro">
              {bd.byBook.map((g) => (
                <li key={g.book}>
                  <button type="button" className={`btn !min-h-[36px] !px-3 ${book === g.book ? '!border-accent' : ''}`} onClick={() => push({ b: book === g.book ? null : g.book })}>
                    {bookName(g.book)} <span className="text-muted">{g.count}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {[...new Set(bd.hits.map((h) => h.book))].map((b) => (
            <div key={b} className="mb-5">
              <h2 className="mb-2 font-display text-[1.15rem]">
                {bookName(b)} <span className="text-sm font-normal text-muted">({bd.byBook.find((x) => x.book === b)?.count})</span>
              </h2>
              {bibleHits(bd.hits.filter((h) => h.book === b))}
            </div>
          ))}
        </section>
      )}

      {scope === 'docs' && dd && dd.total > 0 && (
        <section aria-live="polite">
          <p className="mb-3 text-sm text-muted">{dd.total} {dd.total === 1 ? 'resultado' : 'resultados'}</p>
          {dd.byDoc.length > 1 && (
            <ul className="mb-4 flex flex-wrap gap-2" aria-label="Resultados por documento">
              {dd.byDoc.map((g) => (
                <li key={g.docId}>
                  <button type="button" className={`btn !min-h-[36px] !px-3 ${docId === g.docId ? '!border-accent' : ''}`} onClick={() => push({ d: docId === g.docId ? null : g.docId })}>
                    {g.title} <span className="text-muted">{g.count}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {docHits(dd.hits)}
        </section>
      )}

      {!all && scope !== 'prayers' && pages > 1 && (
        <nav aria-label="Paginación" className="mt-4 flex items-center justify-between">
          <button className="btn" disabled={page <= 1} onClick={() => push({ p: String(page - 1) })}>
            ← Anterior
          </button>
          <span className="text-sm text-muted">
            Página {page} de {pages}
          </span>
          <button className="btn" disabled={page >= pages} onClick={() => push({ p: String(page + 1) })}>
            Siguiente →
          </button>
        </nav>
      )}
    </div>
  );
}
