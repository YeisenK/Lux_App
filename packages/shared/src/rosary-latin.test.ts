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

import { resolvePrayerAudioKey } from './prayers';
describe('audio de formas alternativas', () => {
  it('usa la forma elegida solo en claves de oración simples', () => {
    const v = { 'senal-de-la-cruz': 'larga' };
    expect(resolvePrayerAudioKey('prayer:senal-de-la-cruz', v)).toBe('prayer:senal-de-la-cruz~larga');
    expect(resolvePrayerAudioKey('prayer:senal-de-la-cruz:la', v)).toBe('prayer:senal-de-la-cruz:la');
    expect(resolvePrayerAudioKey('prayer:gloria', v)).toBe('prayer:gloria');
  });
});
