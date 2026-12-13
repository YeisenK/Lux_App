'use client';
/** «Ver imagen en galería»: abre en la Galería, entera y con su ficha, la obra que se ve recortada de fondo. */
import Link from 'next/link';
import { artFor, type ArtKey } from '@/lib/art';
import { galleryHref } from '@/lib/gallery';
import { ImageIcon } from '../Icons';

/** `compact`: en pantallas estrechas solo el icono (cabeceras con otras acciones o un título largo al lado). */
export function GalleryLink({ artKey, compact = false, className = '' }: { artKey: ArtKey; compact?: boolean; className?: string }) {
  const art = artFor(artKey);
  if (!art) return null;
  return (
    <Link
      href={galleryHref(art.src)}
      aria-label={`Ver imagen en galería: ${art.title}`}
      title={art.title}
      data-testid="gallery-link"
      className={`tap inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-black/45 text-[13px] font-medium text-white ring-1 ring-white/25 hover:bg-black/65 [&_svg]:h-[18px] [&_svg]:w-[18px] ${compact ? 'min-w-[44px] md:px-4' : 'px-4'} ${className}`}
    >
      <ImageIcon />
      <span className={compact ? 'hidden md:inline' : ''}>Ver imagen en galería</span>
    </Link>
  );
}
