'use client';
import type { Verse as VerseDto } from '@/lib/types';
import type { QuoteVerse } from '@/lib/shareQuote';

/** Versículos de un capítulo; tocar uno lo añade o quita de la selección (`onPick`). */
export function VerseText({ verses, book, chapter, selected, highlight, highlightEnd, onPick }: { verses: VerseDto[]; book: string; chapter: number; selected?: Set<string>; highlight?: number | null; highlightEnd?: number | null; onPick: (v: QuoteVerse) => void }) {
  return (
    <div className="reading">
      {verses.map((v) => {
        const pick = () => onPick({ book, chapter, verse: v.verse, text: v.text });
        const on = selected?.has(`${book}.${chapter}.${v.verse}`) ?? false;
        return (
          <span
            key={v.verse}
            id={`v-${v.verse}`}
            role="button"
            tabIndex={0}
            aria-pressed={on}
            aria-label={`Versículo ${v.verse}: ${on ? 'quitar de la selección' : 'seleccionar'}`}
            onClick={pick}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                pick();
              }
            }}
            className={`cursor-pointer scroll-mt-32 rounded transition-colors hover:bg-sunken ${on ? 'underline decoration-accent decoration-2 underline-offset-4 bg-accent/15' : ''} ${highlight && v.verse >= highlight && v.verse <= (highlightEnd ?? highlight) ? 'verse-hl' : ''}`}
          >
            <sup className="verse-num">{v.verse}</sup>
            {v.text}{' '}
          </span>
        );
      })}
    </div>
  );
}
