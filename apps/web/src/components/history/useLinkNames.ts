'use client';
import { useEffect, useState } from 'react';
import type { FathersPack, ShrinesPack } from '@bc/shared';
import { getDb } from '@/lib/db';
import { loadFormation } from '@/lib/formation/catalog';
import { loadSaintCatalog } from '@/lib/saints/catalog';
import type { LinkNames } from '@/lib/history/catalog';

/** Nombres de los destinos de los enlaces internos, tomados de los paquetes instalados (los que falten se omiten). */
export function useLinkNames(): LinkNames {
  const [names, setNames] = useState<LinkNames>({});
  useEffect(() => {
    let active = true;
    void (async () => {
      const next: LinkNames = {};
      try {
        const db = getDb();
        const [saints, formation, shrines, fathers] = await Promise.all([
          loadSaintCatalog(db).catch(() => null),
          loadFormation(db).catch(() => null),
          db.prayerPacks.get('shrines.es').catch(() => undefined),
          db.prayerPacks.get('fathers.es').catch(() => undefined),
        ]);
        if (saints && !saints.empty) next.saints = saints.byId;
        if (formation) {
          next.councils = new Map(formation.councils.map((c) => [c.id, c]));
          next.churchDocs = new Map(formation.documents.map((d) => [d.id, d]));
        }
        const sp = shrines?.pack as unknown as ShrinesPack | undefined;
        if (sp?.kind === 'shrines') next.shrines = new Map(sp.shrines.map((s) => [s.id, s]));
        const fp = fathers?.pack as unknown as FathersPack | undefined;
        if (fp?.kind === 'fathers') next.fathers = new Map(fp.fathers.map((f) => [f.id, f]));
      } catch {
        /* sin nombres: se usan los identificadores legibles */
      }
      if (active) setNames(next);
    })();
    return () => {
      active = false;
    };
  }, []);
  return names;
}
