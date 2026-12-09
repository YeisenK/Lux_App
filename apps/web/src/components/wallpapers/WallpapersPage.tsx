'use client';
/**
 * /fondos/: fondos de pantalla de santos, la Virgen, Cristo y la batalla espiritual.
 * En la app: versión vertical, se descargan uno a uno (no vienen en el APK) y en Android se ponen como fondo.
 * En la web: por defecto la versión para computadora (16:9), con la opción de ver y descargar la de celular;
 * el botón principal descarga el archivo al equipo.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { registerModal } from '@/lib/native/modalStack';
import { canSetWallpaper, setWallpaperNative, type WallpaperTarget } from '@/lib/native/wallpaper';
import { saveImageToGallery } from '@/lib/share';
import { isNativeApp } from '@/lib/account/config';
import {
  WALLPAPERS_BASE,
  desktopOf,
  downloadWallpaper,
  fetchWallpaperFile,
  mirrorOf,
  phoneOf,
  downloadedIds,
  formatMB,
  getWallpaperBlob,
  loadWallpaperCatalog,
  removeAllWallpapers,
  removeWallpaper,
  variantBytes,
  type WallpaperVariant,
  localThumb,
  type Wallpaper,
} from '@/lib/wallpapers/catalog';
import { ArtImage, Banner, Tabs, Segmented, EmptyState, ScreenHeader, Loading } from '../ui';
import { toast } from '@/lib/toast';
import { hapticFor } from '@/lib/native/haptics';
import { DownloadRing } from '@/components/ui/ActionIcons';
import { safeHttpUrl } from '@/lib/safeUrl';

const ALL = 'todos';
const licenseLabel = (l: string) => (/^Public domain/i.test(l) ? 'Dominio público' : l);
const MINE = 'descargados';
type Format = 'desktop' | 'phone';
const dims = (f: { width: number; height: number; bytes: number }) => `${f.width} × ${f.height} · ${formatMB(f.bytes)}`;

export function WallpapersPage() {
  const q = useQuery({ queryKey: ['wallpapers-catalog'], queryFn: () => loadWallpaperCatalog(), staleTime: 60 * 60 * 1000, retry: 1 });
  const [have, setHave] = useState<Set<string>>(new Set());
  const [cat, setCat] = useState(ALL);
  const [open, setOpen] = useState<Wallpaper | null>(null);
  // App nativa (vertical, poner como fondo) o web (computadora por defecto). Se decide al montar: null hasta entonces.
  const [app, setApp] = useState<boolean | null>(null);
  // Tableta (lado corto ≥ 600 dp): en la app se ofrece también la versión apaisada, que es la de computadora.
  const [tablet, setTablet] = useState(false);
  useEffect(() => {
    setApp(isNativeApp());
    setTablet(isTabletScreen());
  }, []);
  const [format, setFormat] = useState<Format>('desktop');
  const fmt: Format = app === false || tablet ? format : 'phone';
  const variant: WallpaperVariant = app && tablet && fmt === 'desktop' ? 'tablet' : 'phone';
  const refresh = useCallback(() => void downloadedIds(variant).then(setHave), [variant]);
  useEffect(refresh, [refresh]);

  const catalog = q.data?.catalog;
  // Enlace directo desde la Galería: /fondos/?id=<id> abre ese fondo.
  useEffect(() => {
    if (!catalog) return;
    const id = new URLSearchParams(window.location.search).get('id');
    const w = id ? catalog.items.find((x) => x.id === id) : undefined;
    if (w) setOpen(w);
  }, [catalog]);
  const items = useMemo(() => {
    const all = catalog?.items ?? [];
    if (cat === ALL) return all;
    if (cat === MINE) return all.filter((w) => have.has(w.id));
    return all.filter((w) => w.category === cat);
  }, [catalog, cat, have]);
  const usedBytes = (catalog?.items ?? []).filter((w) => have.has(w.id)).reduce((a, w) => a + variantBytes(w, variant), 0);
  // En la web no se guardan en el dispositivo: «Descargados» solo aparece si quedan fondos guardados de antes.
  const showMine = app === true || have.size > 0;

  return (
    <div>
      <ScreenHeader
        back="/mas/"
        title="Fondos de pantalla"
        subtitle={app ? `Cuadros de dominio público para tu pantalla${tablet ? ', en versión para tableta y para celular' : ''}. Se descargan aparte: solo ocupan espacio los que eliges.` : 'Cuadros de dominio público para tu pantalla, en versión para computadora y para celular.'}
      />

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

      {catalog && app !== null && (
        <>
          {(!app || tablet) && (
            <div className="mb-4 max-w-sm">
              <Segmented label="Formato" value={format} onChange={setFormat} options={[{ value: 'desktop', label: app ? 'Tableta' : 'Computadora' }, { value: 'phone', label: 'Celular' }]} />
            </div>
          )}
          <Tabs
            className="mb-4"
            variant="underline"
            semantics="filter"
            bleed
            label="Categoría"
            value={cat}
            onChange={setCat}
            options={[{ value: ALL, label: 'Todos' }, ...catalog.categories.map((c) => ({ value: c.id as string, label: c.title })), ...(showMine ? [{ value: MINE, label: <>Descargados <span className="num font-normal opacity-70">({have.size})</span></> }] : [])]}
          />

          {items.length === 0 && cat === MINE && <p className="card text-[14px] text-muted">Aún no has descargado ningún fondo. Toca uno para verlo y descargarlo.</p>}

          <ul className={fmt === 'desktop' ? 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3' : 'grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6'} data-testid="wallpaper-grid" data-format={fmt}>
            {items.map((w) => (
              <li key={w.id}>
                <button type="button" onClick={() => setOpen(w)} className={`tap relative block w-full overflow-hidden rounded-md border border-line bg-night ${fmt === 'desktop' ? 'aspect-video' : 'aspect-[1440/3120]'}`} aria-label={`${w.title}, ${w.artist}`}>
                  <WallThumb w={w} desktop={fmt === 'desktop'} />
                  {have.has(w.id) && <span className="absolute right-1 top-1 rounded-full bg-black/60 px-1.5 text-[11px] font-semibold text-white" aria-label="Descargado">✓</span>}
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-1.5 pb-1 pt-5 text-left text-[11px] font-medium leading-tight text-white">{w.title}</span>
                </button>
              </li>
            ))}
          </ul>

          {showMine && <div className="mt-8 flex flex-wrap items-center justify-between gap-3 pb-6 text-[13px] text-muted">
            <span>{have.size} {have.size === 1 ? 'descargado' : 'descargados'} · {formatMB(usedBytes)}</span>
            {have.size > 0 && (
              <button type="button" className="btn" onClick={() => void removeAllWallpapers().then(refresh)}>Eliminar todos los descargados</button>
            )}
          </div>}
          <p className={`pb-6 text-[12px] leading-relaxed text-muted ${showMine ? '' : 'mt-8'}`}>
            Obras de dominio público o CC0 tomadas de Wikimedia Commons; cada fondo indica su autor, fecha y procedencia. {app ? (tablet ? 'Lux las adapta a la pantalla de la tableta y del celular.' : 'Lux las adapta a la pantalla del celular.') : 'Lux las adapta a la pantalla de la computadora y del celular.'}
          </p>
        </>
      )}

      {open && (app ? <Viewer w={open} variant={variant} downloaded={have.has(open.id)} onClose={() => setOpen(null)} onChange={refresh} /> : <WebViewer w={open} format={format} onFormat={setFormat} onClose={() => setOpen(null)} />)}
    </div>
  );
}

/** Miniatura guardada en el dispositivo (ver `localThumb`): visible sin conexión una vez vista o descargado el fondo. */
function WallThumb({ w, desktop = false }: { w: Wallpaper; desktop?: boolean }) {
  const [src, setSrc] = useState<string | null | undefined>(undefined);
  // Sin versión para computadora en el catálogo: la vertical, entera, centrada en el hueco 16:9.
  const [contain, setContain] = useState(false);
  useEffect(() => {
    let alive = true;
    setSrc(undefined);
    void (async () => {
      const d = desktop ? await localThumb(w, fetch, true) : null;
      const u = d ?? (await localThumb(w));
      if (!alive) return;
      setContain(desktop && !d);
      setSrc(u);
    })().catch(() => alive && setSrc(null));
    return () => {
      alive = false;
    };
  }, [w, desktop]);
  if (src) return <ArtImage src={src} imgClassName={contain ? '!object-contain' : ''} />;
  return <span className={`absolute inset-0 block bg-night ${src === undefined ? 'skeleton !rounded-none opacity-40' : ''}`} aria-hidden />;
}

