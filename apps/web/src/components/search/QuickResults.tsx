'use client';
/** Piezas de la búsqueda rápida: «Mejor resultado», tarjeta «Abrir libro» y avisos de lo que se entendió. */
import Link from 'next/link';
import { type BookGuess, type CanonBook } from '@bc/shared';
import type { PrayerSearchResult } from '@/lib/prayers/search';
import type { BookChoice } from '@/lib/search/resolve';
import { readerHref } from '@/lib/links';
import { SacredIcon } from '../icons/Sacred';

/** Alternativas como cápsulas: «¿O querías decir…?» */
function Choices({ label, items, onPick }: { label: string; items: { key: string; text: string; href?: string }[]; onPick?: (key: string) => void }) {
  if (!items.length) return null;
  const cls = 'tap inline-flex min-h-[44px] items-center rounded-full border border-line bg-surface px-3.5 text-[14px] font-medium text-fg hover:bg-sunken/60';
  return (
    <div role="group" aria-label={label} className="mt-2 flex flex-wrap items-center gap-2">
      <span className="text-[13px] text-muted">{label}</span>
      {items.map((it) =>
        it.href ? (
          <Link key={it.key} href={it.href} className={cls}>
            {it.text}
          </Link>
        ) : (
          <button key={it.key} type="button" onClick={() => onPick?.(it.key)} className={cls}>
            {it.text}
          </button>
        ),
      )}
    </div>
  );
}

/** Aviso sobre una cita adivinada («jua 3» → Juan 3) con las alternativas cuando el prefijo es ambiguo. */
export function ReferenceNote({ guess, alternatives, onPick }: { guess: BookGuess; alternatives: BookChoice[]; onPick: (q: string) => void }) {
  const fuzzy = guess.how === 'fuzzy';
  return (
    <div className="mb-4 rounded-lg bg-sunken/60 px-4 py-3" aria-live="polite">
      <p className="text-[14px]">
        {fuzzy ? '¿Quisiste decir ' : 'Se entendió como '}
        <strong>{guess.chosen.names.es} {guess.rest}</strong>
        {fuzzy ? '?' : '.'}
      </p>
      <Choices label="¿O querías…?" items={alternatives.map((a) => ({ key: a.q, text: a.q }))} onPick={onPick} />
    </div>
  );
}

/** Mejor coincidencia entre oraciones y novenas: grande y arriba del todo. */
export function BestResultCard({ result }: { result: PrayerSearchResult }) {
  return (
    <section aria-labelledby="best-result" className="mb-6">
      <h2 id="best-result" className="eyebrow mb-2">Mejor resultado</h2>
      <Link href={result.href} className="tap card-soft flex min-h-[64px] items-start gap-3 !p-4 hover:bg-sunken/60">
        <span className="mt-0.5 shrink-0 text-accent"><SacredIcon name={result.kind === 'novena' ? 'candle' : 'hands'} size={24} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold">{result.title}</span>
          <span className="block text-[13px] text-muted">{result.subtitle}</span>
          {/* snippetHtml ya viene escapado (renderSnippet) */}
          <span className="mt-1 line-clamp-2 text-[14px] leading-snug text-muted [&_mark]:rounded [&_mark]:bg-mark/55 [&_mark]:text-fg" dangerouslySetInnerHTML={{ __html: result.snippetHtml }} />
        </span>
      </Link>
    </section>
  );
}

/** «Abrir Juan»: libro escrito solo. Va encima de los resultados de texto, sin quitarles la búsqueda. */
export function BookCard({ book, version, how, alternatives }: { book: CanonBook; version: string | null; how: 'exact' | 'prefix' | 'fuzzy'; alternatives: BookChoice[] }) {
  return (
    <section aria-labelledby="book-card" className="mb-6">
      <h2 id="book-card" className="sr-only">Libro de la Biblia</h2>
      <Link href={readerHref({ v: version, b: book.osis, c: 1 })} className="tap card-soft flex min-h-[64px] items-center gap-3 !p-4 hover:bg-sunken/60">
        <span className="shrink-0 text-accent"><SacredIcon name="cross" size={24} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold">Abrir {book.names.es}</span>
          <span className="block text-[13px] text-muted">{how === 'fuzzy' ? '¿Quisiste decir este libro? · ' : ''}{book.testament === 'OT' ? 'Antiguo' : 'Nuevo'} Testamento · {book.vulgateChapters} {book.vulgateChapters === 1 ? 'capítulo' : 'capítulos'}</span>
        </span>
        <span aria-hidden className="text-muted">→</span>
      </Link>
      <Choices label="O abrir:" items={alternatives.map((a) => ({ key: a.book.osis, text: a.book.names.es, href: readerHref({ v: version, b: a.book.osis, c: 1 }) }))} />
    </section>
  );
}
