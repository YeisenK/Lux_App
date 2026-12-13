'use client';
/** Centro de oración (/orar/), al estilo Hallow: superficie oscura, Rosario de hoy, tu rutina del momento (TodayAgenda) y carruseles de arte (agenda, Rosario, novenas, oraciones, favoritas). */
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { MYSTERY_SET_LABEL, type MysterySet } from '@bc/shared';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { useSettings } from '@/hooks/useSettings';
import { useToday as useTodayIso } from '@/hooks/useToday';
import { itemHref } from '@/lib/prayers/catalog';
import { useRecentPrayers } from '@/lib/prayers/history';
import { currentDay, doneCount, feastHint, startingSoon } from '@/lib/prayers/novenas';
import { todaySet } from '@/lib/rosary/flow';
import { SearchIcon, CloseIcon } from '../Icons';
import { RosaryCard } from '../rosary/RosaryCard';
import { ArtCard, EmptyState, IconButton, ListGroup, ListRow, MOMENT_GREETING, PageHeader, PrayerScreen, Rail, Section, Skeleton, SkeletonRail, momentOf, GalleryLink } from '../ui';
import { FavoritePrayers } from './FavoritePrayers';
import { PrayerCollections } from './PrayerCollections';
import { PrayerSearch } from './PrayerSearch';
import { useNovenasInProgress } from './RoutineData';
import { TodayAgenda } from './TodayAgenda';

/** Categorías de vida cotidiana y letanías, destacadas en el centro de oración. */
const EVERYDAY = ['trabajo', 'escuela', 'deporte', 'relaciones', 'vida-personal', 'circunstancias', 'letanias'];
const SETS: MysterySet[] = ['joyful', 'luminous', 'sorrowful', 'glorious'];

