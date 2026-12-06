'use client';
import { useMemo, useState } from 'react';
import type { QuoteVerse, QuoteVersionMeta } from '@/lib/shareQuote';
import { QuoteSheet } from './QuoteSheet';

/** Botón «Citar / Compartir» para pasajes ya cargados (versículo y Evangelio del día). */
export function ShareVerseButton({ book, verses, version, reference }: { book: string; verses: { chapter: number; verse: number; text: string }[]; version: QuoteVersionMeta; reference: (long: boolean) => string }) {
  const [open, setOpen] = useState(false);
  const qv = useMemo<QuoteVerse[]>(() => verses.map((v) => ({ book, chapter: v.chapter, verse: v.verse, text: v.text })), [book, verses]);
  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>
        Citar / Compartir
      </button>
      <QuoteSheet open={open} onClose={() => setOpen(false)} verses={qv} version={version} referenceOverride={reference} />
    </>
  );
}
