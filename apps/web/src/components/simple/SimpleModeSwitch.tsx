'use client';
/** Interruptor grande del modo sencillo (Ajustes y bienvenida). El estado se dice con texto, no solo con color. */
import { useSettings } from '@/hooks/useSettings';

export function SimpleModeSwitch({ id = 'simple-mode' }: { id?: string }) {
  const { settings, update } = useSettings();
  const on = settings.simpleMode;
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={on}
      onClick={() => update({ simpleMode: !on })}
      className="flex min-h-[72px] w-full items-center justify-between gap-4 rounded-2xl border-2 border-fg bg-surface px-5 py-3 text-left"
    >
      <span className="min-w-0">
        <span className="block text-[1.15rem] font-bold">Modo sencillo</span>
        <span className="block text-[1rem]">{on ? 'Activado. Toca para volver al modo normal.' : 'Desactivado. Toca para activarlo.'}</span>
      </span>
      <span aria-hidden="true" className={`flex h-10 w-[4.5rem] shrink-0 items-center rounded-full border-2 border-fg px-1 ${on ? 'justify-end bg-accent text-accent-fg' : 'justify-start bg-sunken'}`}>
        <span className="grid h-7 min-w-7 place-items-center rounded-full bg-fg px-1 text-[12px] font-bold text-bg">{on ? 'Sí' : 'No'}</span>
      </span>
    </button>
  );
}
