import { randomUUID, timingSafeEqual } from 'node:crypto';
import { createLogger, runWithLogger } from './log.js';

/** Error con código HTTP y mensaje apto para mostrar al usuario. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

/**
 * Envuelve un endpoint:
 * - crea un logger con requestId y ruta para toda la petición;
 * - convierte los errores en respuestas JSON sin filtrar detalles internos;
 * - registra una línea resumen por petición (método, ruta, estado, duración, usuario);
 * - añade la cabecera X-Request-Id para cruzar una respuesta con sus logs;
 * - espera a que se guarden los logs persistentes antes de responder.
 */
export function route(name: string, handler: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    const started = Date.now();
    const requestId = req.headers.get('x-vercel-id') ?? randomUUID();
    const logger = createLogger({ requestId, route: name });

    return runWithLogger(logger, async () => {
      let response: Response;
      try {
        response = await handler(req);
      } catch (error) {
        if (error instanceof HttpError) {
          if (error.status >= 500) logger.error('request.failed', { status: error.status, err: error });
          response = json({ error: error.message }, error.status);
        } else {
          logger.error('request.crashed', { err: error });
          response = json({ error: 'Error interno del servidor.' }, 500);
        }
      }

      const summary = {
        method: req.method,
        // Sólo la ruta: la query puede llevar secretos (p. ej. el token del calendario).
        path: new URL(req.url).pathname,
        status: response.status,
        durationMs: Date.now() - started,
      };
      if (response.status >= 500) logger.error('request', summary);
      else if (response.status >= 400) logger.warn('request', summary);
      else logger.info('request', summary);

      try {
        response.headers.set('X-Request-Id', requestId);
      } catch {
        /* cabeceras inmutables */
      }
      await logger.flush();
      return response;
    });
  };
}

/** Comparación en tiempo constante para secretos. */
export function safeEqual(a: string | null | undefined, b: string): boolean {
  if (!a) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function bearerToken(req: Request): string | null {
  const header = req.headers.get('authorization') ?? '';
  return header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : null;
}

export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}
