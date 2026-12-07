/** Estado visible de la sincronización (almacén mínimo fuera de React, como lib/toast.ts) y su texto en español. */
import { useSyncExternalStore } from 'react';
import type { LocalCounts } from './local';

export type SyncPhase = 'inactive' | 'idle' | 'syncing' | 'offline' | 'error' | 'choice';
export interface SyncStatus {
  phase: SyncPhase;
  lastSyncAt: number | null;
  /** Mensaje del último error (en español). */
  error?: string;
  /** Datos locales de este dispositivo cuando hay que elegir entre unir o usar los de la cuenta. */
  choice?: LocalCounts;
}

let status: SyncStatus = { phase: 'inactive', lastSyncAt: null };
const listeners = new Set<() => void>();

export const getSyncStatus = (): SyncStatus => status;
export function setSyncStatus(patch: Partial<SyncStatus>): void {
  status = { ...status, ...patch };
  if (patch.phase && patch.phase !== 'error' && !('error' in patch)) delete status.error;
  listeners.forEach((l) => l());
}
export const subscribeSyncStatus = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useSyncStatus = (): SyncStatus => useSyncExternalStore(subscribeSyncStatus, getSyncStatus, getSyncStatus);

/** «hace un momento», «hace 5 min», «hace 2 h», «el 3 dic». */
export function ago(ts: number, now: number = Date.now()): string {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 60) return 'hace un momento';
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  return `el ${new Date(ts).toLocaleDateString('es', { day: 'numeric', month: 'short' })}`;
}

/** Texto del indicador. */
export function describeSync(s: SyncStatus, now: number = Date.now()): string {
  switch (s.phase) {
    case 'syncing': return 'Sincronizando…';
    case 'offline': return 'Sin conexión: se sincronizará al volver';
    case 'error': return 'Error: reintentaremos en un momento';
    case 'choice': return 'Falta elegir cómo unir los datos de este dispositivo';
    case 'inactive': return 'Sincronización en pausa';
    default: return s.lastSyncAt ? `Sincronizado ${ago(s.lastSyncAt, now)}` : 'Sincronizado';
  }
}
/** Versión corta (tarjeta de Mi espacio). */
export function describeSyncShort(s: SyncStatus, now: number = Date.now()): string {
  if (s.phase === 'offline') return 'Sin conexión';
  if (s.phase === 'error') return 'Error: reintentaremos';
  return describeSync(s, now);
}
