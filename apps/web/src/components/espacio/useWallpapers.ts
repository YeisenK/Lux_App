'use client';
import { useEffect, useState } from 'react';
import { downloadedIds, getWallpaperBlob } from '@/lib/wallpapers/catalog';

export interface WallpaperState {
  count: number;
  bytes: number;
  thumbs: { id: string; url: string }[];
}

/** Fondos descargados: ids, miniaturas (URLs de objeto) y espacio. Vive en la Cache API, no en IndexedDB. `limit`: máximo de miniaturas. */
export function useWallpapers(limit = 8): WallpaperState | null {
  const [state, setState] = useState<WallpaperState | null>(null);
  useEffect(() => {
    let alive = true;
    const urls: string[] = [];
    (async () => {
      const ids = [...(await downloadedIds())];
      let bytes = 0;
      const thumbs: { id: string; url: string }[] = [];
      for (const id of ids) {
        const blob = await getWallpaperBlob(id).catch(() => null);
        if (!blob) continue;
        bytes += blob.size;
        if (thumbs.length < limit) {
          const url = URL.createObjectURL(blob);
          urls.push(url);
          thumbs.push({ id, url });
        }
      }
      if (alive) setState({ count: ids.length, bytes, thumbs });
    })().catch(() => alive && setState({ count: 0, bytes: 0, thumbs: [] }));
    return () => {
      alive = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [limit]);
  return state;
}
