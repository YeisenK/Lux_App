'use client';
/**
 * «Guardados»: todo lo que el usuario ha marcado, en un solo sitio y con chips: favoritas, marcadores,
 * subrayados y notas, citas del día, fondos descargados y libros propios. Datos locales (IndexedDB, Cache API).
 */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, type ReactNode } from 'react';
import { useWallpapers } from '@/components/espacio/useWallpapers';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { Tabs, Cover, EmptyState, ListGroup, ListRow, Loading, ScreenHeader } from '@/components/ui';
import { getDb } from '@/lib/db';
import { documentHref } from '@/lib/links';
import { itemHref } from '@/lib/prayers/catalog';
import { formatMB } from '@/lib/wallpapers/catalog';
import { BookmarksPanel } from './BookmarksPanel';

export type GuardadosTab = 'favoritas' | 'marcadores' | 'notas' | 'citas' | 'fondos' | 'libros';
const TABS: { id: GuardadosTab; label: string }[] = [
  { id: 'favoritas', label: 'Favoritas' },
  { id: 'marcadores', label: 'Marcadores' },
  { id: 'notas', label: 'Subrayados y notas' },
  { id: 'citas', label: 'Citas' },
  { id: 'fondos', label: 'Fondos' },
  { id: 'libros', label: 'Libros propios' },
];
const isTab = (v: string | null): v is GuardadosTab => TABS.some((t) => t.id === v);

const fmt = (iso: string) => new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
const KIND_LABEL = { bookmark: 'Marcador', highlight: 'Subrayado', note: 'Nota' } as const;

/** Enlace de un favorito general (`luxFavorites`) según su clave. */
function luxFavHref(key: string): string | undefined {
  const [kind, ...rest] = key.split(':');
  const id = rest.join(':');
  switch (kind) {
    case 'saint': return `/santo/?id=${encodeURIComponent(id)}`;
    case 'shrine': return `/santuarios/?id=${encodeURIComponent(id)}`;
    case 'doc': return `/documento-iglesia/?id=${encodeURIComponent(id)}`;
    case 'ccc': return `/catecismo/?n=${encodeURIComponent(id)}`;
    case 'art': return '/galeria/';
    default: return undefined;
  }
}
const LUX_KIND: Record<string, string> = { saint: 'Santo', shrine: 'Santuario', doc: 'Documento', ccc: 'Catecismo', art: 'Imagen', music: 'Música' };

function Empty({ title, children, href, cta }: { title: string; children: ReactNode; href: string; cta: string }) {
  return <EmptyState icon="star" title={title} action={<Link href={href} className="btn">{cta}</Link>}>{children}</EmptyState>;
}

function useCounts() {
  return useLiveQuery(async () => {
    const db = getDb();
    const [pf, lf, bm, an, df, books] = await Promise.all([db.prayerFavorites.count(), db.luxFavorites.count(), db.bookmarks.count(), db.annotations.count(), db.dailyFavorites.count(), db.importedBooks.count()]);
    return { favoritas: pf + lf, marcadores: bm, notas: an, citas: df, libros: books };
  }, []);
}

function Favoritas() {
  const cat = usePrayerCatalog().data;
  const data = useLiveQuery(async () => {
    const db = getDb();
    const [prayers, others] = await Promise.all([db.prayerFavorites.orderBy('savedAt').reverse().toArray(), db.luxFavorites.orderBy('savedAt').reverse().toArray()]);
    return { prayers, others };
  }, []);
  if (!data) return <Loading />;
  if (!data.prayers.length && !data.others.length)
    return <Empty title="Aún no tienes favoritas" href="/oraciones/" cta="Ver oraciones">Toca el corazón en una oración, novena, santo, santuario o documento y aparecerá aquí.</Empty>;
  return (
    <>
      {data.prayers.length > 0 && (
        <ListGroup className="mb-5">
          {data.prayers.map((f) => {
            const [kind, id = ''] = f.key.split(':');
            const title = (kind === 'prayer' ? cat?.prayerById.get(id)?.title : kind === 'novena' ? cat?.novenaById.get(id)?.title : undefined) ?? f.title;
            return <ListRow key={f.key} title={title} detail={`${kind === 'novena' ? 'Novena' : kind === 'mystery' ? 'Misterio del Rosario' : 'Oración'} · ${fmt(f.savedAt)}`} href={kind === 'mystery' ? '/rosario/' : itemHref(f.key)} />;
          })}
        </ListGroup>
      )}
      {data.others.length > 0 && (
        <ListGroup>
          {data.others.map((f) => <ListRow key={f.key} title={f.title} detail={`${LUX_KIND[f.key.split(':')[0]!] ?? 'Favorito'} · ${fmt(f.savedAt)}`} href={luxFavHref(f.key)} />)}
        </ListGroup>
      )}
    </>
  );
}

