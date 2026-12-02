/**
 * Historia de la Iglesia (paquete `history.es`, incluido en la app).
 * Datos en tools/ingest/sources/history/; generador `pnpm --filter @bc/ingest history`.
 * Resúmenes de redacción propia de Lux (CC BY-SA 4.0); cada entrada declara fuentes verificables.
 */
import type { PackSource } from './packs';
import type { SourceRef } from './prayers';

export type HistoryEra =
  | 'apostolica'
  | 'persecuciones'
  | 'padres'
  | 'edad-media'
  | 'reforma'
  | 'america'
  | 'moderna'
  | 'contemporanea';

export const HISTORY_ERAS: HistoryEra[] = ['apostolica', 'persecuciones', 'padres', 'edad-media', 'reforma', 'america', 'moderna', 'contemporanea'];

export interface HistoryEraInfo {
  id: HistoryEra;
  title: string;
  /** Año inicial y final orientativos de la época (pueden solaparse: «america» convive con «reforma» y «moderna») */
  from: number;
  to: number;
  /** Presentación propia de 2-4 frases */
  intro: string;
}

/**
 * Destino de un enlace interno:
 * - council → id de `Council` (formation.es)      - saint → id de `Saint` (saints.es)
 * - father → id de `Father` (fathers.es)          - church-doc → id de `ChurchDoc` (formation.es)
 * - shrine → id de `Shrine` (shrines.es)          - history → id de otra `HistoryEntry`
 * - bible → referencia en formato español («Hch 2,1-13»)   - work → id `doc.*` del catálogo
 */
export type HistoryLinkKind = 'council' | 'saint' | 'father' | 'church-doc' | 'shrine' | 'history' | 'bible' | 'work';

export interface HistoryLink {
  kind: HistoryLinkKind;
  ref: string;
  label?: string;
}

export interface HistoryEntry {
  /** kebab-case estable: `/historia/?id=<id>` */
  id: string;
  era: HistoryEra;
  /** Año (d. C.) de inicio */
  year: number;
  /** Año final si es un periodo */
  yearEnd?: number;
  /** true → se muestra «c.» delante del año */
  approx?: boolean;
  /** 'MM-DD' solo si el día está documentado (alimenta «Hoy en la historia») */
  date?: string;
  title: string;
  /** 2-5 frases propias, neutrales */
  summary: string;
  /** Vocabulario cerrado (ver HISTORY_TAGS en tools/ingest/src/history.ts) */
  tags: string[];
  /** ISO 3166-1 alfa-2 en minúsculas relacionados */
  countries?: string[];
  links: HistoryLink[];
  /** ≥ 1 fuente verificable */
  sources: SourceRef[];
}

export interface HistoryPack {
  format: number;
  kind: 'history';
  id: string;
  version: string;
  meta: {
    title: string;
    description?: string;
    authority: 'reference';
    language: string;
    source: PackSource;
  };
  eras: HistoryEraInfo[];
  entries: HistoryEntry[];
}

/** «c. 33», «1545-1563», «1531» */
export function historyYearLabel(e: Pick<HistoryEntry, 'year' | 'yearEnd' | 'approx'>): string {
  const y = `${e.approx ? 'c. ' : ''}${e.year}`;
  return e.yearEnd && e.yearEnd !== e.year ? `${y}-${e.yearEnd}` : y;
}
