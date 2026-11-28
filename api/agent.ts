import { runAgent } from '../server/agent/run.js';
import { env } from '../server/env.js';
import { HttpError, bearerToken, json, route, safeEqual } from '../server/http.js';
import { log } from '../server/log.js';
import { adminClient } from '../server/supabase.js';

/**
 * GET /api/agent — lo llama Vercel Cron cada mañana (ver vercel.json).
 * Vercel envía `Authorization: Bearer <CRON_SECRET>`. Con `?dry=1` sólo muestra qué enviaría.
 */
export const GET = route('/api/agent', async (req) => {
  if (!safeEqual(bearerToken(req), env.cronSecret())) {
    log.warn('agent.unauthorized');
    throw new HttpError(401, 'No autorizado.');
  }
  const dryRun = new URL(req.url).searchParams.get('dry') === '1';
  const trigger = req.headers.get('user-agent')?.includes('vercel-cron') ? 'cron' : 'manual';
  log.info('agent.start', { dryRun, trigger });
  return json(await runAgent(adminClient(), { dryRun }));
});
