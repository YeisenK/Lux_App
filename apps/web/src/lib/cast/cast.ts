/**
 * Transmitir un rezo guiado a la tele con Chromecast (Google Cast, emisor web).
 *
 * - En Chrome (escritorio o Android) con el emisor web, y en el APK con el plugin nativo `LuxCast`
 *   (SDK de Cast de Google Play Services; la WebView no tiene Cast). Solo si hay id de receptor: en la web,
 *   `NEXT_PUBLIC_CAST_APP_ID`; en el APK, el que compila Gradle (`cast_app_id`).
 * - La tele muestra el paso actual y, si hay voz elegida, reproduce el audio ella misma: descarga el paquete de voz
 *   del mismo sitio y avisa al teléfono al terminar cada clip (así el rezo avanza solo).
 * - Mensajes JSON por el espacio de nombres `CAST_NS`; el receptor está en `public/cast/index.html`.
 */
import { useSyncExternalStore } from 'react';
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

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

/** Web pública: la tele no puede abrir las rutas `https://localhost/…` del APK. */
export const PUBLIC_WEB = 'https://yeisen.dev/lux/';
const isNative = () => typeof window !== 'undefined' && !!(window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();

/** URL absoluta de un recurso de la app (imagen) que la tele pueda descargar. */
export function castAssetUrl(src: string): string {
  if (isNative()) return new URL(src.replace(/^\/+/, ''), PUBLIC_WEB).href;
  return new URL(src, location.href).href;
}

/** URL absoluta del paquete de voz para la tele. `base` = `contentBase()` de la web (vacío = `/content/`). */
export function castPackUrl(voice: string, base: string): string {
  if (isNative()) return `${PUBLIC_WEB}content/packs/${voice}.json.gz`;
  return `${new URL(base || '/content/', location.href).href}packs/${voice}.json.gz`;
}

interface NativeCast {
  init(): Promise<{ available: boolean; connected: boolean; device: string | null; supported: boolean }>;
  start(): Promise<void>;
  stop(): Promise<void>;
  send(p: { message: string }): Promise<void>;
  addListener(ev: 'state', f: (s: State) => void): Promise<PluginListenerHandle>;
  addListener(ev: 'message', f: (m: { message: string }) => void): Promise<PluginListenerHandle>;
}
let native: NativeCast | null = null;

async function initNative(): Promise<void> {
  try {
    const p = registerPlugin<NativeCast>('LuxCast');
    await p.addListener('state', (s) => set({ available: !!s.available, connected: !!s.connected, device: s.device ?? null }));
    await p.addListener('message', (m) => {
      try {
        const msg = JSON.parse(m.message) as CastEvent;
        listeners.forEach((f) => f(msg));
      } catch {
        /* mensaje ajeno */
      }
    });
    const s = await p.init();
    if (!s.supported) return;
    native = p;
    set({ available: s.available, connected: s.connected, device: s.device });
  } catch {
    /* APK antiguo sin el plugin, o sin Google Play Services */
    loading = false;
  }
}

// Tipos mínimos del SDK (se carga en tiempo de ejecución).
/* eslint-disable @typescript-eslint/no-explicit-any */
type W = Window & { __onGCastApiAvailable?: (ok: boolean) => void; cast?: any; chrome?: any; Capacitor?: { isNativePlatform?: () => boolean } };
let loading = false;

/** Carga el SDK de Cast si tiene sentido aquí. Idempotente. */
export function initCast(): void {
  if (loading || typeof window === 'undefined') return;
  const w = window as W;
  if (w.Capacitor?.isNativePlatform?.()) {
    loading = true;
    void initNative();
    return;
  }
  if (!CAST_APP_ID) return;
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
    if (native) {
      await native.start();
      return true;
    }
    await w.cast.framework.CastContext.getInstance().requestSession();
    return true;
  } catch {
    return false;
  }
}

export function stopCasting(): void {
  const w = window as W;
  try {
    if (native) {
      void native.stop().catch(() => undefined);
      return;
    }
    w.cast?.framework?.CastContext.getInstance().endCurrentSession(true);
  } catch {
    /* sin sesión */
  }
}

export function sendToCast(cmd: CastCommand): void {
  if (native) {
    void native.send({ message: JSON.stringify(cmd) }).catch(() => undefined);
    return;
  }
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
export const _resetCast = () => {
  native = null;
  loading = false;
  state = { available: false, connected: false, device: null };
};
