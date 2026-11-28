import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from './env.js';
import { HttpError, bearerToken } from './http.js';
import { log, setLogSink } from './log.js';

let admin: SupabaseClient | null = null;

/** Cliente con la clave secreta: se salta RLS. Úsalo sólo con un user_id ya verificado. */
export function adminClient(): SupabaseClient {
  admin ??= createClient(env.supabaseUrl(), env.supabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return admin;
}

// Los avisos, errores y eventos marcados se guardan en server_logs (30 días de historial).
// Sin Supabase configurado (p. ej. en local) los logs sólo van a la consola.
setLogSink(async (entry) => {
  if (!env.supabaseConfigured()) return;
  const { error } = await adminClient()
    .from('server_logs')
    .insert({
      level: entry.level,
      event: entry.event,
      route: entry.route ?? null,
      request_id: entry.requestId ?? null,
      user_id: entry.userId ?? null,
      data: entry.data,
    });
  if (error) throw error;
});

/** Verifica el token de sesión que envía la app y devuelve el id del usuario. */
export async function requireUser(req: Request): Promise<string> {
  const token = bearerToken(req);
  if (!token) throw new HttpError(401, 'Inicia sesión para usar esta función.');
  const { data, error } = await adminClient().auth.getUser(token);
  if (error || !data.user) {
    log.info('auth.invalid_token', { reason: error?.message });
    throw new HttpError(401, 'La sesión ha caducado. Vuelve a iniciar sesión.');
  }
  log.set({ userId: data.user.id });
  return data.user.id;
}

/** Como requireUser, pero sin exigir sesión (devuelve null si no hay o no es válida). */
export async function optionalUser(req: Request): Promise<string | null> {
  if (!bearerToken(req)) return null;
  try {
    return await requireUser(req);
  } catch {
    return null;
  }
}
