'use client';
/** «Mi espacio»: lo que el usuario tiene (lectura, oración, guardados, diario, descargas) con datos reales; ajustes al final. */
import Link from 'next/link';
import { CompanionRow } from '@/components/saints/CompanionCard';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ReactNode } from 'react';
import { formatReference } from '@bc/shared';
import { ROUTE_READY } from '@/components/AppShell';
import { LogoBadge, LuxLogo, LuxMark } from '@/components/brand/LuxLogo';
import { roleOf } from '@/lib/account/roles';
import { AccountCard } from '@/components/account/AccountCard';
import { useAccount } from '@/lib/account/session';
import { FavoritePrayers } from '@/components/prayer/FavoritePrayers';
import { useNovenasInProgress, useRoutines } from '@/components/prayer/RoutineData';
import { RowChevron } from '../Icons';
import { ArtCard, ArtImage, ListGroup, ListRow, Rail, RollingNumber, Section, StepCheck } from '@/components/ui';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { getDb } from '@/lib/db';
import { readerHref } from '@/lib/links';
import { currentDay, doneCount } from '@/lib/prayers/novenas';
import { streak as prayerStreak } from '@/lib/prayers/routines';
import { listFavorites } from '@/lib/prayers/favorites';
import { totalBookBytes } from '@/lib/library/store';
import { formatMB } from '@/lib/wallpapers/catalog';
import { PreloadNotice } from '@/components/PreloadNotice';
import { LibrarySection } from './LibrarySection';
import { useWallpapers } from './useWallpapers';
import './espacio.css';
import { useToday } from '@/hooks/useToday';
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
  return <RollingNumber value={n} />;
}

/** Etiqueta de cuenta de educador junto a la estrella de Lux (en móvil es donde se ve el logotipo). */
function EducatorTag() {
  const { status, user } = useAccount();
  if (status !== 'authed' || roleOf(user) !== 'educator') return null;
  return (
    <Link href="/educadores/" className="relative mt-2 inline-flex min-h-[32px] items-center gap-1.5 text-accent" aria-label="Cuenta de educador: abrir la sección Educadores">
      <LuxMark size={18} />
      <LogoBadge label="Educador" />
    </Link>
  );
}

