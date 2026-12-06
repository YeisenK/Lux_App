'use client';
/**
 * «Descubrir»: buscador y contenido variado de la app que cambia cada día (selección determinista por fecha, `lib/discover/pick.ts`).
 * Todo sale de datos reales instalados en el dispositivo; una sección sin datos simplemente no aparece.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { GALLERY, bookArtKeys } from '@/lib/art';
import { SaintOfDayCard } from '@/components/saints/SaintOfDayCard';
import { SearchIcon } from '@/components/Icons';
import { ArtCard, Chip, Cover, ListGroup, ListRow, Rail, Section, Skeleton, SkeletonHero, SkeletonList, SkeletonRail } from '@/components/ui';
import { useInstalledPacks } from '@/hooks/useBible';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { useToday } from '@/hooks/useToday';
import { loadFathersEnsured } from '@/lib/fathers/catalog';
import { formatMonthDay, historyHref, loadHistoryEnsured, entriesForIso, monthDayOf } from '@/lib/history/catalog';
import { loadShrinesEnsured, formatShrineLocation, SHRINE_TYPE_LABEL } from '@/lib/shrines/catalog';
import { loadFormationEnsured, DOC_CATEGORY_LABEL } from '@/lib/formation/catalog';
import { loadWallpaperCatalog, thumbUrl } from '@/lib/wallpapers/catalog';
import { itemHref } from '@/lib/prayers/catalog';
import { documentHref } from '@/lib/links';
import { pickMany, pickOne } from '@/lib/discover/pick';
import { formatDayMonth } from '@/lib/daily/date';
import { UNKNOWN_ARTIST } from '@/lib/art';
import { NATURE_LABEL } from '@bc/shared';

type Cat = 'todo' | 'santos' | 'arte' | 'padres' | 'historia' | 'santuarios' | 'oracion' | 'formacion' | 'biblioteca';
const CATS: { id: Cat; label: string }[] = [
  { id: 'todo', label: 'Todo' },
  { id: 'santos', label: 'Santos' },
  { id: 'arte', label: 'Arte y fondos' },
  { id: 'padres', label: 'Padres' },
  { id: 'historia', label: 'Historia' },
  { id: 'santuarios', label: 'Santuarios' },
  { id: 'oracion', label: 'Oración' },
  { id: 'formacion', label: 'Formación' },
  { id: 'biblioteca', label: 'Biblioteca' },
];

const SEARCH_SCOPES = [
  { label: 'Biblia', q: '' },
  { label: 'Oraciones', q: 's=oraciones' },
  { label: 'Obras', q: 's=docs' },
];

/** Buscador: reutiliza `/buscar/` (el campo lleva allí la consulta, con los mismos filtros y ámbitos). */
function SearchBox() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [scope, setScope] = useState(0);
  const [open, setOpen] = useState(false);
  const go = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams(SEARCH_SCOPES[scope]!.q);
    if (q.trim()) params.set('q', q.trim());
    router.push(`/buscar/${params.toString() ? `?${params}` : ''}`);
  };
  return (
    <form
      onSubmit={go}
      role="search"
      aria-label="Buscar en Lux"
      className="mb-4"
      onFocus={() => setOpen(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}
    >
      <label className="flex min-h-[52px] items-center gap-3 rounded-2xl border border-line bg-surface px-4 shadow-card focus-within:border-accent">
        <span className="text-muted" aria-hidden><SearchIcon /></span>
        <input
          type="search"
          enterKeyHint="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Versículo, oración u obra…"
          aria-label="Buscar"
          className="min-w-0 flex-1 bg-transparent text-[16px] outline-none focus-visible:outline-none placeholder:text-muted"
        />
      </label>
      {(open || q.trim() !== '' || scope !== 0) && (
        <div className="animate-enter mt-2 flex items-center gap-2" role="group" aria-label="Dónde buscar">
          <span className="text-[13px] text-muted">Buscar en</span>
          {SEARCH_SCOPES.map((s, i) => (
            <Chip key={s.label} variant="pill" active={scope === i} onClick={() => setScope(i)}>{s.label}</Chip>
          ))}
        </div>
      )}
    </form>
  );
}

/** Esqueleto de una sección: título y su contenido con la forma real (`hero`, carrusel o lista). */
function CardSkeleton({ shape = 'hero' }: { shape?: 'hero' | 'rail' | 'list' }) {
  return (
    <div aria-hidden className="mb-8">
      <Skeleton className="mb-3 h-[1.25rem] w-40 rounded" />
      {shape === 'hero' && <SkeletonHero />}
      {shape === 'rail' && <SkeletonRail />}
      {shape === 'list' && <SkeletonList rows={2} />}
    </div>
  );
}

