'use client';
import { useState } from 'react';
import type { Father } from '@bc/shared';
import { artForAny } from '@/lib/art';
import { artImgAttrs } from '@/lib/artHd';
import { withBase } from '@/lib/base';
import { safeHttpUrl } from '@/lib/safeUrl';

export interface PortraitInfo {
  src: string;
  artist: string;
  license: string;
  sourceUrl: string;
  title?: string;
  year?: string;
  focus?: string;
}

/**
 * Retrato de un padre: primero el arte del santoral (`saint:<id>`, aparece en cuanto se integra),
 * luego su retrato propio (`/portraits/<id>.webp`, solo dominio público o CC0) y, si no hay, nada.
 */
export function portraitFor(f: Pick<Father, 'saintId' | 'portrait'>): PortraitInfo | null {
  if (f.saintId) {
    const a = artForAny([`saint:${f.saintId}`]);
    if (a) return { src: a.src, artist: a.artist, license: a.license, sourceUrl: a.sourceUrl, title: a.title, year: a.year, focus: a.focus };
  }
  const p = f.portrait;
  if (p && p.src.startsWith('/')) {
    return { src: withBase(p.src), artist: p.artist, license: p.license, sourceUrl: p.sourceUrl, title: p.title, year: p.year };
  }
  return null;
}

function initials(name: string): string {
  const words = name.replace(/^(San|Santa|Santos)\s+/i, '').split(/\s+/).filter(Boolean);
  return (words[0]?.[0] ?? '?').toUpperCase();
}

/** Miniatura redonda para la lista (sin crédito: el crédito va en la ficha). */
export function FatherAvatar({ father, size = 48 }: { father: Father; size?: number }) {
  const [failed, setFailed] = useState(false);
  const p = portraitFor(father);
  const style = { width: size, height: size };
  if (p && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={p.src}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="shrink-0 rounded-full border border-line bg-sunken object-cover"
        style={{ ...style, objectPosition: p.focus ?? 'center 20%' }}
      />
    );
  }
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-full border border-line bg-sunken font-display text-[1.1rem] text-muted" style={style}>
      {initials(father.name)}
    </span>
  );
}

/** Retrato grande de la ficha con autor y licencia. */
export function FatherPortraitFigure({ father }: { father: Father }) {
  const [failed, setFailed] = useState(false);
  const p = portraitFor(father);
  if (!p || failed) return null;
  const href = safeHttpUrl(p.sourceUrl);
  return (
    <figure className="mb-6 flex items-start gap-4" data-testid="father-portrait">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={p.src}
        {...artImgAttrs(p.src, '160px')}
        alt={`Retrato de ${father.name}`}
        decoding="async"
        onError={() => setFailed(true)}
        className="h-40 w-32 shrink-0 rounded-lg border border-line bg-sunken object-cover sm:h-48 sm:w-40"
        style={{ objectPosition: p.focus ?? 'center 20%' }}
      />
      <figcaption className="min-w-0 pt-1 text-[12.5px] leading-snug text-muted">
        {p.title && <span className="block italic">{p.title}{p.year ? ` (${p.year})` : ''}</span>}
        <span className="block">Autor: {p.artist}</span>
        <span className="block">
          Licencia: {p.license}
          {href && (
            <>
              {' · '}
              <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center text-accent underline hover:opacity-80">
                Origen de la imagen
              </a>
            </>
          )}
        </span>
      </figcaption>
    </figure>
  );
}
