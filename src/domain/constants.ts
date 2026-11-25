import type { CriterionKey, Focus, IdeaStatus, WeightBasis } from './types.js';

export interface Criterion {
  key: CriterionKey;
  label: string;
  question: string;
  low: string;
  high: string;
}

export const CRITERIA: readonly Criterion[] = [
  {
    key: 'impact',
    label: 'Impacto',
    question: 'Si sale bien, ¿cuánto cambia algo importante para mí o para otras personas?',
    low: 'Poco',
    high: 'Mucho',
  },
  {
    key: 'excitement',
    label: 'Ilusión',
    question: '¿Me da energía? ¿Seguiría con ella cuando se ponga cuesta arriba?',
    low: 'Me da igual',
    high: 'Me enciende',
  },
  {
    key: 'feasibility',
    label: 'Viabilidad',
    question: '¿Puedo hacerla con el tiempo, el dinero y los conocimientos que tengo hoy?',
    low: 'Imposible hoy',
    high: 'Totalmente',
  },
  {
    key: 'effort',
    label: 'Poco esfuerzo',
    question: '¿Cuesta poco llegar a un primer resultado? 5 es muy poco, 1 es una barbaridad.',
    low: 'Enorme',
    high: 'Mínimo',
  },
  {
    key: 'timing',
    label: 'Buen momento',
    question: '¿Es ahora o puede esperar? 5 es que la ventana está abierta ahora.',
    low: 'Puede esperar',
    high: 'Es ahora',
  },
  {
    key: 'return',
    label: 'Retorno',
    question: '¿Qué me devuelve: dinero, aprendizaje, reputación, bienestar?',
    low: 'Casi nada',
    high: 'Mucho',
  },
];

export const STATUS_LABELS: Record<IdeaStatus, string> = {
  inbox: 'Bandeja',
  project: 'Proyecto',
  waiting: 'En espera',
  discarded: 'Descartada',
  done: 'Terminada',
};

/** Orden de los grupos en la lista de ideas. */
export const STATUS_SORT_ORDER: Record<IdeaStatus, number> = {
  project: 0,
  inbox: 1,
  waiting: 2,
  done: 3,
  discarded: 4,
};

export const FOCUS_LABELS: Record<Focus, string> = {
  1: 'Repartido: proporcional al peso',
  2: 'Equilibrado: favorece a las más fuertes',
  3: 'Concentrado: casi todo a las mejores',
};

export const WEIGHT_BASIS_LABELS: Record<WeightBasis, string> = {
  score: 'Solo la puntuación',
  manual: 'Solo mi prioridad (si la he puesto)',
  mix: 'Mezcla de puntuación y mi prioridad',
};

export const PROJECT_COLORS = [
  '#0E9AA7',
  '#5B6CF0',
  '#E0A100',
  '#E5566D',
  '#3FA66B',
  '#9B5DE5',
  '#2F8FD8',
  '#F2762E',
] as const;

export const DAY_NAMES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'] as const;
export const DAY_SHORT_NAMES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

/** Id reservado para el bloque semanal de revisión de ideas. */
export const REVIEW_BLOCK_ID = 'review';

/** Límites de cada ajuste. Los usan tanto la validación de datos como los formularios. */
export const LIMITS = {
  hoursPerDay: { min: 0, max: 16, step: 0.5 },
  reviewHours: { min: 0, max: 3, step: 0.5 },
  maxActive: { min: 1, max: 8, step: 1 },
  weight: { min: 0, max: 5, step: 1 },
  threshold: { min: 0, max: 100, step: 1 },
  coolingDays: { min: 1, max: 60, step: 1 },
} as const;
