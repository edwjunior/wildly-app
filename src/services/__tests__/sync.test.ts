import { describe, expect, it } from 'vitest';
import { createEmptyData } from '../../domain/samples';
import { createIdea } from '../../domain/ideas';
import type { AppData } from '../../domain/types';
import { diffInto, emptyPending } from '../sync';

const base = (): AppData => {
  const data = createEmptyData();
  return { ...data, ideas: [createIdea('A', []), createIdea('B', [])] };
};

describe('diffInto', () => {
  it('detecta ideas nuevas, modificadas y borradas', () => {
    const prev = base();
    const [a, b] = prev.ideas;
    const created = createIdea('C', []);
    const next: AppData = { ...prev, ideas: [{ ...a!, title: 'A2' }, created] };
    const p = diffInto(emptyPending(), prev, next);
    expect(p.ideas.sort()).toEqual([a!.id, created.id].sort());
    expect(p.deletedIdeas).toEqual([b!.id]);
    expect(p.settings).toBe(false);
  });

  it('una idea borrada y vuelta a crear deja de estar pendiente de borrado', () => {
    const prev = base();
    const [a] = prev.ideas;
    const withoutA: AppData = { ...prev, ideas: prev.ideas.slice(1) };
    let p = diffInto(emptyPending(), prev, withoutA);
    p = diffInto(p, withoutA, prev);
    expect(p.deletedIdeas).toEqual([]);
    expect(p.ideas).toEqual([a!.id]);
  });

  it('detecta cambios de ajustes y de horas registradas', () => {
    const prev = base();
    const next: AppData = {
      ...prev,
      settings: { ...prev.settings, maxActive: 5 },
      log: [{ key: 'k', weekKey: '2026-11-23', day: 0, ideaId: 'x', hours: 1 }],
    };
    const p = diffInto(emptyPending(), prev, next);
    expect(p.settings).toBe(true);
    expect(p.log).toEqual(['k']);
  });
});
