import { formatVerseList } from '@bc/shared';
import { lsGet } from './storage';

/** Versículo seleccionado (libro y capítulo incluidos: el modo continuo mezcla capítulos). */
export interface QuoteVerse {
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface QuoteOptions {
  numbers: boolean;
  quotes: 'guillemets' | 'curly';
  longRef: boolean;
  includeVersion: boolean;
}

export const DEFAULT_QUOTE_OPTIONS: QuoteOptions = { numbers: false, quotes: 'guillemets', longRef: false, includeVersion: true };
export const QUOTE_OPTIONS_KEY = 'lux.quoteOptions';

/** Últimas opciones elegidas por el usuario. */
export const loadQuoteOptions = (): QuoteOptions => ({ ...DEFAULT_QUOTE_OPTIONS, ...lsGet<Partial<QuoteOptions>>(QUOTE_OPTIONS_KEY, {}) });

/** Metadatos de la versión que condicionan avisos y atribución. */
export interface QuoteVersionMeta {
  code: string;
  name?: string;
  translationStatus?: 'final' | 'draft' | undefined;
  ecclesiasticalApproval?: boolean | undefined;
  source?: { name: string; license: string } | undefined;
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export const superscript = (n: number) => String(n).replace(/\d/g, (d) => SUP[Number(d)]!);

/** Texto limpio: sin marcas de nota, dobles espacios ni saltos. */
export function cleanVerseText(t: string): string {
  return t
    .replace(/[*†‡¶§]/g, '')
    .replace(/\[\s*\]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?»”)])/g, '$1')
    .trim();
}

/** Referencia compacta: un capítulo → «Jn 3,16-18»; varios → «Jn 3,16; 4,1». */
export function quoteReference(verses: QuoteVerse[], long: boolean): string {
  if (!verses.length) return '';
  const byChapter = new Map<string, QuoteVerse[]>();
  for (const v of verses) {
    const k = `${v.book}|${v.chapter}`;
    byChapter.set(k, [...(byChapter.get(k) ?? []), v]);
  }
  const parts = [...byChapter.values()].map((g) => formatVerseList(g[0]!.book, g[0]!.chapter, g.map((v) => v.verse), { long }));
  // Mismo libro: «Jn 3,16; 4,1» (se quita el nombre repetido).
  const firstBook = verses[0]!.book;
  if ([...byChapter.values()].every((g) => g[0]!.book === firstBook)) {
    const head = parts[0]!;
    const name = head.slice(0, head.lastIndexOf(' ', head.indexOf(',') === -1 ? head.length : head.indexOf(',')));
    return [head, ...parts.slice(1).map((p) => (p.startsWith(`${name} `) ? p.slice(name.length + 1) : p))].join('; ');
  }
  return parts.join('; ');
}

/** Cuerpo del pasaje: versículos ordenados, con «[…]» entre los que no son consecutivos. */
export function quoteBody(verses: QuoteVerse[], numbers: boolean): string {
  const sorted = [...verses].sort((a, b) => a.chapter - b.chapter || a.verse - b.verse);
  let out = '';
  let prev: QuoteVerse | null = null;
  for (const v of sorted) {
    if (prev && prev.chapter === v.chapter && prev.verse === v.verse) continue;
    const t = cleanVerseText(v.text);
    if (!t) continue;
    const gap = prev && !(prev.chapter === v.chapter && v.verse === prev.verse + 1);
    const piece = numbers ? `${superscript(v.verse)} ${t}` : t;
    out += out ? `${gap ? ' […] ' : ' '}${piece}` : piece;
    prev = v;
  }
  return out;
}

/** Líneas de aviso/atribución que exige la versión (vacío si no exige nada). */
export function noticesFor(v: QuoteVersionMeta): string[] {
  const out: string[] = [];
  if (v.translationStatus === 'draft' || v.ecclesiasticalApproval === false) out.push('Traducción borrador, sin aprobación eclesiástica.');
  const cc = v.source ? /CC[ -]BY(?:-[A-Z]+)*(?: \d\.\d)?/i.exec(v.source.license) : null;
  if (cc && v.source) out.push(`Texto: ${v.source.name}, ${cc[0].toUpperCase().replace(/ /g, ' ')}.`);
  return out;
}

export interface Quote {
  /** Texto del pasaje ya entrecomillado */
  body: string;
  reference: string;
  /** «Jn 3,16 (BLL)» */
  referenceLine: string;
  versionLabel: string;
  notices: string[];
  /** Texto completo para copiar o compartir */
  text: string;
}

export function buildQuote(verses: QuoteVerse[], version: QuoteVersionMeta, opts: QuoteOptions, referenceOverride?: string): Quote {
  const [open, close] = opts.quotes === 'guillemets' ? ['«', '»'] : ['“', '”'];
  const raw = quoteBody(verses, opts.numbers);
  const body = raw ? `${open}${raw}${close}` : '';
  const reference = referenceOverride ?? quoteReference(verses, opts.longRef);
  const versionLabel = opts.includeVersion ? version.code : '';
  const referenceLine = versionLabel ? `${reference} (${versionLabel})` : reference;
  const notices = noticesFor(version);
  const text = [body, `— ${referenceLine}`, ...notices].filter(Boolean).join('\n');
  return { body, reference, referenceLine, versionLabel, notices, text };
}
