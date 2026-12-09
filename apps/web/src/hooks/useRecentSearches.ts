'use client';
import { useCallback, useEffect, useState } from 'react';
import { lsGet, lsSet } from '@/lib/storage';
import { pushRecent, RECENT_KEY } from '@/lib/search/resolve';

/** Búsquedas recientes (`bc.search.recent`, máx. 10) guardadas en este dispositivo. */
export function useRecentSearches() {
  const [recents, setRecents] = useState<string[]>([]);
  // Se lee tras montar para no desajustar la hidratación
  useEffect(() => setRecents(lsGet<string[]>(RECENT_KEY, [])), []);
  const add = useCallback((q: string) => {
    setRecents((cur) => {
      const next = pushRecent(cur, q);
      if (next !== cur) lsSet(RECENT_KEY, next);
      return next;
    });
  }, []);
  const remove = useCallback((q: string) => {
    setRecents((cur) => {
      const next = cur.filter((x) => x !== q);
      lsSet(RECENT_KEY, next);
      return next;
    });
  }, []);
  const clear = useCallback(() => {
    lsSet(RECENT_KEY, []);
    setRecents([]);
  }, []);
  return { recents, add, remove, clear };
}
