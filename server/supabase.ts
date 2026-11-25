import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from './env.js';
import { HttpError, bearerToken } from './http.js';

let admin: SupabaseClient | null = null;

/** Cliente con la clave secreta: se salta RLS. Úsalo sólo con un user_id ya verificado. */
export function adminClient(): SupabaseClient {
  admin ??= createClient(env.supabaseUrl(), env.supabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return admin;
}

/** Verifica el token de sesión que envía la app y devuelve el id del usuario. */
export async function requireUser(req: Request): Promise<string> {
  const token = bearerToken(req);
  if (!token) throw new HttpError(401, 'Inicia sesión para usar esta función.');
  const { data, error } = await adminClient().auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'La sesión ha caducado. Vuelve a iniciar sesión.');
  return data.user.id;
}
