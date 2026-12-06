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

/** Dispara la vibración sin esperar (nunca lanza). */
export function haptic(kind: HapticKind): void {
  void native()
    .then((a) => (a ? a.haptic({ type: kind }) : void navigator.vibrate?.(WEB_MS[kind])))
    .catch(() => undefined);
}
