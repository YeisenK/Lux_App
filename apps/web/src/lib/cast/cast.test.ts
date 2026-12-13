import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type L = (x: unknown) => void;
const handlers: Record<string, L> = {};
const plugin = {
  init: vi.fn(async () => ({ supported: true, available: true, connected: false, device: null })),
  start: vi.fn(async () => undefined),
  stop: vi.fn(async () => undefined),
  send: vi.fn(async (_p: { message: string }) => undefined),
  addListener: vi.fn(async (ev: string, f: L) => {
    handlers[ev] = f;
    return { remove: async () => undefined };
  }),
};
vi.mock('@capacitor/core', () => ({ registerPlugin: () => plugin }));

import { _castState, _resetCast, castAssetUrl, castPackUrl, initCast, onCastEvent, sendToCast, startCasting, stopCasting } from './cast';

const w = window as Window & { Capacitor?: { isNativePlatform?: () => boolean } };
beforeEach(() => {
  _resetCast();
  vi.clearAllMocks();
  w.Capacitor = { isNativePlatform: () => true };
});
afterEach(() => {
  delete w.Capacitor;
});

describe('Chromecast en el APK (plugin LuxCast)', () => {
  it('usa el plugin nativo: estado, selector, mensajes y eventos', async () => {
    initCast();
    await vi.waitFor(() => expect(_castState().available).toBe(true));
    expect(plugin.init).toHaveBeenCalledOnce();
    expect(await startCasting()).toBe(true);
    expect(plugin.start).toHaveBeenCalledOnce();
    handlers.state!({ available: true, connected: true, device: 'Sala' });
    expect(_castState()).toEqual({ available: true, connected: true, device: 'Sala' });
    sendToCast({ type: 'play' });
    expect(plugin.send).toHaveBeenCalledWith({ message: '{"type":"play"}' });
    const got: unknown[] = [];
    const off = onCastEvent((e) => got.push(e));
    handlers.message!({ message: '{"type":"ended","key":"prayer:x"}' });
    handlers.message!({ message: 'no es json' });
    off();
    expect(got).toEqual([{ type: 'ended', key: 'prayer:x' }]);
    stopCasting();
    expect(plugin.stop).toHaveBeenCalledOnce();
  });
  it('sin Google Play Services (supported=false) no ofrece Chromecast', async () => {
    plugin.init.mockResolvedValueOnce({ supported: false, available: false, connected: false, device: null });
    initCast();
    await vi.waitFor(() => expect(plugin.init).toHaveBeenCalled());
    sendToCast({ type: 'play' });
    expect(plugin.send).not.toHaveBeenCalled();
    expect(_castState().available).toBe(false);
  });
  it('la tele descarga imágenes y voz de la web pública, no de localhost', () => {
    expect(castAssetUrl('/art/x.webp')).toBe('https://yeisen.dev/lux/art/x.webp');
    expect(castPackUrl('audio.oraciones.fraile', '')).toBe('https://yeisen.dev/lux/content/packs/audio.oraciones.fraile.json.gz');
    delete w.Capacitor;
    expect(castPackUrl('v', '/lux/content/')).toBe(`${location.origin}/lux/content/packs/v.json.gz`);
  });
});
