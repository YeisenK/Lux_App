'use client';
/** Hoja para elegir y ordenar los atajos (barra lateral de escritorio y tarjeta de Inicio). Los cambios se guardan al instante. */
import { useState } from 'react';
import { useSettings } from '@/hooks/useSettings';
import { MAX_SHORTCUTS, moveShortcut, resolveShortcuts, SHORTCUT_GROUPS, SHORTCUTS, shortcutsToSetting, type ShortcutGroup } from '@/lib/shortcuts';
import { CloseIcon } from '../Icons';
import { ArrowDownIcon, ArrowUpIcon, PlusIcon } from '../icons/Sacred';
import { Modal } from '../Modal';
import { ShortcutIcon } from './ShortcutIcon';

export function ShortcutsEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings, update } = useSettings();
  const [said, setSaid] = useState('');
  const chosen = resolveShortcuts(settings.shortcuts);
  const ids = chosen.map((s) => s.id);
  const save = (next: string[], message: string) => { update({ shortcuts: shortcutsToSetting(next) }); setSaid(message); };
  const full = ids.length >= MAX_SHORTCUTS;
  const small = 'tap grid h-11 w-11 shrink-0 place-items-center rounded-md text-muted hover:bg-sunken hover:text-fg disabled:opacity-30';

  return (
    <Modal open={open} onClose={onClose} title="Tus atajos">
      <div data-testid="shortcuts-editor">
        <p className="mb-4 text-[14px] text-muted">Aparecen en la tarjeta «Atajos» de Inicio y, en pantallas grandes, en la barra lateral. Hasta {MAX_SHORTCUTS}.</p>
        <p className="sr-only" role="status">{said}</p>
        {chosen.length > 0 ? (
          <ol className="mb-6 divide-y divide-line overflow-hidden rounded-md border border-line" aria-label="Atajos elegidos">
            {chosen.map((s, i) => (
              <li key={s.id} className="flex min-h-[52px] items-center gap-1 pl-3 pr-1">
                <span className="mr-2 text-lit-text" aria-hidden><ShortcutIcon id={s.id} /></span>
                <span className="min-w-0 flex-1 text-[15px] font-medium">{s.label}</span>
                <button type="button" className={small} disabled={i === 0} aria-label={`Subir ${s.label}`} onClick={() => save(moveShortcut(ids, i, -1), `${s.label}: posición ${i}`)}><ArrowUpIcon size={20} /></button>
                <button type="button" className={small} disabled={i === ids.length - 1} aria-label={`Bajar ${s.label}`} onClick={() => save(moveShortcut(ids, i, 1), `${s.label}: posición ${i + 2}`)}><ArrowDownIcon size={20} /></button>
                <button type="button" className={small} aria-label={`Quitar ${s.label}`} onClick={() => save(ids.filter((x) => x !== s.id), `${s.label} quitado`)}><CloseIcon /></button>
              </li>
            ))}
          </ol>
        ) : <p className="mb-6 rounded-md border border-dashed border-line px-4 py-5 text-center text-[14px] text-muted">No tienes atajos. Añade los que uses más.</p>}

        {full && <p className="mb-4 text-[14px] text-muted">Has llegado al máximo. Quita alguno para añadir otro.</p>}
        {(Object.keys(SHORTCUT_GROUPS) as ShortcutGroup[]).map((g) => {
          const rest = SHORTCUTS.filter((s) => s.group === g && !ids.includes(s.id));
          if (!rest.length) return null;
          return (
            <section key={g} className="mb-5" aria-label={SHORTCUT_GROUPS[g]}>
              <h3 className="label-lit mb-1">{SHORTCUT_GROUPS[g]}</h3>
              <ul>
                {rest.map((s) => (
                  <li key={s.id}>
                    <button type="button" disabled={full} aria-label={`Añadir ${s.label}`} onClick={() => save([...ids, s.id], `${s.label} añadido`)} className="tap flex min-h-[52px] w-full items-center gap-3 rounded-md px-3 text-left hover:bg-sunken disabled:opacity-40">
                      <span className="text-muted" aria-hidden><ShortcutIcon id={s.id} /></span>
                      <span className="min-w-0 flex-1"><span className="block text-[15px]">{s.label}</span><span className="block text-[12.5px] text-muted">{s.detail}</span></span>
                      <span className="text-accent" aria-hidden><PlusIcon size={20} /></span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        <div className="flex gap-2">
          <button type="button" className="btn btn-primary flex-1" onClick={onClose}>Listo</button>
          {settings.shortcuts !== null && <button type="button" className="btn" onClick={() => { update({ shortcuts: null }); setSaid('Atajos restablecidos'); }}>Restablecer</button>}
        </div>
      </div>
    </Modal>
  );
}
