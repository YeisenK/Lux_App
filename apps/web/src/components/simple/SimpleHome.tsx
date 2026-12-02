'use client';
/** Inicio del modo sencillo: pocos botones enormes con icono y texto, sin carruseles ni letra pequeña. */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { MYSTERY_SET_LABEL } from '@bc/shared';
import { useSettings } from '@/hooks/useSettings';
import { useToday } from '@/hooks/useToday';
import { todaySet } from '@/lib/rosary/flow';
import { MOMENT_GREETING, momentOf } from '../ui';
import { SettingsIcon } from '../Icons';
import { BookOpenIcon, HandsIcon, RosaryIcon, SunriseIcon } from '../icons/Sacred';

function longDate(iso: string | null): string {
  if (!iso) return '';
  const s = new Date(`${iso}T12:00:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function BigButton({ href, icon, title, detail, primary }: { href: string; icon: React.ReactNode; title: string; detail?: string; primary?: boolean }) {
  return (
    <Link href={href} className={`simple-big ${primary ? 'simple-big-primary' : ''}`}>
      <span className="grid h-12 w-12 shrink-0 place-items-center" aria-hidden="true">{icon}</span>
      <span className="min-w-0">
        <span className="block">{title}</span>
        {detail && <span className="mt-0.5 block text-[1rem] font-normal opacity-85">{detail}</span>}
      </span>
    </Link>
  );
}

export function SimpleHome() {
  const { settings, update } = useSettings();
  const today = useToday();
  const [moment, setMoment] = useState<ReturnType<typeof momentOf>>('morning');
  useEffect(() => setMoment(momentOf()), []);
  const set = todaySet(new Date(), settings.timeZone);

  return (
    <div className="mx-auto max-w-xl" data-testid="simple-home">
      <header className="mb-6">
        <p className="text-[1.05rem] font-medium" aria-live="polite">{longDate(today) || ' '}</p>
        <h1 className="h-page">{MOMENT_GREETING[moment]}</h1>
      </header>
      <nav aria-label="Lo esencial" className="flex flex-col gap-4">
        <BigButton primary href="/hoy/" icon={<SunriseIcon size={40} />} title="Versículo y Evangelio de hoy" />
        <BigButton href="/rosario/" icon={<RosaryIcon size={40} />} title="Rezar el Rosario" detail={MYSTERY_SET_LABEL[set]} />
        <BigButton href="/oraciones/" icon={<HandsIcon size={40} />} title="Oraciones" detail="Padre Nuestro, Ave María y más" />
        <BigButton href="/leer/" icon={<BookOpenIcon size={40} />} title="Leer la Biblia" />
        <BigButton href="/ajustes/" icon={<SettingsIcon />} title="Ajustes" />
      </nav>
      <div className="mt-10 border-t-2 border-line pt-4 text-center">
        <button type="button" onClick={() => update({ simpleMode: false })} className="btn">
          Volver al modo normal
        </button>
      </div>
    </div>
  );
}
