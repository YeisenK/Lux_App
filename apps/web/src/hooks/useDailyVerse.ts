'use client';
import { useQuery } from '@tanstack/react-query';
import { formatReference } from '@bc/shared';
import { useDefaultVersion, useVersions } from './useBible';
import { useSettings } from './useSettings';
import { useToday } from './useToday';
import { getDailyEntry, loadDailyVerse, verseText } from '@/lib/daily/select';
import { getDb } from '@/lib/db';
import { liturgyOptionsOf } from '@/lib/daily/mass';
import { readerHref } from '@/lib/links';
import { pushWidgetVerse } from '@/lib/native/widget';

export interface DailyVerseView {
  /** «Juan 3, 16» */
  ref: string;
  text: string;
  version: string;
  href: string;
}

/**
 * Versículo del día del ciclo temático, con las fiestas móviles (siempre el versículo, aunque la tarjeta Hoy muestre el
 * Evangelio). También lo envía al widget de Android. `null` = sin ciclo descargado o sin Biblia que lo tenga.
 */
export function useDailyVerse() {
  const today = useToday();
  const { settings } = useSettings();
  const versions = useVersions();
  const def = useDefaultVersion();
  const preferred = settings.dailyBible ?? def;
  return useQuery({
    queryKey: ['daily-verse', today, preferred, JSON.stringify(liturgyOptionsOf(settings)), versions.data?.map((v) => v.code).join(',')],
    enabled: !!today && !!versions.data,
    queryFn: async (): Promise<DailyVerseView | null> => {
      const found = await getDailyEntry(getDb(), today!, liturgyOptionsOf(settings));
      if (!found) return null;
      const v = await loadDailyVerse(getDb(), found.entry, versions.data!, preferred);
      void pushWidgetVerse(today!, v);
      if (!v) return null;
      return {
        ref: formatReference(v.ref, { long: true }),
        text: verseText(v.verses),
        version: v.version.code,
        href: readerHref({ v: v.version.code, b: v.ref.book, c: v.ref.chapter, vs: v.ref.verseStart ?? null, ve: v.ref.chapterEnd ? null : (v.ref.verseEnd ?? null) }),
      };
    },
  });
}
