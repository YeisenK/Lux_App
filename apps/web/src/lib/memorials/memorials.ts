/**
 * «En memoria»: las personas difuntas que alguien encomienda (tabla `memorials`, privada y sincronizada).
 *
 * - Cada fila: nombre, parentesco opcional, fecha de fallecimiento opcional (completa, o solo día y mes) y nota privada.
 * - Los aniversarios se calculan en el dispositivo. Un 29 de febrero se recuerda el 28 en los años no bisiestos.
 * - El nombre y la nota son datos personales: nunca salen al compartir, y los avisos solo dicen el nombre si la persona
 *   lo activa (`notifyMemorialsNames`).
 * - `updatedAt` es ISO y cambia en cada edición: la sincronización y la copia de seguridad lo usan para decidir quién gana.
 */
import { getDb, type AppDb, type MemorialRow } from '../db';

export const NAME_MAX = 120;
export const RELATION_MAX = 60;
export const NOTE_MAX = 2000;

const pad = (n: number) => String(n).padStart(2, '0');

/** ¿Fecha válida? `YYYY-MM-DD` (años 1850-2200) o, si no se sabe el año, `--MM-DD`. */
export function isMemorialDate(s: unknown): s is string {
  if (typeof s !== 'string') return false;
  const m = /^(?:(\d{4})-|--)(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const y = m[1] === undefined ? 2000 : Number(m[1]);
  const mo = Number(m[2]), d = Number(m[3]);
  if (m[1] !== undefined && (y < 1850 || y > 2200)) return false;
  if (mo < 1 || mo > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, mo, 0)).getUTCDate();
}

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** Día del aniversario en un año dado (YYYY-MM-DD). El 29 de febrero cae el 28 si el año no es bisiesto. */
export function anniversaryIn(date: string, year: number): string {
  const [, mm, dd] = /(\d{2})-(\d{2})$/.exec(date)!;
  const d = mm === '02' && dd === '29' && !isLeap(year) ? '28' : dd;
  return `${year}-${mm}-${d}`;
}

/** Años desde el fallecimiento hasta ese aniversario; null si no se sabe el año. */
export function yearsAt(date: string, anniversaryIso: string): number | null {
  if (date.startsWith('--')) return null;
  return Number(anniversaryIso.slice(0, 4)) - Number(date.slice(0, 4));
}

export interface Anniversary {
  row: MemorialRow;
  /** Día (YYYY-MM-DD) */
  iso: string;
  /** Años que se cumplen; null si no se sabe el año. 0 = el mismo año del fallecimiento (no es aniversario). */
  years: number | null;
  /** Días que faltan desde hoy (0 = hoy) */
  inDays: number;
}

const dayNum = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);

/** Aniversarios de los próximos `days` días (hoy incluido), ordenados por fecha. No cuenta el mismo año del fallecimiento. */
export function upcomingAnniversaries(rows: readonly MemorialRow[], today: string, days = 365): Anniversary[] {
  const y = Number(today.slice(0, 4));
  const out: Anniversary[] = [];
  for (const row of rows) {
    if (!row.date) continue;
    for (const year of [y, y + 1]) {
      const iso = anniversaryIn(row.date, year);
      const inDays = dayNum(iso) - dayNum(today);
      const years = yearsAt(row.date, iso);
      if (inDays < 0 || inDays > days || (years !== null && years < 1)) continue;
      out.push({ row, iso, years, inDays });
      break;
    }
  }
  return out.sort((a, b) => a.inDays - b.inDays || a.row.name.localeCompare(b.row.name, 'es'));
}

/** Aniversarios que caen ese día. */
export function anniversariesOn(rows: readonly MemorialRow[], iso: string): Anniversary[] {
  return upcomingAnniversaries(rows, iso, 0);
}

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** «12 de marzo de 2019» o «12 de marzo» si no se sabe el año. */
export function formatMemorialDate(date: string): string {
  const [, y, m, d] = /^(?:(\d{4})-|--)(\d{2})-(\d{2})$/.exec(date)!;
  const md = `${Number(d)} de ${MONTHS[Number(m) - 1]}`;
  return y === undefined ? md : `${md} de ${y}`;
}

