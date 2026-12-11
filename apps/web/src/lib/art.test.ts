import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ART_CREDITS, ART_KEYS, artFor, artForAny, bookArtKeys, hasOwnArt } from './art';

const PRAYERS = join(__dirname, '../../../../tools/ingest/sources/prayers');
const PUBLIC = join(__dirname, '../../public');
const CATALOG = join(__dirname, '../../../../content/catalog.json');
const SAINTS = join(__dirname, '../../../../tools/ingest/sources/saints');
const SAINT_MAX_BYTES = 50 * 1024; // las imágenes de santos (clave saint:) van a ~540 px para no inflar la app
const MAX_BYTES = 75 * 1024;

describe('arte sacro', () => {
  it('cada src existe en public/ y no hay créditos duplicados', () => {
    for (const a of ART_CREDITS) {
      expect(existsSync(join(PUBLIC, a.src)), a.src).toBe(true);
      expect(a.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
    }
    expect(new Set(ART_CREDITS.map((a) => a.src)).size).toBe(ART_CREDITS.length);
  });

  it('el cuadro fijado en la ficha de un santo es suyo, no el de otra persona o devoción', () => {
    const own = new Set(ART_KEYS);
    for (const f of readdirSync(SAINTS).filter((x) => x.endsWith('.json'))) {
      const raw = JSON.parse(readFileSync(join(SAINTS, f), 'utf8'));
      for (const s of (Array.isArray(raw) ? raw : raw.saints) as { id: string; status: string; art?: string }[]) {
        if (!s.art || (s.status !== 'saint' && s.status !== 'blessed')) continue;
        expect(own.has(`saint:${s.id}`), `${s.id}: ${s.art}`).toBe(true);
        expect(artFor(s.art)?.src, s.id).toBe(artFor(`saint:${s.id}`)?.src);
      }
    }
  });

  it('los 20 misterios y los 4 conjuntos resuelven', () => {
    const rosary = JSON.parse(readFileSync(join(PRAYERS, 'rosary.json'), 'utf8'));
    expect(rosary.mysteries).toHaveLength(20);
    for (const m of rosary.mysteries) expect(artFor(`mystery:${m.set}-${m.n}`), `${m.set}-${m.n}`).not.toBeNull();
    for (const s of rosary.sets) expect(artFor(`set:${s.set}`), s.set).not.toBeNull();
  });

  it('todas las novenas, los momentos, las categorías y la portada resuelven', () => {
    const novenas = readdirSync(join(PRAYERS, 'novenas')).filter((f) => f.endsWith('.json'));
    expect(novenas.length).toBeGreaterThanOrEqual(28);
    for (const f of novenas) expect(artFor(`novena:${f.replace(/\.json$/, '')}`), f).not.toBeNull();
    for (const m of ['morning', 'midday', 'afternoon', 'night']) expect(artFor(`moment:${m}`), m).not.toBeNull();
    const cats = JSON.parse(readFileSync(join(PRAYERS, 'categories.json'), 'utf8'));
    for (const c of cats) expect(artFor(`category:${c.id}`), c.id).not.toBeNull();
    expect(artFor('home:default')).not.toBeNull();
    expect(artFor('desconocida:x')).toBeNull();
  });

  it('cada imagen pesa menos de ~75 KB (50 KB las de santos) y el total no pasa de 20 MB', () => {
    let total = 0;
    for (const a of ART_CREDITS) {
      const size = statSync(join(PUBLIC, a.src)).size;
      expect(size, a.src).toBeLessThan(a.src.startsWith('/art/saint-') ? SAINT_MAX_BYTES : MAX_BYTES);
      total += size;
    }
    expect(total).toBeLessThan(20 * 1024 * 1024);
    expect(ART_CREDITS.length).toBeGreaterThanOrEqual(140);
  });

  it('las claves saint: existen en el santoral y casi todos los santos tienen imagen propia', () => {
    const ids = new Set<string>();
    for (const f of readdirSync(SAINTS).filter((f) => f.endsWith('.json'))) for (const s of JSON.parse(readFileSync(join(SAINTS, f), 'utf8'))) ids.add(s.id);
    expect(ids.size).toBeGreaterThan(200);
    const keys = ART_KEYS.filter((k) => k.startsWith('saint:'));
    for (const k of keys) expect(ids.has(k.slice('saint:'.length)), k).toBe(true);
    // Cada santo con `art` propio (novena) conserva esa clave; el resto usa `saint:<id>`.
    expect([...ids].filter((id) => hasOwnArt(`saint:${id}`)).length).toBeGreaterThanOrEqual(215);
    expect(artFor(['saint:no-existe', 'category:santos'])).not.toBeNull();
  });

  it('cada oración tiene imagen (propia o de su categoría) y la mayoría tiene imagen propia', () => {
    const files = readdirSync(join(PRAYERS, 'prayers')).filter((f) => f.endsWith('.json'));
    let n = 0;
    let own = 0;
    for (const f of files) {
      for (const p of JSON.parse(readFileSync(join(PRAYERS, 'prayers', f), 'utf8'))) {
        n++;
        if (hasOwnArt(`prayer:${p.id}`)) own++;
        expect(artForAny([`prayer:${p.id}`, `category:${p.categories[0]}`, 'home:default']), p.id).not.toBeNull();
      }
    }
    expect(n).toBeGreaterThan(80);
    expect(own).toBeGreaterThanOrEqual(85);
    expect(artFor('prayer:no-existe')).not.toBeNull(); // respaldo a la portada
  });

  it('cada libro del catálogo tiene portada propia; los desconocidos usan el genérico', () => {
    const packs: { id: string; kind: string }[] = JSON.parse(readFileSync(CATALOG, 'utf8')).packs;
    const books = packs.filter((p) => p.kind === 'bible' || p.kind === 'document');
    expect(books.length).toBeGreaterThan(15);
    // Todos resuelven (propia o genérica); la mayoría con portada propia.
    for (const b of books) expect(artForAny(bookArtKeys(b.id, b.kind as 'bible' | 'document')), b.id).not.toBeNull();
    expect(books.filter((b) => hasOwnArt(`book:${b.id}`)).length).toBeGreaterThanOrEqual(19);
    expect(artForAny(bookArtKeys('bible.XYZ', 'bible'))).toBe(artFor('book:bible'));
    expect(artForAny(bookArtKeys('doc.nuevo', 'document'))).toBe(artFor('book:doc'));
    expect(artFor('book:bible')).not.toBeNull();
    expect(artFor('book:doc')).not.toBeNull();
  });
});

import { GALLERY, fullResUrl } from './art';

describe('galería', () => {
  it('fullResUrl deriva la URL del original de Commons', () => {
    expect(fullResUrl({ sourceUrl: 'https://commons.wikimedia.org/wiki/File:La_anunciaci%C3%B3n_(Murillo,_h._1660).jpg' })).toBe(
      'https://commons.wikimedia.org/wiki/Special:FilePath/La_anunciaci%C3%B3n_(Murillo,_h._1660).jpg',
    );
    expect(fullResUrl({ sourceUrl: 'https://example.org/obra' })).toBe('https://example.org/obra');
  });
  it('sin duplicados y todas con autor, licencia y original', () => {
    expect(new Set(GALLERY.map((a) => a.src)).size).toBe(GALLERY.length);
    expect(GALLERY.length).toBeGreaterThan(200);
    for (const a of GALLERY) {
      expect(a.artist.trim(), a.src).not.toBe('');
      expect(a.license.trim(), a.src).not.toBe('');
      expect(fullResUrl(a), a.src).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/./);
    }
  });
});
