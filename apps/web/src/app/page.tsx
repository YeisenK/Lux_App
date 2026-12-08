'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { CANON, HOUR_LABEL, MYSTERY_SET_LABEL, suggestHour } from '@bc/shared';
import { GoToBox } from '@/components/GoToBox';
import { TodayCard } from '@/components/TodayCard';
import { SaintOfDayCard } from '@/components/saints/SaintOfDayCard';
import { TodayInHistory } from '@/components/history';
import { SeasonHighlight } from '@/components/seasons/SeasonHighlight';
import { GraceMomentCards } from '@/components/seasons/GraceMoment';
import { FavoritePrayers } from '@/components/prayer/FavoritePrayers';
import { useNovenasInProgress } from '@/components/prayer/RoutineData';
import { TodayAgenda } from '@/components/prayer/TodayAgenda';
import { ArtCard, ListGroup, ListRow, MOMENT_GREETING, PageHeader, Rail, Section, momentOf } from '@/components/ui';
import { useDefaultVersion, useVersions } from '@/hooks/useBible';
import { usePersonal } from '@/hooks/usePersonal';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { useSettings } from '@/hooks/useSettings';
import { useLiturgicalDay, useToday } from '@/hooks/useToday';
import { readerHref } from '@/lib/links';
import { currentDay, doneCount, feastHint, startingSoon } from '@/lib/prayers/novenas';
import { todaySet } from '@/lib/rosary/flow';
import { LAST_READ_KEY, type LastRead } from '@/lib/settings';
import { lsGet } from '@/lib/storage';
import { SimpleHome } from '@/components/simple/SimpleHome';
import { HomeGrid } from '@/components/home/HomeGrid';
import { SmallVerse, VerseCard } from '@/components/home/VerseCard';
import { useDailyVerse } from '@/hooks/useDailyVerse';
import { SmallFavorite, SmallNovena, SmallSaint, SmallSeason, SmallTile } from '@/components/home/SmallCards';
import { layoutToSetting, resolveHomeLayout, type HomeCardSize } from '@/lib/home/cards';

/** «Jueves 3 · Adviento» */
function shortDate(iso: string | null, season?: string): string {
  if (!iso) return '';
  const d = new Date(`${iso}T12:00:00`);
  const s = d.toLocaleDateString('es', { weekday: 'long', day: 'numeric' });
  return `${s.charAt(0).toUpperCase() + s.slice(1)}${season ? ` · ${season}` : ''}`;
}

/** Carrusel de novenas: en curso primero, luego las que conviene empezar por cercanía de fiesta, luego el resto. */
function NovenasRail({ today }: { today: string | null }) {
  const cat = usePrayerCatalog().data;
  const running = useNovenasInProgress();
  const items = useMemo(() => {
    if (!cat) return [];
    const out: { id: string; title: string; subtitle?: string; label?: string; progress?: number; href: string }[] = [];
    const seen = new Set<string>();
    for (const p of running ?? []) {
      const n = cat.novenaById.get(p.novenaId);
      if (!n) continue;
      const total = n.days.length;
      const day = currentDay(p, total) ?? total;
      seen.add(n.id);
      out.push({ id: n.id, title: n.title, subtitle: `Día ${day} de ${total}`, label: 'En curso', progress: doneCount(p) / total, href: `/novena/?id=${encodeURIComponent(n.id)}&day=${day}` });
    }
    if (today) {
      for (const { novena: n, timing } of startingSoon(cat.novenas, today)) {
        if (seen.has(n.id)) continue;
        seen.add(n.id);
        out.push({ id: n.id, title: n.title, subtitle: feastHint(timing), label: 'Próxima fiesta', href: `/novena/?id=${encodeURIComponent(n.id)}` });
      }
    }
    for (const n of cat.novenas) {
      if (seen.has(n.id)) continue;
      seen.add(n.id);
      out.push({ id: n.id, title: n.title, href: `/novena/?id=${encodeURIComponent(n.id)}` });
    }
    return out.slice(0, 12);
  }, [cat, running, today]);
  if (!items.length) return null;
  return (
    <Section title="Novenas" action={<Link href="/novenas/">Ver todas</Link>}>
      <Rail>
        {items.map((i) => (
          <ArtCard key={i.id} artKey={`novena:${i.id}`} size="tile" title={i.title} subtitle={i.subtitle} label={i.label} progress={i.progress} href={i.href} />
        ))}
      </Rail>
    </Section>
  );
}

