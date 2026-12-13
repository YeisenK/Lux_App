// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { spokenNovenaText, type PrayersPack } from '@bc/shared';
import { buildCatalog } from '../prayers/catalog';
import { plainText } from '../cast/cast';
import { guidedLabel, memorialTodaySteps, novenaDaySteps, withName } from './steps';

// El devocionario real (content/packs), como lo instala la app.
const pack = JSON.parse(gunzipSync(readFileSync(path.resolve(__dirname, '../../../../../content/packs/prayers.es.json.gz'))).toString('utf8')) as PrayersPack;
const cat = buildCatalog([pack]);
const novena = cat.novenaById.get('por-los-difuntos')!;

describe('oración de hoy por los difuntos', () => {
  it('lleva los nombres y la voz donde la hay', () => {
    const s = memorialTodaySteps(cat, 'Rosa y Juan');
    expect(s.map((x) => x.prayerId ?? x.id)).toEqual(['senal-de-la-cruz', 'encomienda', 'de-profundis', 'padre-nuestro', 'ave-maria', 'requiem-aeternam', 'senal-de-la-cruz']);
    expect(s[1]!.text).toContain('**Rosa y Juan**');
    expect(s[1]!.clip).toBeUndefined(); // los nombres no se pueden grabar
    expect(s.find((x) => x.prayerId === 'requiem-aeternam')!.clip).toBe('prayer:requiem-aeternam');
    expect(new Set(s.map((x) => x.id)).size).toBe(s.length);
  });
  it('sin nadie en la lista, por todos los fieles difuntos', () => {
    expect(memorialTodaySteps(cat, '')[1]!.text).toMatch(/todos los fieles difuntos/);
  });
});

describe('novenario guiado', () => {
  it('apertura, lectura, meditación, oración del día y cierre, con claves de voz', () => {
    const s = novenaDaySteps(cat, novena, 3, 'Rosa');
    const ids = s.map((x) => x.id);
    expect(ids.slice(0, novena.opening.length)).toEqual(novena.opening.map((_, i) => `open${i}`));
    expect(ids).toEqual(expect.arrayContaining(['lectura', 'meditacion', 'oracion-dia']));
    expect(s.find((x) => x.id === 'lectura')).toMatchObject({ kind: 'reading', ref: novena.days[2]!.reading, clip: 'novena:por-los-difuntos:day:3:reading' });
    expect(s.find((x) => x.id === 'oracion-dia')!.clip).toBe('novena:por-los-difuntos:day:3:prayer');
    expect(s.find((x) => x.id === 'meditacion')!.eyebrow).toBe('Día 3 de 9');
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('dice el nombre en lugar de «N.» y quita la alternativa', () => {
    const s = novenaDaySteps(cat, novena, 1, 'Rosa');
    const all = s.map((x) => x.text ?? '').join('\n');
    expect(all).toContain('nuestro hermano Rosa');
    expect(all).not.toMatch(/\bN\.(\s|,|;|$)/);
    expect(all).not.toContain('(o a todos los fieles difuntos)');
    // Sin nombre, se deja «N.» para que la persona lo diga.
    expect(novenaDaySteps(cat, novena, 1, null).map((x) => x.text ?? '').join('\n')).toContain('N.');
  });
  it('día fuera de rango: nada', () => {
    expect(novenaDaySteps(cat, novena, 12)).toEqual([]);
  });
  it('etiquetas y texto', () => {
    expect(guidedLabel(2, 8, 'Padre Nuestro')).toBe('Paso 3 de 8: Padre Nuestro');
    expect(withName('Te encomiendo a nuestro hermano N.; recíbelo', 'Ana')).toBe('Te encomiendo a nuestro hermano Ana; recíbelo');
    expect(spokenNovenaText('Te encomendamos a nuestro hermano N. (o a todos los fieles difuntos). Escucha')).toBe('Te encomendamos a nuestro hermano. Escucha');
    expect(plainText('Señor, te encomiendo a **Rosa**. *Rúbrica*')).toBe('Señor, te encomiendo a Rosa. Rúbrica');
  });
});
