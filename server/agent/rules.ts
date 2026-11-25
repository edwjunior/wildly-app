import { CRITERIA } from '../../src/domain/constants.js';
import { getCoolingStatus } from '../../src/domain/ideas.js';
import { weekHoursFor } from '../../src/domain/log.js';
import { buildWeeklyPlan, type WeeklyPlan } from '../../src/domain/planner.js';
import { ageInDays, computeScore } from '../../src/domain/scoring.js';
import type { Idea } from '../../src/domain/types.js';
import { DAY_MS, addDays, startOfWeek, toDateKey } from '../../src/lib/dates.js';
import { formatHours, formatSlots, plural } from '../../src/lib/format.js';
import type { WeeklyReviewInput } from '../ai.js';
import type { UserData } from '../repo.js';
import { fromDateKey, weekdayIndex } from '../time.js';

/**
 * Reglas del agente: a partir de los datos y de la fecha local del usuario decide qué avisos tocan.
 * Es una función pura (sin red ni base de datos), así se prueba con tests y es fácil añadir reglas.
 * Cada aviso lleva una clave única: el agente no repite una clave que ya envió.
 */

export type AgentKind = 'today' | 'weekly' | 'first-step' | 'stale' | 'cooling' | 'unrated' | 'detail';

export interface AgentButton {
  text: string;
  data: string;
}

export interface AgentItem {
  key: string;
  kind: AgentKind;
  ideaId?: string;
  title: string;
  /** Texto plano. Si hay `enrich`, puede sustituirse por el texto que genere la IA. */
  body: string;
  buttons?: AgentButton[];
  enrich?: { type: 'detail'; idea: Idea } | { type: 'weekly'; input: WeeklyReviewInput };
}

const STALE_DAYS = 14;
const MAX_COOLING_PER_DAY = 3;
const MAX_DETAIL_PER_DAY = 1;

/** Bloques de hoy en texto, también para el comando /hoy del bot. */
export function todayLines(
  data: UserData,
  now: Date,
  plan: WeeklyPlan = buildWeeklyPlan(data.ideas, data.settings),
) {
  const day = weekdayIndex(now);
  const lines: string[] = [];
  if (plan.review.day === day && plan.review.slots > 0) {
    lines.push(
      `Revisión de ideas (${formatSlots(plan.review.slots)}): puntúa la bandeja y decide qué sigue viva.`,
    );
  }
  for (const block of plan.blocks.filter((b) => b.day === day)) {
    const idea = data.ideas.find((i) => i.id === block.ideaId);
    if (!idea) continue;
    const step = idea.firstStep.trim() ? `. Primer paso: ${idea.firstStep.trim()}` : '';
    lines.push(`${idea.title} (${formatSlots(block.slots)})${step}`);
  }
  return lines;
}

/** Última actividad de una idea: su última edición o el último bloque marcado como hecho. */
function lastActivity(data: UserData, idea: Idea): number {
  let last = idea.updatedAt;
  for (const entry of data.log) {
    if (entry.ideaId !== idea.id) continue;
    last = Math.max(last, addDays(fromDateKey(entry.weekKey), entry.day).getTime());
  }
  return last;
}

