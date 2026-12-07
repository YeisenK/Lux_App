/**
 * Validación de lo que llega del servidor antes de escribirlo en IndexedDB / localStorage.
 * El servidor es de confianza limitada: una cuenta comprometida, un fallo del servidor o un intermediario no deben poder
 * inyectar claves envenenadas (`__proto__`, `constructor`), filas cuya clave no coincide con la anunciada, repositorios
 * ajenos no HTTPS, ni datos desmesurados.
 */
import type { SyncRecord } from '../account/api';
import { LOCAL_TABLE, SPECS, SYNC_TABLES, isLocalKey, type SyncTable } from './tables';

export const MAX_DEPTH = 24;
export const MAX_STRING = 1_000_000;
export const MAX_NODES = 200_000;
export const MAX_KEY = 512;
const POISON = new Set(['__proto__', 'constructor', 'prototype']);

/** Copia profunda de JSON puro sin claves envenenadas. Devuelve `undefined` si el valor no es JSON válido o es demasiado grande. */
export function cleanJson(value: unknown): unknown {
  let nodes = 0;
  const walk = (v: unknown, depth: number): unknown => {
    if (++nodes > MAX_NODES || depth > MAX_DEPTH) throw new Error('demasiado grande');
    if (v === null || typeof v === 'boolean') return v;
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) throw new Error('número no finito');
      return v;
    }
    if (typeof v === 'string') {
      if (v.length > MAX_STRING) throw new Error('texto demasiado largo');
      return v;
    }
    if (Array.isArray(v)) return v.map((x) => walk(x, depth + 1));
    if (typeof v === 'object') {
      const proto = Object.getPrototypeOf(v) as unknown;
      if (proto !== Object.prototype && proto !== null) throw new Error('objeto no plano');
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(v as object)) {
        if (POISON.has(k)) continue;
        out[k] = walk((v as Record<string, unknown>)[k], depth + 1);
      }
      return out;
    }
    throw new Error('tipo no permitido');
  };
  try {
    return walk(value, 0);
  } catch {
    return undefined;
  }
}

const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** URL de repositorio aceptable: https (o http solo en el propio equipo), sin credenciales. */
export function validRepoUrl(raw: unknown): boolean {
  if (typeof raw !== 'string' || raw.length > 2000) return false;
  try {
    const u = new URL(raw);
    if (u.username || u.password) return false;
    return u.protocol === 'https:' || (u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]'));
  } catch {
    return false;
  }
}

/**
 * Devuelve el registro saneado o `null` si hay que descartarlo. Los borrados solo exigen tabla y clave válidas.
 * Para el resto: tabla permitida, clave acotada, `updatedAt` numérico y fila JSON plana cuya clave calculada coincide con la anunciada.
 */
export function sanitizeRecord(rec: SyncRecord): SyncRecord | null {
  if (!rec || typeof rec !== 'object') return null;
  const { table, key } = rec;
  if (typeof table !== 'string' || typeof key !== 'string' || !key || key.length > MAX_KEY) return null;
  if (POISON.has(key) || POISON.has(table)) return null;
  if (typeof rec.updatedAt !== 'number' || !Number.isFinite(rec.updatedAt)) return null;
  if (table === LOCAL_TABLE ? !isLocalKey(key) : !(SYNC_TABLES as readonly string[]).includes(table)) return null;
  if (rec.deleted) return { table, key, data: null, updatedAt: rec.updatedAt, deleted: true };
  const data = cleanJson(rec.data);
  if (!isPlain(data)) return null;
  if (table === LOCAL_TABLE) {
    const v = data.value;
    if (typeof v !== 'string' || v.length > 262_144) return null;
    if (key === 'bc.settings') {
      try {
        if (!isPlain(JSON.parse(v))) return null;
      } catch {
        return null;
      }
    }
    return { table, key, data: { value: v }, updatedAt: rec.updatedAt, deleted: false };
  }
  const spec = SPECS[table as SyncTable];
  let row = data;
  if (table === 'repositories') {
    if (!validRepoUrl(row.url)) return null;
    row = { ...row, builtin: false };
  }
  if (table === 'importedBooks') delete row.coverBlob;
  let computed: string;
  try {
    computed = spec.keyOf(row);
  } catch {
    return null;
  }
  if (computed !== key) return null;
  return { table, key, data: row, updatedAt: rec.updatedAt, deleted: false };
}

export function sanitizeRecords(records: SyncRecord[]): SyncRecord[] {
  const out: SyncRecord[] = [];
  for (const r of Array.isArray(records) ? records : []) {
    const s = sanitizeRecord(r);
    if (s) out.push(s);
  }
  return out;
}
