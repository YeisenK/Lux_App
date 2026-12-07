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
import { stripBase } from '../base';
import { hasShared } from './shared';
import { navKind, restoresScroll } from './routes';
import { loadScroll, restoreScroll, saveScroll, scrollKey } from './scroll';
import { dur, EASE_OUT, reducedMotion } from './tokens';

interface Snap { wrap: HTMLElement; path: string; at: number; timer: ReturnType<typeof setTimeout> }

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

function dropSnap() {
  if (!st.snap) return;
  clearTimeout(st.snap.timer);
  st.snap.wrap.remove();
  st.snap = null;
}

/**
 * Congela la pantalla actual: clon del DOM de `<main>` en una capa fija opaca, colocada justo encima (idéntica a
 * lo que hay debajo). Se añade ya, al pulsar, para que las imágenes se decodifiquen antes del cambio de ruta
 * (si no, parpadean en blanco). Si no hay navegación en ~1,5 s o el usuario hace scroll, se retira.
 */
function snapshot() {
  const el = st.mainRef?.current;
  if (!el || st.rendered == null || reducedMotion()) return;
  dropSnap();
  const r = el.getBoundingClientRect();
  const node = el.cloneNode(true) as HTMLElement;
  node.removeAttribute('data-first-visit');
  node.style.transform = '';
  node.style.opacity = '';
  node.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  node.querySelectorAll('[data-testid]').forEach((n) => n.removeAttribute('data-testid'));
  // Las imágenes de arte clonadas volverían al estado «cargando» (opacidad 0 y desenfoque): se fuerzan visibles.
  node.querySelectorAll<HTMLImageElement>('img').forEach((i) => {
    i.removeAttribute('data-art-img');
    i.loading = 'eager';
    i.decoding = 'sync';
    i.style.opacity = '1';
    i.style.filter = 'none';
    i.style.transition = 'none';
  });
  const wrap = document.createElement('div');
  wrap.setAttribute('aria-hidden', 'true');
  wrap.setAttribute('inert', '');
  Object.assign(wrap.style, { position: 'fixed', top: '0', left: `${r.left}px`, width: `${r.width}px`, height: '100dvh', overflow: 'hidden', zIndex: '30', pointerEvents: 'none', backgroundColor: getComputedStyle(document.body).backgroundColor });
  Object.assign(node.style, { position: 'absolute', top: `${-window.scrollY}px`, left: '0', width: '100%', margin: '0' });
  wrap.appendChild(node);
  // Oculta hasta que las imágenes estén decodificadas: si no, un cuadro en blanco las parpadea al aparecer.
  wrap.style.visibility = 'hidden';
  document.body.appendChild(wrap);
  void Promise.all(Array.from(node.querySelectorAll('img')).map((i) => i.decode().catch(() => undefined))).then(() => { wrap.style.visibility = ''; });
  st.snap = { wrap, path: st.rendered, at: performance.now(), timer: setTimeout(dropSnap, 1500) };
}

function install() {
  if (st.installed) return;
  st.installed = true;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.addEventListener('popstate', () => { flush(); st.popped = true; if (!st.swiped && !(st.snap && performance.now() - st.snap.at < 300)) snapshot(); });
  window.addEventListener('pagehide', flush);
  document.addEventListener('click', (e) => {
    const t = e.target as Element | null;
    const a = t?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (a) {
      if (a.target && a.target !== '_self') return;
      if (a.origin !== location.origin || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.hasAttribute('download')) return;
      if (norm(stripBase(a.pathname)) === norm(stripBase(location.pathname))) return;
      flush();
      snapshot();
    } else if (t?.closest?.('button[aria-label="Volver"]')) {
      flush();
      snapshot();
    }
  }, true);
  window.addEventListener('scroll', () => {
    if (st.snap && performance.now() - st.snap.at > 50) dropSnap();
    if (st.rendered == null || norm(stripBase(location.pathname)) !== st.rendered) return;
    st.pend = { key: scrollKey(stripBase(location.pathname), location.search), y: window.scrollY };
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

/**
 * La pantalla que sale se va rápido (y sin mostrarse legible mucho tiempo); la que entra espera a que esté casi
 * invisible, para no mezclar dos textos legibles. Con elemento compartido la cabecera nueva debe verse ya: la
 * saliente se retira casi de golpe y la entrante no espera.
 */
const OUT_MS = 90;
const IN_DELAY = 80;
const SHARED_OUT_MS = 70;

function playOld(snap: Snap, kind: 'forward' | 'back' | 'fade', shared: boolean) {
  clearTimeout(snap.timer);
  snap.wrap.style.visibility = '';
  const to = kind === 'forward' ? 'translateX(-20px)' : kind === 'back' ? 'translateX(20px)' : 'none';
  const a = snap.wrap.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: to }], { duration: shared ? SHARED_OUT_MS : OUT_MS, easing: shared ? 'cubic-bezier(0, 0, 0.2, 1)' : 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' });
  a.onfinish = a.oncancel = () => snap.wrap.remove();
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
    const snap = st.snap && st.snap.path === prev && !swiped ? st.snap : null;
    if (!snap) dropSnap();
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
        const shared = hasShared();
        if (kind !== 'fade' && shared) kind = 'fade';
        const x = kind === 'forward' ? 20 : -20;
        const delay = shared ? 0 : snap ? IN_DELAY : 0;
        const ms = shared ? dur('press', 140) : kind === 'fade' ? dur('fast', 180) : dur('base', 260);
        anim = el.animate(
          kind === 'fade' ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateX(${x}px)` }, { opacity: 1, transform: 'none' }],
          { duration: ms, easing: EASE_OUT, delay, fill: 'backwards' },
        );
        if (snap) playOld(snap, kind, shared);
        // Mientras la pantalla nueva aún no se ve, un segundo toque no debe «atravesar» y pulsar algo invisible.
        el.style.pointerEvents = 'none';
        const free = () => { el.style.pointerEvents = ''; };
        setTimeout(free, delay + Math.min(ms, 140));
        anim.addEventListener('cancel', free);
      }
    }
    focusHeading(el);
    return () => { anim?.cancel(); el.style.pointerEvents = ''; };
  }, [path, dest, mainRef]);
}
