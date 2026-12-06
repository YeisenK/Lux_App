import { GALLERY, type GalleryWork } from './art';

/** Cuadros usables como fondo: todos menos las portadas de libros. */
export function artCandidates(): GalleryWork[] {
  const list = GALLERY.filter((w) => w.category !== 'Libros');
  return list.length ? list : GALLERY;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Cuadro inicial según el libro (estable) y el desplazamiento elegido por el usuario («Cambiar cuadro»). */
export function pickArt(book: string, offset = 0, list: GalleryWork[] = artCandidates()): GalleryWork | null {
  if (!list.length) return null;
  return list[(hash(book) + offset) % list.length]!;
}
