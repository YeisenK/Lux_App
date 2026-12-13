'use client';
/** Hoja de «primera vez»: este dispositivo ya tiene datos personales y se acaba de entrar en una cuenta. */
import { useState } from 'react';
import { Modal } from '@/components/Modal';
import { toastError } from '@/lib/toast';
import { errorMessage } from '@/lib/account/api';
import type { LocalCounts } from '@/lib/sync/local';
import { resolveFirstTime } from '@/lib/sync/controller';
import { useSyncStatus } from '@/lib/sync/status';

const ic = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
const CHOICE_ICON = {
  merge: <svg {...ic}><path d="M6 4v5a4 4 0 0 0 4 4h4a4 4 0 0 1 4 4v3M18 4v5a4 4 0 0 1-4 4M15 17l3 3 3-3" /></svg>,
  remote: <svg {...ic}><path d="M7 18a4 4 0 0 1-.5-7.970A5.500 5.500 0 0 1 17 8.500a4.500 4.500 0 0 1 .5 9.500M12 11v8m0 0-3-3m3 3 3-3" /></svg>,
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** «3 favoritas, 2 notas…» solo con lo que hay. */
export function summarizeCounts(c: LocalCounts): string {
  const parts: string[] = [];
  if (c.favorites) parts.push(plural(c.favorites, 'favorita', 'favoritas'));
  if (c.bookmarks) parts.push(plural(c.bookmarks, 'marcador', 'marcadores'));
  if (c.notes) parts.push(plural(c.notes, 'nota o subrayado', 'notas y subrayados'));
  if (c.diary) parts.push(plural(c.diary, 'entrada del diario', 'entradas del diario'));
  if (c.routines) parts.push(plural(c.routines, 'rutina', 'rutinas'));
  if (c.novenas) parts.push(plural(c.novenas, 'novena', 'novenas'));
  if (c.saints) parts.push(plural(c.saints, 'santo que te acompaña', 'santos que te acompañan'));
  if (c.memorials) parts.push(plural(c.memorials, 'persona en «En memoria»', 'personas en «En memoria»'));
  if (c.rosaries) parts.push(plural(c.rosaries, 'rosario', 'rosarios'));
  if (c.books) parts.push(plural(c.books, 'libro', 'libros'));
  if (!parts.length && c.history) parts.push('tu historial de lectura y oración');
  return parts.join(', ');
}

export function SyncFirstTimeSheet() {
  const { phase, choice } = useSyncStatus();
  const [busy, setBusy] = useState<'merge' | 'remote' | null>(null);
  const open = phase === 'choice' && !!choice;
  async function pick(c: 'merge' | 'remote') {
    setBusy(c);
    try {
      await resolveFirstTime(c);
    } catch (e) {
      toastError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }
  return (
    // No se cierra sin elegir: sin decisión no se sincroniza nada.
    <Modal open={open} onClose={() => undefined} title="Datos de este dispositivo">
      {choice && (
        <div data-testid="sync-choice">
          <p className="mb-4 text-[15px] leading-relaxed">
            Este dispositivo ya tiene {summarizeCounts(choice) || 'datos'}. ¿Quieres unir todo eso a tu cuenta o empezar con lo que ya hay en ella?
          </p>
          <div className="rounded-md border border-line bg-sunken/50 p-3">
            <div className="mb-3 flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent" aria-hidden>{CHOICE_ICON.merge}</span>
              <p className="pt-1.5 text-[13px] leading-snug text-muted">Se suben a tu cuenta y se combinan con lo que ya tengas allí.</p>
            </div>
            <button type="button" className="btn btn-primary w-full" disabled={!!busy} aria-busy={busy === 'merge' || undefined} onClick={() => void pick('merge')}>
              {busy === 'merge' ? 'Uniendo…' : 'Unir a mi cuenta'}
            </button>
          </div>
          <div className="mt-3 rounded-md border border-line p-3">
            <div className="mb-3 flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sunken text-muted" aria-hidden>{CHOICE_ICON.remote}</span>
              <p className="pt-1.5 text-[13px] leading-snug text-muted">Se borran los datos personales de este dispositivo y se descargan los de tu cuenta.</p>
            </div>
            <button type="button" className="btn w-full" disabled={!!busy} aria-busy={busy === 'remote' || undefined} onClick={() => void pick('remote')}>
              {busy === 'remote' ? 'Cargando tu cuenta…' : 'Usar solo lo de mi cuenta'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
