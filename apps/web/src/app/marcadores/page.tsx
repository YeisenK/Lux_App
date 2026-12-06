'use client';
import { Suspense } from 'react';
import { Guardados } from '@/components/guardados/Guardados';
import { Loading } from '@/components/ui';

/** Alias histórico: «Marcadores» ahora es una pestaña de Guardados (se conserva la ruta para enlaces y copias antiguas). */
export default function Page() {
  return (
    <Suspense fallback={<Loading header back rows={5} />}>
      <Guardados initialTab="marcadores" />
    </Suspense>
  );
}
