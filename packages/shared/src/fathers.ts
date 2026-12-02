/**
 * Padres y Doctores de la Iglesia (paquete `fathers.es`, incluido en la app).
 * Datos en tools/ingest/sources/fathers/; generador `pnpm --filter @bc/ingest fathers`.
 * Biografías e ideas: redacción propia (CC BY-SA 4.0). Citas: solo con obra y referencia exactas;
 * la traducción se declara siempre (propia de Lux o edición de dominio público).
 */
import type { PackSource } from './packs';
import type { SourceRef } from './prayers';

/** apostolico = Padres apostólicos; griego/latino/sirio = Padres por lengua; doctor = Doctor de la Iglesia */
export type FatherGroup = 'apostolico' | 'griego' | 'latino' | 'sirio' | 'doctor';

export interface FatherQuote {
  /** Texto en español */
  text: string;
  /** Obra («Confesiones») */
  work: string;
  /** Localización exacta en la obra («I, 1, 1»; «Carta a los Romanos 4,1») */
  ref: string;
  /** «Traducción propia de Lux del latín» o la edición de dominio público usada */
  translation: string;
  /** Texto original (latín, griego, inglés…) si se tiene */
  original?: string;
  /** Enlace al texto (original o traducción libre) */
  url?: string;
}

export interface FatherWork {
  title: string;
  /** Título original */
  original?: string;
  date?: string;
  /** id `doc.*` del catálogo si la obra está en la Biblioteca */
  docId?: string;
}

export interface FatherPortrait {
  /** Ruta en la app (`/portraits/<id>.webp`) o clave de arte (`saint:<id>`) */
  src: string;
  /** Archivo de Wikimedia Commons */
  file: string;
  title?: string;
  artist: string;
  year?: string;
  license: string;
  sourceUrl: string;
}

export interface Father {
  /** kebab-case estable: `/padres/?id=<id>`; coincide con el id del santoral cuando existe */
  id: string;
  name: string;
  fullName?: string;
  born?: { date?: string; place?: string };
  died?: { date?: string; place?: string };
  /** Siglo de la muerte (o de la actividad principal) */
  century: number;
  groups: FatherGroup[];
  /** Título tradicional: «Doctor de la gracia» */
  title?: string;
  /** Solo Doctores de la Iglesia */
  doctor?: {
    /** Orden de proclamación (1-38…) */
    order: number;
    year: number;
    /** 'YYYY-MM-DD' si se conoce */
    date?: string;
    /** Papa que lo proclamó (o «reconocimiento tradicional» para los cuatro grandes latinos de 1298) */
    pope: string;
    source: SourceRef;
  };
  /** Biografía propia de 5-8 frases */
  bio: string;
  ideas: string[];
  works: FatherWork[];
  /** 2-4 citas verificadas */
  quotes: FatherQuote[];
  /** id del santo en saints.es si existe */
  saintId?: string;
  portrait?: FatherPortrait;
  sources: SourceRef[];
  unverified?: boolean;
}

export interface FathersPack {
  format: number;
  kind: 'fathers';
  id: string;
  version: string;
  meta: {
    title: string;
    description?: string;
    authority: 'patristic';
    language: string;
    source: PackSource;
  };
  fathers: Father[];
}
