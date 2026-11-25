import { describe, expect, it } from 'vitest';
import { buildWeeklyPlan, distributeSlots, weeklyCapacitySlots } from '../planner';
import { createSampleIdeas } from '../samples';
import { createDefaultSettings } from '../settings';
import type { Settings } from '../types';

describe('distributeSlots', () => {
  it('reparte exactamente el total', () => {
    const alloc = distributeSlots([80, 60, 40], 23, 2);
    expect(alloc.reduce((a, b) => a + b, 0)).toBe(23);
    expect(alloc[0]).toBeGreaterThan(alloc[2]!);
  });

  it('garantiza al menos un slot a cada proyecto si hay suficientes', () => {
    const alloc = distributeSlots([100, 1, 1], 4, 3);
    expect(alloc.every((n) => n >= 1)).toBe(true);
  });

  it('sin capacidad no reparte nada', () => {
    expect(distributeSlots([50, 50], 0, 2)).toEqual([0, 0]);
  });
});

describe('buildWeeklyPlan', () => {
  const settings = createDefaultSettings();
  const ideas = createSampleIdeas();

  it('reserva la revisión y reparte el resto entre los proyectos', () => {
    const plan = buildWeeklyPlan(ideas, settings);
    expect(plan.capacitySlots).toBe(weeklyCapacitySlots(settings));
    expect(plan.availableSlots).toBe(plan.capacitySlots - plan.review.slots);
    expect(plan.allocation).toHaveLength(3);
    expect(plan.allocation.reduce((a, x) => a + x.slots, 0)).toBe(plan.availableSlots);
  });

  it('los bloques de cada día no superan su capacidad', () => {
    const plan = buildWeeklyPlan(ideas, settings);
    settings.hoursPerDay.forEach((hours, day) => {
      const used =
        plan.blocks.filter((b) => b.day === day).reduce((a, b) => a + b.slots, 0) +
        (plan.review.day === day ? plan.review.slots : 0);
      expect(used).toBeLessThanOrEqual(Math.round(hours * 2));
    });
  });

  it('manda a la cola los proyectos que superan el máximo', () => {
    const limited: Settings = { ...settings, maxActive: 1 };
    const plan = buildWeeklyPlan(ideas, limited);
    expect(plan.allocation).toHaveLength(1);
    expect(plan.queue).toHaveLength(2);
  });
});
