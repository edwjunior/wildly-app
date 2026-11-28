import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.NEXT_PUBLIC_SUPABASE_URL;
const key = import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Cliente de Supabase, o null si el proyecto no está configurado (modo sólo local). */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      })
    : null;

export const telegramBotUsername = import.meta.env.VITE_TELEGRAM_BOT_USERNAME ?? '';
