/**
 * Rosario en latín: anuncios de los misterios y nombres latinos de las oraciones.
 * Los títulos siguen la tradición latina (los luminosos, la carta *Rosarium Virginis Mariae*, 2002).
 * Lo usan la app (texto en pantalla) y el generador de audio (`tools/audio`), para que coincidan.
 */
import type { MysterySet } from './prayers';

export const MYSTERY_LATIN: Record<MysterySet, string[]> = {
  joyful: ['Annuntiatio Domini', 'Visitatio Beatae Mariae Virginis', 'Nativitas Domini', 'Praesentatio Domini in Templo', 'Inventio Pueri Iesu in Templo'],
  luminous: ['Baptisma Domini in Iordane', 'Nuptiae in Cana', 'Proclamatio Regni Dei cum invitatione ad conversionem', 'Transfiguratio Domini', 'Institutio Eucharistiae'],
  sorrowful: ['Agonia Domini in horto', 'Flagellatio Domini', 'Coronatio spinis', 'Baiulatio Crucis', 'Crucifixio et mors Domini'],
  glorious: ['Resurrectio Domini', 'Ascensio Domini', 'Descensus Spiritus Sancti', 'Assumptio Beatae Mariae Virginis', 'Coronatio Beatae Mariae Virginis in caelis'],
};

const ORDINAL_LA = ['', 'Primum', 'Secundum', 'Tertium', 'Quartum', 'Quintum'];
const SET_LA: Record<MysterySet, string> = { joyful: 'gaudiosum', luminous: 'luminosum', sorrowful: 'dolorosum', glorious: 'gloriosum' };

/** «Primum mysterium gaudiosum» */
export function latinMysteryHeading(set: MysterySet, n: number): string {
  return `${ORDINAL_LA[n] ?? n} mysterium ${SET_LA[set]}`;
}

/** Título latino del misterio, o null si no existe (n fuera de 1–5). */
export function latinMysteryTitle(set: MysterySet, n: number): string | null {
  return MYSTERY_LATIN[set][n - 1] ?? null;
}

/** «Primum mysterium gaudiosum: Annuntiatio Domini.» (texto del anuncio leído en voz alta) */
export function latinMysteryAnnounce(set: MysterySet, n: number): string {
  return `${latinMysteryHeading(set, n)}: ${latinMysteryTitle(set, n) ?? ''}.`;
}

/** Nombres latinos de las oraciones del Rosario (las que no estén aquí conservan su título en español). */
export const PRAYER_LATIN_TITLE: Record<string, string> = {
  'senal-de-la-cruz': 'Signum crucis',
  'credo-apostoles': 'Symbolum Apostolorum',
  'padre-nuestro': 'Pater noster',
  'ave-maria': 'Ave Maria',
  gloria: 'Gloria Patri',
  salve: 'Salve Regina',
  'oracion-fatima': 'O mi Iesu',
  'letania-lauretana': 'Litaniae Lauretanae',
  'oracion-final-rosario': 'Oremus',
  'san-miguel-arcangel': 'Sancte Michael Archangele',
};

/** Clave de audio de la versión latina: «prayer:ave-maria» → «prayer:ave-maria:la». */
export const latinAudioKey = (key: string) => `${key}:la`;
