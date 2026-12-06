'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GALLERY } from '@/lib/art';
import { useLiturgicalDay, useToday } from '@/hooks/useToday';
import { pickArt } from '@/lib/shareArt';
import { artBox, fetchHdArt, hdWidth, HD_FALLBACK_NOTICE } from '@/lib/shareArtHd';
import { FORMATS, renderQuoteImage, type ArtInput, type ImageFormat } from '@/lib/shareImage';
import type { Quote } from '@/lib/shareQuote';
import { STYLES, styleAllowsArt, wantsArt, type ImageState } from '@/lib/shareStyles';
import { ArtPicker } from './ArtPicker';
import { Seg } from './Seg';

export { DEFAULT_IMAGE_STATE, type ImageState } from '@/lib/shareStyles';

/** La vista previa se pinta a 1/3 del tamaño; solo la imagen final va a tamaño completo. */
const PREVIEW_SCALE = 1 / 3;
// La imagen final puede tardar más: espera el cuadro HD (la descarga tiene su propio límite de 8 s).
const HD_WAIT_MS = 9000;
const HD_PREFETCH_DELAY_MS = 800;

const FORMAT_OPTIONS = (Object.keys(FORMATS) as ImageFormat[]).map((id) => ({ id, label: FORMATS[id].label }));

interface Photo {
  bitmap: ImageBitmap | HTMLImageElement;
  url?: string;
}

/** Carga una foto del teléfono solo en local: se revoca el URL al terminar. */
async function loadPhoto(file: File): Promise<Photo> {
  try {
    return { bitmap: await createImageBitmap(file, { imageOrientation: 'from-image' }) };
  } catch {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    await img.decode();
    URL.revokeObjectURL(url);
    return { bitmap: img };
  }
}

interface Props {
  quote: Quote;
  book: string;
  bookName: string;
  verseNumber: number | null;
  state: ImageState;
  onChange: (s: ImageState) => void;
  /** Entrega la función que genera la imagen final (tamaño completo, cuadro en alta calidad si llega) */
  onFinal: (make: ((onStep?: (step: FinalStep) => void) => Promise<{ blob: Blob; notice?: string }>) | null) => void;
}

/** Vista previa en vivo de la imagen (se regenera al cambiar estilo, formato o cuadro). */
/** Pasos de la imagen final, para la barra de progreso. */
export type FinalStep = 'hd' | 'render';

