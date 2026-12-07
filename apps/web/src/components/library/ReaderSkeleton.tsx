/**
 * Esqueleto de los visores de la biblioteca (texto y PDF): párrafos con brillo teñidos del color secundario de la
 * paleta de lectura elegida (clara, sepia, oscura…), no del tema de la app.
 */
export function ReaderSkeleton({ color }: { color: string }) {
  const bar = (w: string, i: number) => (
    <span key={i} className="skeleton block" style={{ width: w, height: '1rem', background: `color-mix(in srgb, ${color} 22%, transparent)` }} />
  );
  return (
    <div role="status" className="mx-auto max-w-read space-y-3 px-6 py-8">
      <span className="sr-only">Abriendo…</span>
      <span aria-hidden className="skeleton mb-5 block" style={{ width: '55%', height: '1.8rem', background: `color-mix(in srgb, ${color} 28%, transparent)` }} />
      {['100%', '96%', '100%', '88%', '100%', '62%', '100%', '94%', '100%', '70%'].map(bar)}
    </div>
  );
}
