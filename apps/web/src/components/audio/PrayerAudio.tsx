'use client';
/**
 * Reproductor de audio de oración con las voces de Juglar (paquetes `audio.oraciones.<voz>`).
 * `clipKey` sigue `AudioClip.key` ("prayer:padre-nuestro", "mystery:joyful-1:reflection"...).
 * No renderiza nada si no hay voz elegida o si el clip no existe en el paquete de audio.
 * En la web la voz se descarga al usarla: si falta, el botón lo ofrece y, al terminar, empieza a sonar.
 */
import { useEffect, useRef, useState } from 'react';
import { resolvePrayerAudioKey } from '@bc/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { ProgressRing } from '@/components/ui';
import { Modal } from '@/components/Modal';
import { PauseIcon, PlayIcon } from '@/components/icons/Sacred';
import { useSettings } from '@/hooks/useSettings';
import { hasClip } from '@/lib/audio/clips';
import { clipId, player } from '@/lib/audio/player';
import { useAudioState } from '@/lib/audio/useAudio';
import { useMissingVoice, VoiceDownload } from './VoiceDownload';

/**
 * `repeat`: número de veces que suena el clip seguido (p. ej. 10 Ave Marías de una decena
 * con rosario físico); `onEnded` se llama solo al terminar la última repetición.
 */
export function PrayerAudioButton({ clipKey: baseKey, autoPlay, onEnded, repeat = 1, className = '' }: { clipKey: string; autoPlay?: boolean; onEnded?: () => void; repeat?: number; className?: string }) {
  const { settings } = useSettings();
  const voice = settings.prayerVoice;
  // Si el usuario eligió otra forma de la oración (p. ej. «Por la señal…»), suena esa forma.
  const clipKey = resolvePrayerAudioKey(baseKey, settings.prayerVariants);
  const exists = useLiveQuery(() => hasClip(voice, clipKey), [voice, clipKey]);
  const missing = useMissingVoice(voice);
  const [offer, setOffer] = useState(false);
  const audio = useAudioState();
  const doneRef = useRef(onEnded);
  doneRef.current = onEnded;
  const playsRef = useRef(0);
  useEffect(() => {
    playsRef.current = 0;
  }, [clipKey, repeat]);
  const endedRef = useRef<() => void>(() => undefined);
  endedRef.current = () => {
    playsRef.current += 1;
    if (voice && playsRef.current < repeat) {
      void player.play(voice, clipKey, { onEnded: () => endedRef.current() });
      return;
    }
    playsRef.current = 0;
    doneRef.current?.();
  };
  const id = voice ? clipId(voice, clipKey) : null;
  const mine = !!id && audio.id === id;

  // Reproducción automática (p. ej. cada paso del Rosario). Si el sistema la bloquea, queda listo para pulsar.
  useEffect(() => {
    if (!autoPlay || !voice || !exists) return;
    void player.play(voice, clipKey, { onEnded: () => endedRef.current?.() });
  }, [autoPlay, voice, clipKey, exists]);

  // Al salir de la pantalla (o cambiar de clip) se detiene si sonaba este.
  useEffect(() => {
    if (!id) return;
    return () => player.stop(id);
  }, [id]);

  if (voice && exists === false && missing?.keys?.includes(clipKey))
    return (
      <>
        <button type="button" onClick={() => setOffer(true)} aria-label="Escuchar oración" aria-haspopup="dialog" title="Escuchar oración" className={`tap inline-grid h-12 w-12 shrink-0 place-items-center rounded-full bg-sunken text-accent ${className}`}>
          <PlayIcon size={20} />
        </button>
        <Modal open={offer} onClose={() => setOffer(false)} title="Escuchar las oraciones" variant="dialog">
          <VoiceDownload item={missing} onReady={() => { setOffer(false); void player.play(voice, clipKey, { onEnded: () => endedRef.current?.() }); }} />
        </Modal>
      </>
    );
  if (!voice || !exists) return null;
  const playing = mine && audio.status === 'playing';
  const loading = mine && audio.status === 'loading';
  const label = playing ? 'Pausar audio' : 'Escuchar oración';

  return (
    <button
      type="button"
      onClick={() => void player.toggle(voice, clipKey, { onEnded: () => endedRef.current?.() })}
      aria-label={label}
      aria-pressed={playing}
      title={label}
      className={`tap relative inline-grid h-12 w-12 shrink-0 place-items-center rounded-full bg-sunken text-accent transition-transform active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${loading ? 'animate-pulse' : ''} ${className}`}
    >
      <span className="absolute inset-0" aria-hidden>
        <ProgressRing value={mine ? audio.progress : 0} size={48} stroke={3} fluid />
      </span>
      <span className="relative">{playing ? <PauseIcon size={20} /> : <PlayIcon size={20} />}</span>
    </button>
  );
}
