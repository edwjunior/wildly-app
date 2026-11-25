/**
 * Modelo de datos de la aplicación.
 * Todo lo que se guarda (localStorage, copias de seguridad, un futuro backend) tiene esta forma.
 * Si cambias algo aquí, sube DATA_VERSION y añade la migración en `schema.ts`.
 */

export const DATA_VERSION = 2;

export const IDEA_STATUSES = ['inbox', 'project', 'waiting', 'discarded', 'done'] as const;
export type IdeaStatus = (typeof IDEA_STATUSES)[number];

export const CRITERION_KEYS = ['impact', 'excitement', 'feasibility', 'effort', 'timing', 'return'] as const;
export type CriterionKey = (typeof CRITERION_KEYS)[number];

/** Valoración de 1 a 5 por criterio. 0 = sin puntuar. */
export type Ratings = Record<CriterionKey, number>;
/** Importancia de cada criterio en la puntuación (0 a 5). */
export type Weights = Record<CriterionKey, number>;

export const WEIGHT_BASES = ['score', 'manual', 'mix'] as const;
/** Qué decide el peso de una idea al repartir horas. */
export type WeightBasis = (typeof WEIGHT_BASES)[number];

export const FOCUS_LEVELS = [1, 2, 3] as const;
/** Exponente del reparto: 1 proporcional, 3 muy concentrado en las mejores. */
export type Focus = (typeof FOCUS_LEVELS)[number];

export type Tone = 'good' | 'warn' | 'bad' | 'neutral';

export interface Idea {
  id: string;
  title: string;
  description: string;
  status: IdeaStatus;
  ratings: Ratings;
  /** Prioridad manual 1-5. 0 = automática. */
  priority: number;
  firstStep: string;
  notes: string;
  /** Respuesta a la prueba de enfriamiento. null = aún sin responder. */
  stillAlive: boolean | null;
  colorIndex: number;
  createdAt: number;
  /** Última modificación (la usa el agente para detectar ideas paradas). */
  updatedAt: number;
  /** Marca las ideas de ejemplo que se crean en la primera visita. */
  isSample?: boolean;
}

export interface Settings {
  /** Horas disponibles de lunes (0) a domingo (6). */
  hoursPerDay: number[];
  review: { hours: number; day: number };
  maxActive: number;
  focus: Focus;
  weightBasis: WeightBasis;
  weights: Weights;
  projectThreshold: number;
  discardThreshold: number;
  coolingDays: number;
  /** Hora (HH:MM) a la que empiezan los bloques de cada día en el calendario. */
  blockStartTime: string;
}

/** Un bloque de la agenda marcado como hecho. */
export interface LogEntry {
  key: string;
  /** Fecha (YYYY-MM-DD) del lunes de esa semana. */
  weekKey: string;
  day: number;
  /** Id de la idea o REVIEW_BLOCK_ID. */
  ideaId: string;
  hours: number;
}

export interface AppData {
  version: typeof DATA_VERSION;
  updatedAt: number;
  settings: Settings;
  ideas: Idea[];
  log: LogEntry[];
}
