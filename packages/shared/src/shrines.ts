/**
 * Mapa de santuarios (paquete `shrines.es`, incluido en la app).
 * Datos: Wikidata (CC0) consultado con tools/ingest/src/shrines.ts --fetch y revisado en
 * tools/ingest/sources/shrines/; descripciones propias (CC BY-SA 4.0); fotos de Wikimedia Commons
 * con autor y licencia por imagen (se cargan solo con conexión).
 * NUNCA: horarios de misa ni teléfonos.
 */
import type { PackSource } from './packs';
import type { SourceRef } from './prayers';

export type ShrineType = 'basilica-mayor' | 'basilica-menor' | 'catedral' | 'santuario' | 'lugar-peregrinacion' | 'templo';
export type DedicationGroup = 'mariana' | 'cristologica' | 'santo' | 'otra';

export interface ShrineImage {
  /** Archivo de Commons («Basílica de Guadalupe.jpg») */
  file: string;
  /** Página del archivo en Commons */
  page: string;
  /** Miniatura (upload.wikimedia.org, ≤ 640 px) */
  thumb: string;
  artist: string;
  license: string;
  licenseUrl?: string;
}

export interface Shrine {
  /** kebab-case estable: `/santuarios/?id=<id>` */
  id: string;
  name: string;
  types: ShrineType[];
  /** Advocación o titular: «Nuestra Señora de Guadalupe» */
  dedication?: string;
  dedicationGroup?: DedicationGroup;
  /** ISO 3166-1 alfa-2 en minúsculas */
  country: string;
  /** Estado, provincia o región */
  region?: string;
  city?: string;
  /** Grados decimales, 5 decimales como máximo */
  lat: number;
  lon: number;
  /** 1-3 frases propias */
  description: string;
  /** Fiesta principal; `date` 'MM-DD' solo si es fija */
  feast?: { label: string; date?: string };
  /** QID de Wikidata («Q190098») */
  wikidata: string;
  wikipedia?: string;
  website?: string;
  image?: ShrineImage;
  sources: SourceRef[];
}

export interface ShrinesPack {
  format: number;
  kind: 'shrines';
  id: string;
  version: string;
  meta: {
    title: string;
    description?: string;
    authority: 'reference';
    language: string;
    source: PackSource;
  };
  shrines: Shrine[];
}
