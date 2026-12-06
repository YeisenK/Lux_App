'use client';
import { Tabs } from '../ui/Tabs';

/** Selector de opciones excluyentes: `Tabs` segmentado con un título encima. */
export function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-muted">{label}</p>
      <Tabs variant="segmented" semantics="filter" fill label={label} value={value} onChange={onChange} options={options.map((o) => ({ value: o.id, label: o.label }))} />
    </div>
  );
}
