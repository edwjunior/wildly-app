import { z } from 'zod';
import { HttpError, clientIp, route } from '../server/http.js';
import { log } from '../server/log.js';
import { optionalUser } from '../server/supabase.js';

/**
 * POST /api/client-log — errores de la app en el navegador (en el móvil no hay consola a mano).
 * Aparecen en los logs de Vercel como `client.error`; los de usuarios con sesión se guardan
 * también en server_logs. Cuerpo acotado y límite de envíos por IP para evitar abusos.
 */

const MAX_BODY = 16 * 1024;
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 30;

const ClientLogSchema = z.object({
  level: z.enum(['warn', 'error']).default('error'),
  source: z.string().max(80).default('unknown'),
  message: z.string().max(1000),
  stack: z.string().max(4000).optional(),
  path: z.string().max(300).optional(),
  release: z.string().max(40).optional(),
  online: z.boolean().optional(),
  context: z.record(z.string(), z.unknown()).optional(),
});

// Límite sencillo en memoria (por instancia): suficiente para frenar bucles de errores.
const hits = new Map<string, { start: number; count: number }>();

function allow(ip: string): boolean {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now - entry.start > WINDOW_MS) {
    hits.set(ip, { start: now, count: 1 });
    if (hits.size > 1000) hits.clear();
    return true;
  }
  entry.count++;
  return entry.count <= MAX_PER_WINDOW;
}

export const POST = route('/api/client-log', async (req) => {
  if (!allow(clientIp(req))) throw new HttpError(429, 'Demasiados envíos.');
  const raw = await req.text();
  if (raw.length > MAX_BODY) throw new HttpError(413, 'Demasiado grande.');

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'JSON no válido.');
  }
  const body = ClientLogSchema.safeParse(parsed);
  if (!body.success) throw new HttpError(400, 'Formato no válido.');

  const userId = await optionalUser(req);
  const { level, ...data } = body.data;
  log[level]('client.error', {
    ...data,
    userAgent: req.headers.get('user-agent')?.slice(0, 200) ?? null,
    // Sólo se guardan en la base de datos los de usuarios identificados.
    persist: userId !== null,
  });
  return new Response(null, { status: 204 });
});
