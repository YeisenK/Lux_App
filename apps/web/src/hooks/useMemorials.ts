'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { getDb, type MemorialRow } from '@/lib/db';
import { sortMemorials } from '@/lib/memorials/memorials';

/** «En memoria», en vivo y por nombre. `undefined` mientras carga. */
export function useMemorials(): MemorialRow[] | undefined {
  return useLiveQuery(async () => sortMemorials(await getDb().memorials.toArray()), []);
}
