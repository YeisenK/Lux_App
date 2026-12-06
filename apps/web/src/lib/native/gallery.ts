import { isNative } from './platform';

/** Blob → base64 sin prefijo `data:`, con FileReader (no bloquea el hilo ni infla la memoria como un bucle de caracteres). */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result ?? '');
      const i = s.indexOf(',');
      resolve(i >= 0 ? s.slice(i + 1) : '');
    };
    r.onerror = () => reject(r.error ?? new Error('No se pudo leer la imagen'));
    r.readAsDataURL(blob);
  });
}

/** Ajusta la extensión del nombre al tipo real de la imagen (JPEG/PNG/WebP). */
export function imageFileName(name: string, mime: string): string {
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  return `${name.replace(/\.[A-Za-z0-9]+$/, '')}.${ext}`;
}

/**
 * Guarda la imagen en la galería del teléfono (Pictures/Lux) con el plugin nativo `LuxWidget.saveImage`.
 * Devuelve false si no es la app nativa (la web descarga el archivo en su lugar); si el guardado falla, lanza.
 */
export async function saveImageNative(blob: Blob, fileName: string): Promise<boolean> {
  if (!(await isNative())) return false;
  const { registerPlugin } = await import('@capacitor/core');
  const api = registerPlugin<{ saveImage(p: { data: string; fileName: string; mimeType: string }): Promise<{ uri?: string }> }>('LuxWidget');
  const mimeType = blob.type || 'image/jpeg';
  await api.saveImage({ data: await blobToBase64(blob), fileName: imageFileName(fileName, mimeType), mimeType });
  return true;
}
