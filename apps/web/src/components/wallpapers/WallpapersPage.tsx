'use client';
/**
 * /fondos/: fondos de pantalla de santos, la Virgen, Cristo y la batalla espiritual.
 * Se descargan uno a uno (no vienen en la app); en Android se pueden poner directamente como fondo.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { registerModal } from '@/lib/native/modalStack';
import { canSetWallpaper, setWallpaperNative, type WallpaperTarget } from '@/lib/native/wallpaper';
import { saveImageToGallery } from '@/lib/share';
import {
  downloadWallpaper,
  downloadedIds,
  formatMB,
  getWallpaperBlob,
  loadWallpaperCatalog,
  removeAllWallpapers,
  removeWallpaper,
  localThumb,
  type Wallpaper,
} from '@/lib/wallpapers/catalog';
import { ArtImage, Banner, Tabs, EmptyState, ScreenHeader, Loading } from '../ui';
import { toast } from '@/lib/toast';
import { hapticFor } from '@/lib/native/haptics';
import { DownloadRing } from '@/components/ui/ActionIcons';
import { safeHttpUrl } from '@/lib/safeUrl';

const ALL = 'todos';
const licenseLabel = (l: string) => (/^Public domain/i.test(l) ? 'Dominio público' : l);
const MINE = 'descargados';

export function WallpapersPage() {
  const q = useQuery({ queryKey: ['wallpapers-catalog'], queryFn: () => loadWallpaperCatalog(), staleTime: 60 * 60 * 1000, retry: 1 });
  const [have, setHave] = useState<Set<string>>(new Set());
  const [cat, setCat] = useState(ALL);
  const [open, setOpen] = useState<Wallpaper | null>(null);
  const refresh = useCallback(() => void downloadedIds().then(setHave), []);
  useEffect(refresh, [refresh]);

  const catalog = q.data?.catalog;
  const items = useMemo(() => {
    const all = catalog?.items ?? [];
    if (cat === ALL) return all;
    if (cat === MINE) return all.filter((w) => have.has(w.id));
    return all.filter((w) => w.category === cat);
  }, [catalog, cat, have]);
  const usedBytes = (catalog?.items ?? []).filter((w) => have.has(w.id)).reduce((a, w) => a + w.bytes, 0);

  return (
    <div className="mx-auto max-w-3xl">
      <ScreenHeader back="/mas/" title="Fondos de pantalla" subtitle="Cuadros de dominio público en 1440 × 3120, la resolución de los Galaxy S Ultra. Se descargan aparte: solo ocupan espacio los que eliges." />

      {q.isLoading && <Loading variant="cards" rows={5}>Cargando el catálogo…</Loading>}
      {q.isError && (
        <EmptyState title="No se pudo cargar el catálogo" action={<button type="button" className="btn" onClick={() => void q.refetch()}>Reintentar</button>}>
          Revisa tu conexión a internet. Los fondos que descargues quedarán en tu dispositivo y se verán sin conexión.
        </EmptyState>
      )}
      {q.data?.offline && (
        <Banner tone="info" className="mb-4">
          No se pudo conectar con el servidor de fondos: puedes ver y usar los que ya descargaste.{' '}
          <button type="button" className="font-semibold underline underline-offset-2" onClick={() => void q.refetch()}>Reintentar</button>
        </Banner>
      )}

      {catalog && (
        <>
          <Tabs
            className="mb-4"
            variant="underline"
            semantics="filter"
            bleed
            label="Categoría"
            value={cat}
            onChange={setCat}
            options={[{ value: ALL, label: 'Todos' }, ...catalog.categories.map((c) => ({ value: c.id as string, label: c.title })), { value: MINE, label: <>Descargados <span className="num font-normal opacity-70">({have.size})</span></> }]}
          />

          {items.length === 0 && cat === MINE && <p className="card text-[14px] text-muted">Aún no has descargado ningún fondo. Toca uno para verlo y descargarlo.</p>}

          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4" data-testid="wallpaper-grid">
            {items.map((w) => (
              <li key={w.id}>
                <button type="button" onClick={() => setOpen(w)} className="tap relative block aspect-[1440/3120] w-full overflow-hidden rounded-md border border-line bg-night" aria-label={`${w.title}, ${w.artist}`}>
                  <WallThumb w={w} />
                  {have.has(w.id) && <span className="absolute right-1 top-1 rounded-full bg-black/60 px-1.5 text-[11px] font-semibold text-white" aria-label="Descargado">✓</span>}
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-1.5 pb-1 pt-5 text-left text-[11px] font-medium leading-tight text-white">{w.title}</span>
                </button>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 pb-6 text-[13px] text-muted">
            <span>{have.size} {have.size === 1 ? 'descargado' : 'descargados'} · {formatMB(usedBytes)}</span>
            {have.size > 0 && (
              <button type="button" className="btn" onClick={() => void removeAllWallpapers().then(refresh)}>Eliminar todos los descargados</button>
            )}
          </div>
          <p className="pb-6 text-[12px] leading-relaxed text-muted">Obras de dominio público o CC0 tomadas de Wikimedia Commons; cada fondo indica su autor, fecha y procedencia. Recortadas en vertical por Lux.</p>
        </>
      )}

      {open && <Viewer w={open} downloaded={have.has(open.id)} onClose={() => setOpen(null)} onChange={refresh} />}
    </div>
  );
}

/** Miniatura guardada en el dispositivo (ver `localThumb`): visible sin conexión una vez vista o descargado el fondo. */
function WallThumb({ w }: { w: Wallpaper }) {
  const [src, setSrc] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    void localThumb(w).then((u) => alive && setSrc(u)).catch(() => alive && setSrc(null));
    return () => {
      alive = false;
    };
  }, [w]);
  if (src) return <ArtImage src={src} />;
  return <span className={`absolute inset-0 block bg-night ${src === undefined ? 'skeleton !rounded-none opacity-40' : ''}`} aria-hidden />;
}

