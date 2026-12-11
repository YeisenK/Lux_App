'use client';
/** Tarjeta «Atajos» de Inicio: los que eligió la persona, con un dato vivo en Rosario, Horas, Novenas y Mis santos. */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { HOUR_LABEL, MYSTERY_SET_LABEL, suggestHour } from '@bc/shared';
import { useNovenasInProgress } from '@/components/prayer/RoutineData';
import { useCompanions } from '@/hooks/useCompanions';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { useSettings } from '@/hooks/useSettings';
import { useToday } from '@/hooks/useToday';
import { currentDay } from '@/lib/prayers/novenas';
import { todaySet } from '@/lib/rosary/flow';
import { currentYearSaint } from '@/lib/saints/companions';
import { resolveShortcuts } from '@/lib/shortcuts';
import { ShortcutIcon } from './ShortcutIcon';
import { ShortcutsEditor } from './ShortcutsEditor';

/** Detalle y destino que dependen del día o de lo que la persona está rezando. */
function useLive(): Record<string, { detail?: string; href?: string }> {
  const cat = usePrayerCatalog().data;
  const running = useNovenasInProgress();
  const rows = useCompanions();
  const today = useToday();
  const { settings } = useSettings();
  const [hour, setHour] = useState<number | null>(null);
  useEffect(() => setHour(new Date().getHours()), []);
  const first = running?.[0];
  const n = first ? cat?.novenaById.get(first.novenaId) : undefined;
  const day = n && first ? (currentDay(first, n.days.length) ?? n.days.length) : 0;
  const year = rows && today ? currentYearSaint(rows, today) : null;
  return {
    rosario: { detail: MYSTERY_SET_LABEL[todaySet(new Date(), settings.timeZone)] },
    ...(hour !== null ? { horas: { detail: HOUR_LABEL[suggestHour(hour)] } } : {}),
    ...(n ? { novena: { detail: `${n.title} · día ${day}`, href: `/novena/?id=${encodeURIComponent(n.id)}&day=${day}` } } : {}),
    ...(year ? { santos: { detail: year.name } } : {}),
  };
}

export function ShortcutsCard({ className = 'mb-8' }: { className?: string }) {
  const { settings } = useSettings();
  const live = useLive();
  const [edit, setEdit] = useState(false);
  const list = resolveShortcuts(settings.shortcuts);
  return (
    <section className={className} aria-labelledby="atajos" data-testid="quick-access">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="atajos" className="h-section">Atajos</h2>
        <button type="button" className="tap -my-2 min-h-[44px] pl-4 text-[14px] font-semibold text-lit-text" aria-label="Editar los atajos" onClick={() => setEdit(true)}>Editar</button>
      </div>
      {list.length ? (
        <nav aria-label="Atajos">
          <ul className="grid grid-cols-3 gap-2 lg:grid-cols-6">
            {list.map((s) => (
              <li key={s.id}>
                <Link href={live[s.id]?.href ?? s.href} className="tap flex h-full min-h-[104px] min-w-0 flex-col gap-2 rounded-md border border-line bg-surface px-3 py-3 shadow-card hover:bg-sunken">
                  <span className="text-lit-text" aria-hidden><ShortcutIcon id={s.id} /></span>
                  <span className="min-w-0"><span className="line-clamp-2 text-[14px] font-semibold leading-snug">{s.label}</span><span className="line-clamp-2 text-[12px] leading-snug text-muted">{live[s.id]?.detail ?? s.detail}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : <button type="button" className="btn w-full" onClick={() => setEdit(true)}>Elegir mis atajos</button>}
      <ShortcutsEditor open={edit} onClose={() => setEdit(false)} />
    </section>
  );
}
