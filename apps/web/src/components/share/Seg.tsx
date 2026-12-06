'use client';

/** Selector de opciones excluyentes (mismo aspecto que los modos de lectura). */
export function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="mb-1 text-sm font-medium text-muted">{label}</p>
      <div role="group" aria-label={label} className="flex rounded-xl bg-sunken p-1">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={value === o.id}
            onClick={() => onChange(o.id)}
            className={`min-h-[36px] flex-1 rounded-lg px-2 text-[13px] font-medium transition-colors ${value === o.id ? 'bg-accent/20 text-fg ring-1 ring-accent/60' : 'text-muted'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
