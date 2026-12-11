'use client';
/**
 * Campo de búsqueda con sugerencias (patrón combobox ARIA con lista): flechas para moverse, Intro para elegir,
 * Esc para cerrar. Si no hay una sugerencia resaltada, Intro envía el formulario como siempre.
 */
import { useEffect, useId, useState } from 'react';
import type { Suggestion } from '@/lib/search/resolve';
import { SearchIcon } from '../Icons';
import { SacredIcon } from '../icons/Sacred';

const ICON: Record<Suggestion['kind'], string> = { book: 'cross', reference: 'cross', prayer: 'hands', novena: 'candle', saint: 'star', recent: 'cross' };

export function SearchCombobox({ value, onChange, suggestions, onPick, placeholder, ariaLabel = 'Consulta' }: {
  value: string;
  onChange: (v: string) => void;
  suggestions: Suggestion[];
  onPick: (s: Suggestion) => void;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const uid = useId();
  const listId = `${uid}-list`;
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [active, setActive] = useState(-1);
  const open = focused && !dismissed && suggestions.length > 0;

  // Cada cambio de consulta reabre la lista y quita la selección
  useEffect(() => {
    setActive(-1);
    setDismissed(false);
  }, [value]);

  const optionId = (i: number) => `${uid}-opt-${i}`;
  const move = (d: number) => setActive((i) => (i + 1 + d + suggestions.length + 1) % (suggestions.length + 1) - 1);

  return (
    <div className="relative block min-w-0 flex-1">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"><SearchIcon /></span>
      <input
        className="min-h-[48px] w-full rounded-lg bg-surface py-2 pl-12 pr-4 text-[15px] shadow-soft ring-1 ring-line placeholder:text-muted"
        type="search"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            if (!suggestions.length) return;
            e.preventDefault();
            setDismissed(false);
            move(e.key === 'ArrowDown' ? 1 : -1);
          } else if (e.key === 'Escape' && open) {
            e.preventDefault();
            setDismissed(true);
          } else if (e.key === 'Enter' && open && active >= 0) {
            e.preventDefault();
            onPick(suggestions[active]!);
          }
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        enterKeyHint="search"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label="Sugerencias"
        hidden={!open}
        className="absolute inset-x-0 top-full z-20 mt-1 max-h-[60vh] overflow-y-auto rounded-lg bg-surface py-1 shadow-soft ring-1 ring-line"
      >
        {open &&
          suggestions.map((s, i) => (
            <li
              key={s.id}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              // mousedown (no click): el campo no debe perder el foco antes de elegir
              onMouseDown={(e) => {
                e.preventDefault();
                onPick(s);
              }}
              className={`flex min-h-[44px] cursor-pointer items-center gap-3 px-4 py-2 ${i === active ? 'bg-sunken' : 'hover:bg-sunken/60'}`}
            >
              <span className="shrink-0 text-muted" aria-hidden><SacredIcon name={ICON[s.kind]} size={18} /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{s.label}</span>
                <span className="block truncate text-[12px] text-muted">{s.hint}</span>
              </span>
            </li>
          ))}
      </ul>
    </div>
  );
}
