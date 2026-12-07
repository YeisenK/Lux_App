import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/artHd.generated', () => ({
  ART_HD: { 'virgen-madonna-palafrenieri': [630, 1600], 'mystery-joyful-1': [540, 1200] },
  PORTRAIT_HD: { boecio: [320, 640] },
}));

import { artImgAttrs, artSrcSet } from './artHd';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('srcset HD de los cuadros', () => {
  it('sin NEXT_PUBLIC_ART_HD no hay srcset (APK y desarrollo)', () => {
    vi.stubEnv('NEXT_PUBLIC_ART_HD', '');
    expect(artSrcSet('/art/virgen-madonna-palafrenieri.webp')).toBeNull();
    expect(artImgAttrs('/art/virgen-madonna-palafrenieri.webp', '100vw')).toEqual({});
  });

  it('con la variable ofrece la normal (ancho real) y la HD', () => {
    vi.stubEnv('NEXT_PUBLIC_ART_HD', '1');
    expect(artSrcSet('/art/virgen-madonna-palafrenieri.webp')).toBe('/art/virgen-madonna-palafrenieri.webp 630w, /art-hd/virgen-madonna-palafrenieri.webp 1600w');
    expect(artImgAttrs('/art/mystery-joyful-1.webp', '(min-width: 768px) 720px, 100vw')).toEqual({
      srcSet: '/art/mystery-joyful-1.webp 540w, /art-hd/mystery-joyful-1.webp 1200w',
      sizes: '(min-width: 768px) 720px, 100vw',
    });
  });

  it('respeta el prefijo de la web en las rutas HD', async () => {
    vi.stubEnv('NEXT_PUBLIC_ART_HD', '1');
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '/lux');
    vi.resetModules();
    const base = await import('./artHd');
    expect(base.artSrcSet('/lux/art/mystery-joyful-1.webp')).toBe('/lux/art/mystery-joyful-1.webp 540w, /lux/art-hd/mystery-joyful-1.webp 1200w');
  });

  it('no pide HD inexistentes ni rutas ajenas', () => {
    vi.stubEnv('NEXT_PUBLIC_ART_HD', '1');
    expect(artSrcSet('/art/sin-hd.webp')).toBeNull();
    expect(artSrcSet('/wallpapers/x.webp')).toBeNull();
    expect(artSrcSet('https://upload.wikimedia.org/art/x.webp')).toBeNull();
  });

  it('sin sizes (miniaturas, listas, avatares) no hay srcset aunque haya HD', () => {
    vi.stubEnv('NEXT_PUBLIC_ART_HD', '1');
    expect(artImgAttrs('/art/virgen-madonna-palafrenieri.webp')).toEqual({});
  });

  it('retratos con HD', () => {
    vi.stubEnv('NEXT_PUBLIC_ART_HD', '1');
    expect(artSrcSet('/portraits/boecio.webp')).toBe('/portraits/boecio.webp 320w, /portraits-hd/boecio.webp 640w');
  });
});
