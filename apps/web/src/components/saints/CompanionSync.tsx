'use client';
import { useEffect } from 'react';
import { useCompanions } from '@/hooks/useCompanions';
import { ensureCompanionDetails } from '@/lib/saints/detail';

/**
 * Descarga las fichas ampliadas que falten de los santos elegidos, al abrir la app, al recuperar la conexión
 * y cuando la sincronización trae santos de otro dispositivo. No pinta nada ni falla nunca.
 */
export function CompanionSync() {
  const rows = useCompanions();
  const ids = rows ? [...new Set(rows.map((r) => r.saintId))].sort().join(',') : null;
  useEffect(() => {
    if (ids === null) return;
    const run = () => void ensureCompanionDetails();
    run();
    window.addEventListener('online', run);
    return () => window.removeEventListener('online', run);
  }, [ids]);
  return null;
}
