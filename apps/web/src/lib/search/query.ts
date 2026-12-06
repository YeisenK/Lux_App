/** Análisis de la consulta de búsqueda: palabras sueltas, frases entre comillas y variantes simples. */
import { normalize, tokenize } from './text';

export interface ParsedQuery {
  /** Palabras sueltas (tal como las escribió el usuario, sin comillas) */
  words: string[];
  /** Frases entre comillas (o la consulta entera en modo «frase exacta») */
  phrases: string[];
}

/** Separa «"dios es amor" paz» en frase + palabras. Acepta comillas rectas, tipográficas y angulares. */
export function parseQuery(q: string, exact = false): ParsedQuery {
  if (exact) {
    const flat = q.replace(/["“”«»]/g, ' ').trim();
    return { words: [], phrases: tokenize(flat).length ? [flat] : [] };
  }
  const phrases: string[] = [];
  const rest = q.replace(/["“«]([^"”»]*)["”»]/g, (_, p: string) => {
    if (tokenize(p).length) phrases.push(p.trim());
    return ' ';
  });
  // Comilla sin cerrar: se ignora
  return { words: tokenize(rest.replace(/["“”«»]/g, ' ')), phrases };
}

/**
 * Variantes de singular/plural básicas (sobre la forma ya normalizada): «amores» → «amor»,
 * «cielos» → «cielo», «luces» → «luz», «luz» → «luces». Palabras cortas (≤4) no se tocan para
 * no confundir «Dios» con «dio». Para plurales no hace falta nada más: la búsqueda ya es por prefijo.
 */
export function variantsOf(term: string): string[] {
  const t = normalize(term);
  if (t.length < 5) return t.length >= 3 && t.endsWith('z') ? [`${t.slice(0, -1)}ces`] : [];
  const out: string[] = [];
  if (t.endsWith('ces')) out.push(`${t.slice(0, -3)}z`);
  if (t.endsWith('es') && /[^aeiou]es$/.test(t)) out.push(t.slice(0, -2));
  if (t.endsWith('s')) out.push(t.slice(0, -1));
  if (t.endsWith('z')) out.push(`${t.slice(0, -1)}ces`);
  return [...new Set(out)];
}
