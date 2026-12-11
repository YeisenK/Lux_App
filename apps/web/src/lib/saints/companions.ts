/**
 * «Santos que te acompañan»: relaciones personales con los santos (tabla `saintCompanions`, privada y sincronizada).
 *
 * - Santo del año: filas `year` con periodo (`from`/`to`, fecha local YYYY-MM-DD, ambos incluidos). Cambiar de santo
 *   cierra la vigente (`endedAt` = hoy) y crea otra; renovar crea una fila nueva y conserva la anterior.
 *   El historial son las filas `year` que ya no son la vigente. Si dos dispositivos eligen a la vez, gana la de
 *   `createdAt` más reciente y la otra queda en el historial: no se pierde ninguna.
 * - Confirmación y bautismo: una sola fila cada una (id fijo). Cambiar el santo del año nunca las toca.
 * - Otras relaciones (devoción, inspiración, etapa, intención): varias por santo, sin repetir santo + relación.
 * - `updatedAt` es siempre ISO y se actualiza en cada cambio (la sincronización lo usa para decidir quién gana).
 *
 * Las funciones puras reciben las filas; las asíncronas reciben `db` y la fecha «hoy» (inyectables en pruebas).
 * Guardar la elección nunca depende de la red: la descarga de la ficha ampliada se lanza aparte y sin esperar.
 */
import { getDb, type AppDb, type CompanionRelation, type SaintCompanionRow } from '../db';
import { ensureCompanionDetails, pruneSaintDetails } from './detail';

export const RELATION_LABEL: Record<CompanionRelation, string> = {
  year: 'Santo del año',
  devotion: 'Santo de devoción personal',
  inspires: 'Santo que me inspira',
  confirmation: 'Santo de mi confirmación',
  baptism: 'Santo de mi bautismo',
  stage: 'Me acompaña en una etapa',
  intention: 'Para una intención particular',
};

export const COMPANION_RELATIONS = Object.keys(RELATION_LABEL) as CompanionRelation[];
/** Relaciones con varias filas posibles por santo. */
export type FreeRelation = 'devotion' | 'inspires' | 'stage' | 'intention';
export const FREE_RELATIONS: readonly FreeRelation[] = ['devotion', 'inspires', 'stage', 'intention'];
export type SacramentRelation = 'confirmation' | 'baptism';

// ── Fechas (siempre YYYY-MM-DD local, sin pasar por zonas horarias) ──

const pad = (n: number) => String(n).padStart(2, '0');
const fmt = (y: number, m: number, d: number) => `${String(y).padStart(4, '0')}-${pad(m)}-${pad(d)}`;