/** Accesos rápidos en cuadrícula de 3: Laudes · Rosario · Novena en curso. */
function QuickAccess({ set }: { set: ReturnType<typeof todaySet> }) {
  const cat = usePrayerCatalog().data;
  const running = useNovenasInProgress();
  const first = running?.[0];
  const n = first ? cat?.novenaById.get(first.novenaId) : undefined;
  const novena = n && first
    ? { title: 'Novena', sub: `${n.title} · ${currentDay(first, n.days.length) ?? n.days.length}`, href: `/novena/?id=${encodeURIComponent(n.id)}&day=${currentDay(first, n.days.length) ?? n.days.length}` }
    : { title: 'Novena', sub: 'Novenas', href: '/novenas/' };
  const items = [
    { title: 'Laudes', sub: 'Oración de las Horas', href: '/horas/' },
    { title: 'Rosario', sub: MYSTERY_SET_LABEL[set], href: '/rosario/' },
    novena,
  ];
  return (
    <nav aria-label="Accesos rápidos" className="mb-8 grid grid-cols-3 gap-2" data-testid="quick-access">
      {items.map((i) => (
        <Link key={i.title} href={i.href} className="tap flex min-h-[76px] min-w-0 flex-col justify-between gap-1 rounded-md border border-line bg-surface px-2.5 py-3 shadow-card hover:bg-sunken">
          <span className="text-[15px] font-semibold">{i.title}</span>
          <span className="line-clamp-2 text-[12px] leading-snug text-muted">{i.sub}</span>
        </Link>
      ))}
    </nav>
  );
}

export default function Home() {
  const { settings } = useSettings();
  return settings.simpleMode ? <SimpleHome /> : <NormalHome />;
}

