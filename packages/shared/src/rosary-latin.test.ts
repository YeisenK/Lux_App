import { describe, expect, it } from 'vitest';
import { MYSTERY_LATIN, latinAudioKey, latinMysteryAnnounce } from './rosary-latin';

describe('Rosario en latín', () => {
  it('cinco misterios por serie', () => {
    for (const t of Object.values(MYSTERY_LATIN)) expect(t).toHaveLength(5);
  });
  it('anuncio y clave de audio', () => {
    expect(latinMysteryAnnounce('joyful', 1)).toBe('Primum mysterium gaudiosum: Annuntiatio Domini.');
    expect(latinMysteryAnnounce('sorrowful', 5)).toBe('Quintum mysterium dolorosum: Crucifixio et mors Domini.');
    expect(latinAudioKey('prayer:ave-maria')).toBe('prayer:ave-maria:la');
  });
});
