import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, SIMPLE_PRAYER_IDS, effectiveScales, mergeSettings, resolveTheme } from './settings';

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

describe('modo sencillo', () => {
  it('está desactivado por defecto y los ajustes antiguos lo heredan apagado', () => {
    expect(DEFAULT_SETTINGS.simpleMode).toBe(false);
    expect(mergeSettings(DEFAULT_SETTINGS, { theme: 'sepia', themeRev: 2 }).simpleMode).toBe(false);
    expect(mergeSettings(DEFAULT_SETTINGS, { simpleMode: true, themeRev: 2 }).simpleMode).toBe(true);
  });

  it('sube la letra al activarlo sin tocar lo guardado, y respeta una letra aún mayor', () => {
    expect(effectiveScales({ ...DEFAULT_SETTINGS })).toEqual({ font: 1, prayer: 1 });
    const on = effectiveScales({ ...DEFAULT_SETTINGS, simpleMode: true });
    expect(on.font).toBeGreaterThanOrEqual(1.25);
    expect(on.prayer).toBeGreaterThanOrEqual(1.4);
    expect(effectiveScales({ ...DEFAULT_SETTINGS, simpleMode: true, fontScale: 1.6 }).font).toBe(1.6);
  });

  it('lista las oraciones básicas sin repetidos', () => {
    expect(SIMPLE_PRAYER_IDS).toContain('padre-nuestro');
    expect(new Set(SIMPLE_PRAYER_IDS).size).toBe(SIMPLE_PRAYER_IDS.length);
  });
});
