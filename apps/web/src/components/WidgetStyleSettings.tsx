'use client';
/** Ajustes → estilo del widget «Versículo del día» (solo en la app de Android). */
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
      <h2 id="wg" className="mb-1 font-display text-[1.15rem]">Widget del versículo</h2>
      <p className="mb-3 text-[13px] text-muted">Estilo del widget «Versículo del día» de la pantalla de inicio. También puedes cambiarlo manteniendo pulsado el widget.</p>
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
              className={`tap min-h-[88px] rounded-2xl p-3 text-left ring-2 ${on ? 'ring-accent' : 'ring-line/60'}`}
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
