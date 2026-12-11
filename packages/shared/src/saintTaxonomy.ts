/**
 * Vocabulario cerrado para describir a los santos (descubrimiento, filtros y colecciones). Ver docs/SANTOS.md.
 * Los ids son estables: se guardan en las respuestas de la persona y en el contenido publicado. No renombrar.
 */
export const SAINT_VIRTUES = {
  humildad: 'Humildad', paciencia: 'Paciencia', caridad: 'Caridad', fortaleza: 'Fortaleza', prudencia: 'Prudencia',
  templanza: 'Templanza', fe: 'Fe', esperanza: 'Esperanza', obediencia: 'Obediencia', perseverancia: 'Perseverancia',
  pureza: 'Pureza', generosidad: 'Generosidad', misericordia: 'Misericordia', valentia: 'Valentía', sabiduria: 'Sabiduría',
} as const;

export const SAINT_SITUATIONS = {
  'nueva-etapa': 'Estoy comenzando una nueva etapa',
  'relacion-con-dios': 'Quiero fortalecer mi relación con Dios',
  'vida-de-oracion': 'Deseo mejorar mi vida de oración',
  vocacion: 'Estoy discerniendo mi vocación',
  confianza: 'Quiero aprender a confiar más en Dios',
  familia: 'Busco inspiración para mi familia',
  dificultades: 'Estoy atravesando dificultades',
  disciplina: 'Quiero desarrollar disciplina y perseverancia',
  servicio: 'Deseo servir mejor a los demás',
  proposito: 'Estoy buscando un propósito',
  conocimiento: 'Quiero crecer en conocimiento y sabiduría',
  'cerca-de-cristo': 'Deseo acercarme más a Cristo',
} as const;

export const SAINT_INTERESTS = {
  ciencia: 'Ciencia y conocimiento', teologia: 'Filosofía y teología', educacion: 'Educación y enseñanza',
  matrimonio: 'Familia y matrimonio', juventud: 'Juventud', arte: 'Arte y cultura', trabajo: 'Trabajo y vida cotidiana',
  servicio: 'Servicio a los demás', medicina: 'Medicina y cuidado de enfermos', consagrada: 'Sacerdocio y vida religiosa',
  mision: 'Misión y evangelización', justicia: 'Justicia y defensa de los necesitados',
} as const;

export const SAINT_WITNESS = {
  martir: 'Mártires', doctor: 'Doctores de la Iglesia', fundador: 'Fundadores de órdenes y congregaciones',
  misionero: 'Misioneros', contemplativo: 'Contemplativos', confesor: 'Confesores', religioso: 'Religiosos y religiosas',
  laico: 'Laicos', familia: 'Matrimonios y familias', joven: 'Jóvenes santos',
} as const;

/** Modos de vivir el Evangelio: contemplación o acción, y lo que más hizo. */
export const SAINT_SPIRITUALITY = {
  contemplacion: 'La vida contemplativa', accion: 'La acción misionera', ensenar: 'Enseñar', servir: 'Servir',
  evangelizar: 'Evangelizar', acompanar: 'Acompañar a otros', cotidiana: 'La santidad en la vida cotidiana',
} as const;

/** Épocas; se deducen de `Saint.century`, no se etiquetan a mano. */
export const SAINT_ERAS = {
  primitiva: { label: 'Primeros siglos', from: 1, to: 5 },
  medieval: { label: 'Edad Media', from: 6, to: 15 },
  moderna: { label: 'Siglos XVI al XVIII', from: 16, to: 18 },
  reciente: { label: 'Épocas recientes', from: 19, to: 21 },
} as const;

export type SaintVirtueId = keyof typeof SAINT_VIRTUES;
export type SaintSituationId = keyof typeof SAINT_SITUATIONS;
export type SaintInterestId = keyof typeof SAINT_INTERESTS;
export type SaintWitnessId = keyof typeof SAINT_WITNESS;
export type SaintSpiritualityId = keyof typeof SAINT_SPIRITUALITY;
export type SaintEraId = keyof typeof SAINT_ERAS;

export const SAINT_FACETS = {
  virtues: SAINT_VIRTUES, situations: SAINT_SITUATIONS, interests: SAINT_INTERESTS, witness: SAINT_WITNESS, spirituality: SAINT_SPIRITUALITY,
} as const;
export type SaintFacet = keyof typeof SAINT_FACETS;

/** Clave de `SaintProfile.evidence`: "<faceta>:<id>", p. ej. "virtues:humildad". */
export type SaintTag = `${SaintFacet}:${string}`;

export function saintEra(century: number | undefined): SaintEraId | null {
  if (!century) return null;
  for (const [id, e] of Object.entries(SAINT_ERAS)) if (century >= e.from && century <= e.to) return id as SaintEraId;
  return null;
}