export function buildAgentItems(data: UserData, now: Date): AgentItem[] {
  const { ideas, log, settings } = data;
  const plan = buildWeeklyPlan(ideas, settings);
  const weekKey = toDateKey(startOfWeek(0, now));
  const dayKey = toDateKey(now);
  const real = ideas.filter((i) => !i.isSample);
  const items: AgentItem[] = [];

  // 1. Agenda del día
  const lines = todayLines(data, now, plan);
  if (lines.length) {
    items.push({
      key: `today:${dayKey}`,
      kind: 'today',
      title: 'Hoy toca',
      body: lines.map((l) => `• ${l}`).join('\n'),
    });
  }

  // 2. Balance semanal (los lunes)
  if (weekdayIndex(now) === 0 && plan.allocation.length) {
    const prevWeekKey = toDateKey(startOfWeek(-1, now));
    const projects = plan.allocation.map((a) => ({
      title: a.idea.title,
      plannedHours: a.slots / 2,
      doneHours: weekHoursFor(log, prevWeekKey, a.idea.id),
      firstStep: a.idea.firstStep,
    }));
    const plannedHours = projects.reduce((s, p) => s + p.plannedHours, 0);
    const doneHours = projects.reduce((s, p) => s + p.doneHours, 0);
    const inbox = real.filter((i) => i.status === 'inbox');
    const input: WeeklyReviewInput = {
      plannedHours,
      doneHours,
      projects,
      inboxCount: inbox.length,
      unratedCount: inbox.filter((i) => computeScore(i.ratings, settings.weights) === null).length,
    };
    items.push({
      key: `weekly:${weekKey}`,
      kind: 'weekly',
      title: 'Balance de la semana pasada',
      body: `Hiciste ${formatHours(doneHours)} de ${formatHours(plannedHours)} planificadas.\n${projects
        .map((p) => `• ${p.title}: ${formatHours(p.doneHours)} de ${formatHours(p.plannedHours)}`)
        .join('\n')}`,
      enrich: { type: 'weekly', input },
    });
  }

  // 3. Proyectos en agenda sin primer paso
  for (const { idea } of plan.allocation) {
    if (idea.isSample || idea.firstStep.trim()) continue;
    items.push({
      key: `first-step:${idea.id}:${weekKey}`,
      kind: 'first-step',
      ideaId: idea.id,
      title: `«${idea.title}» no tiene primer paso`,
      body: 'Tiene horas esta semana, pero sin un primer paso concreto es fácil no empezar. Escríbelo en una frase: algo que puedas hacer en menos de una hora.',
    });
  }

  // 4. Proyectos parados
  for (const { idea } of plan.allocation) {
    if (idea.isSample) continue;
    const idle = Math.floor((now.getTime() - lastActivity(data, idea)) / DAY_MS);
    if (idle < STALE_DAYS) continue;
    items.push({
      key: `stale:${idea.id}:${weekKey}`,
      kind: 'stale',
      ideaId: idea.id,
      title: `«${idea.title}» lleva ${idle} días parada`,
      body: 'Sigue ocupando horas de tu semana sin avances. Dale un empujón hoy o pásala a «En espera» para liberar ese tiempo.',
    });
  }

  // 5. Prueba de enfriamiento: ¿sigue viva?
  let cooling = 0;
  for (const idea of real) {
    if (cooling >= MAX_COOLING_PER_DAY) break;
    const status = getCoolingStatus(idea, settings, now.getTime());
    if (status?.kind !== 'due') continue;
    cooling++;
    items.push({
      key: `cooling:${idea.id}`,
      kind: 'cooling',
      ideaId: idea.id,
      title: '¿Sigue viva?',
      body: `Hace ${status.age} días apuntaste «${idea.title}». ¿Sigues pensando en ella?`,
      buttons: [
        { text: 'Sí, sigue viva', data: `alive:${idea.id}:1` },
        { text: 'No, ya se me pasó', data: `alive:${idea.id}:0` },
      ],
    });
  }

  // 6. Ideas sin puntuar en la bandeja (una vez por semana)
  const unrated = real.filter(
    (i) =>
      i.status === 'inbox' &&
      computeScore(i.ratings, settings.weights) === null &&
      ageInDays(i, now.getTime()) >= 2,
  );
  if (unrated.length) {
    items.push({
      key: `unrated:${weekKey}`,
      kind: 'unrated',
      title: `${unrated.length} ${plural(unrated.length, 'idea', 'ideas')} sin puntuar`,
      body: `${unrated
        .slice(0, 5)
        .map((i) => `• ${i.title}`)
        .join(
          '\n',
        )}\nPuntuar los ${CRITERIA.length} criterios te lleva un minuto por idea y te dice si merecen tu tiempo.`,
    });
  }

  // 7. Ideas recientes con poca descripción: preguntas para detallarlas
  let detail = 0;
  for (const idea of real) {
    if (detail >= MAX_DETAIL_PER_DAY) break;
    const age = ageInDays(idea, now.getTime());
    if (idea.status !== 'inbox' || idea.stillAlive === false) continue;
    if (age < 1 || age > 7 || idea.description.trim().length >= 60) continue;
    detail++;
    items.push({
      key: `detail:${idea.id}`,
      kind: 'detail',
      ideaId: idea.id,
      title: `Detalla «${idea.title}»`,
      body: '1. ¿Para quién es exactamente y qué problema le resuelve?\n2. ¿Cuál sería el primer resultado que podrías enseñar?\n3. ¿Qué te falta hoy para empezar?',
      enrich: { type: 'detail', idea },
    });
  }

  return items;
}
