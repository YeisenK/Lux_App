'use client';
/** Selector del modelo de rosario: miniaturas dibujadas con el mismo SVG del Rosario digital. */
import { ROSARY_LOOKS } from '@/lib/rosary/looks';
import { haptic } from '@/lib/native/haptics';
import { BEADS_ASPECT, RosaryBeads } from './RosaryBeads';

export function RosaryLookPicker({ value, onChange }: { value: string; onChange: (id: (typeof ROSARY_LOOKS)[number]['id']) => void }) {
  return (
    <div role="radiogroup" aria-label="Modelo de rosario" className="grid grid-cols-4 gap-2" data-testid="rosary-look-picker">
      {ROSARY_LOOKS.map((l) => {
        const on = l.id === value;
        return (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${l.label}: ${l.detail}`}
            onClick={() => { haptic('tick'); onChange(l.id); }}
            className={`tap flex flex-col items-center gap-1.5 rounded-lg p-2 pb-2.5 ring-1 transition-colors ${on ? 'bg-accent/10 ring-2 ring-accent' : 'bg-surface ring-line'}`}
          >
            <span className="block w-full" style={{ aspectRatio: BEADS_ASPECT.full }}>
              <RosaryBeads look={l.id} stateOf={() => 'done'} className="h-full w-full" label={l.label} />
            </span>
            <span className={`text-center text-[11.5px] leading-tight ${on ? 'font-semibold text-fg' : 'text-muted'}`}>{l.label}</span>
          </button>
        );
      })}
    </div>
  );
}
