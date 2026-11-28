import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Logs estructurados para Vercel.
 *
 * Formato de cada línea (una por evento):
 *   INFO agent.run {"requestId":"…","route":"/api/agent","sent":3,"durationMs":812}
 *
 * - El nivel va al principio en mayúsculas y el evento con nombre `area.accion`, así en
 *   Vercel → Logs se puede buscar por texto ("ERROR", "agent.run", un requestId…).
 * - `error` se escribe en stderr (Vercel lo marca como Error); el resto en stdout. No se usa
 *   console.warn porque Vercel lo marca también como Error en funciones no streaming.
 * - Cada petición tiene su propio logger (AsyncLocalStorage): todas sus líneas comparten
 *   requestId, ruta y usuario sin tener que pasar el logger de función en función.
 * - Los avisos, errores y eventos con `persist: true` se guardan además en Supabase
 *   (tabla server_logs), porque el plan Hobby de Vercel sólo conserva 1 hora de logs.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export interface LogFields {
  [key: string]: unknown;
  /** Error a serializar (nombre, mensaje, pila acotada). */
  err?: unknown;
  /** Guardar también en Supabase aunque el nivel sea info. */
  persist?: boolean;
}

export interface PersistedLog {
  level: LogLevel;
  event: string;
  route?: string;
  requestId?: string;
  userId?: string;
  data: Record<string, unknown>;
}

type Sink = (entry: PersistedLog) => Promise<void>;

let sink: Sink | null = null;
let lastPersistFailure = 0;

/** Registra dónde se guardan los logs persistentes (lo hace server/supabase.ts). */
export function setLogSink(next: Sink | null) {
  sink = next;
}

function minLevel(): LogLevel {
  const value = process.env.LOG_LEVEL as LogLevel | undefined;
  return value && value in ORDER ? value : 'info';
}

// ── Protección de datos ────────────────────────────────────────────────────
// Red de seguridad: aunque alguien loguee un objeto entero, estos campos nunca salen.
// Contenido personal (títulos, notas, transcripciones) y credenciales.
const SECRET_KEY = /(token|secret|password|passwd|authorization|cookie|api[-_]?key|transcript|email)/i;
const CONTENT_KEY = /^(title|description|notes|text|body|content|firstStep|first_step)$/i;

function isSensitiveKey(key: string): boolean {
  return SECRET_KEY.test(key) || CONTENT_KEY.test(key);
}

export function redact(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (depth > 4) return '[…]';
  if (typeof value === 'string') return value.length > 500 ? `${value.slice(0, 500)}…` : value;
  if (typeof value !== 'object') return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => redact(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    // Un booleano o un número no pueden filtrar un secreto (p. ej. "GEMINI_API_KEY": true).
    const harmless = typeof v === 'boolean' || typeof v === 'number' || v === null;
    out[key] = isSensitiveKey(key) && !harmless ? '[redacted]' : redact(v, depth + 1);
  }
  return out;
}

export function serializeError(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    const extra = error as Error & { status?: number; code?: string; cause?: unknown };
    return {
      name: error.name,
      message: error.message.slice(0, 1000),
      ...(extra.status !== undefined ? { status: extra.status } : {}),
      ...(extra.code !== undefined ? { code: extra.code } : {}),
      stack: error.stack?.split('\n').slice(0, 8).join('\n'),
    };
  }
  if (error && typeof error === 'object') {
    // Errores de Supabase/PostgREST: objetos planos con message/code/details.
    const { message, code, details, hint, status } = error as Record<string, unknown>;
    return { message: String(message ?? 'Error desconocido').slice(0, 1000), code, details, hint, status };
  }
  return { message: String(error).slice(0, 1000) };
}

// ── Logger ─────────────────────────────────────────────────────────────────

interface LoggerState {
  base: Record<string, unknown>;
  pending: Promise<unknown>[];
}

export class Logger {
  constructor(private readonly state: LoggerState) {}

