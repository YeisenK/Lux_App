'use client';
/** /misa/librito/: vista previa del librito y descarga de los PDF ya maquetados. */
import { useState } from 'react';
import { shareOrDownloadImage } from '@/lib/share';
import { Banner, ScreenHeader } from '../ui';
import { Booklet } from './Booklet';
import { withBase } from '@/lib/base';

const FILES = {
  folleto: { href: withBase('/misa/lux-misa-folleto.pdf'), name: 'La Santa Misa - folleto para imprimir.pdf' },
  paginas: { href: withBase('/misa/lux-misa-paginas.pdf'), name: 'La Santa Misa - páginas.pdf' },
} as const;

export function BookletScreen() {
  const [busy, setBusy] = useState<keyof typeof FILES | null>(null);
  const [error, setError] = useState(false);
  const download = async (k: keyof typeof FILES) => {
    setBusy(k);
    setError(false);
    try {
      const res = await fetch(FILES[k].href);
      if (!res.ok) throw new Error(String(res.status));
      const blob = new Blob([await res.arrayBuffer()], { type: 'application/pdf' });
      await shareOrDownloadImage(blob, FILES[k].name, 'La Santa Misa');
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="mx-auto max-w-read">
      <div className="no-print">
        <ScreenHeader back="/misa/" title="Librito de la Misa" subtitle="Para imprimir y llevar a Misa: las respuestas, las posturas y una breve explicación de cada momento." />
        <div className="grid gap-3">
          <button type="button" className="btn btn-primary !min-h-[56px] text-base" disabled={!!busy} onClick={() => void download('folleto')}>
            {busy === 'folleto' ? 'Preparando…' : 'Descargar folleto para imprimir (PDF)'}
          </button>
          <button type="button" className="btn" disabled={!!busy} onClick={() => void download('paginas')}>
            {busy === 'paginas' ? 'Preparando…' : 'Descargar páginas en orden (PDF)'}
          </button>
        </div>
        {error && <Banner tone="error" className="mt-3">No se pudo abrir el PDF. Inténtalo de nuevo.</Banner>}
        <div className="card mt-4 text-[14px] leading-relaxed">
          <p className="font-semibold">Cómo imprimirlo</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Usa el <b>folleto para imprimir</b>: ya trae las páginas en el orden correcto.</li>
            <li>Imprime en hojas <b>tamaño carta</b>, a <b>doble cara</b>, con la opción <b>«voltear por el borde corto»</b> y al 100 % (sin ajustar a la página).</li>
            <li>Dobla las hojas juntas por la mitad y engrápalas por el doblez. Quedan en tamaño media carta.</li>
          </ol>
          <p className="mt-2 text-[13px] text-muted">Si tu impresora no imprime a doble cara, imprime primero las páginas impares, vuelve a meter las hojas y luego las pares. Las «páginas en orden» sirven para verlo en el teléfono o imprimirlo hoja por hoja.</p>
        </div>
        <p className="eyebrow mb-3 mt-8">Vista previa</p>
      </div>
      <Booklet />
      <div className="no-print pb-8" />
    </div>
  );
}
