'use client';
/** «Mi espacio»: lo que el usuario tiene (lectura, oración, guardados, diario, descargas) con datos reales; ajustes al final. */
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState, type ReactNode } from 'react';
import { CANON, formatReference } from '@bc/shared';
import { ROUTE_READY } from '@/components/AppShell';
import { LuxLogo } from '@/components/brand/LuxLogo';
import { FavoritePrayers } from '@/components/prayer/FavoritePrayers';
import { useNovenasInProgress, useRoutines } from '@/components/prayer/RoutineData';
import { ArtCard, EmptyState, ListGroup, ListRow, Rail, ScreenHeader, Section } from '@/components/ui';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { getDb } from '@/lib/db';
import { readerHref } from '@/lib/links';
import { currentDay, doneCount } from '@/lib/prayers/novenas';
import { streak as prayerStreak } from '@/lib/prayers/routines';
import { listFavorites } from '@/lib/prayers/favorites';
import { totalBookBytes } from '@/lib/library/store';
import { downloadedIds, formatMB, getWallpaperBlob } from '@/lib/wallpapers/catalog';
import { buildStats, diaryPreview, distinctChapters, distinctDays, downloadsLines, headline, latestDiaryEntry, plural, routineDetail, summarizeDownloads, usedSpace, type EspacioCounts } from '@/lib/espacio/summary';

const bookName = (osis: string) => CANON.find((b) => b.osis === osis)?.names.es ?? osis;
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });

/** Todo lo que se lee de IndexedDB para el resumen, en una sola consulta reactiva. */
function useEspacioData() {
  return useLiveQuery(async () => {
    const db = getDb();
    const [streak, logs, history, favs, bookmarks, annotations, diary, rosaries, novenas, books, position, packs, voices, bookBytes] = await Promise.all([
      prayerStreak(db),
      db.routineLog.toArray(),
      db.history.toArray(),
      listFavorites(db),
      db.bookmarks.orderBy('createdAt').reverse().toArray(),
      db.annotations.toArray(),
      db.diaryEntries.toArray(),
      db.rosarySessions.toArray(),
      db.novenaProgress.toArray(),
      db.importedBooks.orderBy('updatedAt').reverse().toArray(),
      db.readingPosition.get('main'),
      db.installedPacks.toArray(),
      db.audioPacks.count(),
      totalBookBytes(db),
    ]);
    return { streak, logs, history, favs, bookmarks, annotations, diary, rosaries, novenas, books, position, packs, voices, bookBytes };
  }, []);
}

