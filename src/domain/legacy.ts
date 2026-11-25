/**
 * Migración desde el formato del prototipo HTML (v1, claves en castellano)
 * para poder importar las copias de seguridad que se hicieron con él.
 */

import { REVIEW_BLOCK_ID } from './constants.js';

type LegacyRecord = Record<string, unknown>;

const STATUS: Record<string, string> = {
  bandeja: 'inbox',
  proyecto: 'project',
  espera: 'waiting',
  descartada: 'discarded',
  terminada: 'done',
};

const CRITERIA: Record<string, string> = {
  impacto: 'impact',
  ilusion: 'excitement',
  viabilidad: 'feasibility',
  esfuerzo: 'effort',
  momento: 'timing',
  retorno: 'return',
};

const BASIS: Record<string, string> = { puntuacion: 'score', manual: 'manual', mezcla: 'mix' };

const isRecord = (x: unknown): x is LegacyRecord => typeof x === 'object' && x !== null && !Array.isArray(x);

function renameKeys(source: unknown, map: Record<string, string>): LegacyRecord | undefined {
  if (!isRecord(source)) return undefined;
  const out: LegacyRecord = {};
  for (const [from, to] of Object.entries(map)) if (from in source) out[to] = source[from];
  return out;
}

export function isLegacyData(raw: unknown): raw is LegacyRecord {
  return isRecord(raw) && raw.version === undefined && ('ajustes' in raw || 'registro' in raw);
}

export function migrateLegacy(raw: LegacyRecord): unknown {
  const settings = isRecord(raw.ajustes) ? raw.ajustes : {};
  const review = isRecord(settings.revision) ? settings.revision : {};

  return {
    version: 2,
    updatedAt: raw.updated,
    settings: {
      hoursPerDay: settings.horasDia,
      review: { hours: review.horas, day: review.dia },
      maxActive: settings.maxActivos,
      focus: settings.enfoque,
      weightBasis: typeof settings.base === 'string' ? BASIS[settings.base] : undefined,
      weights: renameKeys(settings.pesos, CRITERIA),
      projectThreshold: settings.umbralProyecto,
      discardThreshold: settings.umbralDescarte,
      coolingDays: settings.diasEnfriamiento,
    },
    ideas: (Array.isArray(raw.ideas) ? raw.ideas : []).filter(isRecord).map((i) => ({
      id: i.id,
      title: i.titulo,
      description: i.desc,
      status: typeof i.estado === 'string' ? STATUS[i.estado] : undefined,
      ratings: renameKeys(i.c, CRITERIA),
      priority: i.prio,
      firstStep: i.paso,
      notes: i.notas,
      stillAlive: i.sigue,
      colorIndex: i.color,
      createdAt: i.creada,
      isSample: i.ejemplo === true ? true : undefined,
    })),
    log: (Array.isArray(raw.registro) ? raw.registro : []).filter(isRecord).map((r) => {
      const ideaId = r.id === 'rev' ? REVIEW_BLOCK_ID : r.id;
      return {
        key: `${String(r.sem)}|${String(r.dia)}|${String(ideaId)}`,
        weekKey: r.sem,
        day: r.dia,
        ideaId,
        hours: r.h,
      };
    }),
  };
}