function Viewer({ w, downloaded, onClose, onChange }: { w: Wallpaper; downloaded: boolean; onClose: () => void; onChange: () => void }) {
  const [src, setSrc] = useState<string>('');
  const [blob, setBlob] = useState<Blob | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [native, setNative] = useState(false);
  const [lockPreview, setLockPreview] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => registerModal(() => closeRef.current()), []);
  useEffect(() => void canSetWallpaper().then(setNative), []);
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  // Mientras llega el archivo completo (o si no está descargado), la miniatura guardada en el dispositivo.
  useEffect(() => {
    let alive = true;
    void localThumb(w).then((u) => alive && u && setSrc((cur) => cur || u));
    return () => {
      alive = false;
    };
  }, [w]);
  useEffect(() => {
    let url: string | null = null;
    let alive = true;
    if (downloaded)
      void getWallpaperBlob(w.id).then((b) => {
        if (!b || !alive) return;
        url = URL.createObjectURL(b);
        setBlob(b);
        setSrc(url);
      });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [w.id, downloaded]);

  const download = async () => {
    setMsg(null);
    setProgress(0);
    try {
      const b = await downloadWallpaper(w, setProgress);
      setBlob(b);
      setSrc(URL.createObjectURL(b));
      onChange();
      hapticFor('success');
      toast('Fondo descargado');
    } catch (e) {
      hapticFor('warning');
      setMsg({ tone: 'error', text: (e as Error).message || 'No se pudo descargar.' });
    } finally {
      setProgress(null);
    }
  };
  const apply = async (target: WallpaperTarget) => {
    if (!blob) return;
    setChoosing(false);
    setMsg(null);
    try {
      await setWallpaperNative(blob, target);
      setMsg({ tone: 'ok', text: target === 'home' ? 'Listo: es tu fondo de inicio.' : target === 'lock' ? 'Listo: es tu fondo de bloqueo.' : 'Listo: fondo de inicio y de bloqueo.' });
    } catch (e) {
      setMsg({ tone: 'error', text: (e as Error).message || 'No se pudo poner el fondo.' });
    }
  };
  const save = async () => {
    if (!blob) return;
    try {
      const how = await saveImageToGallery(blob, `Lux - ${w.title}.jpg`);
      setMsg({ tone: 'ok', text: how === 'gallery' ? 'Guardado en tu galería (Imágenes/Lux).' : 'Imagen descargada.' });
    } catch {
      setMsg({ tone: 'error', text: 'No se pudo guardar la imagen.' });
    }
  };
  const remove = async () => {
    await removeWallpaper(w.id);
    setBlob(null);
    setSrc((await localThumb(w)) ?? '');
    onChange();
  };

  const time = now.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  const date = now.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div role="dialog" aria-modal="true" aria-label={w.title} className="theme-prayer fixed inset-0 z-50 flex flex-col bg-black text-white" data-testid="wallpaper-viewer">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt={w.title} className="absolute inset-0 h-full w-full object-cover" /> : <span className="skeleton absolute inset-0 !rounded-none opacity-40" aria-hidden />}
      {lockPreview && (
        <div className="pointer-events-none absolute inset-x-0 top-[14%] text-center drop-shadow-[0_1px_6px_rgba(0,0,0,.6)]" aria-hidden>
          <p className="text-[4.5rem] font-light leading-none tracking-tight">{time}</p>
          <p className="mt-2 text-[15px] first-letter:uppercase">{date}</p>
        </div>
      )}
      <div className="relative flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent px-3 pb-8 pt-[max(0.75rem,var(--sat))]">
        <button type="button" onClick={onClose} className="min-h-[44px] rounded-full bg-black/40 px-4 text-[15px]">Cerrar</button>
        <button type="button" onClick={() => setLockPreview((v) => !v)} className={`min-h-[44px] rounded-full px-4 text-[13px] ${lockPreview ? 'bg-white text-black' : 'bg-black/40'}`} aria-pressed={lockPreview}>
          Vista de bloqueo
        </button>
      </div>
      <div className="relative mt-auto bg-gradient-to-t from-black/90 via-black/70 to-transparent px-4 pb-[calc(1rem+var(--sab))] pt-16">
        <div className="mx-auto max-w-md">
          <p className="font-display text-[1.4rem] leading-tight">{w.title}</p>
          <p className="mt-0.5 text-[13px] text-white/75">
            {w.artist} · {w.year} · {licenseLabel(w.license)} ·{' '}
            <a href={safeHttpUrl(w.sourceUrl) ?? undefined} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Procedencia</a>
          </p>
          {msg && <p role="status" className={`mt-3 rounded-md px-3 py-2 text-[14px] ${msg.tone === 'ok' ? 'bg-white/15' : 'bg-red-600/70'}`}>{msg.text}</p>}
          {!blob ? (
            <button type="button" onClick={() => void download()} disabled={progress !== null} className="mt-4 flex min-h-[52px] w-full items-center justify-center rounded-lg bg-white text-[16px] font-semibold text-black disabled:opacity-80">
              {progress !== null ? <><DownloadRing progress={progress} className="mr-2" size={22} />{`Descargando… ${Math.round(progress * 100)} %`}</> : `Descargar (${formatMB(w.bytes)})`}
            </button>
          ) : choosing ? (
            <div className="mt-4 grid gap-2">
              <p className="text-[14px] text-white/80">¿Dónde quieres ponerlo?</p>
              <button type="button" onClick={() => void apply('home')} className="min-h-[48px] rounded-lg bg-white/15 text-[15px] font-medium">Pantalla de inicio</button>
              <button type="button" onClick={() => void apply('lock')} className="min-h-[48px] rounded-lg bg-white/15 text-[15px] font-medium">Pantalla de bloqueo</button>
              <button type="button" onClick={() => void apply('both')} className="min-h-[48px] rounded-lg bg-white text-[15px] font-semibold text-black">Las dos</button>
              <button type="button" onClick={() => setChoosing(false)} className="min-h-[44px] text-[14px] text-white/70">Cancelar</button>
            </div>
          ) : (
            <div className="mt-4 grid gap-2">
              {native && <button type="button" onClick={() => setChoosing(true)} className="min-h-[52px] rounded-lg bg-white text-[16px] font-semibold text-black">Poner como fondo</button>}
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => void save()} className="min-h-[48px] rounded-lg bg-white/15 text-[14px] font-medium">{native ? 'Guardar en galería' : 'Guardar imagen'}</button>
                <button type="button" onClick={() => void remove()} className="min-h-[48px] rounded-lg bg-white/15 text-[14px] font-medium">Eliminar descarga</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
