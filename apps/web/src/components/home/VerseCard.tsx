'use client';
/** Tarjeta de Inicio «Versículo del día» (grande y pequeña). */
import { Skeleton } from '../ui';
import Link from 'next/link';
import '../espacio/espacio.css';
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
      <Link href="/descargas/" className="esp-press card-soft mb-8 block" data-testid="verse-card">
        <span className="label-lit">Versículo del día</span>
        {q.isLoading ? (
          <span role="status" className="mt-2 block space-y-2"><span className="sr-only">Cargando…</span><Skeleton className="skeleton-text w-full" /><Skeleton className="skeleton-text w-2/3" /></span>
        ) : (
          <span className="mt-1 block text-[14px] text-muted">Descarga una Biblia y el ciclo del versículo del día en Descargas.</span>
        )}
      </Link>
    );
  return (
    <Link href={v.href} className="esp-press relative mb-8 block overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-surface to-sunken px-5 pb-5 pt-6 shadow-[0_1px_2px_rgb(0_0_0/0.08),0_8px_24px_-12px_rgb(0_0_0/0.25)]" data-testid="verse-card" aria-label={`Versículo del día: ${v.ref}`}>
      <div className="esp-grain pointer-events-none absolute inset-0" aria-hidden />
      <span className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-lit" aria-hidden />
      <Quote className="absolute right-4 top-4 h-10 w-12 text-lit-text/15" />
      <p className="label-lit relative">Versículo del día</p>
      <p className="relative mt-3 font-serif text-[1.25rem] leading-[1.6] tracking-[0.005em] text-fg [text-wrap:pretty]">{firstWords(v.text, 260)}</p>
      <div className="relative mt-4 flex items-center gap-3">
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
    <Link href={v?.href ?? '/hoy/'} className="esp-press relative block aspect-[5/4] overflow-hidden rounded-xl border border-line bg-gradient-to-br from-surface to-sunken p-3 shadow-sm" data-testid="verse-card-small">
      <span className="esp-grain pointer-events-none absolute inset-0" aria-hidden />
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
