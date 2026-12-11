'use client';
/** Descarga de la voz al usarla (web): contenido del diálogo del botón de audio y fila para la preparación del Rosario. */
import { useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSyncExternalStore } from 'react';
import { ProgressBar } from '@/components/ui';
import { downloadableVoice, downloadVoice, getVoiceState, subscribeVoice } from '@/lib/audio/voiceDownload';
import type { BundledItem } from '@/lib/packs/bundled';

export const useVoiceState = () => useSyncExternalStore(subscribeVoice, getVoiceState, getVoiceState);
/** La voz elegida, si falta por descargar; null si ya está o no se puede. */
export const useMissingVoice = (voice: string | null): BundledItem | null => useLiveQuery(() => downloadableVoice(voice), [voice]) ?? null;

export function VoiceDownload({ item, onReady }: { item: BundledItem; onReady?: () => void }) {
  const st = useVoiceState();
  const qc = useQueryClient();
  const mb = Math.round(item.bytes / 1e6);
  const start = async () => {
    if (!(await downloadVoice(item))) return;
    void qc.invalidateQueries({ queryKey: ['packs'] });
    onReady?.();
  };
  return (
    <div data-testid="voice-download">
      <p className="text-[14px] text-muted">Se descarga una sola vez ({mb} MB) y después funciona sin conexión.</p>
      {st.phase === 'downloading' ? (
        <div className="mt-3" role="status">
          <ProgressBar value={st.progress} />
          <p className="mt-2 text-[13px] text-muted">Descargando la voz… {Math.round(st.progress * 100)} %</p>
        </div>
      ) : (
        <button type="button" className="btn btn-primary mt-3" data-autofocus onClick={() => void start()}>{st.phase === 'error' ? 'Reintentar' : 'Descargar la voz'}</button>
      )}
      {st.phase === 'error' && <p role="alert" className="mt-3 text-[14px] text-danger">{st.error === 'offline' ? 'Sin conexión. La voz se puede descargar cuando vuelvas a tener internet.' : 'No se pudo descargar la voz. Inténtalo de nuevo.'}</p>}
    </div>
  );
}

/** Aviso en la preparación del Rosario: la voz está elegida, pero falta descargarla. */
export function MissingVoiceCard({ voice, className = '' }: { voice: string | null; className?: string }) {
  const item = useMissingVoice(voice);
  if (!item) return null;
  return (
    <div className={`card ${className}`}>
      <p className="font-semibold">Rezar acompañado por una voz</p>
      <VoiceDownload item={item} />
    </div>
  );
}
