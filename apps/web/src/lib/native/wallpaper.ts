import { blobToBase64 } from './gallery';
import { isNative } from './platform';

export type WallpaperTarget = 'home' | 'lock' | 'both';

/** ¿Se puede poner el fondo desde la app? (solo en Android). */
export async function canSetWallpaper(): Promise<boolean> {
  if (!(await isNative())) return false;
  const { Capacitor } = await import('@capacitor/core');
  return Capacitor.getPlatform() === 'android';
}

/** Pone la imagen como fondo con el plugin nativo `LuxWidget.setWallpaper`. Lanza si falla. */
export async function setWallpaperNative(blob: Blob, target: WallpaperTarget): Promise<void> {
  const { registerPlugin } = await import('@capacitor/core');
  const api = registerPlugin<{ setWallpaper(p: { data: string; target: WallpaperTarget }): Promise<void> }>('LuxWidget');
  await api.setWallpaper({ data: await blobToBase64(blob), target });
}