function Notas() {
  const data = useLiveQuery(async () => {
    const db = getDb();
    const [annotations, books, docs] = await Promise.all([db.annotations.orderBy('updatedAt').reverse().toArray(), db.importedBooks.toArray(), db.documents.toArray()]);
    const titles = new Map<string, string>([...books.map((b) => [b.id, b.title] as const), ...docs.map((d) => [d.id, d.title] as const)]);
    return { annotations, titles };
  }, []);
  if (!data) return <Loading />;
  if (!data.annotations.length)
    return <Empty title="Sin subrayados ni notas" href="/biblioteca/" cta="Abrir mi biblioteca">Selecciona texto en uno de tus libros u obras para subrayarlo o añadir una nota. Aparecerán aquí.</Empty>;
  return (
    <ListGroup>
      {data.annotations.map((a) => {
        const title = data.titles.get(a.bookId) ?? 'Libro';
        const href = a.bookId.startsWith('user:') ? `/libro/?id=${encodeURIComponent(a.bookId)}` : documentHref(a.bookId, a.locator.startsWith('s:') ? a.locator.slice(2) : null);
        return <ListRow key={a.id} title={a.note || a.text || KIND_LABEL[a.kind]} detail={`${KIND_LABEL[a.kind]} · ${title} · ${fmt(a.updatedAt)}`} href={href} />;
      })}
    </ListGroup>
  );
}

function Citas() {
  const rows = useLiveQuery(() => getDb().dailyFavorites.orderBy('date').reverse().toArray(), []);
  if (!rows) return <Loading />;
  if (!rows.length) return <Empty title="Sin citas guardadas" href="/hoy/" cta="Ver el versículo de hoy">Guarda con el corazón el versículo del día y lo encontrarás aquí.</Empty>;
  return (
    <ListGroup>
      {rows.map((r) => <ListRow key={r.date} title={r.ref} detail={`${r.title} · ${fmt(r.savedAt)}`} href="/hoy/" />)}
    </ListGroup>
  );
}

function Fondos() {
  const w = useWallpapers(60);
  if (!w) return <Loading />;
  if (!w.count) return <Empty title="Ningún fondo descargado" href="/fondos/" cta="Elegir un fondo">Cuadros de dominio público en alta resolución para tu pantalla; se guardan en el dispositivo.</Empty>;
  return (
    <>
      <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
        {w.thumbs.map((t) => (
          <li key={t.id}>
            <Link href="/fondos/" className="tap relative block aspect-[9/16] overflow-hidden rounded-xl border border-line bg-night">
              {/* eslint-disable-next-line @next/next/no-img-element -- miniatura local (blob) */}
              <img src={t.url} alt="" loading="lazy" className="h-full w-full object-cover" />
              <span className="sr-only">Fondo descargado</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[13px] text-muted">{w.count} {w.count === 1 ? 'fondo descargado' : 'fondos descargados'} · {formatMB(w.bytes)}</p>
    </>
  );
}

function Libros() {
  const books = useLiveQuery(() => getDb().importedBooks.orderBy('updatedAt').reverse().toArray(), []);
  if (!books) return <Loading />;
  if (!books.length) return <Empty title="Aún no has traído libros" href="/biblioteca/" cta="Importar un libro">Importa EPUB, PDF o texto desde tu dispositivo: se guardan solo aquí y puedes subrayarlos.</Empty>;
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {books.map((b) => (
        <li key={b.id}>
          <Link href={`/libro/?id=${encodeURIComponent(b.id)}`} className="tap block">
            <Cover title={b.title} subtitle={b.author} seed={b.id} icon="book" />
            <span className="mt-2 block truncate text-[14px] font-medium">{b.title}</span>
            <span className="block truncate text-[12px] text-muted">{b.progress ? `${Math.round(b.progress * 100)} % leído` : 'Sin empezar'}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Guardados({ initialTab }: { initialTab?: GuardadosTab }) {
  const sp = useSearchParams();
  const router = useRouter();
  const t = sp.get('t');
  const tab: GuardadosTab = isTab(t) ? t : (initialTab ?? 'favoritas');
  const counts = useCounts();
  const content = useMemo(() => {
    switch (tab) {
      case 'favoritas': return <Favoritas />;
      case 'marcadores': return <BookmarksPanel />;
      case 'notas': return <Notas />;
      case 'citas': return <Citas />;
      case 'fondos': return <Fondos />;
      case 'libros': return <Libros />;
    }
  }, [tab]);
  const go = (id: GuardadosTab) => router.replace(`/guardados/?t=${id}`, { scroll: false });
  return (
    <div className="mx-auto max-w-2xl">
      <ScreenHeader back="/mas/" title="Guardados" subtitle="Lo que has marcado, guardado solo en este dispositivo. Haz una copia de seguridad en Ajustes." />
      <Tabs
        className="mb-6"
        variant="underline"
        semantics="filter"
        bleed
        label="Qué ver"
        value={tab}
        onChange={go}
        options={TABS.map((x) => {
          const n = counts?.[x.id as keyof typeof counts];
          return { value: x.id, label: <>{x.label}{n ? <span className="num font-normal opacity-70"> · {n}</span> : null}</> };
        })}
      />
      <div key={tab} className="animate-enter">{content}</div>
      <p className="mt-8 text-center text-[13px] text-muted">
        ¿Buscas tus libros u obras? <Link href="/biblioteca/" className="text-accent underline-offset-2 hover:underline">Abrir mi biblioteca</Link>
      </p>
    </div>
  );
}