/** Fondos descargados: ids, miniaturas (URLs de objeto) y espacio. Vive en la Cache API, no en IndexedDB. */
function useWallpapers() {
  const [state, setState] = useState<{ count: number; bytes: number; thumbs: { id: string; url: string }[] } | null>(null);
  useEffect(() => {
    let alive = true;
    const urls: string[] = [];
    (async () => {
      const ids = [...(await downloadedIds())];
      let bytes = 0;
      const thumbs: { id: string; url: string }[] = [];
      for (const id of ids) {
        const blob = await getWallpaperBlob(id).catch(() => null);
        if (!blob) continue;
        bytes += blob.size;
        if (thumbs.length < 8) {
          const url = URL.createObjectURL(blob);
          urls.push(url);
          thumbs.push({ id, url });
        }
      }
      if (alive) setState({ count: ids.length, bytes, thumbs });
    })().catch(() => alive && setState({ count: 0, bytes: 0, thumbs: [] }));
    return () => {
      alive = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);
  return state;
}

function StatTile({ value, label, href }: { value: string; label: string; href: string }) {
  return (
    <Link href={href} className="tap flex min-h-[72px] flex-col justify-center rounded-md border border-line bg-surface px-4 py-3">
      <span className="font-serif text-[1.9rem] font-semibold leading-none">{value}</span>
      <span className="mt-1 text-[13px] text-muted">{label}</span>
    </Link>
  );
}

function SeeAll({ href, label }: { href: string; label: string }) {
  return <Link href={href} className="tap inline-flex min-h-[44px] items-center" aria-label={label}>Ver todo</Link>;
}

function EmptyLink({ href, title, children }: { href: string; title: string; children: ReactNode }) {
  return (
    <Link href={href} className="tap card-soft flex min-h-[56px] items-center gap-3">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{title}</span>
        <span className="mt-0.5 block text-[13px] text-muted">{children}</span>
      </span>
      <span className="text-muted/70" aria-hidden>›</span>
    </Link>
  );
}

export function MiEspacio() {
  const data = useEspacioData();
  const wall = useWallpapers();
  const cat = usePrayerCatalog().data;
  const novenasNow = useNovenasInProgress();
  const routines = useRoutines();

  const counts: EspacioCounts | null = data
    ? {
        streak: data.streak,
        prayerDays: distinctDays(data.logs.map((l) => l.date)),
        chaptersRead: distinctChapters(data.history),
        favorites: data.favs.length,
        bookmarks: data.bookmarks.length,
        highlights: data.annotations.filter((a) => a.kind === 'highlight').length,
        diaryEntries: data.diary.length,
        rosaries: data.rosaries.filter((r) => r.completedAt).length,
        novenasDone: data.novenas.filter((n) => n.completedAt).length,
        books: data.books.length,
      }
    : null;
  const stats = counts ? buildStats(counts) : [];

  const pos = data?.position;
  const bookInProgress = data?.books.find((b) => (b.progress ?? 0) > 0 && (b.progress ?? 0) < 1);
  const novenaCards = (novenasNow ?? []).map((p) => ({ p, n: cat?.novenaById.get(p.novenaId) })).filter((x) => !!x.n);
  const hasContinue = !!pos || !!bookInProgress || novenaCards.length > 0;

  const diaryLast = data ? latestDiaryEntry(data.diary) : undefined;
  const diaryView = diaryLast ? diaryPreview(diaryLast) : null;
  const dl = data ? summarizeDownloads(data.packs, data.voices, wall?.count ?? 0, wall?.bytes ?? 0, data.bookBytes) : null;
  const dlLines = dl ? downloadsLines(dl) : [];

  return (
    <div className="mx-auto max-w-2xl">
      <ScreenHeader title="Mi espacio" subtitle={data ? headline(stats) : 'Tu oración, tus lecturas y tus descargas, en este dispositivo.'} />

      {stats.length > 0 && (
        <section aria-label="Resumen" className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {stats.slice(0, 6).map((s) => <StatTile key={s.id} value={s.value} label={s.label} href={s.href} />)}
        </section>
      )}

      <Section title="Continuar">
        {hasContinue ? (
          <Rail>
            {pos && <ArtCard artKey="home:default" label="Lectura" title={formatReference({ book: pos.book, chapter: pos.chapter, verseStart: pos.verse ?? undefined }, { long: true })} subtitle={`${pos.version} · ${shortDate(pos.updatedAt)}`} href={readerHref({ v: pos.version, b: pos.book, c: pos.chapter, vs: pos.verse })} />}
            {novenaCards.map(({ p, n }) => {
              const total = n!.days.length;
              const day = currentDay(p, total) ?? total;
              return <ArtCard key={p.novenaId} artKey={`novena:${p.novenaId}`} label="Novena en curso" title={n!.title} subtitle={`Día ${day} de ${total}`} progress={doneCount(p) / total} href={`/novena/?id=${encodeURIComponent(p.novenaId)}&day=${day}`} />;
            })}
            {bookInProgress && <ArtCard artKey="home:default" label="Mi biblioteca" title={bookInProgress.title} subtitle={`${Math.round((bookInProgress.progress ?? 0) * 100)} % leído`} progress={bookInProgress.progress} href={`/libro/?id=${encodeURIComponent(bookInProgress.id)}`} />}
          </Rail>
        ) : (
          <EmptyLink href="/leer/" title="Empieza a leer">Tu última lectura y tus novenas en curso aparecerán aquí para retomarlas.</EmptyLink>
        )}
      </Section>

      {data && data.favs.length > 0 ? (
        <div className="[&>section]:mb-8"><FavoritePrayers /></div>
      ) : (
        <Section title="Mis favoritas">
          <EmptyLink href="/oraciones/" title="Aún no tienes favoritas">Toca el corazón en cualquier oración, novena o misterio para tenerla a mano.</EmptyLink>
        </Section>
      )}

      <Section title="Marcadores y subrayados" action={data && data.bookmarks.length > 0 ? <SeeAll href="/marcadores/" label="Ver todos los marcadores" /> : undefined}>
        {data && data.bookmarks.length > 0 ? (
          <ListGroup>
            {data.bookmarks.slice(0, 3).map((b) => (
              <ListRow key={b.id} title={formatReference({ book: b.book, chapter: b.chapter, verseStart: b.verse ?? undefined }, { long: true })} detail={`${b.version ?? 'Versión por defecto'} · ${shortDate(b.createdAt)}${b.label ? ` · ${b.label}` : ''}`} href={readerHref({ v: b.version, b: b.book, c: b.chapter, vs: b.verse })} />
            ))}
            {counts && counts.highlights > 0 && <ListRow title="Subrayados en tus libros" detail={plural(counts.highlights, 'subrayado', 'subrayados')} href="/biblioteca/" />}
          </ListGroup>
        ) : (
          <EmptyLink href="/marcadores/" title="Sin marcadores todavía">Toca un versículo en el lector y pulsa «Marcador» para guardarlo.</EmptyLink>
        )}
      </Section>

      <Section title="Mi diario" action={diaryView ? <SeeAll href="/diario/" label="Abrir el diario" /> : undefined}>
        {diaryView && counts ? (
          <ListGroup>
            <ListRow title={diaryView.title} detail={`Última entrada · ${diaryView.detail}`} href="/diario/" />
            <ListRow title="Reflexiones e intenciones" detail={`${plural(counts.diaryEntries, 'entrada', 'entradas')} · solo para ti`} href="/diario/" />
          </ListGroup>
        ) : (
          <EmptyLink href="/diario/" title="Tu diario está vacío">Anota una reflexión, una gratitud o una intención de oración. Es privado y no sale del dispositivo.</EmptyLink>
        )}
      </Section>

      <Section title="Mis rutinas" action={routines?.length ? <SeeAll href="/rutinas/" label="Ver todas las rutinas" /> : undefined}>
        {routines && routines.length > 0 ? (
          <ListGroup>
            {routines.slice(0, 4).map((r) => <ListRow key={r.id} title={r.title} detail={routineDetail(r)} href={`/rutina/?id=${encodeURIComponent(r.id)}`} />)}
          </ListGroup>
        ) : (
          <EmptyLink href="/rutinas/" title="Crea tu plan de oración">Elige oraciones, el Rosario o una novena y, si quieres, un recordatorio.</EmptyLink>
        )}
      </Section>

      <Section title="Descargas" action={<SeeAll href="/descargas/" label="Gestionar descargas" />}>
        {dl && dlLines.length > 0 ? (
          <ListGroup>
            <ListRow title={dlLines.join(' · ')} detail={`Espacio usado: ${usedSpace(dl)}`} href="/descargas/" />
          </ListGroup>
        ) : (
          <EmptyLink href="/descargas/" title="Nada descargado aún">Descarga Biblias, obras y voces para usarlas sin conexión.</EmptyLink>
        )}
      </Section>

      <Section title="Fondos de pantalla" action={<SeeAll href="/fondos/" label="Ver los fondos de pantalla" />}>
        {wall && wall.thumbs.length > 0 ? (
          <>
            <Rail>
              {wall.thumbs.map((t) => (
                <Link key={t.id} href="/fondos/" className="tap relative block aspect-[9/16] w-[88px] shrink-0 overflow-hidden rounded-md border border-line bg-night">
                  {/* eslint-disable-next-line @next/next/no-img-element -- miniatura local (blob) */}
                  <img src={t.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                  <span className="sr-only">Fondo descargado</span>
                </Link>
              ))}
            </Rail>
            <p className="mt-2 text-[13px] text-muted">{plural(wall.count, 'fondo descargado', 'fondos descargados')} · {formatMB(wall.bytes)}</p>
          </>
        ) : (
          <EmptyLink href="/fondos/" title="Elige un fondo">Cuadros de dominio público en alta resolución para tu pantalla.</EmptyLink>
        )}
      </Section>

      {data && data.books.length === 0 && (
        <Section title="Mi biblioteca">
          <EmptyState title="Trae tus propios libros">Importa EPUB, PDF o texto y léelos aquí, con marcadores y subrayados.</EmptyState>
          <div className="mt-3"><ListGroup><ListRow title="Biblioteca personal" detail="Importar libros propios" href="/biblioteca/" /></ListGroup></div>
        </Section>
      )}

      <Section title="Mi oración">
        <ListGroup>
          <ListRow title="Oraciones favoritas" detail="Las que más rezas" href="/orar/" />
          <ListRow title="Historial del Rosario" detail="Rosarios rezados" href="/rosario/historial/" />
          <ListRow title="La Santa Misa" detail="Entenderla y seguirla; librito para imprimir" href="/misa/" />
          {data && data.books.length > 0 && <ListRow title="Biblioteca personal" detail={`${plural(data.books.length, 'libro', 'libros')} propios`} href="/biblioteca/" />}
        </ListGroup>
      </Section>

      <Section title="Explorar">
        <ListGroup>
          <ListRow title="Buscar" detail="En el texto bíblico y en las oraciones" href="/buscar/" />
          <ListRow title="Comparar versiones" detail="Lectura en paralelo" href="/comparar/" />
          <ListRow title="Hoy" detail="Lecturas y versículo del día" href="/hoy/" />
          {ROUTE_READY['/calendario/'] && <ListRow title="Calendario" detail="Fiestas, santos y tiempos litúrgicos" href="/calendario/" />}
          <ListRow title="Santoral" detail="Vidas de los santos, por mes" href="/santo/" />
          <ListRow title="Galería" detail="Arte sacro de dominio público" href="/galeria/" />
          {ROUTE_READY['/formacion/'] && <ListRow title="Formación" detail="Catecismo, documentos de la Iglesia e itinerarios" href="/formacion/" />}
          <ListRow title="Oración de las Horas" detail="Laudes, Vísperas, Completas…" href="/horas/" />
          <ListRow title="Historia de la Iglesia" detail="Desde Pentecostés hasta hoy, con América y México" href="/historia/" />
          <ListRow title="Padres y Doctores de la Iglesia" detail="Vidas, obras y citas verificadas" href="/padres/" />
          <ListRow title="Santuarios" detail="Mapa de basílicas, catedrales y lugares de peregrinación" href="/santuarios/" />
        </ListGroup>
      </Section>

      <Section title="Aplicación">
        <ListGroup>
          <ListRow title="Ajustes" detail="Apariencia, lectura, oración y copia de seguridad" href="/ajustes/" />
          <ListRow title="Fuentes y licencias" detail="Procedencia de cada texto" href="/fuentes/" />
          <ListRow title="Acerca de Lux" detail="Código abierto, sin cuenta, todo en tu dispositivo" href="/fuentes/" />
        </ListGroup>
      </Section>

      <p className="mt-2 flex items-center justify-center gap-2 pb-2 text-[12px] text-muted">
        <LuxLogo size={16} showName={false} className="text-muted" /> Lux · «Yo soy la luz del mundo» (Jn 8,12)
      </p>
    </div>
  );
}
