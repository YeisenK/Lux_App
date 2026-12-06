import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = { native: true };
const saveImage = vi.fn(async (_p: { data: string; fileName: string; mimeType: string }) => ({ uri: 'content://x' }));
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => state.native },
  registerPlugin: () => ({ saveImage }),
}));

import { _resetNativeCache } from './platform';
import { blobToBase64, imageFileName, saveImageNative } from './gallery';

beforeEach(() => {
  saveImage.mockClear();
  _resetNativeCache();
  state.native = true;
});

describe('galería', () => {
  it('blobToBase64 devuelve solo la parte base64', async () => {
    expect(await blobToBase64(new Blob(['hola'], { type: 'text/plain' }))).toBe('aG9sYQ==');
  });
  it('imageFileName ajusta la extensión al tipo', () => {
    expect(imageFileName('lux-Jn-3-16.png', 'image/jpeg')).toBe('lux-Jn-3-16.jpg');
    expect(imageFileName('a', 'image/png')).toBe('a.png');
  });
  it('en nativo envía los datos al plugin', async () => {
    expect(await saveImageNative(new Blob(['hola'], { type: 'image/jpeg' }), 'lux-x.png')).toBe(true);
    expect(saveImage).toHaveBeenCalledWith({ data: 'aG9sYQ==', fileName: 'lux-x.jpg', mimeType: 'image/jpeg' });
  });
  it('en la web no hace nada (devuelve false)', async () => {
    state.native = false;
    expect(await saveImageNative(new Blob(['x']), 'a.jpg')).toBe(false);
    expect(saveImage).not.toHaveBeenCalled();
  });
  it('propaga el error del plugin', async () => {
    saveImage.mockRejectedValueOnce(new Error('Permiso denegado'));
    await expect(saveImageNative(new Blob(['x'], { type: 'image/jpeg' }), 'a.jpg')).rejects.toThrow('Permiso denegado');
  });
});
