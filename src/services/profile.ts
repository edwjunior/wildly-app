import { createId } from '@/lib/id';
import { supabase } from './supabase';

export interface Profile {
  timezone: string;
  agentEnabled: boolean;
  telegramLinked: boolean;
  calendarToken: string | null;
}

function client() {
  if (!supabase) throw new Error('Supabase no está configurado.');
  return supabase;
}

/** Token aleatorio largo (no adivinable) para enlaces privados. */
function secureToken(bytes = 24): string {
  return Array.from({ length: Math.ceil(bytes / 8) }, () => createId()).join('');
}

export const profileApi = {
  async get(userId: string): Promise<Profile> {
    const { data, error } = await client()
      .from('profiles')
      .select('timezone,agent_enabled,telegram_chat_id,calendar_token')
      .eq('id', userId)
      .single();
    if (error) throw error;
    return {
      timezone: data.timezone as string,
      agentEnabled: data.agent_enabled as boolean,
      telegramLinked: data.telegram_chat_id !== null,
      calendarToken: (data.calendar_token as string | null) ?? null,
    };
  },

  async setAgentEnabled(userId: string, enabled: boolean) {
    const { error } = await client().from('profiles').update({ agent_enabled: enabled }).eq('id', userId);
    if (error) throw error;
  },

  async syncTimezone(userId: string) {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!timezone) return;
    await client().from('profiles').update({ timezone }).eq('id', userId);
  },

  /** Crea un código de un solo uso y devuelve el enlace que abre el bot con él. */
  async createTelegramLink(userId: string, botUsername: string): Promise<string> {
    const code = secureToken(16);
    const expires = new Date(Date.now() + 15 * 60_000).toISOString();
    const { error } = await client()
      .from('profiles')
      .update({ telegram_link_code: code, telegram_link_expires_at: expires })
      .eq('id', userId);
    if (error) throw error;
    return `https://t.me/${encodeURIComponent(botUsername)}?start=${code}`;
  },

  async unlinkTelegram() {
    const { error } = await client().rpc('unlink_telegram');
    if (error) throw error;
  },

  async regenerateCalendarToken(userId: string): Promise<string> {
    const token = secureToken(32);
    const { error } = await client().from('profiles').update({ calendar_token: token }).eq('id', userId);
    if (error) throw error;
    return token;
  },
};

export function calendarUrl(token: string): string {
  return `${window.location.origin}/api/calendar?token=${token}`;
}
