import { describe, expect, it } from 'vitest';
import { buildStats, diaryPreview, distinctChapters, distinctDays, downloadsLines, headline, latestDiaryEntry, plural, routineDetail, summarizeDownloads, usedSpace, weekProgress } from './summary';

const zero = { streak: 0, prayerDays: 0, chaptersRead: 0, favorites: 0, bookmarks: 0, highlights: 0, diaryEntries: 0, rosaries: 0, novenasDone: 0, books: 0 };

describe('Mi espacio: resúmenes', () => {
  it('sin datos no inventa estadísticas y invita a empezar', () => {
    expect(buildStats(zero)).toEqual([]);
    expect(headline([])).toMatch(/Aquí irá lo tuyo/);
  });
  it('solo muestra lo que existe, con singular y plural', () => {
    const s = buildStats({ ...zero, streak: 1, favorites: 3 });
    expect(s.map((x) => `${x.value} ${x.label}`)).toEqual(['1 día seguido', '3 oraciones favoritas']);
    expect(headline(s)).toBe('1 día seguido · 3 oraciones favoritas');
  });
  it('cuenta días y capítulos distintos', () => {
    expect(distinctDays(['2026-01-01', '2026-01-01', '2026-01-02'])).toBe(2);
    expect(distinctChapters([{ book: 'Gen', chapter: 1 }, { book: 'Gen', chapter: 1 }, { book: 'Gen', chapter: 2 }])).toBe(2);
  });
  it('la vista previa del diario no incluye el texto', () => {
    const p = diaryPreview({ title: ' Mi retiro ', kind: 'retreat', date: '2026-03-05' });
    expect(p.title).toBe('Mi retiro');
    expect(p.detail).toMatch(/^Retiro · 5 de marzo de 2026$/);
    expect(diaryPreview({ kind: 'gratitude', date: '2026-03-05' }).title).toBe('Gratitud');
  });
  it('elige la entrada más reciente', () => {
    const l = [{ date: '2026-01-02', createdAt: 'a', id: 1 }, { date: '2026-02-01', createdAt: 'b', id: 2 }, { date: '2026-02-01', createdAt: 'c', id: 3 }];
    expect(latestDiaryEntry(l)?.id).toBe(3);
    expect(latestDiaryEntry([])).toBeUndefined();
  });
  it('resume descargas y espacio', () => {
    const d = summarizeDownloads([{ kind: 'bible', bytes: 1048576 }, { kind: 'prayers', bytes: 1048576 }, { kind: 'document', bytes: 0 }, { kind: 'audio', bytes: 0 }], 2, 3, 1048576, 0);
    expect(d).toMatchObject({ bibles: 1, prayers: 1, otherPacks: 1, voices: 2, wallpapers: 3 });
    expect(downloadsLines(d)).toEqual(['1 Biblia', '2 voces', '1 obra o paquete', '3 fondos']);
    expect(usedSpace(d)).toBe('3.0 MB');
    expect(downloadsLines(summarizeDownloads([], 0, 0, 0, 0))).toEqual([]);
  });
  it('detalle de rutina', () => {
    expect(routineDetail({ items: ['a'], reminder: null })).toBe('1 elemento');
    expect(routineDetail({ items: ['a', 'b'], reminder: { enabled: true, time: '07:30', days: [] } })).toBe('2 elementos · aviso 07:30');
    expect(plural(2, 'x', 'xs')).toBe('2 xs');
  });
});

describe('weekProgress', () => {
  it('marca los días rezados de los últimos 7 y hoy al final', () => {
    const w = weekProgress(['2026-12-06', '2026-12-04', '2026-11-01'], '2026-12-06');
    expect(w.days).toHaveLength(7);
    expect(w.days[0]!.iso).toBe('2026-11-30');
    expect(w.days[6]).toMatchObject({ iso: '2026-12-06', label: 'D', done: true, today: true });
    expect(w.count).toBe(2);
  });
  it('sin registros no cuenta nada', () => expect(weekProgress([], '2026-12-06').count).toBe(0));
});
