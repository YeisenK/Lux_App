import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SHORTCUTS, MAX_SHORTCUTS, moveShortcut, resolveShortcuts, SHORTCUTS, shortcutsToSetting } from './shortcuts';

describe('atajos', () => {
  it('ids únicos y todas las rutas existen', () => {
    expect(new Set(SHORTCUTS.map((s) => s.id)).size).toBe(SHORTCUTS.length);
    for (const s of SHORTCUTS) expect(existsSync(join(__dirname, '../app', s.href.split(/[#?]/)[0]!, 'page.tsx')), s.href).toBe(true);
  });
  it('por defecto, los de fábrica; vacío es una elección válida', () => {
    expect(resolveShortcuts(null).map((s) => s.id)).toEqual([...DEFAULT_SHORTCUTS]);
    expect(resolveShortcuts([])).toEqual([]);
  });
  it('descarta desconocidos y repetidos y respeta el máximo', () => {
    expect(resolveShortcuts(['santos', 'nada', 'santos', 'hoy']).map((s) => s.id)).toEqual(['santos', 'hoy']);
    expect(resolveShortcuts(SHORTCUTS.map((s) => s.id))).toHaveLength(MAX_SHORTCUTS);
  });
  it('guarda null si son los de fábrica', () => {
    expect(shortcutsToSetting([...DEFAULT_SHORTCUTS])).toBeNull();
    expect(shortcutsToSetting(['hoy'])).toEqual(['hoy']);
  });
  it('mueve sin salirse de los bordes', () => {
    expect(moveShortcut(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
    expect(moveShortcut(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
    expect(moveShortcut(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
  });
});
