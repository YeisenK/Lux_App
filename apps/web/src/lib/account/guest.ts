'use client';
/**
 * Modo visitante. En la web con cuentas obligatorias (`required`), «Continuar como visitante» deja usar Lux sin
 * cuenta: la app se comporta como en `optional` (todo local, en IndexedDB de este navegador, sin llamadas de sync).
 * Al entrar o crear una cuenta la primera sincronización ofrece unir a la cuenta lo que se hizo como visitante
 * (SyncFirstTimeSheet). La marca se quita al cerrar sesión o borrar la cuenta, no al entrar: quitarla entonces
 * cambiaría el modo con la pantalla de registro abierta y la remontaría (se perdería «Revisa tu correo»).
 */
import { useSyncExternalStore } from 'react';

export const GUEST_KEY = 'bc.guest.v1';
const EVENT = 'lux:guest';

export function isGuest(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(GUEST_KEY) === '1';
  } catch {
    return false;
  }
}

export function setGuest(on: boolean): void {
  try {
    if (on) window.localStorage.setItem(GUEST_KEY, '1');
    else window.localStorage.removeItem(GUEST_KEY);
  } catch {
    /* almacenamiento no disponible: el modo visitante dura lo que la pestaña */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void): () => void {
  const onStorage = (e: StorageEvent) => { if (e.key === null || e.key === GUEST_KEY) cb(); };
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', onStorage);
  };
}

/** ¿Visitante? Al hidratar es `false` (igual que el HTML exportado) y justo después el valor real. */
export function useGuest(): boolean {
  return useSyncExternalStore(subscribe, isGuest, () => false);
}
