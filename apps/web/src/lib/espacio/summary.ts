/** Resúmenes puros de «Mi espacio»: solo cuentan lo que existe; nunca inventan datos. */
import type { DiaryEntryRow, HistoryRow, InstalledPack, RoutineRow } from '../db';
import { DIARY_KIND_LABEL } from '../diary/model';
import { formatBytes } from '../chapters';

export const plural = (n: number, uno: string, varios: string): string => `${n.toLocaleString('es')} ${n === 1 ? uno : varios}`;

export interface EspacioCounts {
  streak: number;
  prayerDays: number;
  chaptersRead: number;
  favorites: number;
  bookmarks: number;
  highlights: number;
  diaryEntries: number;
  rosaries: number;
  novenasDone: number;
  books: number;
}

export interface Stat {
  id: string;
  value: string;
  label: string;
  href: string;
}

/** Días distintos con algo rezado (a partir de las fechas del registro de rutinas). */
export const distinctDays = (dates: readonly string[]): number => new Set(dates).size;

/** Capítulos distintos leídos (sin repetir libro+capítulo, aunque sea en otra versión). */
export function distinctChapters(rows: readonly Pick<HistoryRow, 'book' | 'chapter'>[]): number {
  return new Set(rows.map((r) => `${r.book}:${r.chapter}`)).size;
}

/** Estadísticas visibles: solo las mayores que cero, en orden de importancia. */
export function buildStats(c: EspacioCounts): Stat[] {
  const all: Stat[] = [
    { id: 'streak', value: String(c.streak), label: c.streak === 1 ? 'día seguido' : 'días seguidos', href: '/rutinas/' },
    { id: 'prayerDays', value: String(c.prayerDays), label: c.prayerDays === 1 ? 'día rezado' : 'días rezados', href: '/rutinas/' },
    { id: 'chapters', value: String(c.chaptersRead), label: c.chaptersRead === 1 ? 'capítulo leído' : 'capítulos leídos', href: '/marcadores/' },
    { id: 'favorites', value: String(c.favorites), label: c.favorites === 1 ? 'oración favorita' : 'oraciones favoritas', href: '/oraciones/' },
    { id: 'rosaries', value: String(c.rosaries), label: c.rosaries === 1 ? 'Rosario rezado' : 'Rosarios rezados', href: '/rosario/historial/' },
    { id: 'novenas', value: String(c.novenasDone), label: c.novenasDone === 1 ? 'novena completada' : 'novenas completadas', href: '/novenas/' },
    { id: 'bookmarks', value: String(c.bookmarks), label: c.bookmarks === 1 ? 'marcador' : 'marcadores', href: '/marcadores/' },
    { id: 'diary', value: String(c.diaryEntries), label: c.diaryEntries === 1 ? 'entrada en el diario' : 'entradas en el diario', href: '/diario/' },
    { id: 'books', value: String(c.books), label: c.books === 1 ? 'libro propio' : 'libros propios', href: '/biblioteca/' },
  ];
  return all.filter((s) => Number(s.value) > 0);
}

/** Frase corta bajo el título; invita a empezar si no hay nada. */
export function headline(stats: Stat[], synced = false): string {
  if (!stats.length) return `Aquí irá lo tuyo: lo que reces, leas, guardes y descargues, ${synced ? 'guardado en tu cuenta' : 'solo en este dispositivo'}.`;
  return stats.slice(0, 2).map((s) => `${s.value} ${s.label}`).join(' · ');
}

/** Vista previa del diario sin revelar el texto: título (o tipo de entrada) y fecha. */
export function diaryPreview(e: Pick<DiaryEntryRow, 'title' | 'kind' | 'date'>): { title: string; detail: string } {
  const [y, m, d] = e.date.split('-').map(Number);
  const date = new Date(y!, (m ?? 1) - 1, d ?? 1).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });
  const kind = DIARY_KIND_LABEL[e.kind];
  return e.title?.trim() ? { title: e.title.trim(), detail: `${kind} · ${date}` } : { title: kind, detail: date };
}

/** Entrada más reciente por fecha (y por creación como desempate). */
export function latestDiaryEntry<T extends Pick<DiaryEntryRow, 'date' | 'createdAt'>>(list: readonly T[]): T | undefined {
  return [...list].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))[0];
}

export interface DownloadsSummary {
  bibles: number;
  prayers: number;
  voices: number;
  otherPacks: number;
  wallpapers: number;
  bytes: number;
}

export function summarizeDownloads(packs: readonly Pick<InstalledPack, 'kind' | 'bytes'>[], voices: number, wallpapers: number, wallpaperBytes: number, bookBytes: number): DownloadsSummary {
  const count = (k: InstalledPack['kind']) => packs.filter((p) => p.kind === k).length;
  const bibles = count('bible');
  const prayers = count('prayers');
  return {
    bibles,
    prayers,
    voices,
    otherPacks: packs.length - bibles - prayers - count('audio'),
    wallpapers,
    bytes: packs.reduce((n, p) => n + p.bytes, 0) + wallpaperBytes + bookBytes,
  };
}

/** Líneas legibles de «Descargas», omitiendo lo que no hay. */
export function downloadsLines(d: DownloadsSummary): string[] {
  const out: string[] = [];
  if (d.bibles) out.push(plural(d.bibles, 'Biblia', 'Biblias'));
  if (d.voices) out.push(plural(d.voices, 'voz', 'voces'));
  if (d.otherPacks) out.push(plural(d.otherPacks, 'obra o paquete', 'obras y paquetes'));
  if (d.wallpapers) out.push(plural(d.wallpapers, 'fondo', 'fondos'));
  return out;
}

export const usedSpace = (d: DownloadsSummary): string => formatBytes(d.bytes);

/** Detalle de una rutina: elementos y aviso si lo tiene. */
export function routineDetail(r: Pick<RoutineRow, 'items' | 'reminder'>): string {
  const parts = [plural(r.items.length, 'elemento', 'elementos')];
  if (r.reminder?.enabled) parts.push(`aviso ${r.reminder.time}`);
  return parts.join(' · ');
}

export interface WeekDay {
  iso: string;
  /** Inicial del día en español (L M X J V S D). */
  label: string;
  done: boolean;
  today: boolean;
}

const WEEK_LETTERS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

/** Los últimos 7 días (el último es hoy) y cuáles tienen algo rezado según las fechas del registro. */
export function weekProgress(dates: readonly string[], today: string): { days: WeekDay[]; count: number } {
  const set = new Set(dates);
  const [y, m, d] = today.split('-').map(Number) as [number, number, number];
  const days: WeekDay[] = [];
  for (let back = 6; back >= 0; back--) {
    const dt = new Date(Date.UTC(y, m - 1, d - back));
    const iso = dt.toISOString().slice(0, 10);
    days.push({ iso, label: WEEK_LETTERS[dt.getUTCDay()]!, done: set.has(iso), today: back === 0 });
  }
  return { days, count: days.filter((x) => x.done).length };
}
