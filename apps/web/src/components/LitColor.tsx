'use client';
import { useEffect } from 'react';
import { useLiturgicalDay, useToday } from '@/hooks/useToday';

/**
 * Publica el color litúrgico del día en <html data-lit>; globals.css deriva de él --lit, --lit-fg y --lit-text
 * (y el acento). No calcula nada: usa el día litúrgico que ya resuelve la app. Sin dato, queda el respaldo neutro.
 */
export function LitColor() {
  const day = useLiturgicalDay(useToday());
  const color = day?.color ?? null;
  useEffect(() => {
    const root = document.documentElement;
    if (color) root.setAttribute('data-lit', color);
    else root.removeAttribute('data-lit');
  }, [color]);
  return null;
}
