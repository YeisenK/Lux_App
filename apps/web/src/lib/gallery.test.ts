import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { GALLERY } from './art';
import { commonsKey, galleryHref, mergeGallery, workSlug } from './gallery';
import type { WallpaperCatalog } from './wallpapers/catalog';

const cat = JSON.parse(readFileSync(path.resolve(__dirname, '../../../../content/wallpapers/wallpapers.json'), 'utf8')) as WallpaperCatalog;

describe('Galería unificada (obras de la app + fondos de pantalla)', () => {
  const all = mergeGallery(GALLERY, cat.items);
  it('incluye todos los fondos, sin duplicar las obras que ya estaban', () => {
    const withWall = all.filter((a) => a.wallpaperId);
    expect(new Set(withWall.map((a) => a.wallpaperId)).size).toBe(cat.items.length);
    expect(withWall.length).toBe(cat.items.length);
    const dupes = new Set(GALLERY.flatMap((a) => cat.items.filter((w) => commonsKey(w.sourceUrl) === commonsKey(a.sourceUrl)).map((w) => w.id))).size;
    expect(all.length).toBe(GALLERY.length + cat.items.length - dupes);
    console.info(`Galería: ${GALLERY.length} de la app + ${cat.items.length} fondos (${dupes} ya estaban) = ${all.length}`);
  });
  it('cada obra de la app tiene un identificador único para abrirla desde su cabecera', () => {
    expect(new Set(GALLERY.map((a) => workSlug(a.src))).size).toBe(GALLERY.length);
    expect(galleryHref('/lux/art/saint-juana-de-arco.webp')).toBe('/galeria/?obra=saint-juana-de-arco');
  });
  it('el Pantocrátor del Sinaí sale una vez, con su fondo', () => {
    const p = all.filter((a) => /pantocr[aá]tor del sina[ií]/i.test(a.title));
    expect(p).toHaveLength(1);
    expect(p[0]!.wallpaperId).toBe('pantocrator-sinai');
    expect(p[0]!.category).toBe('Iconos');
  });
  it('las categorías de los fondos se traducen a las de la Galería', () => {
    const only = all.filter((a) => a.key.startsWith('wallpaper:'));
    expect(only.every((a) => ['Jesucristo', 'Virgen María', 'Santos', 'Otras'].includes(a.category))).toBe(true);
    expect(commonsKey('https://commons.wikimedia.org/wiki/File:Spas_vsederzhitel_sinay.jpg')).toBe(commonsKey('https://commons.wikimedia.org/wiki/File:Spas%20vsederzhitel%20sinay.jpg'));
  });
});
