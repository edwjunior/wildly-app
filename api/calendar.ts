import { buildCalendar } from '../server/calendar.js';
import { env } from '../server/env.js';
import { HttpError, handle } from '../server/http.js';
import { findUserByCalendarToken, loadUserData } from '../server/repo.js';
import { adminClient } from '../server/supabase.js';
import { zonedNow } from '../server/time.js';

/**
 * GET /api/calendar?token=… — suscripción iCal privada con tus bloques semanales.
 * El token es secreto (se regenera desde Ajustes si se filtra).
 */
export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const token = new URL(req.url).searchParams.get('token') ?? '';
    if (!/^[a-f0-9]{32,128}$/i.test(token)) throw new HttpError(404, 'Calendario no encontrado.');

    const db = adminClient();
    const user = await findUserByCalendarToken(db, token);
    if (!user) throw new HttpError(404, 'Calendario no encontrado.');

    const { ideas, settings } = await loadUserData(db, user.id);
    const ics = buildCalendar({
      ideas,
      settings,
      now: zonedNow(user.timezone),
      stamp: new Date(),
      timeZone: user.timezone,
      appUrl: env.appUrl(),
    });
    return new Response(ics, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'inline; filename="wildly.ics"',
        'Cache-Control': 'private, max-age=900',
        'X-Robots-Tag': 'noindex',
      },
    });
  });
}
