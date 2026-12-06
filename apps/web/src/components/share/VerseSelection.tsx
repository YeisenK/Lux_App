'use client';
import { useMemo, useState } from 'react';
import { usePersonal } from '@/hooks/usePersonal';
import { copyText } from '@/lib/share';
import { buildQuote, loadQuoteOptions, quoteReference, type QuoteVerse, type QuoteVersionMeta } from '@/lib/shareQuote';
import { QuoteSheet } from './QuoteSheet';
import { SelectionBar } from './SelectionBar';

/** Barra de selección + hoja «Citar» para los versículos elegidos en el lector. */
export function VerseSelection({ verses, version, onClear }: { verses: QuoteVerse[]; version: QuoteVersionMeta; onClear: () => void }) {
  const store = usePersonal();
  const [sheet, setSheet] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const sorted = useMemo(() => [...verses].sort((a, b) => a.chapter - b.chapter || a.verse - b.verse), [verses]);
  if (!verses.length) return null;

  const flash = (m: string) => {
    setStatus(m);
    setTimeout(() => setStatus(null), 2200);
  };
  const bookmark = async () => {
    const f = sorted[0]!;
    await store.addBookmark({ version: version.code, book: f.book, chapter: f.chapter, verse: f.verse });
  };
  return (
    <>
      {!sheet && (
        <SelectionBar
          count={verses.length}
          reference={quoteReference(sorted, false)}
          status={status}
          onCite={() => setSheet(true)}
          onCopy={() => void copyText(buildQuote(sorted, version, loadQuoteOptions()).text).then((ok) => flash(ok ? 'Copiado' : 'No se pudo copiar'))}
          onBookmark={() => void bookmark().then(() => flash('Marcador guardado'), () => flash('No se pudo guardar'))}
          onCancel={onClear}
        />
      )}
      <QuoteSheet open={sheet} onClose={() => setSheet(false)} verses={sorted} version={version} onBookmark={bookmark} />
    </>
  );
}