const seeAll = (href: string, label: string) => <Link href={href} className="tap inline-flex min-h-[44px] items-center" aria-label={label}>Ver todo</Link>;

/** Cuadro del día de la galería. */
function ArtOfDay({ today }: { today: string }) {
  const works = useMemo(() => pickMany(GALLERY, today, 6, 'galeria'), [today]);
  const first = works[0];
  if (!first) return null;
  return (
    <Section title="Cuadro del día" action={seeAll('/galeria/', 'Ver la galería')}>
      <ArtCard artKey={first.key} size="hero" title={first.title} subtitle={[first.artist || UNKNOWN_ARTIST, first.year].filter(Boolean).join(' · ')} label="Galería" href="/galeria/" />
    </Section>
  );
}

/** Cita de los Padres de la Iglesia. */
function FatherQuote({ today }: { today: string }) {
  const q = useQuery({ queryKey: ['fathers-pack'], queryFn: () => loadFathersEnsured(), staleTime: Infinity });
  const pick = useMemo(() => {
    const withQuotes = (q.data?.fathers ?? []).filter((f) => f.quotes.length > 0);
    const f = pickOne(withQuotes, today, 'padres');
    if (!f) return null;
    const quote = pickOne(f.quotes, today, 'cita')!;
    return { f, quote };
  }, [q.data, today]);
  if (q.isLoading) return <CardSkeleton shape="list" />;
  if (!pick) return null;
  return (
    <Section title="Palabra de los Padres" action={seeAll('/padres/', 'Ver los Padres y Doctores')}>
      <Link href={`/padres/?id=${encodeURIComponent(pick.f.id)}`} className="tap card-soft block">
        <span aria-hidden className="block font-serif text-[2.4rem] leading-none text-lit-text">“</span>
        <span className="-mt-3 block font-serif text-[1.15rem] leading-snug">{pick.quote.text}</span>
        <span className="mt-3 block text-[13px] font-semibold">{pick.f.name}</span>
        <span className="block text-[12.5px] text-muted">{pick.quote.work} · {pick.quote.ref}</span>
      </Link>
    </Section>
  );
}

/** «Tal día como hoy» de historia (o, si no hay efemérides, un episodio del día). */
function HistoryOfDay({ today }: { today: string }) {
  const q = useQuery({ queryKey: ['history-pack'], queryFn: () => loadHistoryEnsured(), staleTime: Infinity });
  const view = useMemo(() => {
    const all = q.data?.entries ?? [];
    const same = entriesForIso(all, today);
    if (same.length) return { entries: same.slice(0, 2), exact: true };
    const e = pickOne(all, today, 'historia');
    return e ? { entries: [e], exact: false } : null;
  }, [q.data, today]);
  if (q.isLoading) return <CardSkeleton shape="list" />;
  if (!view) return null;
  const md = monthDayOf(today);
  return (
    <Section title={view.exact ? 'Tal día como hoy' : 'Un episodio de la historia'} action={seeAll('/historia/', 'Ver la historia de la Iglesia')}>
      {view.exact && md && <p className="mb-2 text-[13px] text-muted">{formatMonthDay(md)}</p>}
      <ListGroup>
        {view.entries.map((e) => <ListRow key={e.id} title={e.title} detail={`${e.approx ? 'c. ' : ''}${e.year}${e.summary ? ` · ${e.summary.slice(0, 110)}…` : ''}`} href={historyHref(e.id, '/descubrir/')} />)}
      </ListGroup>
    </Section>
  );
}

/** Un santuario. */
function ShrineOfDay({ today }: { today: string }) {
  const q = useQuery({ queryKey: ['shrines-pack'], queryFn: () => loadShrinesEnsured(), staleTime: Infinity });
  const list = useMemo(() => pickMany(q.data?.shrines ?? [], today, 6, 'santuarios'), [q.data, today]);
  if (q.isLoading) return <CardSkeleton shape="rail" />;
  if (!list.length) return null;
  return (
    <Section title="Santuarios" action={seeAll('/santuarios/', 'Ver los santuarios')}>
      <Rail>
        {list.map((s) => (
          <ArtCard key={s.id} artKey="none:" title={s.name} subtitle={formatShrineLocation(s)} label={SHRINE_TYPE_LABEL[s.types[0]!] ?? 'Santuario'} href={`/santuarios/?id=${encodeURIComponent(s.id)}`} />
        ))}
      </Rail>
    </Section>
  );
}

