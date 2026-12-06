/**
 * Sistema único de avisos (toasts). Almacén mínimo fuera de React: cualquier módulo llama a `toast(...)` y el
 * componente `Toaster` (ui/Toaster.tsx, montado una vez en el layout) los pinta.
 * - Máximo `MAX_TOASTS` a la vez: al llegar uno más, el más antiguo se descarta.
 * - Se van solos a los ~3 s (`TOAST_MS`); con acción («Deshacer») duran un poco más.
 * - Un aviso con el mismo texto que otro visible lo sustituye (no se apilan repetidos).
 */
import { hapticFor } from '@/lib/native/haptics';

export const MAX_TOASTS = 3;
export const TOAST_MS = 3000;
export const TOAST_ACTION_MS = 5000;

export type ToastTone = 'info' | 'ok' | 'error';
export interface ToastAction {
  label: string;
  onClick: () => void;
}
export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
  action?: ToastAction;
  duration: number;
}
export interface ToastOptions {
  tone?: ToastTone;
  action?: ToastAction;
  /** Milisegundos hasta desaparecer (por defecto 3 s; 5 s con acción). */
  duration?: number;
  /** Vibrar según el tono (solo errores: aviso). Por defecto true. */
  haptic?: boolean;
}

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function subscribeToasts(l: () => void): () => void {
  listeners.add(l);
  return () => void listeners.delete(l);
}
/** Lista actual (referencia estable entre cambios, para `useSyncExternalStore`). */
export function getToasts(): ToastItem[] {
  return items;
}

/** Muestra un aviso y devuelve su id. */
export function toast(message: string, opts: ToastOptions = {}): number {
  const tone = opts.tone ?? 'info';
  const item: ToastItem = { id: nextId++, message, tone, action: opts.action, duration: opts.duration ?? (opts.action ? TOAST_ACTION_MS : TOAST_MS) };
  items = [...items.filter((t) => t.message !== message), item].slice(-MAX_TOASTS);
  if (tone === 'error' && opts.haptic !== false) hapticFor('warning');
  emit();
  return item.id;
}
export const toastError = (message: string, opts: Omit<ToastOptions, 'tone'> = {}): number => toast(message, { ...opts, tone: 'error' });

export function dismissToast(id: number): void {
  if (!items.some((t) => t.id === id)) return;
  items = items.filter((t) => t.id !== id);
  emit();
}

/** Solo para pruebas. */
export function clearToasts(): void {
  items = [];
  emit();
}
