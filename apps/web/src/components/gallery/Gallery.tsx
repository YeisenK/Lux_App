'use client';
import { useMemo, useState } from 'react';
import { ScreenHeader, Tabs, EmptyState } from '@/components/ui';
import { Modal } from '@/components/Modal';
import { GALLERY, GALLERY_CATEGORIES, fullResUrl, type GalleryCategory, type GalleryWork } from '@/lib/art';

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function Gallery() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<GalleryCategory | null>(null);
  const [sel, setSel] = useState<GalleryWork | null>(null);

  const list = useMemo(() => {
    const n = norm(q.trim());
    return GALLERY.filter((a) => (!cat || a.category === cat) && (!n || norm(`${a.title} ${a.artist}`).includes(n)));
  }, [q, cat]);

  return (
    <div className="mx-auto max-w-4xl">
      <ScreenHeader eyebrow="Arte sacro" title="Galería" subtitle={`${GALLERY.length} obras de dominio público que acompañan tu oración.`} back />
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
        options={[{ value: 'all', label: 'Todas' }, ...GALLERY_CATEGORIES.map((c) => ({ value: c, label: c }))]}
      />
      {list.length === 0 ? (
        <EmptyState title="Sin resultados">Prueba con otro título o autor.</EmptyState>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4" data-testid="gallery-grid">
          {list.map((a) => (
            <li key={a.src}>
              <button type="button" onClick={() => setSel(a)} className="group block w-full text-left" aria-label={`${a.title}, ${a.artist}`}>
                <div className="aspect-[4/5] overflow-hidden rounded-xl border border-line bg-sunken">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={a.src} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" style={{ objectPosition: a.focus }} />
                </div>
                <p className="mt-1.5 line-clamp-2 font-display text-[0.95rem] leading-snug">{a.title}</p>
                <p className="line-clamp-1 text-[12px] text-muted">{a.artist}</p>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal open={!!sel} onClose={() => setSel(null)} title={sel?.title ?? ''} variant="sheet" wide>
        {sel && (
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sel.src} alt={`${sel.title}, ${sel.artist}`} className="mx-auto max-h-[55dvh] w-auto max-w-full rounded-lg" />
            <p className="mt-3 font-display text-lg">{sel.title}</p>
            <p className="text-sm text-muted">{sel.artist}{sel.year ? `, ${sel.year}` : ''}</p>
            <p className="mt-1 text-[12px] text-muted">Licencia: {sel.license}</p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <a className="btn" href={sel.sourceUrl} target="_blank" rel="noreferrer noopener">Ver en Wikimedia Commons</a>
              <a className="btn" href={fullResUrl(sel)} target="_blank" rel="noreferrer noopener">Abrir en máxima resolución</a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
