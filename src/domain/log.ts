import type { LogEntry } from './types.js';

/** Clave única de un bloque de la agenda: semana + día + idea. */
export function blockKey(weekKey: string, day: number, ideaId: string): string {
  return `${weekKey}|${day}|${ideaId}`;
}

export function totalHoursFor(log: readonly LogEntry[], ideaId: string): number {
  return log.reduce((acc, entry) => (entry.ideaId === ideaId ? acc + entry.hours : acc), 0);
}

export function weekHoursFor(log: readonly LogEntry[], weekKey: string, ideaId: string): number {
  return log.reduce(
    (acc, entry) => (entry.ideaId === ideaId && entry.weekKey === weekKey ? acc + entry.hours : acc),
    0,
  );
}
