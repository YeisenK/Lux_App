'use client';
/** Indicador discreto de la precarga de contenido (solo web con NEXT_PUBLIC_PRELOAD_ALL=1): se oculta cuando no hay nada que mostrar. */
import { usePreloadStatus } from '@/hooks/usePreload';
import type { PreloadStatus } from '@/lib/packs/preload';

export function preloadText(s: PreloadStatus): string | null {
  if (s.phase === 'running') return `Preparando el contenido sin conexión… ${s.done + s.failed} de ${s.total}${s.current ? ` · ${s.current}` : ''}`;
  if (s.phase === 'paused' && s.reason === 'saveData') return 'Ahorro de datos activo: el contenido se descarga desde Contenido, paquete a paquete.';
  if (s.phase === 'paused' && s.reason === 'storage') return 'Poco espacio libre en el dispositivo: se detuvo la descarga automática del contenido.';
  if (s.phase === 'error') return 'No se pudo descargar todo el contenido; se reintentará al volver la conexión.';
  return null;
}

/** `compact`: una línea pequeña (Mi espacio); si no, con barra de progreso (Contenido). */
export function PreloadNotice({ compact = false }: { compact?: boolean }) {
  const s = usePreloadStatus();
  const text = preloadText(s);
  if (!text) return null;
  const pct = Math.round(s.progress * 100);
  return (
    <div className={compact ? 'mt-2 text-[12px] text-muted' : 'card-soft mb-4 text-[13px]'} role="status" aria-live="polite" data-testid="preload-notice">
      <p className="truncate">{text}</p>
      {!compact && s.phase === 'running' && (
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <div className="h-full bg-accent transition-[width]" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}
