'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { copyText, saveImageToGallery, shareOrDownloadImage, shareText } from '@/lib/share';
import { lsGet, lsSet } from '@/lib/storage';
import { buildQuote, loadQuoteOptions, QUOTE_OPTIONS_KEY, type QuoteOptions, type QuoteVerse, type QuoteVersionMeta } from '@/lib/shareQuote';
import { Modal } from '../Modal';
import { getBook } from '@bc/shared';
import { persistedImageState, restoreImageState, type ImageState } from '@/lib/shareStyles';
import { ImagePreview, type FinalStep } from './ImagePreview';
import { Seg } from './Seg';

const IMG_KEY = 'lux.quoteImage';

interface Props {
  open: boolean;
  onClose: () => void;
  verses: QuoteVerse[];
  version: QuoteVersionMeta;
  /** Referencia ya formada (p. ej. rango con capítulos) en lugar de la calculada */
  referenceOverride?: (long: boolean) => string;
  onBookmark?: () => Promise<void>;
}

/** Hoja «Citar»: vista previa en vivo, opciones, copiar/compartir texto e imagen. */
export function QuoteSheet({ open, onClose, verses, version, referenceOverride, onBookmark }: Props) {
  const [opts, setOpts] = useState<QuoteOptions>(loadQuoteOptions);
  const [img, setImg] = useState<ImageState>(() => restoreImageState(lsGet<unknown>(IMG_KEY, {})));
  const [tab, setTab] = useState<'text' | 'image'>('text');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const makeFinal = useRef<((onStep?: (step: FinalStep) => void) => Promise<{ blob: Blob; notice?: string }>) | null>(null);
  const [progress, setProgress] = useState<{ label: string; target: number; kind: 'share' | 'save' } | null>(null);

  const quote = useMemo(() => buildQuote(verses, version, opts, referenceOverride?.(opts.longRef)), [verses, version, opts, referenceOverride]);
  if (!open || !verses.length) return null;

  const setO = (p: Partial<QuoteOptions>) => {
    const n = { ...opts, ...p };
    setOpts(n);
    lsSet(QUOTE_OPTIONS_KEY, n);
  };
  const setI = (s: ImageState) => {
    setImg(s);
    lsSet(IMG_KEY, persistedImageState(s));
  };
  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    try {
      setMsg(await fn());
    } catch {
      setMsg('No se pudo completar la acción.');
    } finally {
      setBusy(false);
    }
  };
  const runImage = (kind: 'share' | 'save') => run(async () => {
    if (!makeFinal.current) return 'La imagen aún no está lista.';
    setMsg(null);
    setProgress({ label: 'Preparando la imagen…', target: 15, kind });
    try {
      const { blob, notice } = await makeFinal.current((step) =>
        setProgress(step === 'hd' ? { label: 'Descargando el cuadro en alta calidad…', target: 60, kind } : { label: 'Componiendo la imagen…', target: 85, kind }),
      );
      let done: string;
      if (kind === 'share') {
        setProgress({ label: 'Abriendo para compartir…', target: 100, kind });
        done = (await shareOrDownloadImage(blob, fileName, quote.reference)) === 'shared' ? 'Imagen compartida' : 'Imagen descargada';
      } else {
        setProgress({ label: 'Guardando en la galería…', target: 100, kind });
        try {
          done = (await saveImageToGallery(blob, fileName)) === 'gallery' ? 'Imagen guardada en la galería (Pictures/Lux)' : 'Imagen descargada';
        } catch (e) {
          done = `No se pudo guardar la imagen: ${e instanceof Error && e.message ? e.message : 'error desconocido'}`;
        }
      }
      return notice ? `${done}. ${notice}` : done;
    } finally {
      setProgress(null);
    }
  });
  const fileName = `lux-${quote.reference.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')}.png`;
  const book = verses[0]!.book;
  const bookName = getBook(book)?.names.es ?? '';

  return (
    <Modal open onClose={onClose} title={`Citar · ${quote.reference}`} wide>
      <div className="flex flex-col gap-4">
        <div role="tablist" aria-label="Qué compartir" className="grid grid-cols-2 rounded-full bg-sunken p-1">
          {(['text', 'image'] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => { setTab(t); setMsg(null); }} className={`min-h-[40px] rounded-full text-[13px] font-medium transition-colors ${tab === t ? 'bg-accent/20 text-fg ring-1 ring-accent/60' : 'text-muted'}`}>
              {t === 'text' ? 'Texto' : 'Imagen'}
            </button>
          ))}
        </div>

        {tab === 'text' ? (
          <>
            <blockquote data-testid="quote-preview" className="reading max-h-[34dvh] overflow-y-auto whitespace-pre-line border-l-2 border-line pl-4 !text-[1.02rem]">
              {quote.text}
            </blockquote>
            <div className="grid grid-cols-2 gap-3">
              <Seg label="Números de versículo" value={opts.numbers ? 'si' : 'no'} options={[{ id: 'no', label: 'Sin' }, { id: 'si', label: 'Con' }]} onChange={(v) => setO({ numbers: v === 'si' })} />
              <Seg label="Comillas" value={opts.quotes} options={[{ id: 'guillemets', label: '« »' }, { id: 'curly', label: '“ ”' }]} onChange={(quotes) => setO({ quotes })} />
              <Seg label="Referencia" value={opts.longRef ? 'larga' : 'corta'} options={[{ id: 'corta', label: 'Jn 3,16' }, { id: 'larga', label: 'Juan 3,16' }]} onChange={(v) => setO({ longRef: v === 'larga' })} />
              <Seg label="Versión" value={opts.includeVersion ? 'si' : 'no'} options={[{ id: 'si', label: `Con ${version.code}` }, { id: 'no', label: 'Sin' }]} onChange={(v) => setO({ includeVersion: v === 'si' })} />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void run(async () => {
                const r = await shareText(quote.text, quote.reference);
                return r === 'copied' ? 'Copiado (compartir no disponible)' : r === 'failed' ? 'No se pudo compartir' : 'Compartido';
              })}>
                Compartir texto
              </button>
              <button type="button" className="btn" disabled={busy} onClick={() => void run(async () => ((await copyText(quote.text)) ? 'Copiado' : 'No se pudo copiar'))}>
                Copiar
              </button>
              <button type="button" className="btn" disabled={busy} onClick={() => void run(async () => ((await copyText(quote.referenceLine)) ? 'Referencia copiada' : 'No se pudo copiar'))}>
                Copiar referencia
              </button>
              {onBookmark && (
                <button type="button" className="btn" disabled={busy} onClick={() => void run(async () => { await onBookmark(); return 'Marcador guardado'; })}>
                  Marcador
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <ImagePreview quote={quote} book={book} bookName={bookName} verseNumber={verses.length === 1 ? verses[0]!.verse : null} state={img} onChange={setI} onFinal={(f) => (makeFinal.current = f)} />
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void runImage('share')}>
                {progress?.kind === 'share' ? 'Preparando…' : 'Compartir imagen'}
              </button>
              <button type="button" className="btn" disabled={busy} onClick={() => void runImage('save')}>
                {progress?.kind === 'save' ? 'Guardando…' : 'Guardar imagen'}
              </button>
            </div>
            {progress && <ShareProgress label={progress.label} target={progress.target} />}
          </>
        )}
        <p role="status" aria-live="polite" className="min-h-5 text-sm text-muted">{msg}</p>
      </div>
    </Modal>
  );
}

/** Barra de progreso de la imagen final: avanza sola hacia el objetivo de cada paso para que se note que trabaja. */
function ShareProgress({ label, target }: { label: string; target: number }) {
  const [pct, setPct] = useState(4);
  useEffect(() => {
    const id = setInterval(() => setPct((p) => (p >= target - 1 ? p : p + Math.max(0.4, (target - p) * 0.08))), 120);
    return () => clearInterval(id);
  }, [target]);
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} data-testid="share-progress">
      <div className="h-1.5 w-full overflow-hidden rounded-sm bg-sunken">
        <div className="h-full bg-accent transition-[width] duration-150 ease-out" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-muted">{label}</p>
    </div>
  );
}
