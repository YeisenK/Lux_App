import { describe, expect, it } from 'vitest';
import { prayerDayIso } from './date';
import { todaySet } from '../rosary/flow';

const TZ = 'America/Mexico_City'; // UTC−6, sin horario de verano

describe('día de oración (cambia a las 4:00)', () => {
  it('a la 1:30 de la madrugada sigue siendo el día anterior', () => {
    expect(prayerDayIso(TZ, new Date('2026-12-02T07:30:00Z'))).toBe('2026-12-01'); // 1:30 en CDMX
  });
  it('a las 4:00 empieza el día nuevo', () => {
    expect(prayerDayIso(TZ, new Date('2026-12-02T09:59:00Z'))).toBe('2026-12-01'); // 3:59
    expect(prayerDayIso(TZ, new Date('2026-12-02T10:00:00Z'))).toBe('2026-12-02'); // 4:00
  });
  it('los misterios del Rosario siguen el día de oración', () => {
    // Miércoles 2 dic 2026 a la 1:00 → aún martes: dolorosos
    expect(todaySet(new Date('2026-12-02T07:00:00Z'), TZ)).toBe('sorrowful');
    expect(todaySet(new Date('2026-12-02T12:00:00Z'), TZ)).toBe('glorious');
  });
});
