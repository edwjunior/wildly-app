import { createId } from '../lib/id.js';
import { PROJECT_COLORS, STATUS_SORT_ORDER } from './constants.js';
import { ageInDays, computeScore } from './scoring.js';
import type { Idea, Ratings, Settings, Weights } from './types.js';

export function createEmptyRatings(): Ratings {
  return { impact: 0, excitement: 0, feasibility: 0, effort: 0, timing: 0, return: 0 };
}

/** Nueva idea en la bandeja, con el color menos usado hasta ahora. */
export function createIdea(
  title: string,
  existing: readonly Pick<Idea, 'colorIndex'>[],
  { description = '', now = Date.now() }: { description?: string; now?: number } = {},
): Idea {
  const usage = new Map<number, number>();
  for (const idea of existing) usage.set(idea.colorIndex, (usage.get(idea.colorIndex) ?? 0) + 1);
  let colorIndex = 0;
  let min = Infinity;
  PROJECT_COLORS.forEach((_, index) => {
    const used = usage.get(index) ?? 0;
    if (used < min) {
      min = used;
      colorIndex = index;
    }
  });

  return {
    id: createId(),
    title: title.trim(),
    description: description.trim(),
    status: 'inbox',
    ratings: createEmptyRatings(),
    priority: 0,
    firstStep: '',
    notes: '',
    stillAlive: null,
    colorIndex,
    createdAt: now,
    updatedAt: now,
  };
}

export function ideaColor(idea: Pick<Idea, 'colorIndex'>): string {
  return PROJECT_COLORS[idea.colorIndex % PROJECT_COLORS.length] ?? PROJECT_COLORS[0];
}

/** Orden de la lista: por estado, luego por puntuación (las no puntuadas al final) y luego las más recientes. */
export function sortIdeasForList(ideas: readonly Idea[], weights: Weights): Idea[] {
  return [...ideas].sort((a, b) => {
    const byStatus = STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status];
    if (byStatus) return byStatus;
    const sa = computeScore(a.ratings, weights);
    const sb = computeScore(b.ratings, weights);
    if (sa === null && sb !== null) return 1;
    if (sb === null && sa !== null) return -1;
    return (sb ?? 0) - (sa ?? 0) || b.createdAt - a.createdAt;
  });
}

export type CoolingStatus =
  { kind: 'alive' } | { kind: 'due'; age: number } | { kind: 'resting'; age: number } | null;

/** Estado de la "prueba de enfriamiento" para ideas en bandeja o en espera. */
export function getCoolingStatus(idea: Idea, settings: Settings, now = Date.now()): CoolingStatus {
  if (idea.status !== 'inbox' && idea.status !== 'waiting') return null;
  if (idea.stillAlive === true) return { kind: 'alive' };
  if (idea.stillAlive === false) return null;
  const age = ageInDays(idea, now);
  return age >= settings.coolingDays ? { kind: 'due', age } : { kind: 'resting', age };
}

/** Si ya toca preguntar si la idea sigue viva (o ya se ha respondido). */
export function isCoolingQuestionOpen(idea: Idea, settings: Settings, now = Date.now()): boolean {
  return idea.stillAlive !== null || ageInDays(idea, now) >= settings.coolingDays;
}
