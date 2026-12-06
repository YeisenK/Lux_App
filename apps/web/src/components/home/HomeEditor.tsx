'use client';
/**
 * Editor de la pantalla de Inicio: quitar, añadir y reordenar tarjetas (arrastrando el asa o con
 * las flechas del teclado). Pantalla completa; el botón atrás de Android la cierra sin guardar.
 */
import { useEffect, useRef, useState } from 'react';
import { registerModal } from '@/lib/native/modalStack';
import { DEFAULT_HOME_LAYOUT, cardDef, hiddenCards, moveCard } from '@/lib/home/cards';

export function HomeEditor({ layout, onSave, onClose }: { layout: string[]; onSave: (next: string[]) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(layout);
  const [dragging, setDragging] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => registerModal(() => closeRef.current()), []);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const remove = (id: string) => setDraft((d) => d.filter((x) => x !== id));
  const add = (id: string) => setDraft((d) => [...d, id]);

  /** Arrastre con el asa: al pasar por la mitad de otra fila, se intercambia la posición. */
  const startDrag = (id: string, e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    setDragging(id);
    const onMove = (ev: PointerEvent) => {
      const rows = Array.from(listRef.current?.querySelectorAll<HTMLElement>('[data-card]') ?? []);
      setDraft((d) => {
        const from = d.indexOf(id);
        let to = from;
        rows.forEach((row, i) => {
          const r = row.getBoundingClientRect();
          const mid = r.top + r.height / 2;
          if (i < from && ev.clientY < mid) to = Math.min(to, i);
          if (i > from && ev.clientY > mid) to = Math.max(to, i);
        });
        return moveCard(d, from, to);
      });
      // Desplaza la lista si se arrastra cerca de los bordes.
      const box = listRef.current?.parentElement;
      if (box) {
        const r = box.getBoundingClientRect();
        if (ev.clientY < r.top + 48) box.scrollBy(0, -8);
        else if (ev.clientY > r.bottom - 48) box.scrollBy(0, 8);
      }
    };
    const onUp = () => {
      setDragging(null);
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      handle.removeEventListener('pointercancel', onUp);
    };
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);
  };

  const onKey = (id: string, e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    setDraft((d) => {
      const i = d.indexOf(id);
      return moveCard(d, i, e.key === 'ArrowUp' ? i - 1 : i + 1);
    });
  };

  const hidden = hiddenCards(draft);
  const changed = draft.join() !== layout.join();

  return (
    <div role="dialog" aria-modal="true" aria-label="Editar Inicio" className="fixed inset-0 z-50 flex flex-col bg-bg" data-testid="home-editor">
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 pb-2 pt-[max(0.75rem,var(--sat))]">
        <button type="button" onClick={onClose} className="min-h-[44px] px-2 text-[15px] text-muted">Cancelar</button>
        <h2 className="text-[17px] font-semibold">Editar Inicio</h2>
        <button type="button" onClick={() => onSave(draft)} disabled={!changed} className="min-h-[44px] px-2 text-[15px] font-semibold text-accent disabled:opacity-40">Guardar</button>
      </header>

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(2rem+var(--sab))]">
        <div className="mx-auto max-w-xl">
          <p className="mb-2 mt-5 text-[13px] text-muted">Arrastra <GripIcon className="inline align-[-3px]" /> para cambiar el orden. Toca <MinusIcon className="inline align-[-3px]" /> para quitar una tarjeta.</p>
          <p className="eyebrow mb-2 mt-4">En Inicio ({draft.length})</p>
          {draft.length === 0 && <p className="card text-[14px] text-muted">No hay tarjetas. Añade al menos una de abajo, o deja Inicio vacío si solo usas el menú.</p>}
          <ul ref={listRef} className="overflow-hidden rounded-lg border border-line bg-surface empty:hidden">
            {draft.map((id) => {
              const def = cardDef(id);
              if (!def) return null;
              return (
                <li key={id} data-card={id} className={`flex items-center gap-3 border-b border-line px-3 py-2 last:border-b-0 ${dragging === id ? 'relative z-10 bg-sunken shadow-lg' : ''}`}>
                  <button type="button" onClick={() => remove(id)} aria-label={`Quitar ${def.title}`} className="flex h-11 w-9 shrink-0 items-center justify-center text-danger">
                    <MinusIcon />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-medium">{def.title}</p>
                    <p className="truncate text-[12px] text-muted">{def.description}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Mover ${def.title} (flechas arriba y abajo)`}
                    onPointerDown={(e) => startDrag(id, e)}
                    onKeyDown={(e) => onKey(id, e)}
                    className="flex h-11 w-11 shrink-0 cursor-grab touch-none items-center justify-center text-muted active:cursor-grabbing"
                  >
                    <GripIcon />
                  </button>
                </li>
              );
            })}
          </ul>

          {hidden.length > 0 && (
            <>
              <p className="eyebrow mb-2 mt-8">Añadir tarjetas</p>
              <ul className="overflow-hidden rounded-lg border border-line bg-surface">
                {hidden.map((def) => (
                  <li key={def.id} className="border-b border-line last:border-b-0">
                    <button type="button" onClick={() => add(def.id)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-sunken" aria-label={`Añadir ${def.title}`}>
                      <span className="flex h-11 w-9 shrink-0 items-center justify-center text-accent"><PlusIcon /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-medium">{def.title}</span>
                        <span className="block truncate text-[12px] text-muted">{def.description}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" className="btn" onClick={() => setDraft(DEFAULT_HOME_LAYOUT)}>Restablecer</button>
            <button type="button" className="btn" onClick={() => setDraft([])}>Quitar todas</button>
          </div>
        </div>
      </div>
    </div>
  );
}

const svg = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, 'aria-hidden': true };
function MinusIcon({ className }: { className?: string }) {
  return <svg {...svg} className={className}><circle cx="12" cy="12" r="9" /><path d="M8 12h8" /></svg>;
}
function PlusIcon() {
  return <svg {...svg}><circle cx="12" cy="12" r="9" /><path d="M8 12h8M12 8v8" /></svg>;
}
function GripIcon({ className }: { className?: string }) {
  return <svg {...svg} width={20} height={20} className={className}><path d="M5 9h14M5 15h14" /></svg>;
}
