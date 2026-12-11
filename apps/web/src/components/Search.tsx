'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CANON, formatReference } from '@bc/shared';
import { didYouMean, normalize, searchBible, searchDocuments, tokenize, type SearchMode } from '@/lib/search/engine';
import { SEARCH_GROUPS } from '@/lib/search/groups';
import { lookupPassages } from '@/lib/search/passages';
import { resolveQuery, suggest, type Suggestion } from '@/lib/search/resolve';
import { searchPrayers } from '@/lib/prayers/search';
import { searchSaints } from '@/lib/search/saints';
import { useSaintCatalog } from '@/hooks/useSaints';
import { documentHref, readerHref } from '@/lib/links';
import { useDefaultVersion, useVersions } from '@/hooks/useBible';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { useRecentSearches } from '@/hooks/useRecentSearches';
import { NoBibles } from './NoBibles';
import { Modal } from './Modal';
import { PrayerResults } from './prayer/PrayerSearch';
import { PassageList, QuoteButtons } from './search/SearchBible';
import { SearchCombobox } from './search/SearchCombobox';
import { BestResultCard, BookCard, ReferenceNote } from './search/QuickResults';
import { SacredIcon } from './icons/Sacred';
import { Banner, EmptyState, ListGroup, Loading, RollingNumber, ScreenHeader, Tabs } from './ui';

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

  // Resolvedor único: cita > mejor resultado > libro > texto (ver lib/search/resolve.ts)
  const cat = usePrayerCatalog().data;
  const { recents, add: addRecent, clear: clearRecents } = useRecentSearches();
  const resolved = useMemo(() => resolveQuery(q, cat), [q, cat]);
  const refs = scope === 'bible' || all ? (resolved.kind === 'reference' ? resolved.refs : null) : null;
  const prayerHits = useMemo(() => (cat && q.trim() && !refs ? searchPrayers(cat, q, { limit: 4 }).length : 0), [cat, q, refs]);
  const saintCat = useSaintCatalog().data;
  const saintHits = useMemo(() => (refs ? [] : searchSaints(saintCat?.saints, q, 4)), [saintCat, q, refs]);
  const suggestions = useMemo(() => (scope === 'docs' ? [] : suggest(text, cat, recents, 7, saintCat?.saints)), [scope, text, cat, recents, saintCat]);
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
  // Vocabulario de oraciones y novenas (títulos, alias, texto y latín): lo que sale ahí no se «corrige».
  const knownWords = useMemo(() => {
    const set = new Set<string>();
    if (!cat) return set;
    const add = (...t: (string | undefined)[]) => { for (const x of t) if (x) for (const w of tokenize(normalize(x))) set.add(w); };
    for (const p of cat.prayers) add(p.title, ...(p.altTitles ?? []), p.text, p.latin, ...(p.variants ?? []).map((v) => v.text));
    for (const n of cat.novenas) add(n.title, n.description);
    return set;
  }, [cat]);
  // Con un mejor resultado u oraciones encontradas, la consulta ya se entendió: no se propone otra.
  const understood = resolved.kind === 'best' || prayerHits > 0;
  // Sin resultados exactos pasa sola a «Aproximada» y propone una corrección con el vocabulario del índice
  const exactEmpty = mode === 'words' && !refs && !!q.trim() && bibleQ.data?.total === 0;
  const fuzzyQ = useQuery({
    queryKey: ['search-bible-fuzzy', q, versions.join(','), testament, group, book, page, byRelevance, all],
    queryFn: () => searchBible({ q, mode: 'fuzzy', versions, testament, group, book, page: all ? 1 : page, pageSize: all ? 4 : PAGE_SIZE, variants: false, order: all || byRelevance ? 'relevance' : 'canon' }),
    enabled: exactEmpty && !(all && understood),
  });
  const dymQ = useQuery({
    queryKey: ['search-dym', q, versions.join(','), knownWords.size],
    queryFn: () => didYouMean(q, versions, undefined, knownWords),
    enabled: exactEmpty && !(all && understood),
  });
  const approx = exactEmpty && !(all && understood) && (fuzzyQ.data?.total ?? 0) > 0;
  const docsQ = useQuery({
    queryKey: ['search-docs', q, mode, docId, page, all],
    queryFn: () => searchDocuments({ q, mode, page: all ? 1 : page, ...(all ? { pageSize: 3 } : {}), ...(docId && !all ? { docId } : {}) }),
    enabled: (scope === 'docs' || all) && !!q.trim(),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) addRecent(text);
    push({ q: text.trim() || null });
  };
  const pick = (s: Suggestion) => {
    if (s.href) {
      addRecent(text);
      router.push(s.href);
    } else if (s.q !== undefined) {
      setText(s.q);
      if (s.run) {
        addRecent(s.q);
        push({ q: s.q.trim() || null });
      }
    }
  };
  const bookName = (osis: string) => CANON.find((b) => b.osis === osis)?.names.es ?? osis;
  const metaOf = (code: string) => versionsQ.data?.find((v) => v.code === code) ?? { code };
  const toggleVersion = (code: string) => push({ v: (versions.includes(code) ? versions.filter((c) => c !== code) : [...versions, code]).join(',') || null });

  const activeFilters = (scope === 'bible' ? (testament ? 1 : 0) + (group ? 1 : 0) + (book ? 1 : 0) + (byRelevance ? 1 : 0) + (variants ? 0 : 1) + (picked.length ? 1 : 0) : 0) + (mode !== 'words' ? 1 : 0);

  const filterControls = (modeCls: string) => (
    <>
      <Tabs
        className={modeCls}
        variant="segmented"
        semantics="filter"
        fill
        label="Modo de búsqueda"
        value={mode}
        onChange={(id) => push({ m: id === 'words' ? null : id })}
        options={MODES.map((m) => ({ value: m.id, label: m.label }))}
      />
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
    <Tabs
      variant="underline"
      semantics="filter"
      fill
      bleed
      label="Mostrar resultados de"
      value={scope}
      onChange={(id) => { if (scope === 'prayers' && text.trim() !== q) push({ s: scopeParam(id), q: text.trim() || null }); else push(id === 'all' ? { s: null, ...clearBible } : { s: scopeParam(id) }); }}
      options={SCOPES.map(([id, label]) => ({ value: id, label }))}
    />
  );

  const bd = approx ? fuzzyQ.data : bibleQ.data;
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
  // Santos: solo si hay coincidencias (con una cita bíblica no se buscan)
  const saintSection = saintHits.length > 0 && (
    <section key="saints">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 className="h-section">Santos<span className="ml-2 text-sm font-normal text-muted">{saintHits.length}</span></h2>
        <Link href={`/santos/explorar/?q=${encodeURIComponent(q.trim())}`} className="tap inline-flex min-h-[44px] items-center text-[14px] font-medium text-accent">Explorar</Link>
      </div>
      <ListGroup>
        {saintHits.map((h) => (
          <Link key={h.id} href={h.href} className="tap flex min-h-[56px] items-center gap-3 px-4 py-3 hover:bg-sunken/60">
            <span className="shrink-0 text-muted"><SacredIcon name="star" size={20} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium">{h.name}</span>
              <span className="block text-[12px] text-muted">{h.subtitle}</span>
            </span>
          </Link>
        ))}
      </ListGroup>
    </section>
  );
  const bibleSkeleton = <div className="flex flex-col gap-2" aria-hidden>{[0, 1, 2].map((i) => <div key={i} className="skeleton h-[128px] w-full rounded-lg" />)}</div>;
  const bibleSection = versionsQ.data && versionsQ.data.length > 0 && (
    <section key="bible">
      {groupHead('Biblia', refs ? undefined : bd?.total, 'bible', refs ? 'Abrir en Biblia' : 'Ver todos')}
      {refs ? (
        passagesQ.data ? (passagesQ.data.length ? <PassageList passages={passagesQ.data} metaOf={metaOf} /> : <p className="text-sm text-muted">Ese pasaje no está en tus versiones.</p>) : bibleSkeleton
      ) : bd ? (
        bd.total ? bibleHits(bd.hits) : exactEmpty && fuzzyQ.isFetching ? bibleSkeleton : <p className="text-sm text-muted">Ningún versículo con «{q}».</p>
      ) : (
        bibleSkeleton
      )}
    </section>
  );
  // Con una cita bíblica, las oraciones solo darían coincidencias sueltas («Jn» → Judas).
  const prayerSection = !refs && (
    <section key="prayers">
      {groupHead('Oraciones y novenas', undefined, 'prayers', 'Ver todas')}
      <PrayerResults q={q} limit={4} count={false} />
    </section>
  );
  const docsSection = !docsEmpty && (
    <section key="docs">
      {groupHead('Biblioteca', dd?.total, 'docs', 'Ver todo')}
      {dd ? docHits(dd.hits) : <Loading rows={2} />}
    </section>
  );
  // Secciones por fuerza de coincidencia: la cita manda; si una oración empieza por lo escrito (o la Biblia no tiene nada y
  // sí hay oraciones), las oraciones van primero.
  const prayersFirst = !refs && (resolved.kind === 'best' || (bd?.total === 0 && !approx && prayerHits > 0));
  // Los santos van tras las oraciones y novenas
  const sections = prayersFirst ? [prayerSection, saintSection, bibleSection, docsSection] : [bibleSection, prayerSection, saintSection, docsSection];

  return (
    <div>
      <ScreenHeader title="Buscar" subtitle="Versículos, oraciones, novenas y obras de tu biblioteca, a la vez." />
      {(
        <form onSubmit={submit} role="search" className="mb-4 flex gap-2">
          <SearchCombobox value={text} onChange={setText} suggestions={suggestions} onPick={pick} placeholder={scope === 'docs' ? 'Buscar en la biblioteca' : scope === 'prayers' ? 'Oraciones, novenas, santos…' : 'Palabras, «frase» o cita (Jn 3,16)'} />
          <button className="btn btn-primary !rounded-lg" type="submit">
            Buscar
          </button>
        </form>
      )}
      {(q || scope !== 'all') && <div className="mb-4">{scopeToggle}</div>}

      {(all || scope === 'bible') && q.trim() && resolved.kind === 'reference' && resolved.guess && (
        <ReferenceNote guess={resolved.guess} alternatives={resolved.alternatives} onPick={(alt) => { addRecent(alt); push({ q: alt }); }} />
      )}
      {(all || scope === 'bible') && q.trim() && resolved.kind === 'book' && (
        <BookCard book={resolved.book} version={versions[0] ?? null} how={resolved.how} alternatives={resolved.alternatives} />
      )}
      {approx && (
        <Banner tone="info" className="mb-4">
          Sin coincidencias exactas en la Biblia con «{q}»: se muestran versículos aproximados.
          {dymQ.data && (
            <>
              {' '}¿Quisiste decir{' '}
              <button type="button" className="tap min-h-[44px] font-semibold underline" onClick={() => { addRecent(dymQ.data!); push({ q: dymQ.data! }); }}>
                {dymQ.data}
              </button>
              ?
            </>
          )}
        </Banner>
      )}
      {exactEmpty && !approx && !fuzzyQ.isFetching && dymQ.data && (
        <p className="mb-4 text-sm" aria-live="polite">
          ¿Quisiste decir{' '}
          <button type="button" className="tap min-h-[44px] font-semibold text-accent underline" onClick={() => { addRecent(dymQ.data!); push({ q: dymQ.data! }); }}>
            {dymQ.data}
          </button>
          ?
        </p>
      )}

      {all && q.trim() && (
        <div className="stagger space-y-8" aria-live="polite">
          {resolved.kind === 'best' && <BestResultCard result={resolved.result} />}
          {sections}
        </div>
      )}
      {all && !q.trim() && (
        <>
          <EmptyState icon="search" title="Busca en todo Lux">Escribe una cita como «Jn 3,16», unas palabras del Evangelio, el nombre de una oración o de un santo.</EmptyState>
          {recents.length > 0 && (
            <section aria-labelledby="recent-searches" className="mt-6">
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <h2 id="recent-searches" className="h-section">Búsquedas recientes</h2>
                <button type="button" className="tap min-h-[44px] text-[14px] font-medium text-accent" onClick={clearRecents}>Borrar</button>
              </div>
              <ul className="flex flex-wrap gap-2">
                {recents.map((r) => (
                  <li key={r}>
                    <button type="button" className="tap min-h-[44px] rounded-full border border-line bg-surface px-3.5 text-[14px] font-medium hover:bg-sunken/60" onClick={() => { setText(r); push({ q: r }); }}>
                      {r}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      {scope === 'prayers' && <PrayerResults q={text} />}

      {(scope === 'bible' || scope === 'docs') && (
        <div className="mb-4 flex items-center justify-between gap-2 md:hidden">
          <button type="button" className="btn !rounded-lg" aria-haspopup="dialog" onClick={() => setFiltersOpen(true)}>
            Filtros{activeFilters ? ` (${activeFilters})` : ''}
          </button>
        </div>
      )}
      <div className={`mb-4 hidden gap-3 sm:grid-cols-2 ${scope === 'bible' || scope === 'docs' ? 'md:grid' : ''}`}>{filterControls('w-fit')}</div>
      <Modal open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filtros de búsqueda">
        <div className="flex flex-col gap-3">
          {filterControls('w-full')}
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
            <RollingNumber value={bd.total} /> {bd.total === 1 ? 'resultado' : 'resultados'}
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
              <h2 className="mb-2 h-section">
                {bookName(b)} <span className="text-sm font-normal text-muted">({bd.byBook.find((x) => x.book === b)?.count})</span>
              </h2>
              {bibleHits(bd.hits.filter((h) => h.book === b))}
            </div>
          ))}
        </section>
      )}

      {scope === 'docs' && dd && dd.total > 0 && (
        <section aria-live="polite">
          <p className="mb-3 text-sm text-muted"><RollingNumber value={dd.total} /> {dd.total === 1 ? 'resultado' : 'resultados'}</p>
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
