import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, mergeSettings, resolveTheme } from './settings';

describe('tema por defecto', () => {
  it('Negro es el predeterminado y el oscuro del sistema', () => {
    expect(DEFAULT_SETTINGS.theme).toBe('black');
    expect(resolveTheme('system', true)).toBe('black');
    expect(resolveTheme('system', false)).toBe('light');
  });

  it('los ajustes de antes de 0.7.1 con «Oscuro» (el valor por defecto de entonces) pasan a Negro una vez', () => {
    const s = mergeSettings(DEFAULT_SETTINGS, { theme: 'dark' });
    expect(s.theme).toBe('black');
    expect(s.themeRev).toBe(2);
  });

  it('respeta los demás temas antiguos y el Azul noche elegido después', () => {
    expect(mergeSettings(DEFAULT_SETTINGS, { theme: 'sepia' }).theme).toBe('sepia');
    expect(mergeSettings(DEFAULT_SETTINGS, { theme: 'dark', themeRev: 2 }).theme).toBe('dark');
  });
});