/** «Hoy» en fecha local. */
export function todayLocal(now: Date = new Date()): string {
  return fmt(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** ¿Es una fecha real YYYY-MM-DD (años 1900-2200)? */
export function isIsoDate(s: unknown): s is string {
  if (typeof s !== 'string') return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  if (y < 1900 || y > 2200 || mo < 1 || mo > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, mo, 0)).getUTCDate();
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return fmt(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

export interface Period {
  from: string;
  to: string;
}

/** Año natural: del 1 de enero al 31 de diciembre del año de `today`. */
export function calendarYearPeriod(today: string = todayLocal()): Period {
  const y = Number(today.slice(0, 4));
  return { from: fmt(y, 1, 1), to: fmt(y, 12, 31) };
}

/**
 * Doce meses desde hoy: de `today` al día anterior al mismo día del año siguiente (ambos incluidos).
 * Un 29 de febrero se cuenta hasta el 28 de febrero siguiente (el aniversario cae el 1 de marzo).
 */
export function twelveMonthsPeriod(today: string = todayLocal()): Period {
  const [y, m, d] = today.split('-').map(Number) as [number, number, number];
  const anniversary = new Date(Date.UTC(y + 1, m - 1, d));
  const next = fmt(anniversary.getUTCFullYear(), anniversary.getUTCMonth() + 1, anniversary.getUTCDate());
  return { from: today, to: addDays(next, -1) };
}

/** Fechas propias; lanza un error en español si no son válidas. */
export function customPeriod(from: string, to: string): Period {
  if (!isIsoDate(from) || !isIsoDate(to)) throw new Error('Las fechas del periodo no son válidas.');
  if (from > to) throw new Error('La fecha de inicio no puede ser posterior a la de fin.');
  return { from, to };
}

const inPeriod = (r: SaintCompanionRow, today: string) => (!r.from || r.from <= today) && (!r.to || today <= r.to);

/** Más reciente primero: por `createdAt`, luego `updatedAt` y por último el id (orden estable entre dispositivos). */
const newestFirst = (a: SaintCompanionRow, b: SaintCompanionRow) =>
  b.createdAt.localeCompare(a.createdAt) || b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id);

// ── Consultas puras ──

/** Santo del año vigente: filas `year` sin `endedAt` y con hoy dentro del periodo; gana la de `createdAt` más reciente. */
export function currentYearSaint(rows: readonly SaintCompanionRow[], today: string = todayLocal()): SaintCompanionRow | null {
  const live = rows.filter((r) => r.relation === 'year' && !r.endedAt && inPeriod(r, today)).sort(newestFirst);
  return live[0] ?? null;
}

/**
 * Historial: filas `year` cerradas, vencidas o desplazadas por otra más reciente; de la más nueva a la más antigua.
 * Un periodo que aún no ha empezado no es historial.
 */
export function yearHistory(rows: readonly SaintCompanionRow[], today: string = todayLocal()): SaintCompanionRow[] {
  const cur = currentYearSaint(rows, today);
  return rows
    .filter((r) => r.relation === 'year' && r.id !== cur?.id && (!!r.endedAt || (!!r.to && r.to < today) || inPeriod(r, today)))
    .sort(newestFirst);
}

/** ¿El periodo venció (y no se cerró a mano)? */
export function isExpired(row: SaintCompanionRow, today: string = todayLocal()): boolean {
  return row.relation === 'year' && !row.endedAt && !!row.to && row.to < today;
}

/** Aviso de renovación: la última elección del año venció y no hay otra vigente. Devuelve esa fila o null. */
export function renewalNotice(rows: readonly SaintCompanionRow[], today: string = todayLocal()): SaintCompanionRow | null {
  if (currentYearSaint(rows, today)) return null;
  const last = rows.filter((r) => r.relation === 'year').sort(newestFirst)[0];
  return last && isExpired(last, today) ? last : null;
}

/** Filas de un santo (todas sus relaciones, historial incluido), la más reciente primero. */
export function relationsOf(rows: readonly SaintCompanionRow[], saintId: string): SaintCompanionRow[] {
  return rows.filter((r) => r.saintId === saintId).sort(newestFirst);
}

export const confirmationOf = (rows: readonly SaintCompanionRow[]) => rows.find((r) => r.id === 'confirmation') ?? null;
export const baptismOf = (rows: readonly SaintCompanionRow[]) => rows.find((r) => r.id === 'baptism') ?? null;
/** Relaciones libres (devoción, inspiración, etapa, intención), la más reciente primero. */
export const otherCompanions = (rows: readonly SaintCompanionRow[]) => rows.filter((r) => (FREE_RELATIONS as readonly string[]).includes(r.relation)).sort(newestFirst);

/** Ids de santos con alguna relación (historial incluido). */
export const companionSaintIds = (rows: readonly SaintCompanionRow[]): string[] => [...new Set(rows.map((r) => r.saintId))];

// ── Validación de filas externas (copias de seguridad) ──

/** Fila válida o null; descarta lo que no tenga la forma esperada y normaliza fechas e ids de relaciones únicas. */
export function parseCompanionRow(x: unknown): SaintCompanionRow | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>;
  const str = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
  if (!str(o.id) || o.id.length > 120 || !str(o.saintId) || o.saintId.length > 120 || !str(o.name) || o.name.length > 200) return null;
  if (!COMPANION_RELATIONS.includes(o.relation as CompanionRelation)) return null;
  const relation = o.relation as CompanionRelation;
  if ((relation === 'confirmation' || relation === 'baptism') && o.id !== relation) return null;
  if (relation !== 'confirmation' && relation !== 'baptism' && (o.id === 'confirmation' || o.id === 'baptism')) return null;
  const optDate = (v: unknown) => (v === undefined || v === null ? undefined : isIsoDate(v) ? v : null);
  const from = optDate(o.from), to = optDate(o.to), endedAt = optDate(o.endedAt);
  if (from === null || to === null || endedAt === null) return null;
  if (from && to && from > to) return null;
  const iso = (v: unknown) => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : null);
  const createdAt = iso(o.createdAt);
  if (!createdAt) return null;
  const updatedAt = iso(o.updatedAt) ?? createdAt;
  const reason = typeof o.reason === 'string' && o.reason.trim() ? o.reason.slice(0, 2000) : undefined;
  return {
    id: o.id, saintId: o.saintId, name: o.name, relation,
    ...(from ? { from } : {}), ...(to ? { to } : {}), ...(endedAt ? { endedAt } : {}),
    ...(reason ? { reason } : {}),
    createdAt, updatedAt,
  };
}

// ── Escritura ──

