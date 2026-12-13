'use client';
/** Piezas compartidas por los rezos guiados (GuidedPlayer) y el Rosario: modo TV, botón de Chromecast y ayuda. */
import { useEffect, useState, type RefObject } from 'react';
import { CAST_APP_ID, initCast, startCasting, stopCasting, useCast } from '@/lib/cast/cast';

const castPossible = () => !!CAST_APP_ID || (typeof window !== 'undefined' && !!(window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
import { Modal } from '../Modal';

/** Botón de Chromecast: solo aparece si la compilación trae el receptor y el navegador puede transmitir. */
export function CastButton({ className = '' }: { className?: string }) {
  const cast = useCast();
  useEffect(() => initCast(), []);
  if (!cast.available) return null;
  return (
    <button
      type="button"
      onClick={() => (cast.connected ? stopCasting() : void startCasting())}
      className={`flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-sm ${cast.connected ? 'text-gold' : 'text-muted hover:text-fg'} ${className}`}
      aria-pressed={cast.connected}
      aria-label={cast.connected ? `Dejar de transmitir a ${cast.device ?? 'la tele'}` : 'Transmitir a la tele'}
      data-testid="cast-button"
    >
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
        <path d="M3 8V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6M3 12a8 8 0 0 1 8 8M3 16a4 4 0 0 1 4 4" /><path d="M3 20h.01" />
      </svg>
      <span className="hidden lg:inline">{cast.connected ? `En ${cast.device ?? 'la tele'}` : 'Transmitir'}</span>
    </button>
  );
}

export function TvToggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={(e) => { onChange(!on); e.currentTarget.blur(); }} aria-pressed={on} aria-label={on ? 'Salir del modo TV' : 'Modo TV'} title={on ? 'Salir del modo TV' : 'Modo TV: letra grande para la tele'} className={`flex min-h-[44px] items-center gap-1 rounded-lg px-3 text-sm ${on ? 'text-gold' : 'text-muted hover:text-fg'}`} data-testid="tv-toggle">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="2.5" y="5" width="19" height="13" rx="2" /><path d="M8 21h8" /></svg>
      <span className="hidden lg:inline">{on ? 'Salir del modo TV' : 'Modo TV'}</span>
    </button>
  );
}

/** En modo TV, Intro y espacio avanzan; pero si el foco está en un botón o enlace, actúa ese control (no las dos cosas). */
export const isActivationOnControl = (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && !!(e.target as HTMLElement | null)?.closest?.('button, a, [role=button]');

/** Modo TV: pantalla completa y controles que se esconden tras unos segundos sin tocar nada. Devuelve si están ocultos. */
export function useTvMode(tv: boolean, root: RefObject<HTMLElement | null>): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!tv) return;
    void root.current?.requestFullscreen?.().catch(() => undefined);
    let timer = window.setTimeout(() => setIdle(true), 4000);
    const wake = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), 4000);
    };
    const evs = ['pointermove', 'pointerdown', 'keydown'] as const;
    evs.forEach((e) => window.addEventListener(e, wake));
    return () => {
      window.clearTimeout(timer);
      evs.forEach((e) => window.removeEventListener(e, wake));
      setIdle(false);
      if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
    };
  }, [tv, root]);
  return tv && idle;
}

export function TvHelp({ open, onClose, onTv }: { open: boolean; onClose: () => void; onTv: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Rezar con la tele" variant="dialog">
      <ul className="mb-4 list-disc space-y-2 pl-5 text-[15px]">
        {castPossible() && <li><strong>Chromecast:</strong> toca «Transmitir» y elige tu tele (en la web, desde Chrome). La tele muestra cada paso y, si tienes una voz elegida, la reproduce. Tú avanzas desde el teléfono.</li>}
        <li><strong>Modo TV:</strong> letra grande a pantalla completa. Se avanza con las flechas o con Intro (también con un teclado o un mando).</li>
        <li><strong>Desde Chrome en el ordenador:</strong> menú ⋮ › Transmitir… › tu tele, y activa el modo TV.</li>
        <li><strong>Desde Android:</strong> «Transmitir pantalla» o «Smart View» en los ajustes rápidos, y activa el modo TV.</li>
      </ul>
      <button type="button" className="btn btn-primary w-full" onClick={() => { onClose(); onTv(); }}>Activar el modo TV</button>
    </Modal>
  );
}
