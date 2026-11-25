import type { Settings } from './types.js';

export function createDefaultSettings(): Settings {
  return {
    hoursPerDay: [1.5, 1.5, 1.5, 1.5, 1, 3, 2],
    review: { hours: 0.5, day: 6 },
    maxActive: 3,
    focus: 2,
    weightBasis: 'mix',
    weights: { impact: 3, excitement: 2, feasibility: 3, effort: 2, timing: 1, return: 2 },
    projectThreshold: 65,
    discardThreshold: 40,
    coolingDays: 7,
    blockStartTime: '19:00',
  };
}
