'use client';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CloseIcon } from './Icons';
import { registerModal } from '@/lib/native/modalStack';
import { dur, EASE_OUT, EASE_SPRING, reducedMotion } from '@/lib/motion/tokens';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** 'sheet' = hoja inferior en móvil, diálogo centrado en escritorio */
  variant?: 'sheet' | 'dialog';
  wide?: boolean;
}

/** Distancia (px) a partir de la cual, o velocidad (px/ms), una hoja arrastrada se cierra. */
const CLOSE_FRACTION = 0.3;
const CLOSE_VELOCITY = 0.55;

/**
 * Diálogo accesible: Escape, clic fuera, foco inicial y retorno de foco.
 * Al cerrar sigue montado hasta acabar la animación de salida (la hoja baja y el fondo se funde). En móvil la hoja se
 * cierra arrastrándola hacia abajo (desde el asa, o desde el contenido si está arriba del todo); ver docs/DISENO.md.
 * Se pinta en <body>: dentro de una tarjeta animada (Inicio) `fixed` sería relativo a ella y otras tarjetas lo taparían.
 */
export function Modal({ open, onClose, title, children, variant = 'sheet', wide }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  // onClose suele ser una función nueva en cada render: se guarda en una ref para que el efecto
  // (enfoque inicial, trampa de foco) no se repita al escribir y no robe el foco del campo activo.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const openRef = useRef(open);
  openRef.current = open;
  // Mientras se cierra se conserva lo último que se vio abierto (los padres suelen vaciar el contenido al cerrar).
  const last = useRef({ title, children });
  if (open) last.current = { title, children };
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  const closing = mounted && !open;

  useEffect(() => {
    if (!open) return;
    // Si se reabre durante la salida o un cierre por arrastre no prosperó, se limpian los estilos en línea.
    if (ref.current) ref.current.style.transform = '';
    if (backRef.current) backRef.current.style.opacity = '';
    const onClose = () => closeRef.current();
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const focusable = () => Array.from(el?.querySelectorAll<HTMLElement>('input,button,select,textarea,a[href],[tabindex]:not([tabindex="-1"])') ?? []).filter((n) => !n.hasAttribute('disabled'));
    (el?.querySelector<HTMLElement>('[data-autofocus]') ?? focusable()[1] ?? focusable()[0])?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose();
      if (e.key !== 'Tab') return;
      const f = focusable();
      if (!f.length) return;
      const first = f[0]!, last = f[f.length - 1]!;
      if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last.focus());
      else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first.focus());
    };
    const unregister = registerModal(onClose);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      unregister();
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [open]);

  // Salida animada: la hoja baja (o el diálogo se encoge) y el fondo se funde; después se desmonta.
  useLayoutEffect(() => {
    if (!closing) return;
    const panel = ref.current;
    const back = backRef.current;
    if (!panel || reducedMotion() || typeof panel.animate !== 'function') { setMounted(false); return; }
    const mobileSheet = variant === 'sheet' && !window.matchMedia?.('(min-width: 768px)').matches;
    const ms = mobileSheet ? dur('base', 260) : dur('fast', 180);
    const a = panel.animate(
      mobileSheet ? [{ transform: 'translateY(100%)' }] : [{ opacity: 0, transform: 'scale(.96)' }],
      { duration: ms, easing: mobileSheet ? 'cubic-bezier(0.4, 0, 1, 1)' : EASE_OUT, fill: 'forwards' },
    );
    const b = back?.animate([{ opacity: 0 }], { duration: ms, easing: 'linear', fill: 'forwards' });
    a.onfinish = () => setMounted(false);
    a.oncancel = () => setMounted(false);
    return () => { a.cancel(); b?.cancel(); };
  }, [closing, variant]);

  // Arrastre hacia abajo para cerrar (solo hoja en móvil). Táctil con eventos touch (hay que poder bloquear el scroll
  // nativo) y ratón con pointer events; el estado y la lógica son los mismos.
  useEffect(() => {
    const panel = ref.current;
    if (!mounted || open === false || variant !== 'sheet' || !panel) return;
    const back = backRef.current;
    const body = bodyRef.current;
    let startY = 0, startX = 0, y = 0, h = 1, active = false, dragging = false, fromHandle = false, lastT = 0, lastY = 0, v = 0;

    const begin = (x: number, yy: number, target: Element | null) => {
      if (window.matchMedia?.('(min-width: 768px)').matches) return false;
      fromHandle = !!target?.closest('[data-sheet-handle]');
      const inBody = !!body && !!target && body.contains(target);
      if (!fromHandle && !(inBody ? body!.scrollTop <= 0 : !!target?.closest('[data-sheet-head]'))) return false;
      active = true; dragging = false; startX = x; startY = yy; y = 0; h = panel.offsetHeight || 1; lastT = performance.now(); lastY = yy; v = 0;
      return true;
    };
    const move = (x: number, yy: number, cancelScroll: () => void) => {
      if (!active) return;
      const dy = yy - startY;
      if (!dragging) {
        if (Math.abs(x - startX) > Math.abs(dy) && Math.abs(x - startX) > 6) { active = false; return; }
        if (dy < -4) { active = false; return; }
        if (dy < 6) return;
        dragging = true;
        panel.style.transition = 'none';
      }
      cancelScroll();
      // Resistencia: la hoja sigue al dedo con un 85 % que se va frenando.
      y = Math.max(0, dy) * 0.85;
      panel.style.transform = `translateY(${y}px)`;
      if (back) back.style.opacity = String(Math.max(0, 1 - y / h));
      const now = performance.now();
      if (now - lastT > 0) v = (yy - lastY) / (now - lastT);
      lastT = now; lastY = yy;
    };
    const end = () => {
      if (!active) return;
      active = false;
      if (!dragging) return;
      dragging = false;
      const from = y;
      if (y > h * CLOSE_FRACTION || v > CLOSE_VELOCITY) {
        closeRef.current();
        // Si quien la usa no la cierra, vuelve a su sitio.
        setTimeout(() => { if (openRef.current) { panel.style.transform = ''; if (back) back.style.opacity = ''; } }, 120);
        return;
      }
      // Vuelve con un resorte.
      if (reducedMotion()) { panel.style.transform = ''; if (back) back.style.opacity = ''; return; }
      const a = panel.animate([{ transform: `translateY(${from}px)` }, { transform: 'translateY(0)' }], { duration: dur('slow', 380), easing: EASE_SPRING });
      const b = back?.animate([{ opacity: Math.max(0, 1 - from / h) }, { opacity: 1 }], { duration: dur('slow', 380), easing: EASE_OUT });
      panel.style.transform = ''; if (back) back.style.opacity = '';
      a.onfinish = () => a.cancel();
      if (b) b.onfinish = () => b.cancel();
    };

    const ts = (e: TouchEvent) => { const t = e.touches[0]; if (t && e.touches.length === 1) begin(t.clientX, t.clientY, e.target as Element); };
    const tm = (e: TouchEvent) => { const t = e.touches[0]; if (t) move(t.clientX, t.clientY, () => { if (e.cancelable) e.preventDefault(); }); };
    const pd = (e: PointerEvent) => { if (e.pointerType === 'mouse' && e.button === 0) begin(e.clientX, e.clientY, e.target as Element); };
    const pm = (e: PointerEvent) => { if (e.pointerType === 'mouse') move(e.clientX, e.clientY, () => panel.setPointerCapture?.(e.pointerId)); };
    const pu = (e: PointerEvent) => { if (e.pointerType === 'mouse') end(); };
    panel.addEventListener('touchstart', ts, { passive: true });
    panel.addEventListener('touchmove', tm, { passive: false });
    panel.addEventListener('touchend', end);
    panel.addEventListener('touchcancel', end);
    panel.addEventListener('pointerdown', pd);
    panel.addEventListener('pointermove', pm);
    panel.addEventListener('pointerup', pu);
    panel.addEventListener('pointercancel', pu);
    return () => {
      panel.removeEventListener('touchstart', ts);
      panel.removeEventListener('touchmove', tm);
      panel.removeEventListener('touchend', end);
      panel.removeEventListener('touchcancel', end);
      panel.removeEventListener('pointerdown', pd);
      panel.removeEventListener('pointermove', pm);
      panel.removeEventListener('pointerup', pu);
      panel.removeEventListener('pointercancel', pu);
    };
  }, [mounted, open, variant]);

  if (!mounted || typeof document === 'undefined') return null;
  const shown = open ? { title, children } : last.current;
  const pos = variant === 'sheet' ? 'items-end md:items-center' : 'items-center';
  const anim = variant === 'sheet' ? 'sheet-spring animate-slide-up md:animate-pop-in' : 'animate-pop-in';
  const round = variant === 'sheet' ? 'rounded-t-2xl md:rounded-lg' : 'rounded-lg';
  return createPortal(
    // Los eventos de React suben por el árbol de componentes: que mantener pulsado aquí no active la edición de Inicio.
    <div className={`fixed inset-0 z-50 flex justify-center ${pos}`} onPointerDown={(e) => e.stopPropagation()}>
      <div ref={backRef} className="absolute inset-0 animate-fade-in bg-black/50" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={shown.title}
        aria-hidden={closing ? true : undefined}
        className={`pb-safe relative flex max-h-[85dvh] w-full flex-col border border-line bg-surface shadow-lift ${wide ? 'md:max-w-2xl' : 'md:max-w-md'} ${round} ${anim} ${closing ? 'pointer-events-none' : ''}`}
      >
        {variant === 'sheet' && (
          <div data-sheet-handle aria-hidden="true" className="flex shrink-0 touch-none justify-center pb-0.5 pt-2.5 md:hidden">
            <span className="h-1 w-10 rounded-full bg-muted/50" />
          </div>
        )}
        <div data-sheet-head className="flex items-center justify-between border-b border-line px-5 py-2">
          <h2 className="h-section">{shown.title}</h2>
          <button type="button" onClick={onClose} className="btn !min-w-[44px] !border-transparent !bg-transparent !px-2" aria-label="Cerrar">
            <CloseIcon />
          </button>
        </div>
        <div ref={bodyRef} className="overflow-y-auto overscroll-contain p-5">{shown.children}</div>
      </div>
    </div>,
    document.body,
  );
}
