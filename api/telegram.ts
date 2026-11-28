import { handleUpdate } from '../server/bot.js';
import { env } from '../server/env.js';
import { HttpError, json, route, safeEqual } from '../server/http.js';
import { log } from '../server/log.js';

/**
 * POST /api/telegram — webhook del bot. Telegram firma cada llamada con el secreto
 * configurado en setWebhook (cabecera X-Telegram-Bot-Api-Secret-Token).
 */
export const POST = route('/api/telegram', async (req) => {
  if (!safeEqual(req.headers.get('x-telegram-bot-api-secret-token'), env.telegramWebhookSecret())) {
    log.warn('telegram.unauthorized');
    throw new HttpError(401, 'No autorizado.');
  }
  const update: unknown = await req.json().catch(() => null);
  try {
    await handleUpdate(update);
  } catch (error) {
    // Respondemos 200 igualmente: si no, Telegram reintenta la misma actualización una y otra vez.
    log.error('telegram.update_failed', { err: error });
  }
  return json({ ok: true });
});
