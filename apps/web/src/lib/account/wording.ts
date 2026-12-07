'use client';
import { useAccount } from './session';

/**
 * Dónde se guardan los datos personales, para los textos de la interfaz. Sin sesión, Lux guarda todo solo en el
 * dispositivo; con sesión, lo que se sincroniza (favoritas, notas, diario, historial…) también está en la cuenta.
 * Los archivos importados y las fotos propias nunca se suben (ver docs/CUENTAS.md).
 */
export function useSaveWhere(): { synced: boolean; here: string } {
  const { user } = useAccount();
  const synced = !!user;
  return { synced, here: synced ? 'en tu cuenta, en todos tus dispositivos' : 'solo en este dispositivo' };
}