function NormalHome() {
  const store = usePersonal();
  const version = useDefaultVersion();
  const versions = useVersions();
  const today = useToday();
  const litDay = useLiturgicalDay(today);
  const { settings, update } = useSettings();
  const [local, setLocal] = useState<LastRead | null>(null);
  const [moment, setMoment] = useState<ReturnType<typeof momentOf> | null>(null);
  const [hourNow, setHourNow] = useState(8);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    setLocal(lsGet<LastRead | null>(LAST_READ_KEY, null));
    setMoment(momentOf());
    setHourNow(new Date().getHours());
  }, []);
  const pos = useQuery({ queryKey: ['position'], queryFn: () => store.getPosition() });
  const last: LastRead | null = pos.data ?? local;
  const name = last ? (CANON.find((b) => b.osis === last.book)?.names.es ?? last.book) : '';
  const empty = versions.isSuccess && versions.data.length === 0;
  const set = todaySet(new Date(), settings.timeZone);
  const layout = useMemo(() => resolveHomeLayout(settings.homeLayout), [settings.homeLayout]);
  // Mantiene al día el widget «Versículo del día» aunque no se muestre ninguna tarjeta con él.
  useDailyVerse();

  const small = (id: string): ReactNode => {
    switch (id) {
      case 'versiculo':
        return <SmallVerse />;
      case 'santo':
        return <SmallSaint />;
      case 'temporada':
        return <SmallSeason />;
      case 'novenas':
        return <SmallNovena />;
      case 'favoritas':
        return <SmallFavorite />;
      case 'rosario':
        return <SmallTile artKey={`set:${set}`} label="Rosario de hoy" title={MYSTERY_SET_LABEL[set]} href="/rosario/" />;
      case 'misa':
        return <SmallTile artKey={['prayer:intenciones-papa', 'category:sacramentos']} label="La Santa Misa" title="Seguir la Misa" href="/misa/" />;
      case 'lecturas':
        return <SmallTile title="Lecturas" subtitle="Las de hoy" href="/hoy/" />;
      case 'horas': {
        const h = suggestHour(hourNow);
        return <SmallTile label="Ahora" title={HOUR_LABEL[h]} subtitle="Oración de las Horas" href="/horas/" />;
      }
      case 'examen':
        return <SmallTile title="Examen de conciencia" subtitle="Nada se guarda" href="/examen/" />;
      case 'diario':
        return <SmallTile title="Mi diario" subtitle="Reflexión o intención" href="/diario/" />;
      case 'calendario':
        return <SmallTile title="Calendario" subtitle="Fiestas y santos" href="/calendario/" />;
      case 'biblia':
        if (empty) return <SmallTile title="Tu primera Biblia" subtitle="Descárgala" href="/descargas/" />;
        return last
          ? <SmallTile title={`${name} ${last.chapter}`} label="Continuar leyendo" subtitle={last.version} href={readerHref({ v: last.version, b: last.book, c: last.chapter, vs: last.verse })} />
          : <SmallTile title="Empezar a leer" subtitle="Abre tu primer libro" href="/leer/" />;
      default:
        return null;
    }
  };

  const card = (id: string, size: HomeCardSize = 'large'): ReactNode => {
    if (size === 'small') return small(id);
    switch (id) {
      case 'hoy':
        return <TodayCard />;
      case 'versiculo':
        return <VerseCard />;
      case 'santo':
        return <SaintOfDayCard className="mb-8" />;
      case 'accesos':
        return <QuickAccess set={set} />;
      case 'temporada':
        return <SeasonHighlight className="mb-8" />;
      case 'historia':
        return <TodayInHistory limit={2} />;
      case 'agenda':
        return <TodayAgenda />;
      case 'favoritas':
        return <FavoritePrayers home />;
      case 'novenas':
        return <NovenasRail today={today} />;
      case 'rosario':
        return (
          <div className="mb-8">
            <ArtCard artKey={`set:${set}`} size="hero" label="Rosario de hoy" title={MYSTERY_SET_LABEL[set]} subtitle="Santo Rosario" href="/rosario/" />
          </div>
        );
      case 'misa':
        return (
          <div className="mb-8">
            <ArtCard artKey={['prayer:intenciones-papa', 'category:sacramentos']} size="hero" label="La Santa Misa" title="Seguir y entender la Misa" subtitle="Respuestas, posturas y el porqué de cada momento" href="/misa/" />
          </div>
        );
      case 'lecturas':
        return <HomeLink title="Lecturas de la Misa" detail="Las lecturas de hoy" href="/hoy/" />;
      case 'horas': {
        const h = suggestHour(hourNow);
        return <HomeLink title={HOUR_LABEL[h]} detail="Oración de las Horas · la que toca ahora" href="/horas/" />;
      }
      case 'examen':
        return <HomeLink title="Examen de conciencia" detail="Privado: no se guarda nada" href="/examen/" />;
      case 'diario':
        return <HomeLink title="Mi diario" detail="Escribe una reflexión o una intención" href="/diario/" />;
      case 'calendario':
        return <HomeLink title="Calendario" detail="Fiestas, santos y tiempos litúrgicos" href="/calendario/" />;
      case 'biblia':
        if (empty)
          return (
            <Link href="/descargas/" className="tap card-soft mb-8 block">
              <span className="block text-[16px] font-medium">Descarga tu primera Biblia</span>
              <span className="mt-0.5 block text-[13px] text-muted">El Rosario y las oraciones ya están incluidos. Para leer la Biblia, descarga una versión (recomendamos en español).</span>
            </Link>
          );
        return (
          <Section title="Biblia">
            <ListGroup>
              {last ? (
                <ListRow icon="book" title={`${name} ${last.chapter}`} detail={`Continuar leyendo · ${last.version}`} href={readerHref({ v: last.version, b: last.book, c: last.chapter, vs: last.verse })} />
              ) : (
                <ListRow icon="book" title="Empezar a leer" detail="Abre tu primer libro" href="/leer/" />
              )}
            </ListGroup>
            <div className="mt-3">
              <GoToBox version={version} />
            </div>
          </Section>
        );
      default:
        return null;
    }
  };

  return (
    <div>
      {/* El saludo depende de la hora local: hasta saberla, un esqueleto del mismo alto (sin «Buenos días» → «Buen mediodía»). */}
      <PageHeader
        eyebrow={<span className="flex h-[1.25rem] items-center gap-2 whitespace-nowrap" data-testid="home-date"><span className="h-2 w-2 shrink-0 rounded-full bg-lit" aria-hidden />{shortDate(today, litDay?.seasonName) || ' '}</span>}
        title={moment ? MOMENT_GREETING[moment] : <><span className="skeleton inline-block h-[0.8em] w-56 rounded-md align-middle" aria-hidden /><span className="sr-only">Inicio</span></>}
        compactTitle={moment ? MOMENT_GREETING[moment] : ''}
        actions={
          /* Solo con ratón (hover + puntero fino): en el móvil se edita con pulsación larga. */
          !editing ? (
            <button type="button" onClick={() => setEditing(true)} className="mr-2 mt-1 hidden min-h-[40px] rounded-full border border-line px-3 text-[13px] font-medium hover:bg-sunken [@media(hover:hover)_and_(pointer:fine)]:inline-flex [@media(hover:hover)_and_(pointer:fine)]:items-center" data-testid="edit-home">
              Editar
            </button>
          ) : undefined
        }
      />

      {/* Momentos de gracia (Hora de Gracia, Porciúncula…): fuera de la rejilla editable, solo cuando tocan. */}
      {!editing && <GraceMomentCards className="mb-8" />}

      <HomeGrid
        layout={layout}
        editing={editing}
        onEnterEdit={() => setEditing(true)}
        onExitEdit={() => setEditing(false)}
        onChange={(next) => update({ homeLayout: layoutToSetting(next) })}
        renderCard={(id, size) => card(id, size)}
      />
    </div>
  );
}

function HomeLink({ title, detail, href }: { title: string; detail: string; href: string }) {
  return (
    <ListGroup className="mb-8">
      <ListRow title={title} detail={detail} href={href} />
    </ListGroup>
  );
}
