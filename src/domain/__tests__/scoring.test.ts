import { describe, expect, it } from 'vitest';
import { createEmptyRatings, createIdea } from '../ideas';
import { computeScore, getVerdict } from '../scoring';
import { createDefaultSettings } from '../settings';
import type { Idea, Ratings } from '../types';

const settings = createDefaultSettings();
const all = (v: number): Ratings => ({
  impact: v,
  excitement: v,
  feasibility: v,
  effort: v,
  timing: v,
  return: v,
});
const idea = (patch: Partial<Idea> = {}): Idea => ({ ...createIdea('Prueba', []), ...patch });

describe('computeScore', () => {
  it('devuelve 100 con todo a 5 y 0 con todo a 1', () => {
    expect(computeScore(all(5), settings.weights)).toBe(100);
    expect(computeScore(all(1), settings.weights)).toBe(0);
  });

  it('devuelve null si falta algún criterio', () => {
    expect(computeScore({ ...all(4), timing: 0 }, settings.weights)).toBeNull();
    expect(computeScore(createEmptyRatings(), settings.weights)).toBeNull();
  });

  it('devuelve null si todos los pesos son 0', () => {
    const zero = { impact: 0, excitement: 0, feasibility: 0, effort: 0, timing: 0, return: 0 };
    expect(computeScore(all(3), zero)).toBeNull();
  });

  it('pondera según los pesos', () => {
    const onlyImpact = { impact: 1, excitement: 0, feasibility: 0, effort: 0, timing: 0, return: 0 };
    expect(computeScore({ ...all(1), impact: 5 }, onlyImpact)).toBe(100);
  });
});

describe('getVerdict', () => {
  it('sin puntuar', () => {
    expect(getVerdict(idea(), settings).title).toBe('Sin analizar');
  });

  it('candidata a proyecto pide primer paso', () => {
    const v = getVerdict(idea({ ratings: all(5) }), settings);
    expect(v.tone).toBe('good');
    expect(v.detail).toContain('primer paso');
  });

  it('potente pero no viable', () => {
    const v = getVerdict(idea({ ratings: { ...all(5), feasibility: 2 } }), settings);
    expect(v.title).toBe('Potente, pero aún no viable');
  });

  it('pasajera si no sigue viva tras el enfriamiento', () => {
    expect(getVerdict(idea({ ratings: all(5), stillAlive: false }), settings).title).toBe('Idea pasajera');
  });

  it('proyecto con buena puntuación', () => {
    expect(getVerdict(idea({ ratings: all(5), status: 'project' }), settings).title).toBe('Buen proyecto');
  });

  it('estados finales', () => {
    expect(getVerdict(idea({ status: 'discarded' }), settings).title).toBe('Descartada');
    expect(getVerdict(idea({ status: 'done' }), settings).title).toBe('Terminada');
  });
});
