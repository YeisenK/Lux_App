'use client';
import { useMemo, useState } from 'react';
import { GALLERY, type GalleryWork } from '@/lib/art';

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Cuadrícula de miniaturas (carga perezosa) con buscador por título o autor. */
export function ArtPicker({ selected, onPick, onClose }: { selected?: string | null; onPick: (w: GalleryWork) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const n = norm(q.trim());
    return GALLERY.filter((a) => !n || norm(`${a.title} ${a.artist}`).includes(n));
  }, [q]);
  return (
    <div className="flex flex-col gap-2" data-testid="art-picker">
      <div className="flex items-center gap-2">
        <input type="search" className="input min-w-0 flex-1" placeholder="Buscar por título o autor" aria-label="Buscar cuadro por título o autor" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="btn shrink-0" onClick={onClose}>Cerrar</button>
      </div>
      {list.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">Sin resultados.</p>
      ) : (
        <ul className="grid max-h-[38dvh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
          {list.map((a) => (
            <li key={a.src}>
              <button type="button" onClick={() => onPick(a)} aria-label={`${a.title}, ${a.artist}`} aria-pressed={selected === a.src} className={`block w-full rounded-lg text-left ${selected === a.src ? 'ring-2 ring-accent' : ''}`}>
                <div className="aspect-[4/5] overflow-hidden rounded-lg border border-line bg-sunken">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={a.src} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" style={{ objectPosition: a.focus }} />
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] leading-tight text-muted">{a.title}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
