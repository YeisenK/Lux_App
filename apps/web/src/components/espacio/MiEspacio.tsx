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
import './espacio.css';
import { useToday } from '@/hooks/useToday';
import { useCountUp } from '@/lib/espacio/useCountUp';
import { buildStats, diaryPreview, distinctChapters, distinctDays, downloadsLines, headline, latestDiaryEntry, plural, routineDetail, summarizeDownloads, usedSpace, weekProgress, type EspacioCounts } from '@/lib/espacio/summary';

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

function CountUp({ n }: { n: number }) {
  return <>{useCountUp(n).toLocaleString('es')}</>;
}

/** Cabecera: resumen personal con las cifras reales (solo las que existen). El color viene del tiempo litúrgico (--lit). */
function Hero({ stats, headline, week }: { stats: { id: string; value: string; label: string; href: string }[]; headline: string; week: ReturnType<typeof weekProgress> | null }) {
  return (
    <section aria-label="Resumen" className="esp-hero esp-rise relative mb-6 overflow-hidden rounded-3xl border border-line bg-surface px-5 pb-5 pt-6 shadow-sm">
      <div className="esp-grain pointer-events-none absolute inset-0" aria-hidden />
      <div className="esp-drift pointer-events-none absolute -right-6 -top-6 text-lit-text opacity-[0.12]" aria-hidden><LuxLogo size={150} showName={false} /></div>
      <p className="label-lit relative">Tu camino en Lux</p>
      <h1 className="relative mt-1 font-serif text-[2.1rem] font-semibold leading-tight tracking-tight">Mi espacio</h1>
      <p className="relative mt-1 max-w-[34ch] text-[14px] leading-snug text-muted">{headline}</p>
      {week && week.count > 0 && (
        <div className="relative mt-5 rounded-2xl border border-line bg-bg/50 px-4 py-3 backdrop-blur-sm" role="group" aria-label={`Oración de los últimos 7 días: ${week.count} de 7`}>
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] font-semibold">Esta semana</span>
            <span className="text-[12.5px] text-muted tabular-nums"><span className="font-semibold text-lit-text">{week.count}</span> de 7 días rezados</span>
          </div>
          <ol className="mt-2.5 grid grid-cols-7 gap-1.5">
            {week.days.map((d, i) => (
              <li key={d.iso} className="flex flex-col items-center gap-1" aria-label={`${d.iso}${d.done ? ': rezado' : ''}`}>
                <span
                  style={{ ['--i' as string]: i }}
                  className={`${d.done ? 'esp-pop bg-lit text-lit-fg' : 'border border-line bg-sunken/60 text-transparent'} grid h-8 w-8 place-items-center rounded-full ${d.today ? 'ring-2 ring-lit-text/50 ring-offset-2 ring-offset-surface' : ''}`}
                  aria-hidden
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                </span>
                <span className={`text-[11px] ${d.today ? 'font-semibold text-lit-text' : 'text-muted'}`}>{d.label}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
      {stats.length > 0 && (
        <div className={`relative mt-4 grid overflow-hidden rounded-2xl border border-line bg-bg/50 backdrop-blur-sm ${stats.length >= 3 ? 'grid-cols-3' : stats.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {stats.slice(0, 6).map((s, i) => (
            <Link key={s.id} href={s.href} className={`esp-press flex min-h-[76px] flex-col justify-center px-3 py-3 hover:bg-sunken/60 ${i % Math.min(3, stats.length) ? 'border-l border-line' : ''} ${i >= 3 ? 'border-t border-line' : ''}`}>
              <span className="text-[1.7rem] font-semibold leading-none tabular-nums tracking-tight"><CountUp n={Number(s.value)} /></span>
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
      {items.map((q, i) => (
        <Link key={q.href + q.label} href={q.href} style={{ ['--i' as string]: i }} className="esp-press esp-rise group flex min-h-[44px] flex-col items-center gap-1.5 rounded-xl py-1 text-center">
          <span className="relative grid h-14 w-14 place-items-center rounded-[1.1rem] border border-line bg-gradient-to-b from-surface to-sunken text-lit-text shadow-[0_1px_2px_rgb(0_0_0/0.08),inset_0_1px_0_rgb(255_255_255/0.06)] transition-colors group-hover:bg-sunken">
            {QUICK_ICONS[q.icon]}
            {!!q.count && <span className="absolute -right-1.5 -top-1.5 min-w-[20px] rounded-full bg-accent px-1.5 text-center text-[11px] font-semibold leading-[20px] text-white tabular-nums">{q.count > 99 ? '99+' : q.count}</span>}
          </span>
          <span className="text-[12px] font-medium leading-tight">{q.label}</span>
        </Link>
      ))}
    </nav>
  );
}

/** Primeros pasos: lo que falta por hacer, con el avance de los pasos ya completados. */
function FirstSteps({ steps, total }: { steps: { title: string; detail: string; href: string }[]; total: number }) {
  if (!steps.length) return null;
  const done = total - steps.length;
  return (
    <Section title="Primeros pasos">
      <div className="mb-3" role="group" aria-label={`${done} de ${total} pasos completados`}>
        <div className="mb-1.5 flex justify-between text-[12.5px] text-muted tabular-nums"><span>{done} de {total} completados</span><span>{Math.round((done / total) * 100)} %</span></div>
        <div className="h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden>
          <div className="esp-grow h-full origin-left rounded-full bg-lit" style={{ width: `${(done / total) * 100}%` }} />
        </div>
      </div>
      <ListGroup>
        {steps.map((s, i) => (
          <ListRow key={s.href + s.title} title={s.title} detail={s.detail} href={s.href} trailing={<span className="grid h-7 w-7 place-items-center rounded-full border border-line text-[12px] font-semibold text-muted tabular-nums">{done + i + 1}</span>} />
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

/** Aparición escalonada suave de cada bloque. */
function Rise({ i, children }: { i: number; children: ReactNode }) {
  return <div className="esp-rise" style={{ ['--i' as string]: i }}>{children}</div>;
}

export function MiEspacio() {
  const data = useEspacioData();
  const wall = useWallpapers();
  const cat = usePrayerCatalog().data;
  const novenasNow = useNovenasInProgress();
  const routines = useRoutines();
  const today = useToday();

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
  const week = data && today ? weekProgress(data.logs.map((l) => l.date), today) : null;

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
      <Hero week={week} stats={stats} headline={data && !stats.length ? headline(stats) : 'Tu oración, tus lecturas y tus descargas. Todo guardado solo en este dispositivo.'} />
      <QuickActions
        items={[
          { icon: 'heart', label: 'Favoritas', href: '/oraciones/', count: counts?.favorites },
          { icon: 'bookmark', label: 'Marcadores', href: '/marcadores/', count: counts?.bookmarks },
          { icon: 'pen', label: 'Diario', href: '/diario/', count: counts?.diaryEntries },
          { icon: 'image', label: 'Fondos', href: '/fondos/', count: wall?.count },
        ]}
      />
      {data && (
        <Rise i={3}><FirstSteps
          total={7}
          steps={[
            ...(hasContinue ? [] : [{ title: 'Empieza a leer', detail: 'Tu lectura y tus novenas en curso aparecerán aquí', href: '/leer/' }]),
            ...(data.favs.length ? [] : [{ title: 'Guarda una oración favorita', detail: 'Toca el corazón en cualquier oración o novena', href: '/oraciones/' }]),
            ...(data.bookmarks.length ? [] : [{ title: 'Marca un versículo', detail: 'Tócalo en el lector y pulsa «Marcador»', href: '/leer/' }]),
            ...(diaryView ? [] : [{ title: 'Escribe en tu diario', detail: 'Privado: no sale de tu dispositivo', href: '/diario/' }]),
            ...(routines?.length ? [] : [{ title: 'Crea tu plan de oración', detail: 'Oraciones, Rosario o novena, con recordatorio', href: '/rutinas/' }]),
            ...(data.books.length ? [] : [{ title: 'Trae tus propios libros', detail: 'Importa EPUB, PDF o texto a tu biblioteca', href: '/biblioteca/' }]),
            ...(wall && wall.count ? [] : [{ title: 'Elige un fondo de pantalla', detail: 'San Miguel, la Virgen, los santos… en alta resolución', href: '/fondos/' }]),
          ]}
        /></Rise>
      )}

      {hasContinue && <Rise i={4}><Section title="Continuar">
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
      </Section></Rise>}

      {data && data.favs.length > 0 && <Rise i={5}><div className="[&>section]:mb-8"><FavoritePrayers /></div></Rise>}

      {data && data.bookmarks.length > 0 && (<Rise i={6}><Section title="Marcadores y subrayados" action={data && data.bookmarks.length > 0 ? <SeeAll href="/marcadores/" label="Ver todos los marcadores" /> : undefined}>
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
      </Section></Rise>)}

      {!!diaryView && (<Rise i={7}><Section title="Mi diario" action={diaryView ? <SeeAll href="/diario/" label="Abrir el diario" /> : undefined}>
        {diaryView && counts ? (
          <ListGroup>
            <ListRow title={diaryView.title} detail={`Última entrada · ${diaryView.detail}`} href="/diario/" />
            <ListRow title="Reflexiones e intenciones" detail={`${plural(counts.diaryEntries, 'entrada', 'entradas')} · solo para ti`} href="/diario/" />
          </ListGroup>
        ) : (
          <EmptyLink href="/diario/" title="Tu diario está vacío">Anota una reflexión, una gratitud o una intención de oración. Es privado y no sale del dispositivo.</EmptyLink>
        )}
      </Section></Rise>)}

      {!!routines?.length && (<Rise i={8}><Section title="Mis rutinas" action={routines?.length ? <SeeAll href="/rutinas/" label="Ver todas las rutinas" /> : undefined}>
        {routines && routines.length > 0 ? (
          <ListGroup>
            {routines.slice(0, 4).map((r) => <ListRow key={r.id} title={r.title} detail={routineDetail(r)} href={`/rutina/?id=${encodeURIComponent(r.id)}`} />)}
          </ListGroup>
        ) : (
          <EmptyLink href="/rutinas/" title="Crea tu plan de oración">Elige oraciones, el Rosario o una novena y, si quieres, un recordatorio.</EmptyLink>
        )}
      </Section></Rise>)}

      <Rise i={9}><Section title="Descargas" action={<SeeAll href="/descargas/" label="Gestionar descargas" />}>
        {dl && dlLines.length > 0 ? (
          <ListGroup>
            <ListRow title={dlLines.join(' · ')} detail={`Espacio usado: ${usedSpace(dl)}`} href="/descargas/" />
          </ListGroup>
        ) : (
          <EmptyLink href="/descargas/" title="Nada descargado aún">Descarga Biblias, obras y voces para usarlas sin conexión.</EmptyLink>
        )}
      </Section></Rise>

      {!!wall?.thumbs.length && (<Rise i={10}><Section title="Fondos de pantalla" action={<SeeAll href="/fondos/" label="Ver los fondos de pantalla" />}>
        {wall && wall.thumbs.length > 0 ? (
          <>
            <Rail>
              {wall.thumbs.map((t) => (
                <Link key={t.id} href="/fondos/" className="esp-press relative block aspect-[9/16] w-[88px] shrink-0 overflow-hidden rounded-xl border border-line bg-night shadow-[0_4px_12px_rgb(0_0_0/0.22)] ring-1 ring-inset ring-white/10">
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
      </Section></Rise>)}

      <Rise i={11}><Section title="Mi oración">
        <ListGroup>
          <ListRow title="Oraciones favoritas" detail="Las que más rezas" href="/orar/" />
          <ListRow title="Historial del Rosario" detail="Rosarios rezados" href="/rosario/historial/" />
          <ListRow title="La Santa Misa" detail="Entenderla y seguirla; librito para imprimir" href="/misa/" />
          {data && data.books.length > 0 && <ListRow title="Biblioteca personal" detail={`${plural(data.books.length, 'libro', 'libros')} propios`} href="/biblioteca/" />}
        </ListGroup>
      </Section></Rise>

      <Rise i={12}><Section title="Explorar">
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
      </Section></Rise>

      <Rise i={13}><Section title="Aplicación">
        <ListGroup>
          <ListRow title="Ajustes" detail="Apariencia, lectura, oración y copia de seguridad" href="/ajustes/" />
          <ListRow title="Fuentes y licencias" detail="Procedencia de cada texto" href="/fuentes/" />
          <ListRow title="Acerca de Lux" detail="Código abierto, sin cuenta, todo en tu dispositivo" href="/fuentes/" />
        </ListGroup>
      </Section></Rise>

      <p className="mt-2 flex items-center justify-center gap-2 pb-2 text-[12px] text-muted">
        <LuxLogo size={16} showName={false} className="text-muted" /> Lux · «Yo soy la luz del mundo» (Jn 8,12)
      </p>
    </div>
  );
}
