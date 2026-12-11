'use client';
/** /santos/explorar/ (y /santo/ sin id): catálogo con búsqueda, filtros en la URL, colecciones y «Conoce un santo». */
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { SAINT_ERAS, SAINT_INTERESTS, SAINT_SITUATIONS, SAINT_VIRTUES, SAINT_WITNESS, type Saint } from '@bc/shared';
import { useSaintCatalog } from '@/hooks/useSaints';
import { useSettings } from '@/hooks/useSettings';
import { COLLECTIONS, collectionSaints, filterSaints, filtersFromParams, filtersToParams, findByBaptismName, isPerson, KIND_LABEL, patronageOptions, randomSaint, VOCATIONS, type SaintFilters } from '@/lib/saints/explore';
import { hasOwnArt } from '@/lib/art';
import { feastLabel, saintArt, saintPageHref } from '@/lib/saints/view';
import { Modal } from '../Modal';
import { ArtCard, Chip, EmptyState, ListGroup, ListRow, Loading, PageHeader, Rail, Section } from '../ui';
import { ChooseSaintSheet } from './ChooseSaintSheet';
import { CommunionNote, SaintGrid, SaintTile } from './SaintBits';

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const PAGE = 48;
type Purpose = 'confirmation' | 'baptism';

export function SaintExplorer() {
  const cat = useSaintCatalog().data;
  const { settings } = useSettings();
  const router = useRouter();
  const path = usePathname() ?? '/santos/explorar/';
  const sp = useSearchParams();
  const filters = useMemo(() => filtersFromParams(sp), [sp]);
  const collection = COLLECTIONS.find((c) => c.id === sp.get('coleccion'));
  const para = sp.get('para');
  const purpose: Purpose | null = para === 'confirmation' || para === 'baptism' ? para : null;
  const [q, setQ] = useState(filters.q ?? '');
  const dq = useDeferredValue(q);
  const [sheet, setSheet] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [random, setRandom] = useState<Saint | null>(null);
  const [met, setMet] = useState<string[]>([]);
  const [chosen, setChosen] = useState<Saint | null>(null);

  const go = (f: SaintFilters, col: string | null = collection?.id ?? null) => {
    const p = filtersToParams(f);
    if (col) p.set('coleccion', col);
    if (purpose) p.set('para', purpose);
    const s = p.toString();
    setLimit(PAGE);
    router.replace(s ? `${path}?${s}` : path, { scroll: false });
  };
  // El texto pasa a la URL con un pequeño retraso: volver desde una ficha conserva la búsqueda.
  useEffect(() => {
    if (dq === (filters.q ?? '')) return;
    const t = setTimeout(() => go({ ...filters, q: dq || undefined }), 250);
    return () => clearTimeout(t);
  }, [dq]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => {
    if (!cat) return [];
    if (purpose === 'baptism' && dq.trim()) return findByBaptismName(cat.saints, dq);
    const base = collection ? collectionSaints(cat.saints, collection.id) : cat.saints;
    const r = filterSaints(base, { ...filters, q: dq || undefined });
    if (purpose) return r.filter(isPerson);
    // Sin texto de búsqueda (que ya ordena por relevancia), primero las personas y después fiestas y advocaciones.
    return dq ? r : [...r.filter(isPerson), ...r.filter((s) => !isPerson(s))];
  }, [cat, collection, filters, dq, purpose]);

  // Cada colección con una portada distinta, de un santo que tenga cuadro propio.
  const covers = useMemo(() => {
    const used = new Set<string>();
    return COLLECTIONS.flatMap((c) => {
      const all = cat ? collectionSaints(cat.saints, c.id) : [];
      const withArt = all.filter((s) => saintArt(s).some(hasOwnArt));
      const cover = withArt.find((s) => !used.has(s.id)) ?? withArt[0] ?? all[0];
      if (!cover) return [];
      used.add(cover.id);
      return [{ c, n: all.length, cover }];
    });
  }, [cat]);

  if (!cat) return <Loading header back search rows={6} />;
  const { q: _q, ...rest } = filters;
  const active = Object.values(rest).filter((v) => v !== undefined).length;
  const browsing = !active && !collection && !dq && !purpose;
  const here = `${path}${sp.toString() ? `?${sp.toString()}` : ''}`;
  const meet = () => {
    const s = randomSaint(cat.saints, random ? [...met, random.id] : met) ?? randomSaint(cat.saints);
    if (s) { setMet((m) => [...m, s.id]); setRandom(s); }
  };
  const select = <K extends keyof SaintFilters>(k: K, label: string, options: [string, string][]) => (
    <label className="block text-[13px] text-muted">{label}
      <select className="input mt-1" value={String(filters[k] ?? '')} onChange={(e) => go({ ...filters, q: dq || undefined, [k]: e.target.value ? (k === 'month' ? Number(e.target.value) : e.target.value) : undefined })}>
        <option value="">Cualquiera</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  const title = purpose === 'confirmation' ? 'Tu santo de confirmación' : purpose === 'baptism' ? 'El santo de tu nombre' : collection ? collection.title : 'Explorar santos';

  return (
    <div data-testid="saint-explorer">
      <PageHeader back="/santos/" title={title}
        subtitle={purpose === 'confirmation' ? 'Busca al patrono que elegiste. Si no lo recuerdas o aún no te has confirmado, explora o descubre a uno.' : purpose === 'baptism' ? 'Escribe tu nombre de bautismo. Puede haber varios santos, y ninguno tiene que ser el de tu devoción.' : collection?.description} />

      <div className="mb-4 flex gap-2">
        <input type="search" className="input" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} placeholder={purpose === 'baptism' ? 'Tu nombre…' : 'Nombre o patronazgo…'} aria-label="Buscar un santo" />
        <button type="button" className="btn shrink-0" onClick={() => setSheet(true)}>Filtros{active ? ` (${active})` : ''}</button>
      </div>

      {purpose === 'confirmation' && <p className="mb-6 text-[14px]"><Link href="/santos/descubrir/" className="text-accent underline">Descubrir posibles santos</Link></p>}

      {browsing && (
        <>
          <div className="card mb-8 flex flex-wrap items-center justify-between gap-3">
            <div><p className="font-serif text-[18px] font-semibold">Conoce un santo</p><p className="text-[14px] text-muted">Déjate sorprender por una vida que quizá no conocías.</p></div>
            <button type="button" className="btn btn-primary" onClick={meet}>Conocer</button>
          </div>
          <Section title="Colecciones">
            <Rail>
              {covers.map(({ c, n, cover }) => <ArtCard key={c.id} artKey={saintArt(cover)} title={c.title} subtitle={`${n} santos`} onClick={() => go({}, c.id)} />)}
            </Rail>
          </Section>
        </>
      )}

      {(active > 0 || collection) && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          {collection && <Chip active onClick={() => go({ ...filters, q: dq || undefined }, null)}>{collection.title} ×</Chip>}
          {active > 0 && <button type="button" className="tap min-h-[44px] px-2 text-[14px] text-accent" onClick={() => go({ q: dq || undefined })}>Quitar filtros</button>}
        </div>
      )}

      <p className="mb-3 text-[13px] text-muted" role="status">{list.length === 1 ? '1 resultado' : `${list.length} resultados`}</p>
      {list.length === 0 ? (
        <EmptyState icon="star" title="No hay santos que coincidan">Prueba con otro nombre o quita algún filtro.</EmptyState>
      ) : purpose ? (
        <ListGroup>
          {list.slice(0, limit).map((s) => <ListRow key={s.id} title={s.name} detail={`${feastLabel(s, settings.calendar)} · ${s.summary}`} onClick={() => setChosen(s)} />)}
        </ListGroup>
      ) : (
        <SaintGrid>{list.slice(0, limit).map((s) => <SaintTile key={s.id} saint={s} from={here} label={feastLabel(s, settings.calendar)} />)}</SaintGrid>
      )}
      {list.length > limit && <div className="mt-6 text-center"><button type="button" className="btn" onClick={() => setLimit(limit + PAGE)}>Mostrar más</button></div>}

      <CommunionNote className="mt-10" />

      <Modal open={sheet} onClose={() => setSheet(false)} title="Filtrar santos">
        <div className="grid gap-4 sm:grid-cols-2">
          {select('month', 'Mes de su fiesta', MONTHS.map((m, i) => [String(i + 1), m]))}
          <label className="block text-[13px] text-muted">Día exacto
            <input type="date" className="input mt-1" value={filters.date ? `2028-${filters.date}` : ''} onChange={(e) => go({ ...filters, q: dq || undefined, date: e.target.value ? e.target.value.slice(5) : undefined })} />
          </label>
          {select('virtue', 'Virtud', Object.entries(SAINT_VIRTUES))}
          {select('era', 'Época', Object.entries(SAINT_ERAS).map(([k, v]) => [k, v.label]))}
          {select('vocation', 'Vocación', Object.entries(VOCATIONS))}
          {select('witness', 'Testimonio', Object.entries(SAINT_WITNESS))}
          {select('situation', 'Circunstancia de vida', Object.entries(SAINT_SITUATIONS))}
          {select('interest', 'Ámbito', Object.entries(SAINT_INTERESTS))}
          {select('patronage', 'Patronazgo', patronageOptions(cat.saints).map((p) => [p, p]))}
          {select('kind', 'Tipo', Object.entries(KIND_LABEL))}
        </div>
        <div className="mt-6 flex gap-2">
          <button type="button" className="btn btn-primary flex-1" onClick={() => setSheet(false)}>Ver {list.length}</button>
          <button type="button" className="btn" onClick={() => go({ q: dq || undefined })}>Quitar filtros</button>
        </div>
      </Modal>

      <Modal open={!!random} onClose={() => setRandom(null)} title="Conoce un santo">
        {random && (
          <div data-testid="random-saint">
            <ArtCard artKey={saintArt(random)} size="wide" title={random.name} subtitle={feastLabel(random, settings.calendar)} />
            <p className="mt-4 font-serif text-[17px] leading-relaxed">{random.summary}</p>
            {(random.profile?.teaching ?? random.significance) && <p className="mt-3 border-l-2 border-lit pl-4 font-serif text-[16px] italic leading-relaxed">{random.profile?.teaching ?? random.significance}</p>}
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href={saintPageHref(random.id, path)} className="btn btn-primary">Conocer su vida</Link>
              <button type="button" className="btn" onClick={meet}>Otro santo</button>
            </div>
          </div>
        )}
      </Modal>
      {chosen && purpose && <ChooseSaintSheet saint={chosen} open initial={purpose} onClose={() => setChosen(null)} />}
    </div>
  );
}
