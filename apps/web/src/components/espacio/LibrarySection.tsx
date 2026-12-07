'use client';
/** «Mi biblioteca» dentro de Mi espacio: libros propios y obras de la app (Biblias y documentos instalados). La pantalla completa es /biblioteca/. */
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { Cover, ListGroup, ListRow, Rail, Section } from '@/components/ui';
import { useInstalledPacks } from '@/hooks/useBible';
import { bookArtKeys } from '@/lib/art';
import { getDb } from '@/lib/db';
import { documentHref } from '@/lib/links';

export function LibrarySection() {
  const packs = useInstalledPacks();
  const books = useLiveQuery(() => getDb().importedBooks.orderBy('updatedAt').reverse().limit(8).toArray(), []);
  const works = (packs.data ?? []).filter((p) => p.kind === 'bible' || p.kind === 'document');
  const bibles = works.filter((p) => p.kind === 'bible').length;
  const docs = works.length - bibles;
  // Estantería: primero tus libros y luego las obras de la app (con su portada), hasta diez.
  const shelf = [
    ...(books ?? []).map((b) => ({ key: b.id, title: b.title, subtitle: b.author, href: `/libro/?id=${encodeURIComponent(b.id)}`, caption: b.progress ? `${Math.round(b.progress * 100)} %` : 'Mi libro', artKey: undefined as string[] | undefined })),
    ...works.filter((p) => p.kind === 'document').map((p) => ({ key: p.id, title: p.title, subtitle: p.language, href: documentHref(p.id), caption: 'Obra de la app', artKey: bookArtKeys(p.id, p.kind) as string[] | undefined })),
  ].slice(0, 10);
  return (
    <Section title="Mi biblioteca" action={<Link href="/biblioteca/" className="tap inline-flex min-h-[44px] items-center" aria-label="Abrir la biblioteca completa">Ver todo</Link>}>
      {shelf.length > 0 && (
        <Rail>
          {shelf.map((b) => (
            <Link key={b.key} href={b.href} className="tap block w-[112px] shrink-0" data-testid="shelf-book">
              <Cover title={b.title} subtitle={b.subtitle} seed={b.key} icon="book" artKey={b.artKey} className="shelf-cover" />
              {/* Estante: cada tramo se alarga 6 px por lado (la mitad del hueco) y, juntos, forman una sola tabla continua. */}
              <span className="shelf-board" aria-hidden />
              <span className="mt-2 block truncate text-[13px] font-medium">{b.title}</span>
              <span className="block text-[12px] text-muted">{b.caption}</span>
            </Link>
          ))}
        </Rail>
      )}
      <ListGroup className={shelf.length ? 'mt-3' : ''}>
        <ListRow title="Obras de la app" detail={works.length ? `${bibles} ${bibles === 1 ? 'Biblia' : 'Biblias'} · ${docs} ${docs === 1 ? 'obra' : 'obras'} instaladas` : 'Descarga Biblias y obras para leerlas sin conexión'} href="/biblioteca/" />
        {works.slice(0, 3).map((p) => (
          <ListRow key={p.id} title={p.title} detail={p.kind === 'bible' ? 'Biblia' : 'Obra'} href={p.kind === 'bible' ? `/leer/?v=${encodeURIComponent(p.code ?? '')}` : documentHref(p.id)} />
        ))}
        <ListRow title="Importar un libro propio" detail="EPUB, PDF o texto, solo en tu dispositivo" href="/biblioteca/" />
      </ListGroup>
    </Section>
  );
}
