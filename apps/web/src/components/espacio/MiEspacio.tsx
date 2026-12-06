'use client';
/** «Mi espacio»: lo que el usuario tiene (lectura, oración, guardados, diario, descargas) con datos reales; ajustes al final. */
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState, type ReactNode } from 'react';
import { formatReference } from '@bc/shared';
import { ROUTE_READY } from '@/components/AppShell';
import { LuxLogo } from '@/components/brand/LuxLogo';
import { FavoritePrayers } from '@/components/prayer/FavoritePrayers';
import { useNovenasInProgress, useRoutines } from '@/components/prayer/RoutineData';
import { ArtCard, ListGroup, ListRow, Rail, Section } from '@/components/ui';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { getDb } from '@/lib/db';
import { readerHref } from '@/lib/links';
import { currentDay, doneCount } from '@/lib/prayers/novenas';
import { streak as prayerStreak } from '@/lib/prayers/routines';
import { listFavorites } from '@/lib/prayers/favorites';
import { totalBookBytes } from '@/lib/library/store';
import { downloadedIds, formatMB, getWallpaperBlob } from '@/lib/wallpapers/catalog';
import { buildStats, diaryPreview, distinctChapters, distinctDays, downloadsLines, headline, latestDiaryEntry, plural, routineDetail, summarizeDownloads, usedSpace, type EspacioCounts } from '@/lib/espacio/summary';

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

const svgP = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
const QUICK_ICONS: Record<string, ReactNode> = {
  heart: <svg {...svgP}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>,
  bookmark: <svg {...svgP}><path d="M7 4h10v16l-5-3.5L7 20V4Z" /></svg>,
  pen: <svg {...svgP}><path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4" /></svg>,
  image: <svg {...svgP}><rect x="6" y="3" width="12" height="18" rx="2.5" /><path d="m6 16 4-4 3 3 2-2 3 3" /></svg>,
  download: <svg {...svgP}><path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14" /></svg>,
  gear: <svg {...svgP}><circle cx="12" cy="12" r="3" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" /></svg>,
};

