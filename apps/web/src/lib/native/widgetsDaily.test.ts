import { describe, expect, it } from 'vitest';
import { rosaryPayload, saintPayload } from './widgetsDaily';

describe('rosaryPayload', () => {
  it('elige los misterios por el día de oración (antes de las 4:00 cuenta el día anterior)', () => {
    // 2026-12-07 es lunes: gozosos; a las 2:00 todavía es domingo: gloriosos.
    expect(rosaryPayload(new Date('2026-12-07T12:00:00Z'), 'UTC').set).toBe('joyful');
    const early = rosaryPayload(new Date('2026-12-07T02:00:00Z'), 'UTC');
    expect(early.set).toBe('glorious');
    expect(early.date).toBe('2026-12-06');
    expect(early.title).toBe('Misterios gloriosos');
    expect(early.href).toBe('/rosario/');
  });
  it('numera los misterios en el cuerpo', () => {
    expect(rosaryPayload(new Date('2026-12-07T12:00:00Z'), 'UTC', ['La Anunciación', 'La Visitación']).body).toBe('1. La Anunciación\n2. La Visitación');
  });
});

describe('saintPayload', () => {
  it('no envía nada sin santoral', () => {
    expect(saintPayload('2026-12-07', null, {})).toBeNull();
  });
});
