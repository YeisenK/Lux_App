import { afterEach, describe, expect, it, vi } from 'vitest';

async function cargar(prefijo: string) {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_BASE_PATH', prefijo);
  return import('./base');
}

afterEach(() => vi.unstubAllEnvs());

describe('base sin prefijo', () => {
  it('no toca nada', async () => {
    const { BASE_PATH, withBase, stripBase } = await cargar('');
    expect(BASE_PATH).toBe('');
    expect(withBase('/art/x.webp')).toBe('/art/x.webp');
    expect(withBase('/')).toBe('/');
    expect(stripBase('/biblia/gn')).toBe('/biblia/gn');
  });
});

describe('base con /lux', () => {
  it('antepone el prefijo a rutas absolutas', async () => {
    const { BASE_PATH, withBase } = await cargar('/lux');
    expect(BASE_PATH).toBe('/lux');
    expect(withBase('/art/x.webp')).toBe('/lux/art/x.webp');
    expect(withBase('/')).toBe('/lux/');
    expect(withBase('/api/auth/me?x=1')).toBe('/lux/api/auth/me?x=1');
  });

  it('quita la barra final del prefijo', async () => {
    const { BASE_PATH, withBase } = await cargar('/lux/');
    expect(BASE_PATH).toBe('/lux');
    expect(withBase('/a')).toBe('/lux/a');
  });

  it('deja URLs completas, blob:, data:, // y rutas relativas', async () => {
    const { withBase } = await cargar('/lux');
    for (const u of ['https://example.com/a.png', 'http://x/y', 'blob:http://x/uuid', 'data:image/png;base64,AAA', '//cdn.example.com/a.js', 'art/x.webp', '#ancla', '']) {
      expect(withBase(u)).toBe(u);
    }
  });

  it('no duplica el prefijo', async () => {
    const { withBase } = await cargar('/lux');
    expect(withBase('/lux')).toBe('/lux');
    expect(withBase('/lux/art/x.webp')).toBe('/lux/art/x.webp');
    expect(withBase(withBase('/a'))).toBe('/lux/a');
  });

  it('un segmento que solo empieza igual sí se prefija', async () => {
    const { withBase } = await cargar('/lux');
    expect(withBase('/luxury/a')).toBe('/lux/luxury/a');
  });

  it('stripBase quita el prefijo', async () => {
    const { stripBase } = await cargar('/lux');
    expect(stripBase('/lux')).toBe('/');
    expect(stripBase('/lux/biblia/gn')).toBe('/biblia/gn');
    expect(stripBase('/lux/?a=1')).toBe('/?a=1');
    expect(stripBase('/biblia/gn')).toBe('/biblia/gn');
    expect(stripBase('/luxury/a')).toBe('/luxury/a');
  });

  it('stripBase y withBase son inversas', async () => {
    const { withBase, stripBase } = await cargar('/lux');
    expect(stripBase(withBase('/oraciones/rosario'))).toBe('/oraciones/rosario');
  });
});
