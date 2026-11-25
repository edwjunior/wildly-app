import { runAgent } from '../server/agent/run.js';
import { env } from '../server/env.js';
import { HttpError, bearerToken, handle, json, safeEqual } from '../server/http.js';
import { adminClient } from '../server/supabase.js';

/**
 * GET /api/agent — lo llama Vercel Cron cada mañana (ver vercel.json).
 * Vercel envía `Authorization: Bearer <CRON_SECRET>`. Con `?dry=1` sólo muestra qué enviaría.
 */
export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    if (!safeEqual(bearerToken(req), env.cronSecret())) throw new HttpError(401, 'No autorizado.');
    const dryRun = new URL(req.url).searchParams.get('dry') === '1';
    return json(await runAgent(adminClient(), { dryRun }));
  });
}
