'use client';
/**
 * Transición entre pantallas con dirección (docs/DISENO.md, «Transición entre pantallas»).
 * Anima solo `<main>` (Web Animations API, solo transform + opacity):
 *  - detalle (más profundo): la nueva entra desde la derecha (24 px + opacidad) y la anterior retrocede un poco;
 *  - volver (popstate o «Volver»): al revés;
 *  - cambio de pestaña, o tarjeta con elemento compartido: fundido cruzado corto.
 * La pantalla anterior se «congela» con un clon del DOM tomado justo antes de navegar (clic en enlace, «Volver», popstate).
 * Sin animación en la carga en frío ni con prefers-reduced-motion. El foco pasa al h1 de la pantalla nueva sin scroll.
 * También guarda y restaura el scroll de las listas (`scroll.ts`).
 */
import { useLayoutEffect, useRef, type RefObject } from 'react';
import { hasShared } from './shared';
import { navKind, restoresScroll } from './routes';
import { loadScroll, restoreScroll, saveScroll, scrollKey } from './scroll';
import { dur, EASE_OUT, reducedMotion } from './tokens';

interface Snap { node: HTMLElement; scrollY: number; left: number; width: number; path: string; at: number }

const st = {
  installed: false,
  rendered: null as string | null,
  renderedDest: null as string | null,
  popped: false,
  swiped: false,
  snap: null as Snap | null,
  mainRef: null as RefObject<HTMLElement | null> | null,
  pend: null as { key: string; y: number } | null,
  timer: 0 as unknown as ReturnType<typeof setTimeout>,
};

const norm = (p: string) => p.replace(/\/$/, '') || '/';

/** El gesto de borde ya movió la pantalla: la ruta nueva solo hace un fundido corto. */
export function markSwipeBack() { st.swiped = true; }

function flush() {
  clearTimeout(st.timer);
  if (st.pend) { saveScroll(st.pend.key, st.pend.y); st.pend = null; }
}

function snapshot() {
  const el = st.mainRef?.current;
  if (!el || st.rendered == null || reducedMotion()) return;
  const r = el.getBoundingClientRect();
  const node = el.cloneNode(true) as HTMLElement;
  node.removeAttribute('data-first-visit');
  node.style.transform = '';
  node.style.opacity = '';
  node.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  node.querySelectorAll('[data-testid]').forEach((n) => n.removeAttribute('data-testid'));
  st.snap = { node, scrollY: window.scrollY, left: r.left, width: r.width, path: st.rendered, at: performance.now() };
}

function install() {
  if (st.installed) return;
  st.installed = true;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.addEventListener('popstate', () => { flush(); st.popped = true; snapshot(); });
  window.addEventListener('pagehide', flush);
  document.addEventListener('click', (e) => {
    const t = e.target as Element | null;
    const a = t?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (a) {
      if (a.target && a.target !== '_self') return;
      if (a.origin !== location.origin || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.hasAttribute('download')) return;
      if (norm(a.pathname) === norm(location.pathname)) return;
      flush();
      snapshot();
    } else if (t?.closest?.('button[aria-label="Volver"]')) {
      flush();
      snapshot();
    }
  }, true);
  window.addEventListener('scroll', () => {
    if (st.rendered == null || norm(location.pathname) !== st.rendered) return;
    st.pend = { key: scrollKey(location.pathname, location.search), y: window.scrollY };
    clearTimeout(st.timer);
    st.timer = setTimeout(flush, 150);
  }, { passive: true });
}

function focusHeading(main: HTMLElement) {
  const ae = document.activeElement as HTMLElement | null;
  if (ae && ae !== document.body && main.contains(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
  const go = () => {
    const h = main.querySelector<HTMLElement>('h1');
    if (!h) return false;
    if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
    h.style.outline = 'none';
    h.focus({ preventScroll: true });
    return true;
  };
  if (go()) return;
  // El título puede llegar tras cargar datos: se espera un momento.
  const mo = new MutationObserver(() => { if (go()) mo.disconnect(); });
  mo.observe(main, { childList: true, subtree: true });
  setTimeout(() => mo.disconnect(), 800);
}

function playOld(snap: Snap, kind: 'forward' | 'back' | 'fade') {
  const wrap = document.createElement('div');
  wrap.setAttribute('aria-hidden', 'true');
  wrap.setAttribute('inert', '');
  Object.assign(wrap.style, { position: 'fixed', top: '0', left: `${snap.left}px`, width: `${snap.width}px`, height: '100dvh', overflow: 'hidden', zIndex: '30', pointerEvents: 'none' });
  Object.assign(snap.node.style, { position: 'absolute', top: `${-snap.scrollY}px`, left: '0', width: '100%', margin: '0' });
  wrap.appendChild(snap.node);
  document.body.appendChild(wrap);
  const to = kind === 'forward' ? 'translateX(-16px)' : kind === 'back' ? 'translateX(24px)' : 'none';
  const a = wrap.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: to }], { duration: kind === 'fade' ? dur('fast', 180) : dur('base', 260), easing: EASE_OUT, fill: 'forwards' });
  a.onfinish = a.oncancel = () => wrap.remove();
}

export function useRouteTransition(mainRef: RefObject<HTMLElement | null>, path: string, dest: string | null) {
  const cancel = useRef<(() => void) | undefined>(undefined);
  useLayoutEffect(() => {
    st.mainRef = mainRef;
    install();
    const prev = st.rendered;
    const prevDest = st.renderedDest;
    st.rendered = norm(path);
    st.renderedDest = dest;
    const popped = st.popped;
    const swiped = st.swiped;
    st.popped = false;
    st.swiped = false;
    const snap = st.snap && st.snap.path === prev && performance.now() - st.snap.at < 1500 ? st.snap : null;
    st.snap = null;
    const el = mainRef.current;
    if (prev == null || !el || prev === norm(path)) return; // carga en frío: sin animación

    cancel.current?.();
    cancel.current = undefined;
    if (popped && restoresScroll(path)) cancel.current = restoreScroll(loadScroll(scrollKey(path, location.search)));

    const animate = !reducedMotion() && typeof el.animate === 'function';
    let anim: Animation | undefined;
    if (animate) {
      let kind = navKind(prev, path, { popped, tabChange: dest !== prevDest });
      if (swiped) {
        anim = el.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: dur('fast', 180), easing: EASE_OUT });
      } else {
        if (kind !== 'fade' && hasShared()) kind = 'fade';
        const x = kind === 'forward' ? 24 : -24;
        anim = el.animate(
          kind === 'fade' ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateX(${x}px)` }, { opacity: 1, transform: 'none' }],
          { duration: kind === 'fade' ? dur('fast', 180) : dur('slow', 380), easing: EASE_OUT },
        );
        if (snap) playOld(snap, kind);
      }
    }
    focusHeading(el);
    return () => { anim?.cancel(); };
  }, [path, dest, mainRef]);
}
