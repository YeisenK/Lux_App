import { isNative } from './platform';

/**
 * Respuesta háptica. En Android usa la del sistema (`LuxWidget.haptic` → `performHapticFeedback`,
 * como One UI: respeta el ajuste «Respuesta táctil»); en la web, `navigator.vibrate` si existe.
 */
export type HapticKind = 'longPress' | 'dragStart' | 'tick' | 'drop' | 'confirm' | 'remove';

const WEB_MS: Record<HapticKind, number | number[]> = { longPress: 18, dragStart: 12, tick: 6, drop: 10, confirm: [8, 40, 8], remove: 14 };

type Api = { haptic(p: { type: HapticKind }): Promise<void> };
let api: Promise<Api | null> | null = null;

function native(): Promise<Api | null> {
  api ??= isNative().then(async (yes) => {
    if (!yes) return null;
    const { registerPlugin } = await import('@capacitor/core');
    return registerPlugin<Api>('LuxWidget');
  });
  return api;
}

/**
 * Mapa semántico: cada gesto de la interfaz usa un nombre con significado y aquí se decide qué vibración nativa le toca.
 * Regla: vibrar solo ante una acción directa del dedo (nunca en scroll, en cada render ni en bucle).
 *  - `light`   toque ligero (botón de acción sencillo)
 *  - `select`  selección o tick (cambiar de pestaña, casilla, radio, interruptor)
 *  - `success` confirmar o éxito (favorita marcada, descarga terminada)
 *  - `warning` aviso o error (algo no salió bien)
 *  - `limit`   tope alcanzado (no se puede ir más allá)
 */
export type HapticIntent = 'light' | 'select' | 'success' | 'warning' | 'limit';

export const HAPTIC_MAP: Record<HapticIntent, HapticKind> = { light: 'longPress', select: 'tick', success: 'confirm', warning: 'remove', limit: 'dragStart' };

/** Vibra según la intención (ver `HAPTIC_MAP`). */
export function hapticFor(intent: HapticIntent): void {
  haptic(HAPTIC_MAP[intent]);
}

/** Dispara la vibración sin esperar (nunca lanza). */
export function haptic(kind: HapticKind): void {
  void native()
    .then((a) => (a ? a.haptic({ type: kind }) : void navigator.vibrate?.(WEB_MS[kind])))
    .catch(() => undefined);
}
