import { describe, expect, it } from 'vitest';
import { MOMENTS, momentById, momentPhase, momentWhen, momentsStartingBetween, occurrence, relevantMoments } from './moments';
import { buildLiturgicalPlan } from '../notifications/liturgical';

const MX = 'America/Mexico_City';
const at = (s: string) => new Date(s);

describe('momentos de gracia', () => {
  it('la Hora de Gracia es el 8 de diciembre de 12:00 a 13:00 en la hora local', () => {
    const o = occurrence(momentById('hora-de-gracia')!, 2026, MX);
    expect(o.startAt.toISOString()).toBe('2026-12-08T18:00:00.000Z');
    expect(o.endAt.toISOString()).toBe('2026-12-08T19:00:00.000Z');
    const madrid = occurrence(momentById('hora-de-gracia')!, 2026, 'Europe/Madrid');
    expect(madrid.startAt.toISOString()).toBe('2026-12-08T11:00:00.000Z');
  });

  it('se anuncia la víspera, sale «Ahora» durante la hora y desaparece al terminar', () => {
    const show = (iso: string) => relevantMoments(at(iso), { tz: MX }).map((o) => o.def.id);
    expect(show('2026-12-06T12:00:00Z')).not.toContain('hora-de-gracia');
    expect(show('2026-12-07T18:00:00Z')).toContain('hora-de-gracia');
    expect(show('2026-12-08T18:30:00Z')).toContain('hora-de-gracia');
    // Terminada, sigue 10 minutos («Terminó a las 13:00») y desaparece.
    expect(show('2026-12-08T19:09:00Z')).toContain('hora-de-gracia');
    expect(show('2026-12-08T19:10:01Z')).not.toContain('hora-de-gracia');
    const o = relevantMoments(at('2026-12-08T18:30:00Z'), { tz: MX }).find((x) => x.def.id === 'hora-de-gracia')!;
    expect(momentPhase(o, at('2026-12-08T18:30:00Z'))).toBe('live');
    expect(momentWhen(o, at('2026-12-08T18:30:00Z'), MX)).toBe('Ahora · hasta las 13:00');
    expect(momentWhen(o, at('2026-12-07T18:00:00Z'), MX)).toBe('Mañana de 12:00 a 13:00');
    expect(momentWhen(o, at('2026-12-08T15:00:00Z'), MX)).toBe('Hoy de 12:00 a 13:00');
    expect(momentWhen(o, at('2026-12-08T19:05:00Z'), MX)).toBe('Terminó a las 13:00');
  });

  it('la Porciúncula va del mediodía del 1 de agosto a la medianoche del 2', () => {
    const o = occurrence(momentById('porciuncula')!, 2027, MX);
    expect(momentWhen(o, at('2027-07-31T20:00:00Z'), MX)).toBe('Mañana desde las 12:00, hasta el 2 de agosto');
    expect(momentWhen(o, at('2027-08-02T20:00:00Z'), MX)).toBe('Ahora · hasta el 2 de agosto');
    expect(o.endAt.toISOString()).toBe('2027-08-03T06:00:00.000Z');
  });

  it('la octava de difuntos dura del 1 al 8 de noviembre, todo el día', () => {
    const o = occurrence(momentById('difuntos-octava')!, 2026, MX);
    expect(o.allDay).toBe(true);
    expect(momentWhen(o, at('2026-11-05T18:00:00Z'), MX)).toBe('Ahora · hasta el 8 de noviembre');
  });

  it('Urbi et Orbi a las 12:00 de Roma, mostrado en la hora del usuario; Pascua y Divina Misericordia son móviles', () => {
    const o = occurrence(momentById('urbi-et-orbi-navidad')!, 2026, MX);
    expect(o.startAt.toISOString()).toBe('2026-12-25T11:00:00.000Z');
    expect(momentWhen(o, at('2026-12-24T18:00:00Z'), MX)).toBe('Mañana de 05:00 a 05:45');
    expect(occurrence(momentById('urbi-et-orbi-pascua')!, 2027, MX).date).toBe('2027-03-28');
    expect(occurrence(momentById('hora-misericordia-domingo')!, 2027, MX).date).toBe('2027-04-04');
  });

  it('las Mañanitas solo con el calendario de México', () => {
    const now = at('2026-12-11T20:00:00Z');
    expect(relevantMoments(now, { tz: MX, calendar: 'mx' }).map((o) => o.def.id)).toContain('mananitas-guadalupe');
    expect(relevantMoments(now, { tz: MX, calendar: 'general' }).map((o) => o.def.id)).not.toContain('mananitas-guadalupe');
  });

  it('la Hora de Gracia tiene rezo guiado: salmo 51 tres veces, peticiones y Rosario', () => {
    const g = momentById('hora-de-gracia')!.guide!;
    expect(g.filter((x) => x.kind === 'psalm')).toHaveLength(3);
    expect(g.some((x) => x.kind === 'intentions')).toBe(true);
    expect(g.some((x) => x.kind === 'rosary')).toBe(true);
    expect(g.findIndex((x) => x.kind === 'intentions')).toBeLessThan(g.findIndex((x) => x.kind === 'offer'));
  });

  it('cada momento tiene pasos, arte y textos', () => {
    const ids = new Set<string>();
    for (const m of MOMENTS) {
      expect(ids.has(m.id)).toBe(false);
      ids.add(m.id);
      expect(m.steps.length).toBeGreaterThan(0);
      expect(m.about.length).toBeGreaterThan(40);
      expect(m.summary.length).toBeLessThan(110);
    }
    expect(momentsStartingBetween(at('2026-01-01T00:00:00Z'), at('2027-01-01T00:00:00Z'), { tz: MX, calendar: 'mx' })).toHaveLength(MOMENTS.length);
  });

  it('avisa 15 minutos antes de la Hora de Gracia, aunque ya haya dos avisos ese día', async () => {
    const plan = await buildLiturgicalPlan({
      now: at('2027-12-01T12:00:00Z'),
      settings: { timeZone: MX, notifySeasons: true, notifyCelebrations: true, notifySaint: false } as never,
      days: 14,
    });
    const m = plan.filter((p) => p.kind === 'moment');
    expect(m.map((p) => [p.title, p.at.toISOString(), p.path])).toContainEqual(['Hora de Gracia ✨', '2027-12-08T17:45:00.000Z', '/momento/?id=hora-de-gracia']);
    expect(new Set(plan.map((p) => p.id)).size).toBe(plan.length);
  });

  it('sin avisos de tiempos ni de celebraciones, no avisa de momentos', async () => {
    const plan = await buildLiturgicalPlan({ now: at('2027-12-01T12:00:00Z'), settings: { timeZone: MX, notifyRosary: true } as never, days: 14 });
    expect(plan.some((p) => p.kind === 'moment')).toBe(false);
  });
});
