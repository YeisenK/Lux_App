'use client';
import { useSyncExternalStore } from 'react';
import { accountsMode, buildAccountsMode, type AccountsMode } from './config';

const noSubscribe = () => () => undefined;

/**
 * Modo de cuentas para pintar: al hidratar usa el de la compilación (igual que el HTML exportado, sin desajustes) y
 * justo después el real (en el APK, `optional`). En la web los dos coinciden y no hay segundo render.
 */
export function useAccountsMode(): AccountsMode {
  return useSyncExternalStore(noSubscribe, accountsMode, buildAccountsMode);
}
