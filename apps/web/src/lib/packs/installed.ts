import { withBase } from '@/lib/base';
import type { AppDb } from '../db';

/** ¿Hay algún paquete de este tipo instalado? */
export async function hasInstalled(db: AppDb, kind: string): Promise<boolean> {
  return (await db.installedPacks.where('kind').equals(kind).count()) > 0;
}

/**
 * Versión incluida en la app de un paquete que se instala por su cuenta (el devocionario), según `bundled.json` (3 KB).
 * Null si no se sabe: entonces hay que leer el paquete.
 */
export async function bundledVersion(id: string, fetcher: typeof fetch = fetch): Promise<string | null> {
  try {
    const res = await fetcher(withBase('/packs/bundled.json'), { cache: 'no-cache' });
    if (!res.ok) return null;
    const m = (await res.json()) as { packs?: { id: string; version: string }[]; own?: { id: string; version: string }[] };
    return [...(m.own ?? []), ...(m.packs ?? [])].find((p) => p.id === id)?.version ?? null;
  } catch {
    return null;
  }
}
