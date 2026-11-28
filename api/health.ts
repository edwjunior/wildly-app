import { env } from '../server/env.js';
import { bearerToken, json, route, safeEqual } from '../server/http.js';
import { log } from '../server/log.js';
import { adminClient } from '../server/supabase.js';

/**
 * GET /api/health — estado del servicio.
 * Sin credenciales sólo responde { ok }. Con `Authorization: Bearer <CRON_SECRET>` comprueba
 * la base de datos y qué integraciones están configuradas (sin mostrar ningún valor).
 */

const CONFIG = [
  'SUPABASE_URL',
  'SUPABASE_SECRET_KEY',
  'GEMINI_API_KEY',
  'ANTHROPIC_API_KEY',
  'TELEGRAM_BOT_TOKEN',
  'TELEGRAM_WEBHOOK_SECRET',
  'CRON_SECRET',
  'APP_URL',
] as const;

export const GET = route('/api/health', async (req) => {
  const authorized = (() => {
    try {
      return safeEqual(bearerToken(req), env.cronSecret());
    } catch {
      return false; // CRON_SECRET sin configurar
    }
  })();
  if (!authorized) return json({ ok: true });

  const configured = Object.fromEntries(CONFIG.map((name) => [name, Boolean(process.env[name])]));

  let database: { ok: boolean; latencyMs?: number; error?: string };
  const started = Date.now();
  try {
    const { error } = await adminClient().from('profiles').select('id', { head: true, count: 'exact' });
    database = error ? { ok: false, error: error.message } : { ok: true, latencyMs: Date.now() - started };
  } catch (error) {
    database = { ok: false, error: error instanceof Error ? error.message : String(error) };
  }

  const ok = database.ok && Object.entries(configured).every(([k, v]) => v || k === 'ANTHROPIC_API_KEY');
  if (!ok) log.warn('health.degraded', { database: database.ok, configured });
  return json({
    ok,
    release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    environment: process.env.VERCEL_ENV ?? 'local',
    database,
    configured,
  });
});
