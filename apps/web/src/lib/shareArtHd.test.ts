import { describe, expect, it } from 'vitest';
import { artBox, commonsTitle, fetchHdArt, hdWidth, HD_MAX_WIDTH, HD_MIN_WIDTH, imageInfoUrl, parseImageInfo } from './shareArtHd';

const art = { sourceUrl: 'https://commons.wikimedia.org/wiki/File:La_anunciaci%C3%B3n_(Murillo,_h._1660).jpg' };
const json = { query: { pages: { '1': { imageinfo: [{ thumburl: 'https://thumb.wikimedia.org/x/1600px-a.jpg', thumbwidth: 1600, thumbheight: 2000, url: 'https://upload.wikimedia.org/x/a.jpg' }] } } } };
const img = (type: string) => ({ ok: true, blob: async () => new Blob(['x'], { type }) }) as unknown as Response;
const mkFetch = (steps: (() => Response | Promise<Response>)[]) => { let i = 0; return (() => Promise.resolve(steps[i++]!())) as unknown as typeof fetch; };

describe('cuadro en alta calidad', () => {
  it('título de Commons y URL de imageinfo con el ancho', () => {
    expect(commonsTitle(art)).toBe('File:La anunciación (Murillo, h. 1660).jpg');
    expect(commonsTitle({ sourceUrl: 'https://example.org/x' })).toBeNull();
    const u = new URL(imageInfoUrl('File:A b.jpg', 1600));
    expect(u.searchParams.get('iiurlwidth')).toBe('1600');
    expect(u.searchParams.get('origin')).toBe('*');
    expect(u.searchParams.get('titles')).toBe('File:A b.jpg');
  });
  it('elige el ancho: ×2 del área, acotado', () => {
    expect(hdWidth({ w: 1080, h: 900 }, 0.8)).toBe(2200);
    expect(hdWidth({ w: 100, h: 100 }, 1)).toBe(HD_MIN_WIDTH);
    expect(hdWidth({ w: 1080, h: 1920 }, 2)).toBe(HD_MAX_WIDTH);
  });
  it('el velado no pide alta resolución; el resto sí', () => {
    expect(artBox('velado', 'story')).toBeNull();
    expect(artBox('retablo', 'story')).toEqual({ w: 1080, h: 900 });
    expect(artBox('estampa', 'story')?.w).toBe(396);
  });
  it('interpreta imageinfo y rechaza hosts ajenos', () => {
    expect(parseImageInfo(json)).toEqual({ url: 'https://thumb.wikimedia.org/x/1600px-a.jpg', width: 1600, height: 2000 });
    expect(parseImageInfo({ query: { pages: { '1': { imageinfo: [{ url: 'https://evil.example/a.jpg' }] } } } })).toBeNull();
    expect(parseImageInfo({})).toBeNull();
  });
  it('descarga en dos pasos', async () => {
    const f = mkFetch([() => Response.json(json), () => img('image/jpeg')]);
    const r = await fetchHdArt(art, 1600, { fetchImpl: f });
    expect(r).toMatchObject({ ok: true, width: 1600 });
  });
  it('respaldo: sin conexión, error HTTP, no imagen, fuera de Commons y tiempo agotado', async () => {
    expect(await fetchHdArt(art, 1600, { online: false })).toEqual({ ok: false, reason: 'offline' });
    expect(await fetchHdArt({ sourceUrl: 'https://x.org' }, 1600)).toEqual({ ok: false, reason: 'unsupported' });
    expect(await fetchHdArt(art, 1600, { fetchImpl: mkFetch([() => new Response('', { status: 500 })]) })).toEqual({ ok: false, reason: 'error' });
    const html = mkFetch([() => Response.json(json), () => img('text/html')]);
    expect(await fetchHdArt(art, 1600, { fetchImpl: html })).toEqual({ ok: false, reason: 'error' });
    const slow = ((_u: string, o: RequestInit) => new Promise((_res, rej) => o.signal!.addEventListener('abort', () => rej(new Error('abort'))))) as unknown as typeof fetch;
    expect(await fetchHdArt(art, 1600, { fetchImpl: slow, timeoutMs: 20 })).toEqual({ ok: false, reason: 'timeout' });
  });
});
