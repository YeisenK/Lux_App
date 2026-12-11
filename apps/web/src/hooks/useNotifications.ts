'use client';
import { useCallback, useEffect, useState } from 'react';
import { isNative } from '@/lib/native/platform';
import { notificationPermission, requestNotificationPermission, type PermissionState } from '@/lib/notifications/native';
import type { UserSettings } from '@/lib/settings';
import { useSettings } from './useSettings';

/** Permiso del sistema y activación de avisos, común a Ajustes y a las pantallas que ofrecen un aviso concreto. */
export function useNotifications() {
  const { settings, update } = useSettings();
  const [native, setNative] = useState(false);
  const [perm, setPerm] = useState<PermissionState>('prompt');
  useEffect(() => {
    void isNative().then(setNative);
    void notificationPermission().then(setPerm).catch(() => undefined);
  }, []);
  /** Pide el permiso (tras explicarlo) y, si se concede, activa los avisos con esos ajustes. Devuelve un mensaje si no se pudo. */
  const enable = useCallback(async (patch: Partial<UserSettings> = {}): Promise<string | null> => {
    const p = await requestNotificationPermission().catch(() => 'unsupported' as const);
    setPerm(p);
    if (p === 'granted') {
      update({ ...patch, notifyEnabled: true });
      return null;
    }
    return p === 'unsupported' ? 'Este navegador no admite notificaciones.' : 'No se concedió el permiso. Puedes activarlo después en los ajustes del sistema para esta app.';
  }, [update]);
  return { settings, update, native, perm, enable, active: settings.notifyEnabled && perm === 'granted' };
}
