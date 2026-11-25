import { plural } from '../lib/format.js';
import { DAY_MS } from '../lib/dates.js';
import { CRITERIA } from './constants.js';
import type { Idea, Ratings, Settings, Tone, Weights } from './types.js';

/**
 * Puntuación 0-100 de una idea según sus valoraciones y los pesos de cada criterio.
 * Devuelve null si falta algún criterio por puntuar o si todos los pesos son 0.
 */
export function computeScore(ratings: Ratings, weights: Weights): number | null {
  let totalWeight = 0;
  let sum = 0;
  for (const { key } of CRITERIA) {
    const value = ratings[key];
    if (!value) return null;
    totalWeight += weights[key];
    sum += (weights[key] * (value - 1)) / 4;
  }
  if (totalWeight === 0) return null;
  return Math.round((sum / totalWeight) * 100);
}

export function countRated(ratings: Ratings): number {
  return CRITERIA.filter(({ key }) => ratings[key] > 0).length;
}

export function ageInDays(idea: Pick<Idea, 'createdAt'>, now = Date.now()): number {
  return Math.floor((now - idea.createdAt) / DAY_MS);
}

export interface Verdict {
  tone: Tone;
  title: string;
  detail: string;
}

/** Diagnóstico de la idea: qué hacer con ella según su puntuación, estado y prueba de enfriamiento. */
export function getVerdict(idea: Idea, settings: Settings): Verdict {
  if (idea.status === 'discarded') {
    return {
      tone: 'neutral',
      title: 'Descartada',
      detail: 'Fuera de tu agenda. Puedes recuperarla cuando quieras.',
    };
  }
  if (idea.status === 'done') {
    return {
      tone: 'good',
      title: 'Terminada',
      detail: 'Proyecto cerrado. Las horas que le dedicaste quedan registradas.',
    };
  }

  const score = computeScore(idea.ratings, settings.weights);
  const verdict = analyse(idea, score, settings);

  if (idea.status === 'project') {
    if (verdict.tone === 'good') {
      return { ...verdict, title: 'Buen proyecto', detail: `Puntúa ${score} y ya tiene horas en tu agenda.` };
    }
    return { ...verdict, detail: `Ya está en tu agenda. ${verdict.detail}` };
  }
  return verdict;
}

function analyse(idea: Idea, score: number | null, settings: Settings): Verdict {
  if (score === null) {
    const missing = CRITERIA.length - countRated(idea.ratings);
    let detail: string;
    if (missing === CRITERIA.length) detail = 'Puntúa los 6 criterios para ver si merece ser un proyecto.';
    else if (missing === 0) detail = 'Todos los criterios tienen peso 0. Ajusta los pesos en Ajustes.';
    else detail = `Faltan ${missing} ${plural(missing, 'criterio', 'criterios')} por puntuar.`;
    return { tone: 'neutral', title: 'Sin analizar', detail };
  }
  if (idea.stillAlive === false) {
    return {
      tone: 'bad',
      title: 'Idea pasajera',
      detail: 'Después de dejarla reposar ya no sigues pensando en ella. Descártala sin culpa.',
    };
  }
  if (score < settings.discardThreshold) {
    return {
      tone: 'bad',
      title: 'Probablemente pasajera',
      detail: `Puntúa ${score}, por debajo de ${settings.discardThreshold}. No le dediques tiempo ahora; si sigue viva dentro de unas semanas, vuelve a puntuarla.`,
    };
  }
  if (score >= settings.projectThreshold) {
    if (idea.ratings.feasibility < 3) {
      return {
        tone: 'warn',
        title: 'Potente, pero aún no viable',
        detail: `Puntúa ${score}, pero hoy no tienes cómo hacerla. Déjala en espera y piensa qué te falta.`,
      };
    }
    return {
      tone: 'good',
      title: 'Candidata a proyecto',
      detail: idea.firstStep.trim()
        ? `Puntúa ${score}. Pásala a Proyecto para que entre en tu agenda semanal.`
        : `Puntúa ${score}. Antes de activarla, escribe el primer paso concreto.`,
    };
  }
  return {
    tone: 'warn',
    title: 'Déjala madurar',
    detail: `Puntúa ${score}: ni descartable ni lista. Ponla en espera y vuelve a puntuarla en unas semanas.`,
  };
}
