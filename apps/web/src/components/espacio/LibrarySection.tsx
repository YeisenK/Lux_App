'use client';
/** «Mi biblioteca» dentro de Mi espacio: libros propios y obras de la app (Biblias y documentos instalados). La pantalla completa es /biblioteca/. */
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { Cover, ListGroup, ListRow, Rail, Section } from '@/components/ui';
import { useInstalledPacks } from '@/hooks/useBible';
import { getDb } from '@/lib/db';
import { documentHref } from '@/lib/links';

export function LibrarySection() {
  const packs = useInstalledPacks();
  const books = useLiveQuery(() => getDb().importedBooks.orderBy('updatedAt').reverse().limit(8).toArray(), []);
  const works = (packs.data ?? []).filter((p) => p.kind === 'bible' || p.kind === 'document');
  const bibles = works.filter((p) => p.kind === 'bible').length;
  const docs = works.length - bibles;
  return (
    <Section title="Mi biblioteca" action={<Link href="/biblioteca/" className="tap inline-flex min-h-[44px] items-center" aria-label="Abrir la biblioteca completa">Ver todo</Link>}>
      {!!books?.length && (
        <Rail>
          {books.map((b) => (
            <Link key={b.id} href={`/libro/?id=${encodeURIComponent(b.id)}`} className="tap block w-[112px] shrink-0">
              <Cover title={b.title} subtitle={b.author} seed={b.id} icon="book" />
              <span className="mt-2 block truncate text-[13px] font-medium">{b.title}</span>
              <span className="block text-[12px] text-muted">{b.progress ? `${Math.round(b.progress * 100)} %` : 'Mi libro'}</span>
            </Link>
          ))}
        </Rail>
      )}
      <ListGroup className={books?.length ? 'mt-3' : ''}>
        <ListRow title="Obras de la app" detail={works.length ? `${bibles} ${bibles === 1 ? 'Biblia' : 'Biblias'} · ${docs} ${docs === 1 ? 'obra' : 'obras'} instaladas` : 'Descarga Biblias y obras para leerlas sin conexión'} href="/biblioteca/" />
        {works.slice(0, 3).map((p) => (
          <ListRow key={p.id} title={p.title} detail={p.kind === 'bible' ? 'Biblia' : 'Obra'} href={p.kind === 'bible' ? `/leer/?v=${encodeURIComponent(p.code ?? '')}` : documentHref(p.id)} />
        ))}
        <ListRow title="Importar un libro propio" detail="EPUB, PDF o texto, solo en tu dispositivo" href="/biblioteca/" />
      </ListGroup>
    </Section>
  );
}
