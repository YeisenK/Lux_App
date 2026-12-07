'use client';
/** Hoja de «primera vez»: este dispositivo ya tiene datos personales y se acaba de entrar en una cuenta. */
import { useState } from 'react';
import { Modal } from '@/components/Modal';
import { toastError } from '@/lib/toast';
import { errorMessage } from '@/lib/account/api';
import type { LocalCounts } from '@/lib/sync/local';
import { resolveFirstTime } from '@/lib/sync/controller';
import { useSyncStatus } from '@/lib/sync/status';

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
          <button type="button" className="btn btn-primary w-full" disabled={!!busy} onClick={() => void pick('merge')}>
            {busy === 'merge' ? 'Uniendo…' : 'Unir a mi cuenta'}
          </button>
          <p className="mb-4 mt-1.5 px-1 text-[13px] text-muted">Se suben a tu cuenta y se combinan con lo que ya tengas allí.</p>
          <button type="button" className="btn w-full" disabled={!!busy} onClick={() => void pick('remote')}>
            {busy === 'remote' ? 'Cargando tu cuenta…' : 'Usar solo lo de mi cuenta'}
          </button>
          <p className="mt-1.5 px-1 text-[13px] text-muted">Se borran los datos personales de este dispositivo y se descargan los de tu cuenta.</p>
        </div>
      )}
    </Modal>
  );
}
