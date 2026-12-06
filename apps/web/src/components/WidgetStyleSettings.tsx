'use client';
/** Ajustes → Widgets: estilo común de los widgets de la pantalla de inicio (solo en la app de Android). */
import { useEffect, useState } from 'react';
import { useSettings } from '@/hooks/useSettings';
import { WIDGET_STYLES, isAndroidApp, setWidgetStyle, type WidgetStyleId } from '@/lib/native/widget';

export function WidgetStyleSettings() {
  const { settings, update } = useSettings();
  const [android, setAndroid] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => void isAndroidApp().then(setAndroid), []);
  if (!android) return null;

  const pick = async (id: WidgetStyleId) => {
    update({ widgetStyle: id });
    const n = await setWidgetStyle(id);
    setNote(n === null ? 'No se pudo aplicar al widget.' : n === 0 ? 'Guardado. Se usará cuando pongas el widget en la pantalla de inicio.' : `Aplicado a ${n === 1 ? 'tu widget' : `tus ${n} widgets`}.`);
  };

  return (
    <section className="card-soft mb-5" aria-labelledby="wg">
      <h2 id="wg" className="mb-1 font-display text-[1.15rem]">Widgets</h2>
      <p className="mb-3 text-[13px] text-muted">Lux ofrece cuatro widgets para la pantalla de inicio: «Versículo del día», «Santo del día» (con su cuadro), «Evangelio del día» y «Rosario de hoy» (misterios del día y acceso a rezar). Se actualizan al abrir la app y cada día (el santo, el Evangelio y el Rosario, a las 4:00, cuando empieza el día de oración). Este estilo se aplica a todos; también puedes cambiar el de uno manteniéndolo pulsado.</p>
      <div role="radiogroup" aria-label="Estilo del widget" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {WIDGET_STYLES.map((s) => {
          const on = settings.widgetStyle === s.id;
          return (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => void pick(s.id)}
              className={`tap min-h-[88px] rounded-lg p-3 text-left ring-2 ${on ? 'ring-accent' : 'ring-line/60'}`}
              style={{ background: s.id === 'translucido' ? 'linear-gradient(135deg,#3a6b8c,#7a5c8f,#c98b5a)' : s.bg }}
            >
              <span className="block rounded-xl p-2" style={{ background: s.id === 'translucido' ? s.bg : 'transparent' }}>
                <span className="block text-[10px] uppercase tracking-wider" style={{ color: s.accent }}>✦ {s.label}</span>
                <span className="mt-1 block font-serif text-[13px] leading-snug" style={{ color: s.fg }}>Yo soy la luz del mundo</span>
              </span>
              <span className="sr-only">{s.detail}</span>
            </button>
          );
        })}
      </div>
      {note && <p className="mt-3 text-[13px] text-muted" role="status">{note}</p>}
    </section>
  );
}