  /** Logger hijo con campos extra fijos (comparte requestId y la cola de persistencia). */
  child(fields: Record<string, unknown>): Logger {
    return new Logger({ base: { ...this.state.base, ...fields }, pending: this.state.pending });
  }

  /** Añade campos a todas las líneas siguientes de esta petición (p. ej. el userId tras autenticar). */
  set(fields: Record<string, unknown>) {
    Object.assign(this.state.base, fields);
  }

  get requestId(): string | undefined {
    return this.state.base.requestId as string | undefined;
  }

  debug(event: string, fields?: LogFields) {
    this.write('debug', event, fields);
  }
  info(event: string, fields?: LogFields) {
    this.write('info', event, fields);
  }
  warn(event: string, fields?: LogFields) {
    this.write('warn', event, fields);
  }
  error(event: string, fields?: LogFields) {
    this.write('error', event, fields);
  }

  /** Espera a que se guarden los logs persistentes (antes de responder: Vercel congela la función después). */
  async flush() {
    const pending = this.state.pending.splice(0);
    await Promise.allSettled(pending);
  }

  private write(level: LogLevel, event: string, fields: LogFields = {}) {
    if (ORDER[level] < ORDER[minLevel()]) return;
    const { err, persist, ...rest } = fields;
    const data = redact({ ...rest, ...(err !== undefined ? { err: serializeError(err) } : {}) }) as Record<
      string,
      unknown
    >;
    const payload = { ...this.state.base, ...data };
    const line = `${level.toUpperCase()} ${event} ${safeStringify(payload)}`;
    if (level === 'error') console.error(line);
    else console.log(line);

    if (sink && (persist || ORDER[level] >= ORDER.warn)) {
      const { requestId, route, userId, ...rest2 } = payload;
      const entry: PersistedLog = {
        level,
        event,
        route: route as string | undefined,
        requestId: requestId as string | undefined,
        userId: userId as string | undefined,
        data: rest2,
      };
      this.state.pending.push(
        sink(entry).catch((e: unknown) => {
          // Nunca a través del logger (evita bucles) y como mucho una vez por minuto.
          if (Date.now() - lastPersistFailure < 60_000) return;
          lastPersistFailure = Date.now();
          const { name, message, code } = serializeError(e);
          console.error(`ERROR log.persist_failed ${safeStringify({ name, message, code })}`);
        }),
      );
    }
  }
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return '"[no serializable]"';
  }
}

const storage = new AsyncLocalStorage<Logger>();
const rootLogger = new Logger({ base: {}, pending: [] });

export function createLogger(base: Record<string, unknown>): Logger {
  return new Logger({
    base: {
      ...base,
      ...(process.env.VERCEL_GIT_COMMIT_SHA
        ? { release: process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7) }
        : {}),
    },
    pending: [],
  });
}

export function runWithLogger<T>(logger: Logger, fn: () => Promise<T>): Promise<T> {
  return storage.run(logger, fn);
}

/** Logger de la petición en curso (o uno raíz si se llama fuera de una petición). */
export function currentLogger(): Logger {
  return storage.getStore() ?? rootLogger;
}

/** Atajo: `log.info('evento', {...})` usa siempre el logger de la petición en curso. */
export const log = {
  debug: (event: string, fields?: LogFields) => currentLogger().debug(event, fields),
  info: (event: string, fields?: LogFields) => currentLogger().info(event, fields),
  warn: (event: string, fields?: LogFields) => currentLogger().warn(event, fields),
  error: (event: string, fields?: LogFields) => currentLogger().error(event, fields),
  set: (fields: Record<string, unknown>) => currentLogger().set(fields),
};

/** Mide la duración de una operación y la registra (también si falla). */
export async function timed<T>(event: string, fields: LogFields, fn: () => Promise<T>): Promise<T> {
  const started = Date.now();
  try {
    const result = await fn();
    log.info(event, { ...fields, durationMs: Date.now() - started });
    return result;
  } catch (error) {
    log.error(`${event}_failed`, { ...fields, durationMs: Date.now() - started, err: error });
    throw error;
  }
}
