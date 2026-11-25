/**
 * Conversión entre el modelo de la app y las filas de Supabase (snake_case).
 * La usan tanto el navegador (sincronización) como las funciones de servidor.
 */
import { parseIdea, parseLogEntry } from '../domain/schema.js';
import type { Idea, LogEntry } from '../domain/types.js';

export interface IdeaRow {
  user_id: string;
  id: string;
  title: string;
  description: string;
  status: string;
  ratings: unknown;
  priority: number;
  first_step: string;
  notes: string;
  still_alive: boolean | null;
  color_index: number;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface LogRow {
  user_id: string;
  key: string;
  week_key: string;
  day: number;
  idea_id: string;
  hours: number;
}

export const IDEA_COLUMNS =
  'id,title,description,status,ratings,priority,first_step,notes,still_alive,color_index,is_sample,created_at,updated_at';
export const LOG_COLUMNS = 'key,week_key,day,idea_id,hours';

export function ideaToRow(idea: Idea, userId: string): IdeaRow {
  return {
    user_id: userId,
    id: idea.id,
    title: idea.title,
    description: idea.description,
    status: idea.status,
    ratings: idea.ratings,
    priority: idea.priority,
    first_step: idea.firstStep,
    notes: idea.notes,
    still_alive: idea.stillAlive,
    color_index: idea.colorIndex,
    is_sample: idea.isSample === true,
    created_at: new Date(idea.createdAt).toISOString(),
    updated_at: new Date(idea.updatedAt).toISOString(),
    deleted_at: null,
  };
}

export function rowToIdea(row: Partial<IdeaRow>): Idea | null {
  return parseIdea({
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    ratings: row.ratings,
    priority: row.priority,
    firstStep: row.first_step,
    notes: row.notes,
    stillAlive: row.still_alive,
    colorIndex: row.color_index,
    isSample: row.is_sample || undefined,
    createdAt: row.created_at ? Date.parse(row.created_at) : undefined,
    updatedAt: row.updated_at ? Date.parse(row.updated_at) : undefined,
  });
}

export function logToRow(entry: LogEntry, userId: string): LogRow {
  return {
    user_id: userId,
    key: entry.key,
    week_key: entry.weekKey,
    day: entry.day,
    idea_id: entry.ideaId,
    hours: entry.hours,
  };
}

export function rowToLog(row: Partial<LogRow>): LogEntry | null {
  return parseLogEntry({
    key: row.key,
    weekKey: row.week_key,
    day: row.day,
    ideaId: row.idea_id,
    hours: typeof row.hours === 'string' ? Number(row.hours) : row.hours,
  });
}
