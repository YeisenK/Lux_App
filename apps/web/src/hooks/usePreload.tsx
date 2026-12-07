'use client';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';
import { installBundled } from '@/lib/packs/bundled';
import { getPreloadStatus, preloadAll, shouldPreload, subscribePreload, type PreloadStatus } from '@/lib/packs/preload';

/** Estado observable de la precarga de todo el contenido (solo web con NEXT_PUBLIC_PRELOAD_ALL=1). */
export function usePreloadStatus(): PreloadStatus {
  return useSyncExternalStore(subscribePreload, getPreloadStatus, getPreloadStatus);
}

/** Lanza en segundo plano la precarga tras los paquetes incluidos; reintenta al recuperar la conexión. Montar una vez. */
export function PreloadBootstrap() {
  const qc = useQueryClient();
  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      for (const k of ['versions', 'packs', 'books', 'sources-catalog']) void qc.invalidateQueries({ queryKey: [k] });
    };
    const start = async () => {
      if (cancelled || !(await shouldPreload())) return;
      await installBundled().catch(() => undefined); // primero lo incluido en la app
      if (cancelled) return;
      await preloadAll({ onInstalled: refresh, shouldContinue: () => !cancelled });
      refresh();
    };
    const timer = setTimeout(() => void start(), 1500);
    const onOnline = () => {
      const s = getPreloadStatus();
      if (s.phase === 'error') void start();
    };
    window.addEventListener('online', onOnline);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener('online', onOnline);
    };
  }, [qc]);
  return null;
}
