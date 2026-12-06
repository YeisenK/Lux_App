'use client';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useDefaultVersion, useVersions } from '@/hooks/useBible';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { useSaintCatalog } from '@/hooks/useSaints';
import { useSettings } from '@/hooks/useSettings';
import { useToday } from '@/hooks/useToday';
import { prayerDayIso } from '@/lib/daily/date';
import { mysteriesOf } from '@/lib/prayers/catalog';
import { isNative } from '@/lib/native/platform';
import { gospelPayload, pushWidgetGospel, pushWidgetRosary, pushWidgetSaint, rosaryPayload, saintPayload } from '@/lib/native/widgetsDaily';

/**
 * Deja a los widgets de Android «Santo del día», «Evangelio del día» y «Rosario de hoy» los datos de hoy
 * (al abrir la app y al cambiar de día). No pinta nada y no hace nada fuera de la app nativa.
 * El widget nativo se repinta solo a las 4:00 (día de oración) con lo último guardado.
 */
export function WidgetSync() {
  const [native, setNative] = useState(false);
  useEffect(() => void isNative().then(setNative), []);
  const { settings } = useSettings();
  const today = useToday();
  const saints = useSaintCatalog();
  const prayers = usePrayerCatalog();
  const versions = useVersions();
  const def = useDefaultVersion();
  const preferred = settings.dailyBible ?? def;
  const prayerDay = today ? prayerDayIso(settings.timeZone) : null;

  useEffect(() => {
    if (native && today) void pushWidgetSaint(saintPayload(today, saints.data, settings));
  }, [native, today, saints.data, settings]);

  useEffect(() => {
    if (!native || !prayerDay) return;
    const set = rosaryPayload(new Date(), settings.timeZone).set;
    const titles = prayers.data?.rosary ? mysteriesOf(prayers.data.rosary, set).map((m) => m.title) : [];
    void pushWidgetRosary(rosaryPayload(new Date(), settings.timeZone, titles));
  }, [native, prayerDay, prayers.data, settings.timeZone]);

  const gospel = useQuery({
    queryKey: ['widget-gospel', today, preferred, settings.calendar, settings.epiphanySunday, settings.ascensionSunday, settings.corpusSunday, versions.data?.map((v) => v.code).join(',')],
    enabled: native && !!today && !!versions.data,
    staleTime: Infinity,
    queryFn: () => gospelPayload(today!, settings, versions.data!, preferred),
  });
  useEffect(() => {
    if (native && gospel.data) void pushWidgetGospel(gospel.data);
  }, [native, gospel.data]);
  return null;
}
