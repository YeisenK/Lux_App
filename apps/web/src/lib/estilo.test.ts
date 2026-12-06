import { describe, expect, it } from 'vitest';
import { GALLERY, UNKNOWN_ARTIST, cleanArtist } from './art';
import { formatDayMonth } from './daily/date';

describe('cleanArtist', () => {
  it('no muestra usuarios de Commons ni marcado como autor', () => {
    expect(cleanArtist('User:Erud')).toBe(UNKNOWN_ARTIST);
    expect(cleanArtist('')).toBe(UNKNOWN_ARTIST);
    expect(cleanArtist('[[User:Foo|Foo]]')).toBe('Foo');
    expect(cleanArtist('<a href="x">Caravaggio</a>')).toBe('Caravaggio');
    expect(cleanArtist('Rembrandt')).toBe('Rembrandt');
    expect(GALLERY.some((g) => /^user:/i.test(g.artist))).toBe(false);
  });
});

describe('formatDayMonth', () => {
  it('solo la primera letra va en mayúscula', () => {
    expect(formatDayMonth('2026-12-06')).toBe('Domingo, 6 de diciembre');
    expect(formatDayMonth('2026-03-01')).toBe('Domingo, 1 de marzo');
  });
});
