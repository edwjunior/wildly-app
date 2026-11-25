import { DAY_MS } from '../lib/dates.js';
import { createId } from '../lib/id.js';
import { PROJECT_COLORS } from './constants.js';
import { createEmptyRatings } from './ideas.js';
import { createDefaultSettings } from './settings.js';
import { DATA_VERSION, type AppData, type Idea } from './types.js';

type SampleSeed = Partial<Omit<Idea, 'ratings'>> & {
  title: string;
  ageDays: number;
  ratings?: Partial<Idea['ratings']>;
};

const SEEDS: SampleSeed[] = [
  {
    title: 'Curso online de fotografía con el móvil',
    description: 'Un curso corto en vídeo para quien quiere sacar mejores fotos sin comprar cámara.',
    status: 'project',
    ratings: { impact: 4, excitement: 3, feasibility: 5, effort: 4, timing: 3, return: 4 },
    firstStep: 'Escribir el índice de 6 lecciones esta semana',
    stillAlive: true,
    ageDays: 20,
  },
  {
    title: 'App para planificar la compra semanal',
    description: 'Propone menús según lo que ya hay en la nevera.',
    status: 'project',
    ratings: { impact: 4, excitement: 4, feasibility: 4, effort: 3, timing: 4, return: 4 },
    priority: 4,
    firstStep: 'Dibujar un prototipo en papel y enseñárselo a 5 personas',
    stillAlive: true,
    ageDays: 12,
  },
  {
    title: 'Canal de bricolaje urbano',
    description: 'Vídeos cortos reformando muebles de segunda mano.',
    status: 'project',
    ratings: { impact: 3, excitement: 5, feasibility: 4, effort: 2, timing: 3, return: 3 },
    firstStep: 'Grabar un primer vídeo de prueba con el móvil',
    stillAlive: true,
    ageDays: 9,
  },
  {
    title: 'Mudarme a una cabaña en el monte',
    description: 'Se me ocurrió tras una semana muy dura.',
    status: 'inbox',
    ratings: { impact: 3, excitement: 4, feasibility: 1, effort: 1, timing: 2, return: 2 },
    ageDays: 3,
  },
  { title: 'Newsletter semanal de curiosidades', status: 'inbox', ageDays: 1 },
  {
    title: 'Convertir el trastero en estudio',
    description: 'Aislar, pintar y montar una mesa de trabajo.',
    status: 'waiting',
    ratings: { impact: 3, excitement: 4, feasibility: 4, effort: 2, timing: 2, return: 3 },
    notes: 'Esperar al presupuesto de enero.',
    stillAlive: true,
    ageDays: 30,
  },
];

/** Ideas de ejemplo para la primera visita. */
export function createSampleIdeas(now = Date.now()): Idea[] {
  return SEEDS.map(({ ageDays, ratings, ...seed }, index) => ({
    id: createId(),
    description: '',
    status: 'inbox',
    priority: 0,
    firstStep: '',
    notes: '',
    stillAlive: null,
    colorIndex: index % PROJECT_COLORS.length,
    ...seed,
    ratings: { ...createEmptyRatings(), ...ratings },
    createdAt: now - ageDays * DAY_MS,
    updatedAt: now - ageDays * DAY_MS,
    isSample: true,
  }));
}

export function createInitialData(): AppData {
  return {
    version: DATA_VERSION,
    updatedAt: 0,
    settings: createDefaultSettings(),
    ideas: createSampleIdeas(),
    log: [],
  };
}

export function createEmptyData(): AppData {
  return {
    version: DATA_VERSION,
    updatedAt: Date.now(),
    settings: createDefaultSettings(),
    ideas: [],
    log: [],
  };
}
