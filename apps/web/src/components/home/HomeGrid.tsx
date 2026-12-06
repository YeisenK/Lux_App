'use client';
/**
 * Cuadrícula del Inicio con edición «al estilo Samsung Health»: se entra manteniendo pulsada una
 * tarjeta; en edición cada tarjeta se arrastra para moverla, cambia de tamaño (pequeña = media
 * anchura, grande = ancho completo) o se quita. Los cambios se guardan al instante (`onChange`).
 *
 * Detalles de implementación:
 * - Un único manejador de punteros por tarjeta, con escuchas en `window` (no dependen de que el
 *   nodo siga montado). Pulsación larga: 450 ms en reposo y 160 ms en edición (táctil); se cancela si
 *   el dedo se mueve > 10 px antes (es un desplazamiento).
 * - Mientras se arrastra, el orden DOM se congela y el orden visual se controla con `order` de CSS:
 *   los nodos no se mueven y el puntero no se pierde. Al soltar se confirma el orden.
 * - Las demás tarjetas se desplazan con una animación FLIP (rects antes/después de cada cambio).
 * - La tarjeta arrastrada es el contenido interior (`[data-lift]`); su hueco queda marcado con un
 *   contorno discontinuo donde caerá al soltar.
 * - Respuesta háptica del sistema (`lib/native/haptics`): pulsación larga, inicio de arrastre, cada
 *   cambio de posición, soltar, quitar, cambiar tamaño, añadir y «Listo».
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Modal } from '../Modal';
import { registerModal } from '@/lib/native/modalStack';
import { lsGet, lsSet } from '@/lib/storage';
import { haptic } from '@/lib/native/haptics';
import { DEFAULT_HOME_LAYOUT, cardDef, cardSizes, hiddenCards, moveCard, toggleSize, type HomeCardSize, type HomeSlot } from '@/lib/home/cards';

export const HINT_KEY = 'bc.home.hint.v1';
const HOLD_MS = 450;
const HOLD_EDIT_MS = 160;
const MOVE_TOL = 10;

interface Drag {
  id: string;
  pid: number;
  x0: number;
  y0: number;
  x: number;
  y: number;
  armed: boolean;
  timer: ReturnType<typeof setTimeout> | null;
  gx: number;
  gy: number;
  tx: number;
  ty: number;
  lastSwap: number;
  ended: boolean;
}

export function HomeGrid({ layout, editing, onEnterEdit, onExitEdit, onChange, renderCard }: {
  layout: HomeSlot[];
  editing: boolean;
  onEnterEdit: () => void;
  onExitEdit: () => void;
  /** Guarda la nueva disposición (se llama en cada cambio). */
  onChange: (next: HomeSlot[]) => void;
  renderCard: (id: string, size: HomeCardSize) => ReactNode;
}) {
  const [order, setOrder] = useState<string[] | null>(null); // orden visual durante un arrastre
  const [frozen, setFrozen] = useState<string[] | null>(null); // orden DOM durante un arrastre
  const [dragId, setDragId] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const els = useRef(new Map<string, HTMLElement>());
  const drag = useRef<Drag | null>(null);
  const orderRef = useRef<string[]>([]);
  const suppressClick = useRef(false);
  const snap = useRef<Map<string, { x: number; y: number }> | null>(null);
  const focusId = useRef<string | null>(null);
  const live = useRef({ layout, editing, onEnterEdit, onChange });
  live.current = { layout, editing, onEnterEdit, onChange };

  const visual = order ?? layout.map((s) => s.id);
  const domIds = frozen ?? layout.map((s) => s.id);

  // Botón atrás de Android: sale del modo edición.
  const exitRef = useRef(onExitEdit);
  exitRef.current = onExitEdit;
  useEffect(() => {
    if (!editing) return;
    return registerModal(() => exitRef.current());
  }, [editing]);

  /** Guarda las posiciones actuales (en la página) para animar el cambio siguiente. */
  const snapshot = useCallback(() => {
    const m = new Map<string, { x: number; y: number }>();
    els.current.forEach((el, id) => {
      const r = el.getBoundingClientRect();
      m.set(id, { x: r.left + scrollX, y: r.top + scrollY });
    });
    snap.current = m;
  }, []);

  // FLIP: las tarjetas que cambian de sitio se deslizan desde su posición anterior.
  useLayoutEffect(() => {
    const before = snap.current;
    snap.current = null;
    if (before) {
      els.current.forEach((el, id) => {
        if (id === drag.current?.id && !drag.current.ended) return;
        const b = before.get(id);
        if (!b) return;
        const r = el.getBoundingClientRect();
        const dx = b.x - (r.left + scrollX);
        const dy = b.y - (r.top + scrollY);
        if (!dx && !dy) return;
        el.style.transition = 'none';
        el.style.transform = `translate(${dx}px,${dy}px)`;
        void el.offsetWidth;
        el.style.transition = 'transform 200ms ease';
        el.style.transform = '';
        setTimeout(() => (el.style.transition = ''), 220);
      });
    }
    if (focusId.current) {
      els.current.get(focusId.current)?.focus();
      focusId.current = null;
    }
  });

  // --- Arrastre -------------------------------------------------------------------------------
  const stopListening = useRef<(() => void) | null>(null);
  const settle = useRef<{ timer: ReturnType<typeof setTimeout>; reset: () => void } | null>(null);

  /**
   * Posición de destino bajo el puntero, con histéresis: con una tarjeta anterior (arriba/izquierda)
   * solo se intercambia si el puntero pasa de su mitad superior (o izquierda, en la misma fila); con
   * una posterior, de su mitad inferior (o derecha). Así, al cruzar tarjetas grandes de distinta altura,
   * la tarjeta que acaba de desplazarse no vuelve a quedar bajo el puntero y no hay vaivén.
   */
  const dropIndex = useCallback((d: Drag, from: number): number => {
    const hit = document.elementsFromPoint(d.x, d.y).map((n) => n.closest<HTMLElement>('[data-home-card]')).find((n) => n && n.dataset.homeCard !== d.id);
    if (!hit) return -1;
    const to = orderRef.current.indexOf(hit.dataset.homeCard!);
    if (to < 0) return -1;
    const r = hit.getBoundingClientRect();
    const self = els.current.get(d.id)?.getBoundingClientRect();
    const sameRow = !!self && Math.abs(self.top - r.top) < 8 && r.width < innerWidth * 0.6;
    if (sameRow) return (to < from ? d.x < r.left + r.width / 2 : d.x > r.left + r.width / 2) ? to : -1;
    return (to < from ? d.y < r.top + r.height / 2 : d.y > r.top + r.height / 2) ? to : -1;
  }, []);

  const tick = useCallback(() => {
    const d = drag.current;
    if (!d || !d.armed || d.ended) return;
    const vh = innerHeight;
    const top = 100;
    const bottom = vh - 160; // la barra inferior ocupa ~70 px
    let dy = 0;
    if (d.y < top) dy = -Math.ceil(((top - d.y) / top) * 18);
    else if (d.y > bottom) dy = Math.ceil(((d.y - bottom) / (vh - bottom)) * 18);
    if (dy) scrollBy(0, dy);
    const el = els.current.get(d.id);
    const lift = el?.querySelector<HTMLElement>('[data-lift]');
    if (el && lift) {
      const r = el.getBoundingClientRect();
      d.tx = d.x - d.gx - r.left;
      d.ty = d.y - d.gy - r.top;
      lift.style.transition = 'none';
      lift.style.transform = `translate(${d.tx}px,${d.ty}px) scale(1.04)`;
    }
    // Tarjeta bajo el puntero (distinta de la que se arrastra) → intercambio de posición.
    const now = performance.now();
    if (now - d.lastSwap > 230) {
      const from = orderRef.current.indexOf(d.id);
      const to = dropIndex(d, from);
      if (to >= 0 && from >= 0 && to !== from) {
        snapshot();
        const next = moveCard(orderRef.current, from, to);
        orderRef.current = next;
        setOrder(next);
        d.lastSwap = now;
        haptic('tick');
      }
    }
    requestAnimationFrame(tick);
  }, [snapshot, dropIndex]);

  const arm = useCallback((d: Drag) => {
    // Si la tarjeta anterior aún se estaba asentando, se termina ya.
    if (settle.current) {
      clearTimeout(settle.current.timer);
      settle.current.reset();
      settle.current = null;
    }
    d.armed = true;
    const wasEditing = live.current.editing;
    haptic(wasEditing ? 'dragStart' : 'longPress');
    if (!wasEditing) {
      suppressClick.current = true;
      lsSet(HINT_KEY, true);
      live.current.onEnterEdit();
    }
    const el = els.current.get(d.id);
    if (el) {
      const r = el.getBoundingClientRect();
      d.gx = d.x - r.left;
      d.gy = d.y - r.top;
      try { el.setPointerCapture(d.pid); } catch { /* sin captura: bastan las escuchas en window */ }
    }
    const ids = live.current.layout.map((s) => s.id);
    orderRef.current = ids;
    setFrozen(ids);
    setOrder(ids);
    setDragId(d.id);
    requestAnimationFrame(tick);
  }, [tick]);

  const finish = useCallback((cancel: boolean) => {
    const d = drag.current;
    stopListening.current?.();
    if (!d) return;
    if (d.timer) clearTimeout(d.timer);
    if (!d.armed) {
      drag.current = null;
      return;
    }
    d.ended = true;
    if (suppressClick.current) setTimeout(() => (suppressClick.current = false), 400);
    const lay = live.current.layout;
    const byId = new Map(lay.map((s) => [s.id, s]));
    const next = orderRef.current.map((id) => byId.get(id)!).filter(Boolean);
    const moved = !cancel && next.map((s) => s.id).join() !== lay.map((s) => s.id).join();
    if (moved) live.current.onChange(next);
    if (moved || Math.hypot(d.tx, d.ty) > 8) haptic('drop');
    const lift = els.current.get(d.id)?.querySelector<HTMLElement>('[data-lift]');
    if (lift) {
      lift.style.transition = 'transform 180ms cubic-bezier(.2,.8,.2,1)';
      lift.style.transform = 'translate(0px,0px)';
    }
    // Se libera ya: un nuevo gesto puede empezar mientras la tarjeta termina de asentarse.
    drag.current = null;
    const reset = () => {
      if (lift) {
        lift.style.transition = '';
        lift.style.transform = '';
      }
    };
    settle.current = {
      reset,
      timer: setTimeout(() => {
        settle.current = null;
        reset();
        setDragId(null);
        setFrozen(null);
        setOrder(null);
      }, 200),
    };
  }, []);

  const onPointerDown = (e: React.PointerEvent, id: string) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-ctl]')) return;
    if (drag.current) return;
    suppressClick.current = false;
    const d: Drag = { id, pid: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, armed: false, timer: null, gx: 0, gy: 0, tx: 0, ty: 0, lastSwap: 0, ended: false };
    drag.current = d;
    const mouseEdit = e.pointerType === 'mouse' && live.current.editing;
    if (!mouseEdit) d.timer = setTimeout(() => arm(d), live.current.editing ? HOLD_EDIT_MS : HOLD_MS);
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      d.x = ev.clientX;
      d.y = ev.clientY;
      if (!d.armed) {
        const dist = Math.hypot(d.x - d.x0, d.y - d.y0);
        if (mouseEdit && dist > 4) return arm(d);
        if (dist > MOVE_TOL) {
          if (d.timer) clearTimeout(d.timer);
          stopListening.current?.();
          drag.current = null;
        }
      }
    };
    const up = (ev: PointerEvent) => ev.pointerId === e.pointerId && finish(ev.type === 'pointercancel');
    // Con el dedo arrastrando una tarjeta, la página no debe desplazarse.
    const block = (ev: TouchEvent) => {
      if (drag.current?.armed) ev.preventDefault();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('touchmove', block, { passive: false });
    stopListening.current = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('touchmove', block);
      stopListening.current = null;
    };
  };
  useEffect(() => () => {
    stopListening.current?.();
    if (drag.current?.timer) clearTimeout(drag.current.timer);
  }, []);

  // --- Acciones -------------------------------------------------------------------------------
  const remove = (id: string) => {
    haptic('remove');
    snapshot();
    onChange(layout.filter((s) => s.id !== id));
  };
  const resize = (id: string) => {
    haptic('tick');
    snapshot();
    onChange(toggleSize(layout, id));
  };
  const onKey = (e: React.KeyboardEvent, id: string) => {
    if (!editing || e.target !== e.currentTarget) return;
    const delta = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : 0;
    if (!delta) return;
    e.preventDefault();
    const i = layout.findIndex((s) => s.id === id);
    if (i + delta < 0 || i + delta >= layout.length) return;
    snapshot();
    focusId.current = id;
    onChange(moveCard(layout, i, i + delta));
  };

  const [hint, setHint] = useState(false);
  useEffect(() => setHint(!lsGet<boolean>(HINT_KEY, false)), []);

  useEffect(() => {
    if (editing) { setHint(false); lsSet(HINT_KEY, true); } // el aviso se oculta para siempre tras la primera edición
  }, [editing]);

  const hidden = hiddenCards(layout);
  const done = () => {
    haptic('confirm');
    onExitEdit();
  };

  return (
    <>
      {editing && (
        <p className="mx-auto mb-5 w-fit rounded-full bg-sunken px-4 py-1.5 text-center text-[12.5px] text-muted" data-testid="home-edit-help">
          Mantén y arrastra para mover · <span aria-hidden>⤢</span> tamaño · <span aria-hidden>−</span> quitar
        </p>
      )}

      {layout.length === 0 ? (
        <div className="card mb-8 text-center" data-testid="home-empty">
          <p className="text-[16px] font-medium">Tu Inicio está vacío</p>
          <p className="mt-1 text-[14px] text-muted">Elige qué tarjetas quieres ver aquí.</p>
          <button
            type="button"
            className="btn mt-3"
            onClick={() => {
              lsSet(HINT_KEY, true);
              onEnterEdit();
              setSheet(true);
            }}
          >
            Añadir tarjetas
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-3" data-testid="home-grid">
          {domIds.map((id) => {
            const slot = layout.find((s) => s.id === id);
            if (!slot) return null;
            const def = cardDef(id);
            const dragging = dragId === id;
            const small = slot.size === 'small';
            return (
              <div
                key={id}
                ref={(el) => {
                  if (el) els.current.set(id, el);
                  else els.current.delete(id);
                }}
                data-home-card={id}
                role={editing ? 'group' : undefined}
                aria-label={editing ? def?.title : undefined}
                tabIndex={editing ? 0 : undefined}
                onPointerDown={(e) => onPointerDown(e, id)}
                onKeyDown={(e) => onKey(e, id)}
                onContextMenu={(e) => e.preventDefault()}
                onDragStart={(e) => e.preventDefault()}
                onClickCapture={(e) => {
                  if ((e.target as HTMLElement).closest('[data-ctl]')) return;
                  if (suppressClick.current || editing) {
                    e.preventDefault();
                    e.stopPropagation();
                    suppressClick.current = false;
                  }
                }}
                style={{ order: visual.indexOf(id), WebkitTouchCallout: 'none', touchAction: dragging ? 'none' : undefined }}
                className={`min-w-0 select-none outline-none ${small ? 'col-span-1' : 'col-span-2'} ${small && !editing ? 'mb-5' : ''} ${editing ? 'mb-4' : ''} ${dragging ? 'relative z-30 rounded-xl border-2 border-dashed border-accent/40 bg-accent/5' : ''} ${editing && !dragging ? 'focus-visible:[&>div]:ring-4 focus-visible:[&>div]:ring-accent/60' : ''}`}
              >
                <div
                  data-lift
                  className={`relative rounded-xl will-change-transform ${editing ? 'home-edit-card border border-line bg-surface/60 transition-[transform,box-shadow] duration-200' : ''} ${dragging ? 'shadow-[0_18px_40px_-12px_rgba(0,0,0,.55)] ring-1 ring-accent/60' : ''}`}
                >
                  <div inert={editing || undefined} data-empty-label={def?.title} className={editing ? 'home-slot-body pointer-events-none overflow-hidden rounded-xl p-2 pb-0 [&>*]:!mb-2' : undefined}>
                    {renderCard(id, slot.size)}
                  </div>
                  {editing && (
                    <>
                      <button
                        type="button"
                        data-ctl
                        aria-label={`Quitar ${def?.title ?? id}`}
                        onClick={() => remove(id)}
                        className="absolute -left-3 -top-3 z-20 grid h-11 w-11 place-items-center"
                      >
                        <span className="grid h-7 w-7 place-items-center rounded-full bg-danger text-white shadow-md ring-2 ring-bg"><MinusIcon /></span>
                      </button>
                      {cardSizes(id).length > 1 && (
                        <button
                          type="button"
                          data-ctl
                          aria-label={`Cambiar tamaño de ${def?.title ?? id}`}
                          title={small ? 'Hacer grande' : 'Hacer pequeña'}
                          onClick={() => resize(id)}
                          className="absolute -right-3 -top-3 z-20 grid h-11 w-11 place-items-center"
                        >
                          <span className="grid h-7 w-7 place-items-center rounded-full bg-fg text-bg shadow-md ring-2 ring-bg"><ResizeIcon small={small} /></span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!editing && hint && layout.length > 0 && <p className="mb-4 px-1 text-center text-[12.5px] text-muted" data-testid="home-hint">Mantén pulsada una tarjeta para personalizar tu Inicio</p>}

      {editing && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-50 border-t border-line bg-bg/95 backdrop-blur-xl" data-testid="home-edit-bar">
          <div className="mx-auto flex max-w-2xl items-center gap-3 px-5 py-3">
            <button type="button" className="btn flex-1 gap-2" onClick={() => { haptic('tick'); setSheet(true); }}>
              <PlusIcon small />Añadir{hidden.length > 0 && <span className="rounded-full bg-sunken px-1.5 text-[12px] text-muted">{hidden.length}</span>}
            </button>
            <button type="button" className="btn btn-primary flex-1" onClick={done}>Listo</button>
          </div>
        </div>
      )}

      <Modal open={sheet} onClose={() => setSheet(false)} title="Añadir tarjetas">
        {hidden.length === 0 ? (
          <p className="text-[14px] text-muted">Ya están todas las tarjetas en tu Inicio.</p>
        ) : (
          <ul className="overflow-hidden rounded-lg border border-line">
            {hidden.map((def) => (
              <li key={def.id} className="border-b border-line last:border-b-0">
                <button
                  type="button"
                  aria-label={`Añadir ${def.title}`}
                  className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-sunken"
                  onClick={() => {
                    haptic('confirm');
                    snapshot();
                    onChange([...layout, { id: def.id, size: cardSizes(def.id)[0]! }]);
                  }}
                >
                  <span className="flex h-11 w-9 shrink-0 items-center justify-center text-accent"><PlusIcon /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-medium">{def.title}</span>
                    <span className="block truncate text-[12px] text-muted">{def.description}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="btn mt-4 w-full" onClick={() => onChange(DEFAULT_HOME_LAYOUT)}>Restablecer</button>
      </Modal>
    </>
  );
}

const svg = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
function MinusIcon() {
  return <svg {...svg} width={16} height={16} strokeWidth={3}><path d="M6 12h12" /></svg>;
}
function PlusIcon({ small }: { small?: boolean }) {
  return small ? <svg {...svg} width={18} height={18}><path d="M12 5v14M5 12h14" /></svg> : <svg {...svg} width={22} height={22}><circle cx="12" cy="12" r="9" /><path d="M8 12h8M12 8v8" /></svg>;
}
/** Flechas en diagonal: hacia fuera si la tarjeta es pequeña (agrandar), hacia dentro si es grande. */
function ResizeIcon({ small }: { small: boolean }) {
  return (
    <svg {...svg} width={14} height={14} strokeWidth={2.5}>
      {small ? <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" /> : <path d="M20 4l-6 6M14 4v6h6M4 20l6-6M10 20v-6H4" />}
    </svg>
  );
}
