/**
 * Transmitir un rezo guiado a la tele con Chromecast (Google Cast, emisor web).
 *
 * - Solo en Chrome de escritorio o Android (no en el APK: la WebView no tiene Cast) y solo si la compilación trae
 *   `NEXT_PUBLIC_CAST_APP_ID` (el id del receptor registrado en la consola de Google Cast, cuya URL es `/cast/`).
 * - La tele muestra el paso actual y, si hay voz elegida, reproduce el audio ella misma: descarga el paquete de voz
 *   del mismo sitio y avisa al teléfono al terminar cada clip (así el rezo avanza solo).
 * - Mensajes JSON por el espacio de nombres `CAST_NS`; el receptor está en `public/cast/index.html`.
 */
import { useSyncExternalStore } from 'react';

export const CAST_APP_ID = (process.env.NEXT_PUBLIC_CAST_APP_ID ?? '').trim();
export const CAST_NS = 'urn:x-cast:dev.yeisen.lux';
const SDK = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';

/** Lo que se ve (y suena) en la tele. */
export interface CastScreen {
  type: 'screen';
  title: string;
  eyebrow?: string;
  heading: string;
  /** Texto plano; los párrafos van separados por una línea en blanco */
  text: string;
  progress: { i: number; total: number };
  /** URL absoluta de la imagen de fondo */
  art?: string;
  /** Audio: URL absoluta del paquete de voz y clave del clip */
  voice?: { pack: string; key: string; autoplay: boolean; repeat?: number } | null;
}
export type CastCommand = CastScreen | { type: 'play' } | { type: 'pause' } | { type: 'end'; message: string };
export type CastEvent = { type: 'ended'; key: string } | { type: 'ready' } | { type: 'audio'; status: 'playing' | 'paused' | 'missing' };

type State = { available: boolean; connected: boolean; device: string | null };
let state: State = { available: false, connected: false, device: null };
const subs = new Set<() => void>();
const listeners = new Set<(e: CastEvent) => void>();
const set = (s: Partial<State>) => {
  state = { ...state, ...s };
  subs.forEach((f) => f());
};

// Tipos mínimos del SDK (se carga en tiempo de ejecución).
/* eslint-disable @typescript-eslint/no-explicit-any */
type W = Window & { __onGCastApiAvailable?: (ok: boolean) => void; cast?: any; chrome?: any; Capacitor?: { isNativePlatform?: () => boolean } };
let loading = false;

/** Carga el SDK de Cast si tiene sentido aquí. Idempotente. */
export function initCast(): void {
  if (loading || typeof window === 'undefined' || !CAST_APP_ID) return;
  const w = window as W;
  if (w.Capacitor?.isNativePlatform?.()) return;
  if (!/Chrome\//.test(navigator.userAgent) || /Edg\//.test(navigator.userAgent)) return;
  loading = true;
  w.__onGCastApiAvailable = (ok) => {
    if (!ok || !w.cast?.framework) return;
    const ctx = w.cast.framework.CastContext.getInstance();
    ctx.setOptions({ receiverApplicationId: CAST_APP_ID, autoJoinPolicy: w.chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED });
    const sync = () => {
      const st = ctx.getCastState();
      const session = ctx.getCurrentSession();
      set({ available: st !== 'NO_DEVICES_AVAILABLE', connected: st === 'CONNECTED' && !!session, device: session?.getCastDevice?.()?.friendlyName ?? null });
    };
    ctx.addEventListener(w.cast.framework.CastContextEventType.CAST_STATE_CHANGED, sync);
    ctx.addEventListener(w.cast.framework.CastContextEventType.SESSION_STATE_CHANGED, (e: any) => {
      if (e.sessionState === 'SESSION_STARTED' || e.sessionState === 'SESSION_RESUMED') {
        e.session.addMessageListener(CAST_NS, (_ns: string, raw: string) => {
          try {
            const msg = JSON.parse(raw) as CastEvent;
            listeners.forEach((f) => f(msg));
          } catch {
            /* mensaje ajeno */
          }
        });
      }
      sync();
    });
    sync();
  };
  const s = document.createElement('script');
  s.src = SDK;
  s.async = true;
  s.onerror = () => { loading = false; };
  document.head.appendChild(s);
}

/** Abre el selector de dispositivos de Chrome. Devuelve false si se canceló o falló. */
export async function startCasting(): Promise<boolean> {
  const w = window as W;
  try {
    await w.cast.framework.CastContext.getInstance().requestSession();
    return true;
  } catch {
    return false;
  }
}

export function stopCasting(): void {
  const w = window as W;
  try {
    w.cast?.framework?.CastContext.getInstance().endCurrentSession(true);
  } catch {
    /* sin sesión */
  }
}

export function sendToCast(cmd: CastCommand): void {
  const w = window as W;
  const session = w.cast?.framework?.CastContext.getInstance().getCurrentSession();
  if (!session) return;
  session.sendMessage(CAST_NS, cmd).catch?.(() => undefined);
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export function onCastEvent(f: (e: CastEvent) => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

export function useCast(): State {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
    () => state,
  );
}

/** Markdown seguro → texto plano para la tele. */
export function plainText(md: string): string {
  return md
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1$2')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/^>\s?/gm, '')
    .trim();
}

/** Para pruebas. */
export const _castState = () => state;
export const _setCastState = (s: Partial<State>) => set(s);
