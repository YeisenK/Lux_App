/**
 * Galería unificada: las obras de la app (`GALLERY`, incluidas en el paquete) más los fondos de pantalla (catálogo
 * descargable). Una obra presente en los dos sitios (mismo archivo de Commons) sale una sola vez y gana el enlace a su fondo.
 */
import type { GalleryCategory, GalleryWork } from './art';
import { thumbUrl, type Wallpaper } from './wallpapers/catalog';

const WALL_CATEGORY: Record<string, GalleryCategory> = { cristo: 'Jesucristo', virgen: 'Virgen María', santos: 'Santos', batalla: 'Otras' };

/** Clave de una obra de Commons a partir de su URL («File:Spas_vsederzhitel_sinay.jpg» → «spas vsederzhitel sinay.jpg»). */
export function commonsKey(url: string): string {
  const m = /\/(?:wiki\/)?File:([^?#]+)/i.exec(url);
  if (!m) return url.toLowerCase();
  let name = m[1]!;
  try {
    name = decodeURIComponent(name);
  } catch {
    /* nombre ya decodificado */
  }
  return name.replace(/_/g, ' ').normalize('NFC').toLowerCase().trim();
}

/** Identificador de una obra en la URL de la Galería: el nombre de su archivo («/lux/art/saint-juan.webp» → «saint-juan»). */
export const workSlug = (src: string): string => src.split(/[?#]/)[0]!.split('/').pop()!.replace(/\.\w+$/, '');
/** La Galería abierta en esa obra. */
export const galleryHref = (src: string): string => `/galeria/?obra=${encodeURIComponent(workSlug(src))}`;

export function mergeGallery(base: GalleryWork[], walls: Wallpaper[]): GalleryWork[] {
  const byKey = new Map<string, Wallpaper>();
  for (const w of walls) byKey.set(commonsKey(w.sourceUrl), w);
  const used = new Set<string>();
  const out = base.map((a) => {
    const w = byKey.get(commonsKey(a.sourceUrl));
    if (!w || used.has(w.id)) return a;
    used.add(w.id);
    return { ...a, wallpaperId: w.id };
  });
  for (const w of walls) {
    if (used.has(w.id)) continue;
    out.push({
      src: thumbUrl(w),
      title: w.title,
      artist: w.artist,
      year: w.year,
      sourceUrl: w.sourceUrl,
      license: w.license,
      focus: '50% 30%',
      category: WALL_CATEGORY[w.category] ?? 'Otras',
      key: `wallpaper:${w.id}`,
      wallpaperId: w.id,
    });
  }
  return out;
}
