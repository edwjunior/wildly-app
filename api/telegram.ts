import { handleUpdate } from '../server/bot.js';
import { env } from '../server/env.js';
import { HttpError, handle, json, safeEqual } from '../server/http.js';

/**
 * POST /api/telegram — webhook del bot. Telegram firma cada llamada con el secreto
 * configurado en setWebhook (cabecera X-Telegram-Bot-Api-Secret-Token).
 */
export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    if (!safeEqual(req.headers.get('x-telegram-bot-api-secret-token'), env.telegramWebhookSecret())) {
      throw new HttpError(401, 'No autorizado.');
    }
    const update: unknown = await req.json().catch(() => null);
    try {
      await handleUpdate(update);
    } catch (error) {
      // Respondemos 200 igualmente: si no, Telegram reintenta la misma actualización una y otra vez.
      console.error('[telegram] Error procesando la actualización', error);
    }
    return json({ ok: true });
  });
}
