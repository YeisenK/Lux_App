'use client';
import { useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { useSettings } from '@/hooks/useSettings';
import { getDb } from '@/lib/db';
import { listenNotificationTaps } from '@/lib/notifications/native';
import { syncNotifications } from '@/lib/notifications/sync';

let chain: Promise<unknown> = Promise.resolve();

/** Reprograma las notificaciones de los próximos 7 días al abrir la app y al cambiar ajustes o recordatorios de rutinas; abre la ruta de cada una al tocarla. */
export function NotificationSync() {
  const { settings: s } = useSettings();
  const router = useRouter();

  useEffect(() => {
    const open = (path: string) => router.push(path);
    const onEvt = (e: Event) => open(String((e as CustomEvent).detail));
    window.addEventListener('bc:open-path', onEvt);
    let off: () => void = () => undefined;
    let alive = true;
    void listenNotificationTaps(open).then((f) => (alive ? (off = f) : f()));
    return () => {
      alive = false;
      window.removeEventListener('bc:open-path', onEvt);
      off();
    };
  }, [router]);

  // Firma de lo que influye en los recordatorios de rutina: se reprograma al editarlas.
  const routinesSig = useLiveQuery(async () => JSON.stringify((await getDb().routines.toArray()).map((r) => [r.id, r.title, r.moment, r.items.length, r.reminder])), [], '');

  // Y de los santos elegidos, para sus fiestas (el motivo no influye).
  const companionsSig = useLiveQuery(async () => JSON.stringify((await getDb().saintCompanions.toArray()).map((r) => [r.saintId, r.relation, r.from, r.to, r.endedAt])), [], '');

  // Y de «En memoria»: nombres y fechas (la nota no influye).
  const memorialsSig = useLiveQuery(async () => JSON.stringify((await getDb().memorials.toArray()).map((r) => [r.id, r.name, r.date])), [], '');

  const key = JSON.stringify([routinesSig, memorialsSig, s.notifyMemorials, s.notifyMemorialsTime, s.notifyMemorialsEve, s.notifyMemorialsNames, s.notifyEnabled, s.notifyVerse, s.notifyVerseTime, s.notifyReading, s.notifyReadingTime, s.notifyPrayer, s.notifyPrayerTime, s.notifySaint, s.notifySaintTime, s.notifyCompanions, s.notifyCompanionsTime, s.notifyCompanionsEve, companionsSig, s.notifyCelebrations, s.notifyCelebrationsTime, s.notifySeasons, s.notifySeasonsTime, s.notifySeasonContent, s.notifyNovenas, s.notifyNovenasTime, s.notifyRosary, s.notifyRosaryTime, s.calendar, s.epiphanySunday, s.ascensionSunday, s.corpusSunday, s.timeZone, s.dailyBible, s.defaultVersion]);
  useEffect(() => {
    const t = setTimeout(() => {
      chain = chain.then(() => syncNotifications(s)).catch(() => undefined);
    }, 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}
