'use client';
/** Piezas de resultados de la búsqueda bíblica: pasajes por referencia y acciones por versículo. */
import Link from 'next/link';
import { useState } from 'react';
import { buildQuote, loadQuoteOptions, superscript, type QuoteVerse, type QuoteVersionMeta } from '@/lib/shareQuote';
import { copyText, shareText } from '@/lib/share';
import { readerHref } from '@/lib/links';
import type { PassageResult } from '@/lib/search/passages';
import { toast, toastError } from '@/lib/toast';
import { hapticFor } from '@/lib/native/haptics';
import { CopyCheck } from '@/components/ui/ActionIcons';

/** Botones «Copiar» y «Compartir» de una cita (usa las opciones de cita que el usuario ya eligió en el lector). */
export function QuoteButtons({ verses, meta, reference }: { verses: QuoteVerse[]; meta: QuoteVersionMeta; reference: string }) {
  const [copied, setCopied] = useState(false);
  const quote = () => buildQuote(verses, meta, loadQuoteOptions(), reference);
  const flash = (s: string, ok = true) => {
    if (!s) return;
    if (ok) toast(s);
    else toastError(s);
  };
  const confirmCopy = () => {
    setCopied(true);
    hapticFor('success');
    setTimeout(() => setCopied(false), 1400);
  };
  return (
    <span className="flex items-center gap-1 text-[13px]">
      <button type="button" className="rounded-md px-2 py-2 text-muted hover:bg-sunken hover:text-fg" onClick={async () => {
          if (await copyText(quote().text)) {
            confirmCopy();
            flash('Copiado');
          } else flash('No se pudo copiar', false);
        }}
      >
        <CopyCheck on={copied}>Copiar</CopyCheck>
      </button>
      <button
        type="button"
        className="rounded-md px-2 py-2 text-muted hover:bg-sunken hover:text-fg"
        onClick={async () => {
          const r = await shareText(quote().text, reference);
          flash(r === 'copied' ? 'Copiado' : r === 'failed' ? 'No se pudo compartir' : '', r !== 'failed');
        }}
      >
        Compartir
      </button>
    </span>
  );
}

/** Pasajes escritos como referencia («Jn 3,16; Sal 23»), con el texto completo como en BibleGateway. */
export function PassageList({ passages, metaOf }: { passages: PassageResult[]; metaOf: (code: string) => QuoteVersionMeta }) {
  return (
    <ul className="mb-6 flex flex-col gap-3" aria-label="Pasajes">
      {passages.map((p) => {
        const sameChapter = !p.ref.chapterEnd || p.ref.chapterEnd === p.ref.chapter;
        const href = readerHref({ v: p.version, b: p.ref.book, c: p.ref.chapter, vs: p.ref.verseStart ?? null, ve: sameChapter ? (p.ref.verseEnd ?? null) : null });
        const quoteVerses: QuoteVerse[] = p.verses.map((v) => ({ book: p.ref.book, chapter: v.chapter, verse: v.verse, text: v.text }));
        return (
          <li key={`${p.label}-${p.version}`} className="card-soft">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="h-section">
                {p.label} <span className="text-sm font-normal text-muted">· {p.version}</span>
              </h2>
              <Link href={href} className="text-[13px] font-semibold text-accent">
                Abrir en el lector
              </Link>
            </div>
            <p className="reading !text-base">
              {p.verses.map((v, i) => (
                <span key={`${v.chapter}-${v.verse}`}>
                  {(i === 0 || v.chapter !== p.verses[i - 1]!.chapter) && !sameChapter && <strong>{`${v.chapter}: `}</strong>}
                  <sup className="mr-0.5 text-[11px] text-muted">{superscript(v.verse)}</sup>
                  {v.text}{' '}
                </span>
              ))}
            </p>
            {p.truncated && (
              <p className="mt-1 text-sm text-muted">
                Pasaje largo: <Link href={href} className="text-accent underline">sigue leyendo en el lector</Link>.
              </p>
            )}
            <div className="mt-2 flex justify-end">
              <QuoteButtons verses={quoteVerses} meta={metaOf(p.version)} reference={p.label} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