/** Cabecera: resumen personal con las cifras reales (solo las que existen). El color viene del tiempo litúrgico (--lit). */
function Hero({ headline, week }: { headline: string; week: ReturnType<typeof weekProgress> | null }) {
  return (
    <section aria-label="Resumen" className="esp-hero esp-rise relative mb-3 overflow-hidden rounded-md border border-line bg-surface px-5 pb-5 pt-6 shadow-card">
      <div className="esp-grain pointer-events-none absolute inset-0" aria-hidden />
      <div className="esp-drift pointer-events-none absolute -right-6 -top-6 text-lit-text opacity-[0.12]" aria-hidden><LuxLogo size={150} showName={false} /></div>
      <p className="label-lit relative">Tu camino en Lux</p>
      <h1 className="h-page relative mt-1">Mi espacio</h1>
      <EducatorTag />
      <p className="relative mt-1 max-w-[34ch] text-[14px] leading-snug text-muted">{headline}</p>
      {week && week.count > 0 && (
        <div className="relative mt-5 rounded-md border border-line bg-bg/50 px-4 py-3 backdrop-blur-sm" role="group" aria-label={`Oración de los últimos 7 días: ${week.count} de 7`}>
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] font-semibold">Esta semana</span>
            <span className="text-[12.5px] text-muted tabular-nums"><span className="font-semibold text-lit-text"><RollingNumber value={week.count} /></span> de 7 días rezados</span>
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
    </section>
  );
}

/** Estadísticas: una tarjeta por cifra (rueda al entrar en pantalla), todas iguales y con la misma sombra fina. Solo las que existen. */
function Stats({ stats }: { stats: { id: string; value: string; label: string; href: string }[] }) {
  if (!stats.length) return <div className="mb-6" />;
  return (
    <section aria-label="Tus cifras" className="esp-rise mb-6 grid grid-cols-3 gap-3" style={{ ['--i' as string]: 1 }} data-testid="espacio-stats">
      {stats.slice(0, 6).map((s) => (
        <Link key={s.id} href={s.href} className="esp-press flex min-h-[84px] flex-col justify-between rounded-md border border-line bg-surface px-3 py-3 shadow-card hover:bg-sunken/60">
          <span className="text-[1.6rem] font-semibold leading-none tabular-nums tracking-tight"><CountUp n={Number(s.value)} /></span>
          <span className="mt-2 line-clamp-2 text-[12px] leading-tight text-muted">{s.label}</span>
        </Link>
      ))}
    </section>
  );
}

/** Accesos directos (sin insignias de recuento: no son avisos). */
function QuickActions({ items }: { items: { icon: string; label: string; href: string }[] }) {
  return (
    <nav aria-label="Accesos directos" className="mb-8 grid grid-cols-4 gap-2">
      {items.map((q, i) => (
        <Link key={q.href + q.label} href={q.href} style={{ ['--i' as string]: i }} className="esp-press esp-rise group flex min-h-[44px] flex-col items-center gap-1.5 rounded-xl py-1 text-center">
          <span className="relative grid h-14 w-14 place-items-center rounded-md border border-line bg-surface text-lit-text shadow-card transition-colors group-hover:bg-sunken">
            {QUICK_ICONS[q.icon]}
          </span>
          <span className="text-[12px] font-medium leading-tight">{q.label}</span>
        </Link>
      ))}
    </nav>
  );
}

/** Primeros pasos: casillas circulares (vacía si falta, con check dibujado si está hecho); los pendientes van primero. */
function FirstSteps({ steps }: { steps: { title: string; detail: string; href: string; done: boolean }[] }) {
  const total = steps.length;
  const done = steps.filter((s) => s.done).length;
  if (!total || done === total) return null;
  const ordered = [...steps.filter((s) => !s.done), ...steps.filter((s) => s.done)];
  return (
    <Section title="Primeros pasos">
      <div className="mb-3" role="group" aria-label={`${done} de ${total} pasos completados`}>
        <div className="mb-1.5 flex justify-between text-[12.5px] text-muted tabular-nums"><span><RollingNumber value={done} /> de {total} completados</span><span><RollingNumber value={Math.round((done / total) * 100)} /> %</span></div>
        <div className="h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden>
          <div className="esp-grow h-full origin-left rounded-full bg-lit" style={{ width: `${(done / total) * 100}%` }} />
        </div>
      </div>
      <ListGroup>
        {ordered.map((s) => (
          <ListRow key={s.href + s.title} title={s.title} detail={s.detail} href={s.href} done={s.done} leading={<StepCheck done={s.done} />} />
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
      <RowChevron />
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
  const { user, mode } = useAccount();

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
    <div>
      <Hero week={week} headline={data && !stats.length ? headline(stats, !!user) : user ? 'Tu oración, tus lecturas y tus descargas. Sincronizado con tu cuenta.' : 'Tu oración, tus lecturas y tus descargas. Todo guardado solo en este dispositivo.'} />
      <AccountCard />
      {mode !== 'off' && user && (
        <Link href="/educadores/" data-testid="educadores-entry" className="tap card-soft mb-6 flex min-h-[56px] items-center justify-between gap-3">
          <span><span className="block font-medium">Educadores</span><span className="block text-[13px] text-muted">Material de apoyo para enseñar</span></span>
          <RowChevron />
        </Link>
      )}
      <CompanionRow />
      <PreloadNotice compact />
      <Stats stats={stats} />
      <QuickActions
        items={[
          { icon: 'heart', label: 'Favoritas', href: '/guardados/?t=favoritas' },
          { icon: 'bookmark', label: 'Guardados', href: '/guardados/' },
          { icon: 'pen', label: 'Diario', href: '/diario/' },
          { icon: 'image', label: 'Fondos', href: '/fondos/' },
        ]}
      />
      {/* En escritorio ancho, las secciones fluyen en dos columnas (.cols-flow). */}
      <div className="cols-flow">
      {data && (
        <Rise i={3}><FirstSteps
          steps={[
            { title: 'Empieza a leer', detail: 'Tu lectura y tus novenas en curso aparecerán aquí', href: '/leer/', done: !!(hasContinue) },
            { title: 'Guarda una oración favorita', detail: 'Toca el corazón en cualquier oración o novena', href: '/oraciones/', done: !!(data.favs.length) },
            { title: 'Marca un versículo', detail: 'Tócalo en el lector y pulsa «Marcador»', href: '/leer/', done: !!(data.bookmarks.length) },
            { title: 'Escribe en tu diario', detail: user ? 'Privado: solo tú lo ves, en tus dispositivos' : 'Privado: no sale de tu dispositivo', href: '/diario/', done: !!(diaryView) },
            { title: 'Crea tu plan de oración', detail: 'Oraciones, Rosario o novena, con recordatorio', href: '/rutinas/', done: !!(routines?.length) },
            { title: 'Trae tus propios libros', detail: 'Importa EPUB, PDF o texto a tu biblioteca', href: '/biblioteca/', done: !!(data.books.length) },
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

      {data && data.bookmarks.length > 0 && (<Rise i={6}><Section title="Marcadores y subrayados" action={data && data.bookmarks.length > 0 ? <SeeAll href="/guardados/?t=marcadores" label="Ver todos los marcadores" /> : undefined}>
        {data && data.bookmarks.length > 0 ? (
          <ListGroup>
            {data.bookmarks.slice(0, 3).map((b) => (
              <ListRow key={b.id} title={formatReference({ book: b.book, chapter: b.chapter, verseStart: b.verse ?? undefined }, { long: true })} detail={`${b.version ?? 'Versión por defecto'} · ${shortDate(b.createdAt)}${b.label ? ` · ${b.label}` : ''}`} href={readerHref({ v: b.version, b: b.book, c: b.chapter, vs: b.verse })} />
            ))}
            {counts && counts.highlights > 0 && <ListRow title="Subrayados en tus libros" detail={plural(counts.highlights, 'subrayado', 'subrayados')} href="/guardados/?t=notas" />}
          </ListGroup>
        ) : (
          <EmptyLink href="/guardados/" title="Sin marcadores todavía">Toca un versículo en el lector y pulsa «Marcador» para guardarlo.</EmptyLink>
        )}
      </Section></Rise>)}

      {!!diaryView && (<Rise i={7}><Section title="Mi diario" action={diaryView ? <SeeAll href="/diario/" label="Abrir el diario" /> : undefined}>
        {diaryView && counts ? (
          <ListGroup>
            <ListRow title={diaryView.title} detail={`Última entrada · ${diaryView.detail}`} href="/diario/" />
            <ListRow title="Reflexiones e intenciones" detail={`${plural(counts.diaryEntries, 'entrada', 'entradas')} · solo para ti`} href="/diario/" />
          </ListGroup>
        ) : (
          <EmptyLink href="/diario/" title="Tu diario está vacío">Anota una reflexión, una gratitud o una intención de oración. {user ? 'Es privado: solo tú lo ves, en tus dispositivos.' : 'Es privado y no sale del dispositivo.'}</EmptyLink>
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

      <Rise i={8}><LibrarySection /></Rise>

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
                <Link key={t.id} href="/fondos/" className="esp-press relative block aspect-[9/16] w-[88px] shrink-0 overflow-hidden rounded-md border border-line bg-night shadow-card">
                  <ArtImage src={t.url} />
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
        </ListGroup>
      </Section></Rise>

      <Rise i={12}><Section title="Explorar">
        <ListGroup>
          <ListRow title="Descubrir" detail="Santo, arte, Padres, historia y más, cada día" href="/descubrir/" />
          <ListRow title="Guardados" detail="Favoritas, marcadores, subrayados, citas y fondos" href="/guardados/" />
          <ListRow title="Buscar" detail="En el texto bíblico y en las oraciones" href="/buscar/" />
          <ListRow title="Comparar versiones" detail="Lectura en paralelo" href="/comparar/" />
          <ListRow title="Hoy" detail="Lecturas y versículo del día" href="/hoy/" />
          {ROUTE_READY['/calendario/'] && <ListRow title="Calendario" detail="Fiestas, santos y tiempos litúrgicos" href="/calendario/" />}
          <ListRow title="En memoria" detail="Tus difuntos, su oración y sus aniversarios" href="/en-memoria/" />
          <ListRow title="Santos que te acompañan" detail="Tu santo del año, tus santos y su historia contigo" href="/santos/" />
          <ListRow title="Santoral" detail="Vidas de los santos, con búsqueda y filtros" href="/santo/" />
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
          <ListRow title="Acerca de Lux" detail={user ? 'Sin anuncios · sincronizado con tu cuenta' : 'Sin anuncios, sin cuenta, todo en tu dispositivo'} href="/fuentes/" />
        </ListGroup>
      </Section></Rise>

      </div>

      <p className="mt-2 flex items-center justify-center gap-2 pb-2 text-[12px] text-muted">
        <LuxLogo size={16} showName={false} className="text-muted" /> Lux · «Yo soy la luz del mundo» (Jn 8,12)
      </p>
    </div>
  );
}