/** «Hoy», «Mañana», «En 5 días»… */
export function whenLabel(inDays: number): string {
  if (inDays === 0) return 'Hoy';
  if (inDays === 1) return 'Mañana';
  return `En ${inDays} días`;
}

/** «Hace 3 años», «Hace 1 año»; vacío si no se sabe. */
export function yearsLabel(years: number | null): string {
  if (years === null) return '';
  return years === 1 ? '1 año' : `${years} años`;
}

/** Valida una fila (copia de seguridad o sincronización). Devuelve la fila normalizada o null. */
export function parseMemorialRow(x: unknown): MemorialRow | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>;
  if (typeof o.id !== 'string' || !o.id || o.id.length > 120) return null;
  const name = typeof o.name === 'string' ? o.name.trim() : '';
  if (!name || name.length > NAME_MAX) return null;
  if (o.date !== undefined && o.date !== null && !isMemorialDate(o.date)) return null;
  const iso = (v: unknown) => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : null);
  const createdAt = iso(o.createdAt);
  if (!createdAt) return null;
  const opt = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
  const relation = opt(o.relation, RELATION_MAX);
  const note = opt(o.note, NOTE_MAX);
  return {
    id: o.id,
    name,
    ...(relation ? { relation } : {}),
    ...(typeof o.date === 'string' ? { date: o.date } : {}),
    ...(note ? { note } : {}),
    createdAt,
    updatedAt: iso(o.updatedAt) ?? createdAt,
  };
}

export interface MemorialInput {
  name: string;
  relation?: string;
  date?: string | null;
  note?: string;
}

/** Valida lo escrito en el formulario. Devuelve el mensaje del primer error, o null. */
export function validateMemorial(i: MemorialInput, today: string): string | null {
  const name = i.name.trim();
  if (!name) return 'Escribe su nombre.';
  if (name.length > NAME_MAX) return `El nombre admite hasta ${NAME_MAX} caracteres.`;
  if (i.date && !isMemorialDate(i.date)) return 'La fecha no es válida.';
  if (i.date && !i.date.startsWith('--') && i.date > today) return 'La fecha no puede ser posterior a hoy.';
  return null;
}

const newId = () => (globalThis.crypto?.randomUUID?.() ?? `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

function rowFrom(i: MemorialInput, base: Pick<MemorialRow, 'id' | 'createdAt'>, now: string): MemorialRow {
  const relation = i.relation?.trim().slice(0, RELATION_MAX);
  const note = i.note?.trim().slice(0, NOTE_MAX);
  return { ...base, name: i.name.trim().slice(0, NAME_MAX), ...(relation ? { relation } : {}), ...(i.date ? { date: i.date } : {}), ...(note ? { note } : {}), updatedAt: now };
}

export async function addMemorial(i: MemorialInput, db: AppDb = getDb(), now = new Date().toISOString()): Promise<MemorialRow> {
  const row = rowFrom(i, { id: newId(), createdAt: now }, now);
  await db.memorials.put(row);
  return row;
}

export async function updateMemorial(id: string, i: MemorialInput, db: AppDb = getDb(), now = new Date().toISOString()): Promise<MemorialRow | null> {
  const cur = await db.memorials.get(id);
  if (!cur) return null;
  const row = rowFrom(i, { id, createdAt: cur.createdAt }, now);
  await db.memorials.put(row);
  return row;
}

export const removeMemorial = (id: string, db: AppDb = getDb()) => db.memorials.delete(id);

/** Por nombre, sin tildes. */
export function sortMemorials(rows: readonly MemorialRow[]): MemorialRow[] {
  return [...rows].sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/** Nombres para la oración: «Rosa», «Rosa y Juan», «Rosa, Juan y Pedro». */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

/** Fecha local de hoy en `YYYY-MM-DD`. */
export function todayLocal(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Cerca del 2 de noviembre (del 25 de octubre al 8 de noviembre) la pantalla destaca el mes de los difuntos. */
export function isSoulsSeason(today: string): boolean {
  const md = today.slice(5);
  return md >= '10-25' && md <= '11-08';
}
