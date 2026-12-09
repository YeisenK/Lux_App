/**
 * Búsqueda de oraciones y novenas (pura, sin DOM ni base de datos).
 * Sin tildes ni mayúsculas; todas las palabras deben aparecer (prefijo de palabra).
 * Ponderación: título > títulos alternativos > primera línea > santo / etiqueta / devoción > categoría > texto.
 * Tolera palabras juntas («padrenuestro») y faltas de ortografía («salbe») en título, alias, santos y etiquetas.
 */
import type { Novena, Prayer, PrayerCategory } from '@bc/shared';
import { NATURE_LABEL, NOVENA_GROUP_LABEL, editDistance } from '@bc/shared';
import { escapeHtml, findTermRanges, normalize, renderSnippet, tokenize } from '../search/text';

export interface SearchableCatalog {
  categories: PrayerCategory[];
  prayers: Prayer[];
  novenas: Novena[];
}

export interface PrayerSearchResult {
  kind: 'prayer' | 'novena';
  id: string;
  /** Clave de favorito / rutina: "prayer:<id>" o "novena:<id>" */
  key: string;
  title: string;
  /** Texto plano de apoyo (categoría o grupo) */
  subtitle: string;
  score: number;
  /** HTML seguro (escapado) con <mark> */
  snippetHtml: string;
  href: string;
  /** La consulta es el comienzo (o casi) del título, de un título alternativo o de la primera línea: candidato a «mejor resultado» */
  lead: boolean;
}

const W = { title: 12, alt: 9, incipit: 8, saint: 6, tag: 6, nature: 3, category: 4, desc: 3, text: 1 } as const;

interface Field {
  weight: number;
  words: string[];
  /** Cada texto del campo sin espacios («padrenuestro»): permite escribir junto lo que va separado */
  joined: string[];
  /** Admite faltas de ortografía (títulos, alias, santos, etiquetas; no el texto largo) */
  fuzzy: boolean;
  /** Candidato a «empieza por»: título, títulos alternativos y primera línea */
  lead: boolean;
  /** Título sin su tipo delante: solo cuenta como comienzo exacto (ver `bareTitle`) */
  bare: boolean;
}

/** Puntuación relativa de una coincidencia aproximada frente a la exacta */
const FUZZY_FACTOR = 0.55;
/** Suma a la puntuación si la consulta es el comienzo del título/alias/incipit */
const LEAD_BONUS = 20;

function field(weight: number, opts: { fuzzy?: boolean; lead?: boolean; bare?: boolean }, ...texts: (string | undefined)[]): Field {
  const parts = texts.filter((t): t is string => !!t).map((t) => tokenize(normalize(t)));
  return { weight, words: parts.flat(), joined: parts.map((w) => w.join('')).filter(Boolean), fuzzy: !!opts.fuzzy, lead: !!opts.lead, bare: !!opts.bare };
}

/** Faltas toleradas: 1, o 2 si la palabra tiene ≥7 letras; nunca en palabras de <4. */
const tolerance = (len: number) => (len < 4 ? 0 : len >= 7 ? 2 : 1);

/** Primera línea del texto (incipit), sin marcas de Markdown ni más de 10 palabras. */
function incipit(text: string): string {
  const first = text.split('\n').find((l) => /\p{L}/u.test(l)) ?? '';
  return plainMarkdown(first).split(/\s+/).slice(0, 10).join(' ');
}

