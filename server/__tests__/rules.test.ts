import { describe, expect, it } from 'vitest';
import { createIdea } from '../../src/domain/ideas';
import { createDefaultSettings } from '../../src/domain/settings';
import type { Idea, Ratings } from '../../src/domain/types';
import { DAY_MS } from '../../src/lib/dates';
import { buildAgentItems } from '../agent/rules';
import type { UserData } from '../repo';

const all = (v: number): Ratings => ({
  impact: v,
  excitement: v,
  feasibility: v,
  effort: v,
  timing: v,
  return: v,
});
// Miércoles 25/11/2026 a las 8:00
const NOW = new Date(2026, 10, 25, 8, 0);
const MONDAY = new Date(2026, 10, 23, 8, 0);

function idea(patch: Partial<Idea>, ageDays = 0, now = NOW): Idea {
  const created = now.getTime() - ageDays * DAY_MS;
  return { ...createIdea(patch.title ?? 'Idea', [], { now: created }), ...patch };
}

function data(ideas: Idea[]): UserData {
  return { settings: createDefaultSettings(), ideas, log: [] };
}

describe('buildAgentItems', () => {
  it('manda la agenda del día con el primer paso', () => {
    const items = buildAgentItems(
      data([idea({ title: 'App', status: 'project', ratings: all(4), firstStep: 'Boceto' }, 3)]),
      NOW,
    );
    const today = items.find((i) => i.kind === 'today');
    expect(today?.key).toBe('today:2026-11-25');
    expect(today?.body).toContain('App');
    expect(today?.body).toContain('Boceto');
  });

  it('avisa de proyectos sin primer paso y de proyectos parados', () => {
    const items = buildAgentItems(
      data([idea({ title: 'Parada', status: 'project', ratings: all(4) }, 30)]),
      NOW,
    );
    expect(items.map((i) => i.kind)).toEqual(expect.arrayContaining(['first-step', 'stale']));
  });

  it('pregunta si sigue viva tras el enfriamiento, con botones', () => {
    const items = buildAgentItems(data([idea({ title: 'Vieja' }, 10)]), NOW);
    const cooling = items.find((i) => i.kind === 'cooling');
    expect(cooling?.buttons?.map((b) => b.data)).toEqual([
      `alive:${cooling?.ideaId}:1`,
      `alive:${cooling?.ideaId}:0`,
    ]);
  });

  it('pide detallar ideas recientes con poca descripción', () => {
    const items = buildAgentItems(data([idea({ title: 'Reciente' }, 2)]), NOW);
    const detail = items.find((i) => i.kind === 'detail');
    expect(detail?.enrich?.type).toBe('detail');
  });

  it('ignora las ideas de ejemplo en los avisos de seguimiento', () => {
    const items = buildAgentItems(data([idea({ title: 'Ejemplo', isSample: true }, 10)]), NOW);
    expect(items.filter((i) => i.kind !== 'today')).toEqual([]);
  });

  it('hace balance semanal los lunes', () => {
    const items = buildAgentItems(
      data([idea({ title: 'App', status: 'project', ratings: all(4), firstStep: 'x' }, 3, MONDAY)]),
      MONDAY,
    );
    expect(items.find((i) => i.kind === 'weekly')?.key).toBe('weekly:2026-11-23');
  });
});