export function PrayerHub() {
  const { data: cat, isLoading } = usePrayerCatalog();
  const { settings } = useSettings();
  const iso = useTodayIso();
  const running = useNovenasInProgress();
  const recent = useRecentPrayers(6);
  const [moment, setMoment] = useState<ReturnType<typeof momentOf> | null>(null);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => setMoment(momentOf()), []);


  const counts = new Map<string, number>();
  for (const p of cat?.prayers ?? []) for (const c of p.categories) counts.set(c, (counts.get(c) ?? 0) + 1);
  const categories = (cat?.categories ?? []).filter((c) => counts.get(c.id));
  const everyday = EVERYDAY.map((id) => categories.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c);
  const today = todaySet(new Date(), settings.timeZone);
  const sets = [today, ...SETS.filter((s) => s !== today)];

  const novenas = useMemo(() => {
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
    const soon = iso ? startingSoon(cat.novenas, iso) : [];
    for (const { novena: n, timing } of soon) {
      if (seen.has(n.id)) continue;
      seen.add(n.id);
      out.push({ id: n.id, title: n.title, subtitle: feastHint(timing), label: 'Próxima fiesta', href: `/novena/?id=${encodeURIComponent(n.id)}` });
    }
    for (const n of cat.novenas) {
      if (seen.has(n.id)) continue;
      seen.add(n.id);
      out.push({ id: n.id, title: n.title, href: `/novena/?id=${encodeURIComponent(n.id)}` });
    }
    return out;
  }, [cat, running, iso]);

  return (
    <PrayerScreen artKey={`set:${today}`}>
      <div>
        <PageHeader
          title={moment ? MOMENT_GREETING[moment] : 'Orar'}
          className="!mb-5"
          actions={<>
            <GalleryLink artKey={`set:${today}`} compact className="mr-1" />
            <IconButton label={open ? 'Cerrar búsqueda' : 'Buscar oraciones'} onClick={() => { setOpen((o) => !o); if (open) setSearching(false); }}>
              {open ? <CloseIcon /> : <SearchIcon />}
            </IconButton>
          </>}
        />
        {open && (
          <div className="mb-6">
            <PrayerSearch onActiveChange={setSearching} />
          </div>
        )}

        {!searching && (
          <>
            <RosaryCard />
            <TodayAgenda />

            <Section title="Oración de las Horas" action={<Link href="/horas/">Abrir</Link>}>
              <ListGroup>
                <ListRow title="Oración de las Horas" detail="Laudes, Hora intermedia, Vísperas, Completas y Oficio de lectura" href="/horas/" />
              </ListGroup>
            </Section>

            <Section title="Santo Rosario" action={<Link href="/rosario/">Ver todo</Link>}>
              <Rail>
                {sets.map((s) => (
                  <ArtCard key={s} artKey={`set:${s}`} title={MYSTERY_SET_LABEL[s]} label={s === today ? 'Hoy' : undefined} href={`/rosario/?set=${s}`} />
                ))}
              </Rail>
            </Section>

            {(isLoading || cat?.empty) && (
              <div className="mb-8" aria-hidden>
                <Skeleton className="mb-3 h-5 w-32 rounded-md" />
                <SkeletonRail />
              </div>
            )}
            {novenas.length > 0 && (
              <Section title="Novenas" action={<Link href="/novenas/">Ver todo</Link>}>
                <Rail>
                  {novenas.slice(0, 14).map((i) => (
                    <ArtCard key={i.id} artKey={`novena:${i.id}`} title={i.title} subtitle={i.subtitle} label={i.label} progress={i.progress} href={i.href} />
                  ))}
                </Rail>
              </Section>
            )}

            {isLoading || cat?.empty ? (
              <div className="mb-8" aria-hidden>
                <Skeleton className="mb-3 h-5 w-32 rounded-md" />
                <SkeletonRail />
              </div>
            ) : !cat || cat.empty ? (
              <EmptyState title="Preparando el devocionario…">Las oraciones se están instalando. Vuelve en unos instantes.</EmptyState>
            ) : (
              <Section title="Oraciones" action={<Link href="/oraciones/">Ver todo</Link>}>
                <Rail>
                  {categories.map((c) => (
                    <ArtCard key={c.id} artKey={`category:${c.id}`} title={c.title} subtitle={`${counts.get(c.id)} ${counts.get(c.id) === 1 ? 'oración' : 'oraciones'}`} href={`/oraciones/?cat=${encodeURIComponent(c.id)}`} />
                  ))}
                </Rail>
              </Section>
            )}

            {!isLoading && cat && !cat.empty && everyday.length > 0 && (
              <Section title="Para tu día a día" action={<Link href="/oraciones/">Ver todo</Link>}>
                <Rail>
                  {everyday.map((c) => (
                    <ArtCard key={c.id} artKey={`category:${c.id}`} title={c.title} subtitle={c.description} href={`/oraciones/?cat=${encodeURIComponent(c.id)}`} />
                  ))}
                </Rail>
              </Section>
            )}

            <Section title="Orar con los santos">
              <ListGroup>
                <ListRow title="En memoria" detail="Reza por tus difuntos y recuerda sus aniversarios" href="/en-memoria/" />
                <ListRow title="Santos que te acompañan" detail="Pide la intercesión de tu santo del año y de tus santos" href="/santos/" />
                <ListRow title="Por santo o advocación" detail="Novenas, oraciones y letanías" href="/oraciones/santos/" />
              </ListGroup>
            </Section>

            <Section title="Sacramentos y adoración">
              <ListGroup>
                <ListRow title="La Santa Misa" detail="Cada momento explicado, para seguirla y un librito para imprimir" href="/misa/" />
                <ListRow title="Examen de conciencia" detail="Privado: no se guarda nada" href="/examen/" />
                <ListRow title="Guía de la confesión" href="/confesion/" />
                <ListRow title="Hora Santa y adoración" detail="15, 30 o 60 minutos" href="/adoracion/" />
                <ListRow title="Vía Crucis" href="/via-crucis/" />
                <ListRow title="Vía Lucis" href="/via-lucis/" />
              </ListGroup>
            </Section>

            <FavoritePrayers />

            <PrayerCollections />

            {recent && recent.length > 0 && (
              <Section title="Rezadas recientemente">
                <ListGroup>
                  {recent.map((r) => (
                    <ListRow key={r.key} title={r.title} detail={dayLabel(r.at)} href={r.key.startsWith('rosary') ? '/rosario/' : itemHref(r.key.split(':').slice(0, 2).join(':'))} />
                  ))}
                </ListGroup>
              </Section>
            )}
          </>
        )}
      </div>
    </PrayerScreen>
  );
}

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const days = Math.floor((startOfDay(new Date()) - startOfDay(d)) / 86400000);
  if (days <= 0) return 'Hoy';
  if (days === 1) return 'Ayer';
  if (days < 7) return `Hace ${days} días`;
  return d.toLocaleDateString('es', { day: 'numeric', month: 'short' });
}
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