/** Cabecera: resumen personal con las cifras reales (solo las que existen). */
function Hero({ stats, headline }: { stats: { id: string; value: string; label: string; href: string }[]; headline: string }) {
  return (
    <section aria-label="Resumen" className="relative mb-6 overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-accent/15 via-surface to-surface px-5 pb-5 pt-6">
      <div className="pointer-events-none absolute -right-6 -top-6 opacity-[0.07]" aria-hidden><LuxLogo size={140} showName={false} /></div>
      <p className="eyebrow">Tu camino en Lux</p>
      <h1 className="mt-1 font-serif text-[2rem] font-semibold leading-tight">Mi espacio</h1>
      <p className="mt-1 max-w-[34ch] text-[14px] leading-snug text-muted">{headline}</p>
      {stats.length > 0 && (
        <div className={`mt-5 grid overflow-hidden rounded-xl border border-line bg-bg/40 ${stats.length >= 3 ? 'grid-cols-3' : stats.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {stats.slice(0, 6).map((s, i) => (
            <Link key={s.id} href={s.href} className={`tap flex min-h-[72px] flex-col justify-center px-3 py-3 hover:bg-sunken/60 ${i % Math.min(3, stats.length) ? 'border-l border-line' : ''} ${i >= 3 ? 'border-t border-line' : ''}`}>
              <span className="text-[1.6rem] font-semibold leading-none tabular-nums tracking-tight">{s.value}</span>
              <span className="mt-1 line-clamp-2 text-[11.5px] leading-tight text-muted">{s.label}</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

/** Accesos directos con recuento, al estilo de las apps del sistema. */
function QuickActions({ items }: { items: { icon: string; label: string; href: string; count?: number }[] }) {
  return (
    <nav aria-label="Accesos directos" className="mb-8 grid grid-cols-4 gap-2">
      {items.map((q) => (
        <Link key={q.href + q.label} href={q.href} className="tap group flex min-h-[44px] flex-col items-center gap-1.5 rounded-xl py-1 text-center">
          <span className="relative grid h-14 w-14 place-items-center rounded-2xl border border-line bg-surface text-lit-text shadow-sm transition-colors group-hover:bg-sunken">
            {QUICK_ICONS[q.icon]}
            {!!q.count && <span className="absolute -right-1.5 -top-1.5 min-w-[20px] rounded-full bg-accent px-1.5 text-center text-[11px] font-semibold leading-[20px] text-white tabular-nums">{q.count > 99 ? '99+' : q.count}</span>}
          </span>
          <span className="text-[12px] font-medium leading-tight">{q.label}</span>
        </Link>
      ))}
    </nav>
  );
}

/** Primeros pasos: agrupa lo que aún está vacío en una sola lista, en lugar de muchas tarjetas vacías. */
function FirstSteps({ steps }: { steps: { title: string; detail: string; href: string }[] }) {
  if (!steps.length) return null;
  return (
    <Section title="Primeros pasos">
      <ListGroup>
        {steps.map((s, i) => (
          <ListRow key={s.href + s.title} title={s.title} detail={s.detail} href={s.href} trailing={<span className="grid h-7 w-7 place-items-center rounded-full border border-line text-[12px] font-semibold text-muted tabular-nums">{i + 1}</span>} />
        ))}
      </ListGroup>
    </Section>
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
      <Hero stats={stats} headline={data && !stats.length ? headline(stats) : 'Tu oración, tus lecturas y tus descargas. Todo guardado solo en este dispositivo.'} />
      <QuickActions
        items={[
          { icon: 'heart', label: 'Favoritas', href: '/oraciones/', count: counts?.favorites },
          { icon: 'bookmark', label: 'Marcadores', href: '/marcadores/', count: counts?.bookmarks },
          { icon: 'pen', label: 'Diario', href: '/diario/', count: counts?.diaryEntries },
          { icon: 'image', label: 'Fondos', href: '/fondos/', count: wall?.count },
        ]}
      />
      {data && (
        <FirstSteps
          steps={[
            ...(hasContinue ? [] : [{ title: 'Empieza a leer', detail: 'Tu lectura y tus novenas en curso aparecerán aquí', href: '/leer/' }]),
            ...(data.favs.length ? [] : [{ title: 'Guarda una oración favorita', detail: 'Toca el corazón en cualquier oración o novena', href: '/oraciones/' }]),
            ...(data.bookmarks.length ? [] : [{ title: 'Marca un versículo', detail: 'Tócalo en el lector y pulsa «Marcador»', href: '/leer/' }]),
            ...(diaryView ? [] : [{ title: 'Escribe en tu diario', detail: 'Privado: no sale de tu dispositivo', href: '/diario/' }]),
            ...(routines?.length ? [] : [{ title: 'Crea tu plan de oración', detail: 'Oraciones, Rosario o novena, con recordatorio', href: '/rutinas/' }]),
            ...(data.books.length ? [] : [{ title: 'Trae tus propios libros', detail: 'Importa EPUB, PDF o texto a tu biblioteca', href: '/biblioteca/' }]),
            ...(wall && wall.count ? [] : [{ title: 'Elige un fondo de pantalla', detail: 'San Miguel, la Virgen, los santos… en alta resolución', href: '/fondos/' }]),
          ]}
        />
      )}

      {hasContinue && <Section title="Continuar">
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
      </Section>}

      {data && data.favs.length > 0 && <div className="[&>section]:mb-8"><FavoritePrayers /></div>}

      {data && data.bookmarks.length > 0 && (<Section title="Marcadores y subrayados" action={data && data.bookmarks.length > 0 ? <SeeAll href="/marcadores/" label="Ver todos los marcadores" /> : undefined}>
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
      </Section>)}

      {!!diaryView && (<Section title="Mi diario" action={diaryView ? <SeeAll href="/diario/" label="Abrir el diario" /> : undefined}>
        {diaryView && counts ? (
          <ListGroup>
            <ListRow title={diaryView.title} detail={`Última entrada · ${diaryView.detail}`} href="/diario/" />
            <ListRow title="Reflexiones e intenciones" detail={`${plural(counts.diaryEntries, 'entrada', 'entradas')} · solo para ti`} href="/diario/" />
          </ListGroup>
        ) : (
          <EmptyLink href="/diario/" title="Tu diario está vacío">Anota una reflexión, una gratitud o una intención de oración. Es privado y no sale del dispositivo.</EmptyLink>
        )}
      </Section>)}

      {!!routines?.length && (<Section title="Mis rutinas" action={routines?.length ? <SeeAll href="/rutinas/" label="Ver todas las rutinas" /> : undefined}>
        {routines && routines.length > 0 ? (
          <ListGroup>
            {routines.slice(0, 4).map((r) => <ListRow key={r.id} title={r.title} detail={routineDetail(r)} href={`/rutina/?id=${encodeURIComponent(r.id)}`} />)}
          </ListGroup>
        ) : (
          <EmptyLink href="/rutinas/" title="Crea tu plan de oración">Elige oraciones, el Rosario o una novena y, si quieres, un recordatorio.</EmptyLink>
        )}
      </Section>)}

      <Section title="Descargas" action={<SeeAll href="/descargas/" label="Gestionar descargas" />}>
        {dl && dlLines.length > 0 ? (
          <ListGroup>
            <ListRow title={dlLines.join(' · ')} detail={`Espacio usado: ${usedSpace(dl)}`} href="/descargas/" />
          </ListGroup>
        ) : (
          <EmptyLink href="/descargas/" title="Nada descargado aún">Descarga Biblias, obras y voces para usarlas sin conexión.</EmptyLink>
        )}
      </Section>

      {!!wall?.thumbs.length && (<Section title="Fondos de pantalla" action={<SeeAll href="/fondos/" label="Ver los fondos de pantalla" />}>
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
      </Section>)}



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
