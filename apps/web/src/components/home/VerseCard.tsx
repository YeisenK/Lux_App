'use client';
/** Tarjeta de Inicio «Versículo del día» (grande y pequeña). */
import Link from 'next/link';
import { useDailyVerse } from '@/hooks/useDailyVerse';
import { firstWords } from '@/lib/daily/select';

function Quote({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 32 24" className={className} aria-hidden fill="currentColor">
      <path d="M0 24V13.6C0 5.9 4.2 1.4 12.6 0l1.3 3.2C9.4 4.5 7.1 7 6.8 10.8H13V24H0Zm19 0V13.6C19 5.9 23.2 1.4 31.6 0l1.3 3.2c-4.5 1.3-6.8 3.8-7.1 7.6H32V24H19Z" />
    </svg>
  );
}

export function VerseCard() {
  const q = useDailyVerse();
  const v = q.data;
  if (!v)
    return (
      <Link href="/descargas/" className="tap card-soft mb-8 block" data-testid="verse-card">
        <span className="label-lit">Versículo del día</span>
        <span className="mt-1 block text-[14px] text-muted">{q.isLoading ? 'Cargando…' : 'Descarga una Biblia y el ciclo del versículo del día en Descargas.'}</span>
      </Link>
    );
  return (
    <Link href={v.href} className="tap relative mb-8 block overflow-hidden rounded-lg border border-line bg-gradient-to-br from-surface to-sunken px-5 pb-5 pt-6" data-testid="verse-card" aria-label={`Versículo del día: ${v.ref}`}>
      <Quote className="absolute right-4 top-4 h-10 w-12 text-lit-text/15" />
      <p className="label-lit">Versículo del día</p>
      <p className="mt-3 font-serif text-[1.22rem] leading-relaxed text-fg">{firstWords(v.text, 260)}</p>
      <div className="mt-4 flex items-center gap-3">
        <span className="h-px w-6 bg-lit-text/60" aria-hidden />
        <span className="text-[14px] font-semibold text-lit-text">{v.ref}</span>
        <span className="text-[12px] text-muted">{v.version}</span>
      </div>
    </Link>
  );
}

export function SmallVerse() {
  const v = useDailyVerse().data;
  return (
    <Link href={v?.href ?? '/hoy/'} className="tap relative block aspect-[5/4] overflow-hidden rounded-md border border-line bg-gradient-to-br from-surface to-sunken p-3" data-testid="verse-card-small">
      <Quote className="absolute right-2.5 top-2.5 h-5 w-6 text-lit-text/20" />
      <span className="block text-[11px] font-semibold text-lit-text">Versículo del día</span>
      {v ? (
        <>
          <span className="mt-1.5 line-clamp-3 font-serif text-[13.5px] leading-snug text-fg">{v.text}</span>
          <span className="absolute inset-x-3 bottom-2.5 truncate text-[12px] font-semibold text-lit-text">{v.ref}</span>
        </>
      ) : (
        <span className="mt-1.5 block text-[12px] text-muted">Toca para ver Hoy</span>
      )}
    </Link>
  );
}
