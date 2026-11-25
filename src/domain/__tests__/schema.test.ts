import { describe, expect, it } from 'vitest';
import { isImportable, parseAppData } from '../schema';
import { createDefaultSettings } from '../settings';

describe('parseAppData', () => {
  it('rellena con valores por defecto una entrada vacía', () => {
    const data = parseAppData({});
    expect(data.version).toBe(2);
    expect(data.settings).toEqual(createDefaultSettings());
    expect(data.ideas).toEqual([]);
  });

  it('corrige campos inválidos sin perder la idea', () => {
    const data = parseAppData({
      ideas: [{ id: 'a', title: 'Hola', status: 'hackeado', ratings: { impact: 99 }, priority: -3 }],
      settings: { maxActive: 1000, focus: 7 },
    });
    expect(data.ideas[0]).toMatchObject({ id: 'a', title: 'Hola', status: 'inbox', priority: 0 });
    expect(data.ideas[0]!.ratings.impact).toBe(0);
    expect(data.settings.maxActive).toBe(createDefaultSettings().maxActive);
    expect(data.settings.focus).toBe(2);
  });

  it('elimina ids duplicados', () => {
    const data = parseAppData({
      ideas: [
        { id: 'x', title: '1' },
        { id: 'x', title: '2' },
      ],
    });
    expect(new Set(data.ideas.map((i) => i.id)).size).toBe(2);
  });

  it('migra las copias del prototipo HTML (v1)', () => {
    const legacy = {
      v: 1,
      updated: 123,
      ajustes: { maxActivos: 2, base: 'puntuacion', pesos: { impacto: 5 }, revision: { horas: 1, dia: 0 } },
      ideas: [
        {
          id: 'abc',
          titulo: 'Idea vieja',
          desc: 'Desc',
          estado: 'proyecto',
          c: { impacto: 4, ilusion: 3, viabilidad: 5, esfuerzo: 4, momento: 3, retorno: 4 },
          prio: 3,
          paso: 'Paso',
          sigue: true,
          color: 2,
          creada: 1000,
          ejemplo: true,
        },
      ],
      registro: [{ k: '2026-01-05|0|abc', sem: '2026-01-05', dia: 0, id: 'abc', h: 1.5 }],
    };
    const data = parseAppData(legacy);
    expect(data.settings).toMatchObject({ maxActive: 2, weightBasis: 'score', review: { hours: 1, day: 0 } });
    expect(data.settings.weights.impact).toBe(5);
    expect(data.ideas[0]).toMatchObject({
      id: 'abc',
      title: 'Idea vieja',
      status: 'project',
      priority: 3,
      firstStep: 'Paso',
      stillAlive: true,
      colorIndex: 2,
      createdAt: 1000,
      isSample: true,
    });
    expect(data.ideas[0]!.ratings).toEqual({
      impact: 4,
      excitement: 3,
      feasibility: 5,
      effort: 4,
      timing: 3,
      return: 4,
    });
    expect(data.log[0]).toMatchObject({ weekKey: '2026-01-05', ideaId: 'abc', hours: 1.5 });
  });
});

describe('isImportable', () => {
  it('acepta sólo objetos con lista de ideas', () => {
    expect(isImportable({ ideas: [] })).toBe(true);
    expect(isImportable(null)).toBe(false);
    expect(isImportable('texto')).toBe(false);
    expect(isImportable({ foo: 1 })).toBe(false);
  });
});