export function ImagePreview({ quote, book, bookName, verseNumber, state, onChange, onFinal }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [overflow, setOverflow] = useState(false);
  const [error, setError] = useState(false);
  const [picking, setPicking] = useState(false);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [focusY, setFocusY] = useState(0.5);
  const drag = useRef<{ y: number; f: number } | null>(null);
  const today = useToday();
  const lit = useLiturgicalDay(today);

  useEffect(() => () => { if (photo && 'close' in photo.bitmap) photo.bitmap.close(); }, [photo]);

  const needsArt = wantsArt(state);
  const work = useMemo(() => (state.artSrc ? GALLERY.find((w) => w.src === state.artSrc) ?? null : null) ?? pickArt(book, state.artOffset), [book, state.artOffset, state.artSrc]);
  // Cuadro en alta calidad: solo en memoria y solo para la imagen final. La vista previa usa siempre el .webp local.
  const hdRef = useRef<{ key: string; ctl: AbortController; promise: Promise<ImageBitmap | null> } | null>(null);
  const box = needsArt && !photo && work ? artBox(state.style, state.format) : null;
  const hdKey = work && box ? `${work.src}|${box.w}x${box.h}` : '';
  const dropHd = () => {
    const cur = hdRef.current;
    if (!cur) return;
    cur.ctl.abort();
    void cur.promise.then((b) => b?.close());
    hdRef.current = null;
  };
  // Descarga en segundo plano en cuanto se fija el cuadro (no repinta la vista previa).
  useEffect(() => {
    if (!work || !box || !hdKey) return dropHd();
    if (hdRef.current?.key === hdKey) return;
    dropHd();
    const ctl = new AbortController();
    const promise = (async () => {
      try {
        await new Promise((res) => setTimeout(res, HD_PREFETCH_DELAY_MS));
        if (ctl.signal.aborted) return null;
        const local = new Image();
        local.src = work.src;
        await local.decode();
        const r = await fetchHdArt(work, hdWidth(box, local.naturalWidth / local.naturalHeight), { online: navigator.onLine, signal: ctl.signal });
        if (!r.ok || ctl.signal.aborted) return null;
        const bmp = await createImageBitmap(r.blob);
        if (ctl.signal.aborted) {
          bmp.close();
          return null;
        }
        return bmp;
      } catch {
        return null;
      }
    })();
    hdRef.current = { key: hdKey, ctl, promise };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hdKey]);
  useEffect(() => dropHd, []);

  const art: ArtInput | null = !needsArt ? null : photo ? { kind: 'photo', bitmap: photo.bitmap, focusY } : work ? { kind: 'work', work } : null;
  const artKey = art ? (art.kind === 'photo' ? `photo:${focusY.toFixed(2)}` : art.work.src) : '';

  const input = (a: ArtInput | null, scale: number) => ({
    body: quote.body, referenceLine: quote.referenceLine, notices: quote.notices, versionLabel: quote.versionLabel,
    format: state.format, style: state.style, dark: state.dark, art: a, bookName, verseNumber, liturgicalColor: lit?.color ?? null, scale,
  });
  const inputRef = useRef(input);
  inputRef.current = input;
  const artRef = useRef(art);
  artRef.current = art;

  // Imagen final a tamaño completo: usa el cuadro HD si llega a tiempo (o ya llegó); si no, el local.
  const makeFinal = useCallback(async (onStep?: (step: FinalStep) => void): Promise<{ blob: Blob; notice?: string }> => {
    const a = artRef.current;
    let hdBmp: ImageBitmap | null = null;
    let failed = false;
    const cur = hdRef.current;
    if (a?.kind === 'work' && cur) {
      onStep?.('hd');
      // Si el HD no llega a tiempo se usa el cuadro local.
      const late = Symbol('late');
      const r = await Promise.race([cur.promise, new Promise<typeof late>((res) => setTimeout(() => res(late), HD_WAIT_MS))]);
      hdBmp = r === late ? null : (r as ImageBitmap | null);
      failed = r !== late && !hdBmp && !cur.ctl.signal.aborted;
    }
    onStep?.('render');
    // Deja pintar la barra antes del trabajo pesado del lienzo.
    await new Promise((res) => setTimeout(res, 30));
    const { blob } = await renderQuoteImage(inputRef.current(a?.kind === 'work' && hdBmp ? { ...a, hd: hdBmp } : a, 1));
    return failed ? { blob, notice: HD_FALLBACK_NOTICE } : { blob };
  }, []);
  useEffect(() => {
    onFinal(makeFinal);
    return () => onFinal(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [makeFinal]);

  // Vistas previas ya hechas: se guardan en memoria mientras la hoja está abierta, así volver a un estilo es instantáneo.
  const previews = useRef(new Map<string, { url: string; overflow: boolean }>());
  useEffect(() => () => {
    previews.current.forEach((p) => URL.revokeObjectURL(p.url));
    previews.current.clear();
  }, []);
  const previewKey = [quote.body, quote.referenceLine, quote.notices.join('|'), quote.versionLabel, state.format, state.style, state.dark, artKey, bookName, verseNumber, lit?.color].join('§');

  useEffect(() => {
    const hit = previews.current.get(previewKey);
    if (hit) {
      setUrl(hit.url);
      setOverflow(hit.overflow);
      setError(false);
      return;
    }
    let cancelled = false;
    const key = previewKey;
    // Fotos (al arrastrar el encuadre) esperan un poco; los demás cambios se pintan casi al instante.
    const timer = setTimeout(() => {
      renderQuoteImage(inputRef.current(art, PREVIEW_SCALE))
        .then(({ blob, overflow: o }) => {
          const made = URL.createObjectURL(blob);
          previews.current.set(key, { url: made, overflow: o });
          if (cancelled) return;
          setUrl(made);
          setOverflow(o);
          setError(false);
        })
        .catch(() => {
          if (cancelled) return;
          setError(true);
        });
    }, art?.kind === 'photo' ? 200 : 30);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey]);

  const { w, h } = FORMATS[state.format];
  const set = (p: Partial<ImageState>) => onChange({ ...state, ...p });
  const styleInfo = STYLES.find((s) => s.id === state.style)!;
  const draggable = !!photo && needsArt;

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const p = await loadPhoto(file);
      setPhoto(p);
      setFocusY(0.5);
    } catch {
      setError(true);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-center rounded-xl bg-sunken p-3">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt={`Vista previa: ${quote.referenceLine}`}
            width={w}
            height={h}
            draggable={false}
            className={`max-h-[42dvh] w-auto max-w-full rounded-lg shadow-lift ${draggable ? 'cursor-grab touch-none' : ''}`}
            onPointerDown={(e) => { if (draggable) { drag.current = { y: e.clientY, f: focusY }; e.currentTarget.setPointerCapture(e.pointerId); } }}
            onPointerMove={(e) => { if (drag.current) setFocusY(Math.min(1, Math.max(0, drag.current.f - ((e.clientY - drag.current.y) / e.currentTarget.clientHeight) * 1.5))); }}
            onPointerUp={() => { drag.current = null; }}
            onPointerCancel={() => { drag.current = null; }}
          />
        ) : (
          <div className="grid h-40 place-items-center text-sm text-muted">{error ? 'No se pudo generar la imagen.' : 'Preparando la imagen…'}</div>
        )}
      </div>
      {overflow && (
        <p role="alert" className="rounded-lg bg-warn/10 px-3 py-2 text-sm text-warn">
          El pasaje es demasiado largo para este formato y se ha recortado. Acorta la selección o elige Historia 9:16.
        </p>
      )}
      <Seg label="Formato" value={state.format} options={FORMAT_OPTIONS} onChange={(format) => set({ format })} />
      <div>
        <p className="mb-1 text-sm font-medium text-muted">Estilo</p>
        <div role="group" aria-label="Estilo" className="grid grid-cols-3 gap-1.5">
          {STYLES.map((s) => (
            <button key={s.id} type="button" aria-pressed={state.style === s.id} onClick={() => set({ style: s.id })} className={`min-h-[40px] rounded-lg px-1 text-[13px] font-medium transition-colors ${state.style === s.id ? 'bg-accent/20 text-fg ring-1 ring-accent/60' : 'bg-sunken text-muted'}`}>
              {s.label}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs text-muted">{styleInfo.hint}</p>
      </div>
      {state.style === 'monastico' && (
        <Seg label="Tono" value={state.dark ? 'n' : 'b'} options={[{ id: 'b', label: 'Blanco' }, { id: 'n', label: 'Negro' }]} onChange={(v) => set({ dark: v === 'n' })} />
      )}
      {styleAllowsArt(state.style) && (
        <Seg label="Cuadro" value={state.useArt ? 'si' : 'no'} options={[{ id: 'no', label: 'Sin cuadro' }, { id: 'si', label: 'Con cuadro' }]} onChange={(v) => set({ useArt: v === 'si' })} />
      )}
      {needsArt && (
        <div className="flex flex-col gap-2 text-sm">
          <p className="min-w-0 truncate text-muted">{photo ? 'Tu foto (solo en este dispositivo, sin crédito)' : work ? `${work.title} — ${work.artist}` : ''}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={() => { setPhoto(null); set({ artSrc: null, artOffset: state.artOffset + 1 }); }}>Cambiar cuadro</button>
            <button type="button" className="btn" aria-expanded={picking} onClick={() => setPicking((p) => !p)}>Elegir cuadro</button>
            <label className="btn cursor-pointer">
              Mi foto
              <input type="file" accept="image/*" className="sr-only" data-testid="photo-input" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            {photo && <button type="button" className="btn" onClick={() => setPhoto(null)}>Quitar foto</button>}
          </div>
          {photo && (
            <label className="flex items-center gap-2 text-muted">
              <span className="shrink-0">Encuadre</span>
              <input type="range" min={0} max={100} value={Math.round(focusY * 100)} onChange={(e) => setFocusY(Number(e.target.value) / 100)} className="w-full" aria-label="Encuadre vertical de la foto" />
            </label>
          )}
          {picking && <ArtPicker selected={photo ? null : work?.src} onPick={(a) => { setPhoto(null); set({ artSrc: a.src }); setPicking(false); }} onClose={() => setPicking(false)} />}
        </div>
      )}
    </div>
  );
}
