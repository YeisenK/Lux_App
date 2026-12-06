import { tryParseReference, type BibleRef } from '@bc/shared';
import { refHref } from '../links';

/** «Jn 1,1-3.14» → ['Jn 1,1-3', 'Jn 1,14']: el lector solo admite un tramo. */
export function splitRef(ref: string): string[] {
  const m = /^(.*?\d+),(.+)$/.exec(ref);
  if (!m || !m[2]!.includes('.')) return [ref];
  return m[2]!.split('.').map((v) => `${m[1]},${v}`);
}

/** Enlace al lector para una cita de la guía (primer tramo). */
export function massRefHref(ref: string): string | null {
  const r: BibleRef | null = tryParseReference(splitRef(ref)[0]!);
  return r ? refHref(r) : null;
}