/** Oración del día y otras sugeridas. */
function PrayerOfDay({ today }: { today: string }) {
  const cat = usePrayerCatalog().data;
  const list = useMemo(() => pickMany((cat?.prayers ?? []).filter((p) => p.text.length > 30), today, 6, 'oraciones'), [cat, today]);
  if (!cat) return <CardSkeleton shape="rail" />;
  if (!list.length) return null;
  return (
    <Section title="Una oración para hoy" action={seeAll('/oraciones/', 'Ver todas las oraciones')}>
      <Rail>
        {list.map((p, i) => (
          <ArtCard key={p.id} artKey={[`prayer:${p.id}`, `category:${p.categories[0] ?? 'default'}`, 'home:default']} title={p.title} subtitle={NATURE_LABEL[p.nature]} label={i === 0 ? 'Oración del día' : undefined} href={itemHref(`prayer:${p.id}`)} />
        ))}
      </Rail>
    </Section>
  );
}

/** Prácticas: Misa explicada, Vía Crucis, adoración, examen… */
function Practices() {
  return (
    <Section title="Para rezar y prepararte">
      <Rail>
        <ArtCard artKey={['prayer:intenciones-papa', 'category:sacramentos']} label="La Santa Misa" title="La Misa explicada" subtitle="Parte por parte, con el librito" href="/misa/" />
        <ArtCard artKey={['practice:via-crucis', 'prayer:via-crucis']} label="Cuaresma y siempre" title="Vía Crucis" subtitle="Las catorce estaciones" href="/via-crucis/" />
        <ArtCard artKey="practice:via-lucis" label="Pascua" title="Vía Lucis" subtitle="Las estaciones de la luz" href="/via-lucis/" />
        <ArtCard artKey="practice:hora-santa" title="Adoración" subtitle="Ante el Santísimo" href="/adoracion/" />
        <ArtCard artKey="practice:examen-general" title="Examen de conciencia" subtitle="Nada se guarda" href="/examen/" />
        <ArtCard artKey="practice:guia-confesion" title="Confesión" subtitle="Preparar y celebrar" href="/confesion/" />
      </Rail>
    </Section>
  );
}

/** Formación: documento del día y accesos. */
function Formation({ today }: { today: string }) {
  const q = useQuery({ queryKey: ['formation-pack'], queryFn: () => loadFormationEnsured(), staleTime: Infinity });
  const doc = useMemo(() => pickOne(q.data?.documents ?? [], today, 'documento'), [q.data, today]);
  return (
    <Section title="Formación" action={seeAll('/formacion/', 'Ir a Formación')}>
      <ListGroup>
        {doc && <ListRow title={doc.titleLa} detail={`${DOC_CATEGORY_LABEL[doc.category]} · ${doc.titleEs}`} href={`/documento-iglesia/?id=${encodeURIComponent(doc.id)}`} />}
        <ListRow title="Catecismo de la Iglesia Católica" detail="Índice, resúmenes y enlaces" href="/catecismo/" />
        <ListRow title="Documentos de la Iglesia" detail="Encíclicas, concilios y más" href="/documentos/" />
        <ListRow title="Diccionario católico" detail="Términos con Catecismo y Escritura" href="/diccionario/" />
      </ListGroup>
    </Section>
  );
}

/** Obras de la biblioteca de la app que rotan cada día. */
function LibraryPicks({ today }: { today: string }) {
  const packs = useInstalledPacks();
  const docs = useMemo(() => pickMany((packs.data ?? []).filter((p) => p.kind === 'document'), today, 8, 'biblioteca'), [packs.data, today]);
  if (!docs.length) return null;
  return (
    <Section title="De la biblioteca" action={seeAll('/biblioteca/', 'Ver toda la biblioteca')}>
      <Rail>
        {docs.map((p) => (
          <Link key={p.id} href={documentHref(p.id)} className="tap block w-[132px] shrink-0">
            <Cover title={p.title} subtitle={p.language} icon="book" artKey={bookArtKeys(p.id, p.kind)} />
            <span className="mt-2 block truncate text-[13px] font-medium">{p.title}</span>
          </Link>
        ))}
      </Rail>
    </Section>
  );
}

