import { describe, expect, it } from 'vitest';
import type { Novena, Prayer } from '@bc/shared';
import { plainMarkdown, searchPrayers, type SearchableCatalog } from './search';

const prayer = (p: Partial<Prayer> & { id: string; title: string }): Prayer => ({ categories: ['marianas'], nature: 'prayer', text: '', ...p });
const novena: Novena = {
  id: 'novena-inmaculada',
  title: 'Novena a la Inmaculada',
  group: 'marian',
  description: 'Nueve días con María.',
  introduction: 'Historia.',
  purpose: 'Honrar a María.',
  nature: 'popular_piety',
  opening: [],
  closing: [],
  days: [{ day: 1, reflection: 'Llena de gracia', prayer: 'Oh María' }],
  saints: ['Inmaculada Concepción'],
};
const cat: SearchableCatalog = {
  categories: [{ id: 'marianas', title: 'Marianas', order: 1 }],
  prayers: [
    prayer({ id: 'ave-maria', title: 'Ave María', text: 'Dios te salve, María, llena de gracia', altTitles: ['Salutación angélica'] }),
    prayer({ id: 'salve', title: 'Salve', text: 'Dios te salve, Reina y Madre de misericordia', tags: ['maria'] }),
    prayer({ id: 'angelus', title: 'Ángelus', text: 'El ángel del Señor anunció a María <script>', saints: [] }),
  ],
  novenas: [novena],
};

describe('searchPrayers', () => {
  it('ignora tildes y mayúsculas', () => {
    expect(searchPrayers(cat, 'AVE MARIA')[0]?.id).toBe('ave-maria');
    expect(searchPrayers(cat, 'angelus')[0]?.id).toBe('angelus');
  });
  it('encuentra por título alternativo', () => {
    expect(searchPrayers(cat, 'salutacion')[0]?.id).toBe('ave-maria');
  });
  it('pondera título sobre etiqueta y texto, e incluye novenas', () => {
    const r = searchPrayers(cat, 'maria');
    expect(r[0]?.id).toBe('ave-maria');
    expect(r.map((x) => x.id)).toEqual(expect.arrayContaining(['salve', 'angelus', 'novena-inmaculada']));
    expect(r.find((x) => x.id === 'novena-inmaculada')?.kind).toBe('novena');
  });
  it('exige todas las palabras y acepta prefijos', () => {
    expect(searchPrayers(cat, 'madre misericordia').map((x) => x.id)).toEqual(['salve']);
    expect(searchPrayers(cat, 'misericordia zzz')).toEqual([]);
    expect(searchPrayers(cat, 'inmacul')[0]?.id).toBe('novena-inmaculada');
  });
  it('resalta y escapa HTML', () => {
    const r = searchPrayers(cat, 'angel').find((x) => x.id === 'angelus')!;
    expect(r.snippetHtml).toContain('<mark>');
    expect(r.snippetHtml).not.toContain('<script>');
    expect(r.snippetHtml).toContain('&lt;script&gt;');
  });
  it('consulta vacía no devuelve nada', () => {
    expect(searchPrayers(cat, '  ')).toEqual([]);
  });
  it('plainMarkdown quita marcas', () => {
    expect(plainMarkdown('**V.** Señor\n> *R.* Amén')).toBe('V. Señor R. Amén');
  });
  it('une o separa palabras: «padrenuestro», «avemaria», «padre nuestro»', () => {
    const c: SearchableCatalog = { ...cat, prayers: [...cat.prayers, prayer({ id: 'padre-nuestro', title: 'Padre Nuestro', text: 'Padre nuestro, que estás en el cielo' })] };
    expect(searchPrayers(c, 'padrenuestro')[0]?.id).toBe('padre-nuestro');
    expect(searchPrayers(c, 'avemaria')[0]?.id).toBe('ave-maria');
    expect(searchPrayers(c, 'ave maria')[0]?.id).toBe('ave-maria');
  });
  it('tolera faltas en título, alias y etiquetas (pero puntúa menos)', () => {
    expect(searchPrayers(cat, 'salbe')[0]?.id).toBe('salve');
    expect(searchPrayers(cat, 'angelos')[0]?.id).toBe('angelus');
    expect(searchPrayers(cat, 'salutasion angelica')[0]?.id).toBe('ave-maria');
    const exact = searchPrayers(cat, 'salve').find((x) => x.id === 'salve')!;
    const typo = searchPrayers(cat, 'salbe').find((x) => x.id === 'salve')!;
    expect(typo.score).toBeLessThan(exact.score);
    // palabras de <4 letras no se corrigen
    expect(searchPrayers(cat, 'sbe')).toEqual([]);
  });
  it('busca por la primera línea del texto', () => {
    expect(searchPrayers(cat, 'dios te salve maria')[0]?.id).toBe('ave-maria');
  });
  it('marca `lead` si la consulta es el comienzo del título, alias o primera línea', () => {
    expect(searchPrayers(cat, 'salve')[0]?.lead).toBe(true);
    expect(searchPrayers(cat, 'salbe')[0]?.lead).toBe(true);
    expect(searchPrayers(cat, 'misericordia')[0]?.lead).toBe(false);
  });
});
