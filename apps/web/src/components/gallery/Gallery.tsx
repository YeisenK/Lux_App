'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArtImage, ScreenHeader, Tabs, EmptyState } from '@/components/ui';
import { Modal } from '@/components/Modal';
import { artImgAttrs } from '@/lib/artHd';
import { GALLERY, GALLERY_CATEGORIES, fullResUrl, type GalleryCategory, type GalleryWork } from '@/lib/art';
import { mergeGallery, workSlug } from '@/lib/gallery';
import { loadWallpaperCatalog } from '@/lib/wallpapers/catalog';

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function Gallery() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<GalleryCategory | null>(null);
  const [sel, setSel] = useState<GalleryWork | null>(null);
  // Los fondos de pantalla se suman a la Galería (sin conexión y sin catálogo guardado, solo las obras de la app).
  const walls = useQuery({ queryKey: ['wallpapers-catalog'], queryFn: () => loadWallpaperCatalog(), staleTime: 60 * 60 * 1000, retry: 1 });
  const works = useMemo(() => mergeGallery(GALLERY, walls.data?.catalog.items ?? []), [walls.data]);

  // `?obra=`: llega desde «Ver imagen en galería» y abre esa obra. Al cerrarla se queda en la Galería, sin el parámetro.
  const router = useRouter();
  const obra = useSearchParams().get('obra');
  useEffect(() => {
    if (obra) setSel(GALLERY.find((a) => workSlug(a.src) === obra) ?? null);
  }, [obra]);
  const shown = sel && (works.find((a) => a.src === sel.src) ?? sel); // con su fondo de pantalla, cuando llega el catálogo
  const close = () => {
    setSel(null);
    if (obra) router.replace('/galeria/', { scroll: false });
  };

  const list = useMemo(() => {
    const n = norm(q.trim());
    return works.filter((a) => (!cat || a.category === cat) && (!n || norm(`${a.title} ${a.artist}`).includes(n)));
  }, [q, cat, works]);
  const cats = useMemo(() => GALLERY_CATEGORIES.filter((c) => works.some((a) => a.category === c)), [works]);

  return (
    <div>
      <ScreenHeader eyebrow="Arte sacro" title="Galería" subtitle={`${works.length} obras de dominio público que acompañan tu oración; muchas, también como fondo de pantalla.`} back />
      <input
        type="search"
        className="input mb-3"
        placeholder="Buscar por título o autor"
        aria-label="Buscar obras por título o autor"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <Tabs
        className="mb-4"
        variant="underline"
        semantics="filter"
        bleed
        label="Categoría"
        value={cat ?? 'all'}
        onChange={(v) => setCat(v === 'all' ? null : (v as GalleryCategory))}
        options={[{ value: 'all', label: 'Todas' }, ...cats.map((c) => ({ value: c, label: c }))]}
      />
      {list.length === 0 ? (
        <EmptyState title="Sin resultados">Prueba con otro título o autor.</EmptyState>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" data-testid="gallery-grid">
          {list.map((a) => (
            <li key={a.src}>
              <button type="button" onClick={() => setSel(a)} className="group block w-full text-left" aria-label={`${a.title}, ${a.artist}`}>
                <div className="relative aspect-[4/5] overflow-hidden rounded-xl border border-line bg-sunken">
                  <ArtImage src={a.src} focus={a.focus} {...(a.poi ? { poi: a.poi } : {})} {...(a.ratio ? { ratio: a.ratio } : {})} />
                  {a.wallpaperId && <span className="absolute right-1.5 top-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">Fondo</span>}
                </div>
                <p className="mt-1.5 line-clamp-2 font-display text-[0.95rem] leading-snug">{a.title}</p>
                <p className="line-clamp-1 text-[12px] text-muted">{a.artist}</p>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal open={!!sel} onClose={close} title={shown?.title ?? ''} variant="sheet" wide>
        {shown && (
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shown.src} {...artImgAttrs(shown.src, '(min-width: 768px) 640px, 100vw')} alt={`${shown.title}, ${shown.artist}`} className="mx-auto max-h-[55dvh] w-auto max-w-full rounded-lg" />
            <p className="mt-3 font-display text-lg">{shown.title}</p>
            <p className="text-sm text-muted">{shown.artist}{shown.year ? `, ${shown.year}` : ''}</p>
            <p className="mt-1 text-[12px] text-muted">Licencia: {shown.license}</p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {shown.wallpaperId && (
                <Link className="btn btn-primary" href={`/fondos/?id=${encodeURIComponent(shown.wallpaperId)}`}>Usar como fondo de pantalla</Link>
              )}
              <a className="btn" href={shown.sourceUrl} target="_blank" rel="noreferrer noopener">Ver en Wikimedia Commons</a>
              <a className="btn" href={fullResUrl(sel)} target="_blank" rel="noreferrer noopener">Abrir en máxima resolución</a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
