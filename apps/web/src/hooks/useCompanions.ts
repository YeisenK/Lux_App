'use client';
import { useQuery } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { getDb, type SaintCompanionRow } from '@/lib/db';
import { loadSaintDetail, type LoadedSaintDetail } from '@/lib/saints/detail';

/** Relaciones con santos del dispositivo, en vivo. `undefined` mientras carga. */
export function useCompanions(): SaintCompanionRow[] | undefined {
  return useLiveQuery(() => getDb().saintCompanions.toArray(), []);
}

/** Ficha ampliada de un santo: red primero y, si falla, la copia local (ver `loadSaintDetail`). */
export function useSaintDetail(id: string | null | undefined, enabled = true) {
  return useQuery<LoadedSaintDetail>({
    queryKey: ['saint-detail', id],
    queryFn: () => loadSaintDetail(id as string),
    enabled: enabled && !!id,
    staleTime: 5 * 60_000,
    retry: false,
  });
}
