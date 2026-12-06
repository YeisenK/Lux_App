/**
 * Modelo del Ordinario de la Misa explicado (/misa/) y del librito imprimible (/misa/librito/).
 * Un solo origen de datos para la app y el folleto.
 */

/** Quién dice cada línea. */
export type Speaker =
  | 'S' // sacerdote
  | 'D' // diácono (o, si no hay, el sacerdote)
  | 'L' // lector
  | 'P' // pueblo (todos)
  | 'T' // todos juntos con el sacerdote
  | 'R'; // indicación (rúbrica), no se dice

export const SPEAKER_LABEL: Record<Speaker, string> = {
  S: 'Sacerdote',
  D: 'Diácono',
  L: 'Lector',
  P: 'Todos',
  T: 'Todos',
  R: '',
};

export type Posture = 'pie' | 'sentado' | 'rodillas' | 'variable';

export const POSTURE_LABEL: Record<Posture, string> = {
  pie: 'De pie',
  sentado: 'Sentados',
  rodillas: 'De rodillas',
  variable: 'Según el momento',
};

export interface MassLine {
  who: Speaker;
  text: string;
}

export interface BibleSource {
  /** Cita en formato español: «Lc 2,14». */
  ref: string;
  /** Qué relación tiene con este momento. */
  note: string;
}

export type SectionId = 'inicio' | 'palabra' | 'eucaristia' | 'comunion' | 'conclusion';

export interface MassSection {
  id: SectionId;
  title: string;
  latin: string;
  /** Una línea para el índice. */
  summary: string;
  /** Explicación de conjunto (párrafos). */
  intro: string[];
}

export interface MassPart {
  id: string;
  section: SectionId;
  title: string;
  /** Nombre latino tradicional del momento. */
  latinName?: string;
  posture: Posture;
  /** Postura en palabras cuando cambia dentro del momento («De rodillas o de pie»). */
  postureText?: string;
  /** Precisión sobre la postura (p. ej. «inclinación en…»). */
  postureNote?: string;
  /** Cuándo se hace si no es siempre («Domingos y solemnidades»). */
  when?: string;
  /** Diálogo y textos (las del pueblo, completas; las del sacerdote, solo cuando el pueblo responde o son bíblicas). */
  lines: MassLine[];
  /** Una o dos frases para el librito y la vista «Seguir la Misa». */
  brief: string;
  /** Qué significa y por qué se hace así (párrafos largos). */
  meaning: string[];
  /** De dónde viene en la Escritura. */
  bible: BibleSource[];
  /** Historia del rito (párrafos). */
  history?: string[];
  /** Consejos prácticos para quien empieza. */
  tips?: string[];
  /** Texto latino de lo que dice el pueblo (Ordo Missae). */
  latin?: string;
  /** Números del Catecismo de la Iglesia Católica. */
  ccc?: string;
  /** Números de la Instrucción General del Misal Romano (IGMR, 2002). */
  igmr?: string;
}
