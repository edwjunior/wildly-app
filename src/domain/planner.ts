import { computeScore } from './scoring.js';
import type { Idea, Settings } from './types.js';

/**
 * Planificador semanal. Trabaja en "slots" de media hora para evitar decimales.
 *
 * 1. Calcula la capacidad de cada día y reserva el bloque de revisión.
 * 2. Ordena los proyectos activos por peso y se queda con los `maxActive` primeros (el resto, en cola).
 * 3. Reparte los slots disponibles en proporción a peso^enfoque (método del resto mayor).
 * 4. Coloca los slots en los días, empezando siempre por el proyecto al que más le falta.
 */

export interface PlanBlock {
  day: number;
  ideaId: string;
  slots: number;
}

export interface Allocation {
  idea: Idea;
  weight: number;
  slots: number;
}

export interface WeeklyPlan {
  blocks: PlanBlock[];
  review: { day: number; slots: number };
  allocation: Allocation[];
  queue: Idea[];
  /** Slots que se reparten entre proyectos (capacidad menos revisión). */
  availableSlots: number;
  /** Capacidad total de la semana en slots. */
  capacitySlots: number;
}

export function toSlots(hours: number): number {
  return Math.max(0, Math.round(hours * 2));
}

export function weeklyCapacitySlots(settings: Settings): number {
  return settings.hoursPerDay.reduce((acc, h) => acc + toSlots(h), 0);
}

/** Peso de una idea (0-100) para repartir el tiempo. */
export function ideaWeight(idea: Idea, settings: Settings): number {
  const score = computeScore(idea.ratings, settings.weights);
  const manual = idea.priority > 0 ? idea.priority * 20 : null;
  switch (settings.weightBasis) {
    case 'score':
      return score ?? manual ?? 50;
    case 'manual':
      return manual ?? score ?? 50;
    case 'mix':
      if (manual !== null && score !== null) return (manual + score) / 2;
      return score ?? manual ?? 50;
  }
}

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

/**
 * Reparte `total` slots en proporción a weight^focus.
 * Si hay slots suficientes, garantiza al menos uno a cada proyecto.
 */
export function distributeSlots(weights: readonly number[], total: number, focus: number): number[] {
  if (weights.length === 0 || total <= 0) return weights.map(() => 0);

  const powered = weights.map((w) => Math.pow(Math.max(w, 1), focus));
  const poweredSum = sum(powered);
  const exact = powered.map((w) => (total * w) / poweredSum);
  const alloc = exact.map(Math.floor);

  const remainder = total - sum(alloc);
  const byFraction = exact
    .map((value, index) => ({ index, fraction: value - (alloc[index] ?? 0) }))
    .sort((a, b) => b.fraction - a.fraction);
  for (let t = 0; t < remainder; t++) {
    const { index } = byFraction[t % byFraction.length]!;
    alloc[index] = (alloc[index] ?? 0) + 1;
  }

  if (total >= weights.length) {
    for (let index = 0; index < alloc.length; index++) {
      if (alloc[index] === 0) {
        const richest = alloc.indexOf(Math.max(...alloc));
        alloc[richest] = (alloc[richest] ?? 0) - 1;
        alloc[index] = 1;
      }
    }
  }
  return alloc;
}

/** Coloca los slots de cada proyecto en los días según la capacidad libre. */
export function scheduleBlocks(
  ideaIds: readonly string[],
  slots: readonly number[],
  freePerDay: readonly number[],
) {
  const need = slots.slice();
  const blocks: PlanBlock[] = [];
  for (let day = 0; day < freePerDay.length; day++) {
    let capacity = freePerDay[day] ?? 0;
    while (capacity > 0) {
      let best = -1;
      need.forEach((n, index) => {
        if (n > 0 && (best < 0 || n > (need[best] ?? 0))) best = index;
      });
      if (best < 0) break;
      const take = Math.min(capacity, need[best] ?? 0);
      blocks.push({ day, ideaId: ideaIds[best]!, slots: take });
      need[best] = (need[best] ?? 0) - take;
      capacity -= take;
    }
  }
  return blocks;
}

export function buildWeeklyPlan(ideas: readonly Idea[], settings: Settings): WeeklyPlan {
  const capacity = settings.hoursPerDay.map(toSlots);
  const reviewDay = settings.review.day;
  const reviewSlots = Math.min(toSlots(settings.review.hours), capacity[reviewDay] ?? 0);

  const free = capacity.slice();
  free[reviewDay] = (free[reviewDay] ?? 0) - reviewSlots;
  const availableSlots = sum(free);

  const ranked = ideas
    .filter((idea) => idea.status === 'project')
    .map((idea) => ({ idea, weight: ideaWeight(idea, settings) }))
    .sort((a, b) => b.weight - a.weight || a.idea.createdAt - b.idea.createdAt);

  const selected = ranked.slice(0, settings.maxActive);
  const queued = ranked.slice(settings.maxActive);

  const slots = distributeSlots(
    selected.map((s) => s.weight),
    availableSlots,
    settings.focus,
  );
  const blocks = scheduleBlocks(
    selected.map((s) => s.idea.id),
    slots,
    free,
  );

  return {
    blocks,
    review: { day: reviewDay, slots: reviewSlots },
    allocation: selected.map((s, index) => ({ idea: s.idea, weight: s.weight, slots: slots[index] ?? 0 })),
    queue: queued.map((q) => q.idea),
    availableSlots,
    capacitySlots: sum(capacity),
  };
}