/** Fondos de pantalla destacados (catálogo en línea; si no hay red ni copia, la sección no aparece). */
function WallpaperPicks({ today }: { today: string }) {
  const q = useQuery({ queryKey: ['wallpaper-catalog'], queryFn: () => loadWallpaperCatalog(), staleTime: 60 * 60_000, retry: false });
  const items = useMemo(() => pickMany(q.data?.catalog.items ?? [], today, 8, 'fondos'), [q.data, today]);
  if (!items.length) return null;
  return (
    <Section title="Fondos destacados" action={seeAll('/fondos/', 'Ver los fondos de pantalla')}>
      <Rail>
        {items.map((w) => (
          <Link key={w.id} href="/fondos/" className="tap relative block aspect-[9/16] w-[104px] shrink-0 overflow-hidden rounded-xl border border-line bg-night">
            {/* eslint-disable-next-line @next/next/no-img-element -- miniatura remota del catálogo */}
            <img src={thumbUrl(w)} alt={w.title} loading="lazy" className="h-full w-full object-cover" />
          </Link>
        ))}
      </Rail>
    </Section>
  );
}

/** Todo lo demás de Lux, agrupado, para llegar a cualquier función en dos toques. */
function Directory() {
  const row = (title: string, detail: string, href: string) => <ListRow key={href} title={title} detail={detail} href={href} />;
  return (
    <>
      <Section title="Explorar">
        <ListGroup>
          {row('Calendario', 'Fiestas, santos y tiempos litúrgicos', '/calendario/')}
          {row('Santoral', 'Vidas de los santos, por mes', '/santo/')}
          {row('Galería', 'Arte sacro de dominio público', '/galeria/')}
          {row('Historia de la Iglesia', 'Desde Pentecostés hasta hoy', '/historia/')}
          {row('Padres y Doctores', 'Vidas, obras y citas verificadas', '/padres/')}
          {row('Santuarios', 'Basílicas, catedrales y peregrinación', '/santuarios/')}
          {row('Formación', 'Catecismo, documentos e itinerarios', '/formacion/')}
          {row('Latín eclesiástico', 'Curso introductorio', '/latin/')}
          {row('Fondos de pantalla', 'Cuadros en alta resolución', '/fondos/')}
        </ListGroup>
      </Section>
      <Section title="Tu espacio">
        <ListGroup>
          {row('Guardados', 'Favoritas, marcadores, subrayados y fondos', '/guardados/')}
          {row('Mi biblioteca', 'Obras de la app y libros propios', '/biblioteca/')}
          {row('Mi diario', 'Reflexiones e intenciones', '/diario/')}
        </ListGroup>
      </Section>
    </>
  );
}

export function Discover() {
  const today = useToday();
  const [cat, setCat] = useState<Cat>('todo');
  const show = (...ids: Cat[]) => cat === 'todo' || ids.includes(cat);
  const body = (children: ReactNode) => <div className="stagger">{children}</div>;
  return (
    <div className="mx-auto max-w-2xl">
      <header className="mb-4 animate-enter">
        <p className="eyebrow mb-1">{today ? formatDayMonth(today) : ' '}</p>
        <h1 className="h-page">Descubrir</h1>
      </header>
      <SearchBox />
      <div role="group" aria-label="Categorías" className="-mx-5 mb-6 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:px-0">
        {CATS.map((c) => <Chip key={c.id} variant="pill" active={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</Chip>)}
      </div>
      {!today ? (
        <>
          <CardSkeleton />
          <CardSkeleton shape="rail" />
        </>
      ) : (
        body(
          <>
            {show('santos') && <div key="santo"><SaintOfDayCard className="mb-8" backTo="/descubrir/" /></div>}
            {show('arte') && <div key="arte"><ArtOfDay today={today} /></div>}
            {show('padres') && <div key="padres"><FatherQuote today={today} /></div>}
            {show('historia') && <div key="historia"><HistoryOfDay today={today} /></div>}
            {show('oracion') && <div key="practicas"><Practices /></div>}
            {show('oracion') && <div key="oracion"><PrayerOfDay today={today} /></div>}
            {show('santuarios') && <div key="santuarios"><ShrineOfDay today={today} /></div>}
            {show('arte') && <div key="fondos"><WallpaperPicks today={today} /></div>}
            {show('formacion') && <div key="formacion"><Formation today={today} /></div>}
            {show('biblioteca') && <div key="biblioteca"><LibraryPicks today={today} /></div>}
            {cat === 'todo' && <div key="dir"><Directory /></div>}
          </>,
        )
      )}
    </div>
  );
}