/** Quita marcas de Markdown para mostrar fragmentos legibles. */
export function plainMarkdown(md: string): string {
  return md
    .replace(/\*\*|__/g, '')
    .replace(/(^|[\s(])[*_]([^*_\n]+)[*_]/g, '$1$2')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*(?:[-*]|\d+\.)\s+/gm, '')
    .replace(/^#+\s*/gm, '')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
}

function scoreFields(fields: Field[], terms: string[]): number {
  let total = 0;
  for (const t of terms) {
    let best = 0;
    const tol = tolerance(t.length);
    for (const f of fields) {
      let hit = 0; // 2 exacta, 1 prefijo
      let approx = false;
      for (const w of f.words) {
        if (w === t) {
          hit = 2;
          break;
        }
        if (w.startsWith(t)) hit = Math.max(hit, 1);
      }
      if (hit < 2) {
        for (const j of f.joined) {
          if (j === t) hit = 2;
          else if (j.startsWith(t)) hit = Math.max(hit, 1);
        }
      }
      if (!hit && f.fuzzy && tol) {
        const typing = t.length >= 5; // el comienzo de palabras más largas solo se compara con ≥5 letras
        for (const w of [...f.words, ...f.joined]) {
          // La palabra entera o, si se está escribiendo, su comienzo con la misma longitud
          if (editDistance(t, w, tol) <= tol || (typing && w.length > t.length && editDistance(t, w.slice(0, t.length), tol) <= tol)) {
            hit = 1;
            approx = true;
            break;
          }
        }
      }
      if (hit) best = Math.max(best, f.weight * (approx ? FUZZY_FACTOR : hit === 2 ? 1 : 0.7));
    }
    if (best === 0) return 0; // todas las palabras deben aparecer
    total += best;
  }
  return total;
}

/** Título sin su tipo delante («Novena a san Judas Tadeo» → «san Judas Tadeo»), para que «san judas» sea el comienzo. */
export function bareTitle(title: string): string | undefined {
  const b = title.replace(/^(?:novena|oraci[oó]n|coronilla|letan[ií]a|acto|consagraci[oó]n|s[uú]plica|rosario)\s+(?:(?:a|al|de|del|en honor de|por|para)\s+)?(?:la\s+|los\s+|las\s+|el\s+)?/i, '');
  return b !== title && b.trim() ? b : undefined;
}

/** ¿La consulta (unida) es el comienzo del título, de un alias o de la primera línea, con alguna falta tolerada? */
function leads(fields: Field[], terms: string[]): boolean {
  const q = terms.join('');
  const tol = tolerance(q.length);
  for (const f of fields) {
    // Título sin tipo («san Judas Tadeo»): solo comienzo exacto y con dos palabras o más («misericordia» sola es genérica).
    if (f.bare) {
      if (terms.length >= 2 && f.joined.some((j) => j.startsWith(q))) return true;
      continue;
    }
    if (!f.lead) continue;
    for (const j of f.joined) {
      if (j.startsWith(q)) return true;
      if (tol && (editDistance(q, j, tol) <= tol || (q.length >= 5 && editDistance(q, j.slice(0, q.length), tol) <= tol))) return true;
    }
  }
  return false;
}

function snippet(text: string, terms: string[]): string {
  const plain = plainMarkdown(text);
  const matched = new Set<string>();
  for (const w of tokenize(normalize(plain))) if (terms.some((t) => w.startsWith(t))) matched.add(w);
  const ranges = findTermRanges(plain, matched);
  if (!ranges.length) return escapeHtml(plain.length > 140 ? plain.slice(0, 140).trimEnd() + '…' : plain);
  return renderSnippet(plain, ranges, 160);
}

export function searchPrayers(cat: SearchableCatalog, query: string, opts: { limit?: number } = {}): PrayerSearchResult[] {
  const terms = tokenize(normalize(query));
  if (!terms.length) return [];
  const catTitle = new Map(cat.categories.map((c) => [c.id, c.title]));
  const out: PrayerSearchResult[] = [];

  for (const p of cat.prayers) {
    const cats = p.categories.map((c) => catTitle.get(c) ?? '');
    const fields = [
      field(W.title, { fuzzy: true, lead: true }, p.title),
      field(W.title, { bare: true }, bareTitle(p.title)),
      field(W.alt, { fuzzy: true, lead: true }, ...(p.altTitles ?? [])),
      field(W.incipit, { fuzzy: true, lead: true }, incipit(p.text)),
      field(W.saint, { fuzzy: true }, ...(p.saints ?? []), p.attribution),
      field(W.tag, { fuzzy: true }, ...(p.tags ?? [])),
      field(W.nature, {}, NATURE_LABEL[p.nature]),
      field(W.category, {}, ...cats),
      field(W.text, {}, p.text, ...(p.variants ?? []).map((v) => v.text), p.latin, p.context),
    ];
    let score = scoreFields(fields, terms);
    if (!score) continue;
    const lead = leads(fields, terms);
    if (lead) score += LEAD_BONUS;
    out.push({
      kind: 'prayer',
      id: p.id,
      key: `prayer:${p.id}`,
      title: p.title,
      subtitle: cats.filter(Boolean)[0] ?? NATURE_LABEL[p.nature],
      score,
      snippetHtml: snippet(p.text, terms),
      href: `/oracion/?id=${encodeURIComponent(p.id)}`,
      lead,
    });
  }

  for (const n of cat.novenas) {
    const fields = [
      field(W.title, { fuzzy: true, lead: true }, n.title),
      field(W.title, { bare: true }, bareTitle(n.title)),
      field(W.saint, { fuzzy: true }, ...(n.saints ?? []), n.attribution, n.feast?.label),
      field(W.tag, { fuzzy: true }, ...(n.tags ?? []), 'novena'),
      field(W.nature, {}, NATURE_LABEL[n.nature]),
      field(W.category, {}, NOVENA_GROUP_LABEL[n.group]),
      field(W.desc, {}, n.description),
      field(W.text, {}, n.introduction, n.purpose, ...n.days.flatMap((d) => [d.title, d.reflection, d.prayer])),
    ];
    let score = scoreFields(fields, terms);
    if (!score) continue;
    const lead = leads(fields, terms);
    if (lead) score += LEAD_BONUS;
    out.push({
      kind: 'novena',
      id: n.id,
      key: `novena:${n.id}`,
      title: n.title,
      subtitle: `Novena · ${NOVENA_GROUP_LABEL[n.group]}`,
      score,
      snippetHtml: snippet(n.description, terms),
      href: `/novena/?id=${encodeURIComponent(n.id)}`,
      lead,
    });
  }

  out.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'es'));
  return out.slice(0, opts.limit ?? 40);
}