const newId = (prefix: string) => {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  const rnd = c?.randomUUID ? c.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rnd}`;
};

/** ISO de ahora; si `floor` es posterior o igual, un milisegundo después (el orden «más reciente» no empata). */
function nowIso(floor?: string): string {
  const now = Date.now();
  const f = floor ? Date.parse(floor) : NaN;
  return new Date(Number.isFinite(f) && f >= now ? f + 1 : now).toISOString();
}

const cleanReason = (r: string | undefined) => {
  const t = r?.trim();
  return t ? t.slice(0, 2000) : undefined;
};

/** Tras añadir un santo: descarga su ficha ampliada sin bloquear ni fallar (la elección ya está guardada). */
function fetchDetailsInBackground(db: AppDb) {
  void ensureCompanionDetails(db).catch(() => undefined);
}
/** Tras quitar relaciones: borra las fichas de santos que ya no tienen ninguna. */
function pruneInBackground(db: AppDb) {
  void pruneSaintDetails(db).catch(() => undefined);
}

export const listCompanions = (db: AppDb = getDb()) => db.saintCompanions.toArray();
export async function listRelationsOf(saintId: string, db: AppDb = getDb()): Promise<SaintCompanionRow[]> {
  return relationsOf(await db.saintCompanions.where('saintId').equals(saintId).toArray(), saintId);
}

export interface ChooseYearInput {
  saintId: string;
  /** Nombre visible al elegirlo («San José») */
  name: string;
  period: Period;
  reason?: string;
}

function checkPeriod(p: Period): Period {
  return customPeriod(p.from, p.to);
}

/**
 * Elige el santo del año. Si ya hay uno vigente: el mismo santo solo actualiza periodo o motivo; otro santo cierra
 * el vigente (`endedAt` = hoy, pasa al historial) y crea la fila nueva.
 */
export async function chooseYearSaint(input: ChooseYearInput, db: AppDb = getDb(), today: string = todayLocal()): Promise<SaintCompanionRow> {
  const period = checkPeriod(input.period);
  const reason = cleanReason(input.reason);
  let result!: SaintCompanionRow;
  await db.transaction('rw', db.saintCompanions, async () => {
    const rows = await db.saintCompanions.toArray();
    const cur = currentYearSaint(rows, today);
    if (cur && cur.saintId === input.saintId) {
      const { reason: _old, ...rest } = cur;
      result = { ...rest, name: input.name, ...period, ...(input.reason === undefined ? (cur.reason ? { reason: cur.reason } : {}) : reason ? { reason } : {}), updatedAt: nowIso(cur.updatedAt) };
      await db.saintCompanions.put(result);
      return;
    }
    if (cur) await db.saintCompanions.put({ ...cur, endedAt: today, updatedAt: nowIso(cur.updatedAt) });
    const newest = rows.filter((r) => r.relation === 'year').sort(newestFirst)[0];
    const at = nowIso(newest?.createdAt);
    result = { id: newId('year'), saintId: input.saintId, name: input.name, relation: 'year', ...period, ...(reason ? { reason } : {}), createdAt: at, updatedAt: at };
    await db.saintCompanions.put(result);
  });
  fetchDetailsInBackground(db);
  return result;
}

/** Renueva un santo del año: fila nueva con el mismo santo y motivo (salvo que se indique otro); la anterior se conserva. */
export async function renewYearSaint(id: string, period: Period, db: AppDb = getDb(), opts: { reason?: string } = {}): Promise<SaintCompanionRow | null> {
  const p = checkPeriod(period);
  let result: SaintCompanionRow | null = null;
  await db.transaction('rw', db.saintCompanions, async () => {
    const prev = await db.saintCompanions.get(id);
    if (!prev || prev.relation !== 'year') return;
    const newest = (await db.saintCompanions.toArray()).filter((r) => r.relation === 'year').sort(newestFirst)[0];
    const at = nowIso(newest?.createdAt);
    const reason = opts.reason === undefined ? prev.reason : cleanReason(opts.reason);
    result = { id: newId('year'), saintId: prev.saintId, name: prev.name, relation: 'year', ...p, ...(reason ? { reason } : {}), createdAt: at, updatedAt: at };
    await db.saintCompanions.put(result);
  });
  if (result) fetchDetailsInBackground(db);
  return result;
}

/** Termina el santo del año (pasa al historial con `endedAt` = hoy). */
export async function endYearSaint(id: string, db: AppDb = getDb(), today: string = todayLocal()): Promise<boolean> {
  return db.transaction('rw', db.saintCompanions, async () => {
    const r = await db.saintCompanions.get(id);
    if (!r || r.relation !== 'year' || r.endedAt) return false;
    await db.saintCompanions.put({ ...r, endedAt: today, updatedAt: nowIso(r.updatedAt) });
    return true;
  });
}

/** Borra una entrada del historial. El santo del año vigente no se borra: primero se termina. */
export async function deleteHistoryEntry(id: string, db: AppDb = getDb(), today: string = todayLocal()): Promise<boolean> {
  const ok = await db.transaction('rw', db.saintCompanions, async () => {
    const rows = await db.saintCompanions.toArray();
    const r = rows.find((x) => x.id === id);
    if (!r || r.relation !== 'year' || currentYearSaint(rows, today)?.id === id) return false;
    await db.saintCompanions.delete(id);
    return true;
  });
  if (ok) pruneInBackground(db);
  return ok;
}

/** Establece o cambia el santo de la confirmación o del bautismo (una fila cada uno; no depende del santo del año). */
export async function setSacramentSaint(kind: SacramentRelation, input: { saintId: string; name: string; reason?: string }, db: AppDb = getDb()): Promise<SaintCompanionRow> {
  let result!: SaintCompanionRow;
  await db.transaction('rw', db.saintCompanions, async () => {
    const prev = await db.saintCompanions.get(kind);
    const reason = input.reason === undefined ? prev?.reason : cleanReason(input.reason);
    const at = nowIso(prev?.updatedAt);
    result = { id: kind, saintId: input.saintId, name: input.name, relation: kind, ...(reason ? { reason } : {}), createdAt: prev?.createdAt ?? at, updatedAt: at };
    await db.saintCompanions.put(result);
  });
  fetchDetailsInBackground(db);
  pruneInBackground(db);
  return result;
}
export const setConfirmationSaint = (input: { saintId: string; name: string; reason?: string }, db?: AppDb) => setSacramentSaint('confirmation', input, db);
export const setBaptismSaint = (input: { saintId: string; name: string; reason?: string }, db?: AppDb) => setSacramentSaint('baptism', input, db);

/** Quita el santo de la confirmación o del bautismo. */
export async function clearSacramentSaint(kind: SacramentRelation, db: AppDb = getDb()): Promise<void> {
  await db.saintCompanions.delete(kind);
  pruneInBackground(db);
}

/**
 * Añade una relación libre. Si ya existe la misma pareja santo + relación no se duplica: se actualiza el motivo.
 * Varias relaciones con el mismo santo (devoción e inspiración, por ejemplo) sí son filas distintas.
 */
export async function addRelation(input: { saintId: string; name: string; relation: FreeRelation; reason?: string }, db: AppDb = getDb()): Promise<SaintCompanionRow> {
  if (!FREE_RELATIONS.includes(input.relation)) throw new Error('Esta relación no se añade así.');
  let result!: SaintCompanionRow;
  await db.transaction('rw', db.saintCompanions, async () => {
    const same = (await db.saintCompanions.where('saintId').equals(input.saintId).toArray()).find((r) => r.relation === input.relation);
    const reason = cleanReason(input.reason);
    if (same) {
      const { reason: _old, ...rest } = same;
      const keep = input.reason === undefined ? same.reason : reason;
      result = { ...rest, name: input.name, ...(keep ? { reason: keep } : {}), updatedAt: nowIso(same.updatedAt) };
    } else {
      const at = nowIso();
      // Id determinista por pareja: dos dispositivos que añaden lo mismo convergen en una sola fila.
      result = { id: `${input.relation}:${input.saintId}`, saintId: input.saintId, name: input.name, relation: input.relation, ...(reason ? { reason } : {}), createdAt: at, updatedAt: at };
    }
    await db.saintCompanions.put(result);
  });
  fetchDetailsInBackground(db);
  return result;
}

/** Quita una relación libre o la de confirmación/bautismo. El santo del año se termina o se borra del historial. */
export async function removeRelation(id: string, db: AppDb = getDb()): Promise<boolean> {
  const ok = await db.transaction('rw', db.saintCompanions, async () => {
    const r = await db.saintCompanions.get(id);
    if (!r || r.relation === 'year') return false;
    await db.saintCompanions.delete(id);
    return true;
  });
  if (ok) pruneInBackground(db);
  return ok;
}

/** Edita el motivo de cualquier relación (vacío lo quita). */
export async function updateReason(id: string, reason: string, db: AppDb = getDb()): Promise<boolean> {
  return db.transaction('rw', db.saintCompanions, async () => {
    const r = await db.saintCompanions.get(id);
    if (!r) return false;
    const { reason: _old, ...rest } = r;
    const t = cleanReason(reason);
    await db.saintCompanions.put({ ...rest, ...(t ? { reason: t } : {}), updatedAt: nowIso(r.updatedAt) });
    return true;
  });
}
