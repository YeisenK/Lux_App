'use client';

/** Barra inferior del modo selección de versículos. */
export function SelectionBar({ count, reference, busy, onCite, onCopy, onBookmark, onCancel, status }: { count: number; reference: string; busy?: boolean; onCite: () => void; onCopy: () => void; onBookmark: () => void; onCancel: () => void; status?: string | null }) {
  return (
    <div role="toolbar" aria-label="Versículos seleccionados" className="pb-safe fixed inset-x-0 bottom-0 z-[45] border-t border-line bg-surface px-3 pt-2 shadow-lift">
      <p className="mb-2 truncate text-center text-sm text-muted" role="status" aria-live="polite">
        {status ?? `${count} ${count === 1 ? 'versículo' : 'versículos'} · ${reference}`}
      </p>
      <div className="mx-auto flex max-w-xl gap-2 pb-2">
        <button type="button" className="btn btn-primary flex-1" disabled={busy} onClick={onCite}>Citar</button>
        <button type="button" className="btn !px-3" disabled={busy} onClick={onCopy}>Copiar</button>
        <button type="button" className="btn !px-3" disabled={busy} onClick={onBookmark}>Marcador</button>
        <button type="button" className="btn !px-3" onClick={onCancel}>Cancelar</button>
      </div>
    </div>
  );
}