function Viewer({ w, variant = 'phone', downloaded, onClose, onChange }: { w: Wallpaper; variant?: WallpaperVariant; downloaded: boolean; onClose: () => void; onChange: () => void }) {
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
    void localThumb(w, fetch, variant === 'tablet').then((u) => alive && u && setSrc((cur) => cur || u));
    return () => {
      alive = false;
    };
  }, [w, variant]);
  useEffect(() => {
    let url: string | null = null;
    let alive = true;
    if (downloaded)
      void getWallpaperBlob(w.id, variant).then((b) => {
        if (!b || !alive) return;
        url = URL.createObjectURL(b);
        setBlob(b);
        setSrc(url);
      });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [w.id, downloaded, variant]);

  const download = async () => {
    setMsg(null);
    setProgress(0);
    try {
      const b = await downloadWallpaper(w, setProgress, fetch, variant);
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
    await removeWallpaper(w.id, variant);
    setBlob(null);
    setSrc((await localThumb(w, fetch, variant === 'tablet')) ?? '');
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
              {progress !== null ? <><DownloadRing progress={progress} className="mr-2" size={22} />{`Descargando… ${Math.round(progress * 100)} %`}</> : `Descargar${variant === 'tablet' ? ' para tableta' : ''} (${formatMB(variantBytes(w, variant))})`}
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

/** ¿Pantalla de tableta? Lado corto ≥ 600 px CSS (= dp en Android), como el umbral de Android para «sw600dp». */
export function isTabletScreen(): boolean {
  if (typeof window === 'undefined' || !window.screen) return false;
  return Math.min(window.screen.width, window.screen.height) >= 600;
}

/** Selector «Computadora / Celular» del visor (sobre fondo oscuro). */
function FormatToggle({ value, onChange, desktopOk }: { value: Format; onChange: (f: Format) => void; desktopOk: boolean }) {
  const opt = (f: Format, label: string, disabled = false) => (
    <button
      type="button"
      onClick={() => onChange(f)}
      disabled={disabled}
      aria-pressed={value === f}
      className={`min-h-[40px] rounded-full px-3 text-[14px] font-medium sm:px-4 transition-colors disabled:opacity-40 ${value === f ? 'bg-white text-black' : 'text-white/85 hover:bg-white/10'}`}
    >
      {label}
    </button>
  );
  return (
    <div role="group" aria-label="Formato" className="flex rounded-full bg-black/50 p-1 ring-1 ring-white/15">
      {opt('desktop', 'Computadora', !desktopOk)}
      {opt('phone', 'Celular')}
    </div>
  );
}

/**
 * Visor de la web: la versión para computadora entera (object-contain, sin cortar) o la de celular dentro de un
 * marco de teléfono (nunca estirada). El botón principal descarga el archivo al equipo («Lux - <título>.jpg»).
 */
function WebViewer({ w, format, onFormat, onClose }: { w: Wallpaper; format: Format; onFormat: (f: Format) => void; onClose: () => void }) {
  const d = desktopOf(w);
  const fmt: Format = d ? format : 'phone';
  const file = fmt === 'desktop' && d ? d : phoneOf(w);
  const fullUrl = WALLPAPERS_BASE + file.file;
  const [thumb, setThumb] = useState('');
  const [full, setFull] = useState(fullUrl);
  const [loaded, setLoaded] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [lockPreview, setLockPreview] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => registerModal(() => closeRef.current()), []);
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
  useEffect(() => {
    let alive = true;
    setThumb('');
    setFull(fullUrl);
    setLoaded(false);
    setMsg(null);
    void localThumb(w, fetch, fmt === 'desktop').then((u) => alive && u && setThumb(u));
    return () => {
      alive = false;
    };
  }, [w, fmt, fullUrl]);

  const download = async () => {
    setMsg(null);
    setProgress(0);
    try {
      const blob = await fetchWallpaperFile(file, setProgress);
      await saveImageToGallery(blob, `Lux - ${w.title}.jpg`);
      setMsg({ tone: 'ok', text: `Imagen descargada: «Lux - ${w.title}.jpg».` });
    } catch (e) {
      setMsg({ tone: 'error', text: (e as Error).message || 'No se pudo descargar.' });
    } finally {
      setProgress(null);
    }
  };

  const time = now.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  const date = now.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
  const imgs = (fit: string) => (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {thumb && !loaded && <img src={thumb} alt="" aria-hidden className={`absolute inset-0 h-full w-full ${fit}`} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={full}
        src={full}
        alt={w.title}
        data-testid="wallpaper-image"
        onLoad={() => setLoaded(true)}
        onError={() => {
          const m = mirrorOf(fullUrl);
          if (m && full !== m) setFull(m);
        }}
        className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${fit} ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
  );

  return (
    <div role="dialog" aria-modal="true" aria-label={w.title} className="theme-prayer fixed inset-0 z-50 flex flex-col bg-[#0c0b0a] text-white" data-testid="wallpaper-viewer" data-format={fmt}>
      <div className="relative flex flex-wrap items-center justify-between gap-2 px-3 pb-2 pt-[max(0.75rem,var(--sat))]">
        <button type="button" onClick={onClose} className="min-h-[44px] rounded-full bg-white/10 px-3 text-[15px] hover:bg-white/15 sm:px-4">Cerrar</button>
        <FormatToggle value={fmt} onChange={onFormat} desktopOk={!!d} />
        {fmt === 'phone' ? (
          <button type="button" onClick={() => setLockPreview((v) => !v)} className={`min-h-[44px] rounded-full px-3 text-[13px] sm:px-4 ${lockPreview ? 'bg-white text-black' : 'bg-white/10 hover:bg-white/15'}`} aria-pressed={lockPreview} aria-label="Vista de bloqueo">
            <span className="sm:hidden">Bloqueo</span>
            <span className="hidden sm:inline">Vista de bloqueo</span>
          </button>
        ) : (
          <span className="hidden min-w-[88px] sm:block" aria-hidden />
        )}
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 py-2 sm:px-8 sm:py-4">
        {fmt === 'desktop' ? (
          <div className="relative h-full w-full">{imgs('object-contain')}</div>
        ) : (
          <div className="relative aspect-[1440/3120] h-full max-w-full overflow-hidden rounded-[2rem] border-[6px] border-neutral-800 bg-black shadow-[0_10px_40px_rgba(0,0,0,.6)] ring-1 ring-white/10">
            {imgs('object-cover')}
            {lockPreview && (
              <div className="pointer-events-none absolute inset-x-0 top-[12%] text-center drop-shadow-[0_1px_6px_rgba(0,0,0,.6)]" aria-hidden>
                <p className="text-[2.6rem] font-light leading-none tracking-tight">{time}</p>
                <p className="mt-1.5 text-[12px] first-letter:uppercase">{date}</p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="relative px-4 pb-[calc(1rem+var(--sab))] pt-2">
        <div className="mx-auto max-w-xl">
          <p className="font-display text-[1.3rem] leading-tight">{w.title}</p>
          <p className="mt-0.5 text-[13px] text-white/75">
            {w.artist} · {w.year} · {licenseLabel(w.license)} ·{' '}
            <a href={safeHttpUrl(w.sourceUrl) ?? undefined} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Procedencia</a>
          </p>
          {msg && <p role="status" className={`mt-3 rounded-md px-3 py-2 text-[14px] ${msg.tone === 'ok' ? 'bg-white/15' : 'bg-red-600/70'}`}>{msg.text}</p>}
          <button type="button" onClick={() => void download()} disabled={progress !== null} className="mt-3 flex min-h-[52px] w-full flex-wrap items-center justify-center gap-x-1.5 rounded-lg bg-white px-3 py-1.5 text-[16px] font-semibold text-black disabled:opacity-80">
            {progress !== null ? (
              <><DownloadRing progress={progress} className="mr-2" size={22} />{`Descargando… ${Math.round(progress * 100)} %`}</>
            ) : (
              <>
                {fmt === 'desktop' ? 'Descargar para computadora' : 'Descargar para celular'}{' '}
                <span className="font-normal opacity-70">({dims(file)})</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
