import { z } from 'zod';
import { createId } from '../lib/id.js';
import { LIMITS } from './constants.js';
import { createEmptyRatings } from './ideas.js';
import { createDefaultSettings } from './settings.js';
import { migrateLegacy, isLegacyData } from './legacy.js';
import {
  CRITERION_KEYS,
  DATA_VERSION,
  IDEA_STATUSES,
  WEIGHT_BASES,
  type AppData,
  type Idea,
  type LogEntry,
  type Settings,
} from './types.js';

/*
 * Validación de todo lo que entra en la app (almacenamiento local, copias importadas, un futuro backend).
 * Es tolerante: un campo inválido se sustituye por su valor por defecto en lugar de descartar todo.
 */

const defaults = createDefaultSettings();

const boundedNumber = (min: number, max: number, fallback: number) =>
  z.number().finite().min(min).max(max).catch(fallback);
const boundedInt = (min: number, max: number, fallback: number) =>
  z.number().int().min(min).max(max).catch(fallback);

const rating = boundedInt(0, 5, 0);
const RatingsSchema = z
  .object({
    impact: rating,
    excitement: rating,
    feasibility: rating,
    effort: rating,
    timing: rating,
    return: rating,
  })
  .catch(createEmptyRatings);

const weight = (key: (typeof CRITERION_KEYS)[number]) =>
  boundedInt(LIMITS.weight.min, LIMITS.weight.max, defaults.weights[key]);

const SettingsSchema: z.ZodType<Settings> = z
  .object({
    hoursPerDay: z
      .array(z.number().finite().min(LIMITS.hoursPerDay.min).max(LIMITS.hoursPerDay.max))
      .length(7)
      .catch(defaults.hoursPerDay),
    review: z
      .object({
        hours: boundedNumber(LIMITS.reviewHours.min, LIMITS.reviewHours.max, defaults.review.hours),
        day: boundedInt(0, 6, defaults.review.day),
      })
      .catch(defaults.review),
    maxActive: boundedInt(LIMITS.maxActive.min, LIMITS.maxActive.max, defaults.maxActive),
    focus: z.union([z.literal(1), z.literal(2), z.literal(3)]).catch(defaults.focus),
    weightBasis: z.enum(WEIGHT_BASES).catch(defaults.weightBasis),
    weights: z
      .object({
        impact: weight('impact'),
        excitement: weight('excitement'),
        feasibility: weight('feasibility'),
        effort: weight('effort'),
        timing: weight('timing'),
        return: weight('return'),
      })
      .catch(defaults.weights),
    projectThreshold: boundedInt(LIMITS.threshold.min, LIMITS.threshold.max, defaults.projectThreshold),
    discardThreshold: boundedInt(LIMITS.threshold.min, LIMITS.threshold.max, defaults.discardThreshold),
    coolingDays: boundedInt(LIMITS.coolingDays.min, LIMITS.coolingDays.max, defaults.coolingDays),
    blockStartTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .catch(defaults.blockStartTime),
  })
  .catch(createDefaultSettings);

const IdeaSchema: z.ZodType<Idea> = z
  .object({
    id: z
      .string()
      .min(1)
      .max(64)
      .catch(() => createId()),
    title: z.string().catch('Sin título'),
    description: z.string().catch(''),
    status: z.enum(IDEA_STATUSES).catch('inbox'),
    ratings: RatingsSchema,
    priority: boundedInt(0, 5, 0),
    firstStep: z.string().catch(''),
    notes: z.string().catch(''),
    stillAlive: z.boolean().nullable().catch(null),
    colorIndex: z.number().int().min(0).catch(0),
    createdAt: z
      .number()
      .finite()
      .catch(() => Date.now()),
    // -1 = desconocido (datos antiguos): se sustituye por createdAt abajo.
    updatedAt: z.number().finite().catch(-1),
    isSample: z.boolean().optional().catch(undefined),
  })
  .transform((idea) => (idea.updatedAt < 0 ? { ...idea, updatedAt: idea.createdAt } : idea));

/** Valida una idea suelta (p. ej. una fila de la base de datos). Devuelve null si no tiene arreglo. */
export function parseIdea(raw: unknown): Idea | null {
  const result = IdeaSchema.safeParse(raw);
  return result.success ? result.data : null;
}

export function parseSettings(raw: unknown): Settings {
  return SettingsSchema.parse(raw ?? {});
}

export function parseLogEntry(raw: unknown): LogEntry | null {
  const result = LogEntrySchema.safeParse(raw);
  return result.success ? result.data : null;
}

const LogEntrySchema: z.ZodType<LogEntry> = z.object({
  key: z.string().min(1),
  weekKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  day: z.number().int().min(0).max(6),
  ideaId: z.string().min(1),
  hours: z.number().finite().min(0).max(24),
});

/** Valida cada elemento por separado y descarta sólo los que no tienen arreglo. */
function validItems<T>(schema: z.ZodType<T>) {
  return z
    .array(z.unknown())
    .catch([])
    .transform((items) =>
      items.flatMap((item) => {
        const result = schema.safeParse(item);
        return result.success ? [result.data] : [];
      }),
    );
}

const AppDataSchema = z.object({
  version: z.literal(DATA_VERSION).catch(DATA_VERSION),
  updatedAt: z.number().finite().catch(0),
  settings: SettingsSchema,
  ideas: validItems(IdeaSchema),
  log: validItems(LogEntrySchema),
});

/** Convierte cualquier entrada (actual o del prototipo HTML) en datos válidos. */
export function parseAppData(raw: unknown): AppData {
  const input = isLegacyData(raw) ? migrateLegacy(raw) : raw;
  const data = AppDataSchema.parse(input ?? {});
  // Ids únicos: una copia manipulada no debe poder duplicarlos.
  const seen = new Set<string>();
  data.ideas = data.ideas.map((idea) => {
    if (!seen.has(idea.id)) {
      seen.add(idea.id);
      return idea;
    }
    const id = createId();
    seen.add(id);
    return { ...idea, id };
  });
  return data;
}

/** Comprueba que un JSON importado parece una copia de la app antes de sustituir los datos. */
export function isImportable(raw: unknown): boolean {
  return typeof raw === 'object' && raw !== null && Array.isArray((raw as { ideas?: unknown }).ideas);
}
