import type { SupabaseClient } from '@supabase/supabase-js';
import { IDEA_COLUMNS, LOG_COLUMNS, ideaToRow, rowToIdea, rowToLog } from '../src/data/rows.js';
import { createIdea } from '../src/domain/ideas.js';
import { parseSettings } from '../src/domain/schema.js';
import type { Idea, LogEntry, Settings } from '../src/domain/types.js';

/** Acceso a datos desde el servidor. Todas las consultas filtran por user_id explícitamente. */

export interface UserData {
  settings: Settings;
  ideas: Idea[];
  log: LogEntry[];
}

export interface AgentProfile {
  id: string;
  timezone: string;
  telegramChatId: number;
}

/** Resultado de una consulta: lanza si hubo error o no hay datos. */
function check<T>(result: { data: T | null; error: unknown }): T {
  if (result.error) throw result.error;
  if (result.data === null) throw new Error('La consulta no devolvió datos');
  return result.data;
}

/** Resultado de una escritura: sólo comprueba el error. */
function ok(result: { error: unknown }): void {
  if (result.error) throw result.error;
}

export async function loadUserData(db: SupabaseClient, userId: string): Promise<UserData> {
  const [profile, ideas, log] = await Promise.all([
    db.from('profiles').select('settings').eq('id', userId).single(),
    db.from('ideas').select(IDEA_COLUMNS).eq('user_id', userId).is('deleted_at', null),
    db.from('log_entries').select(LOG_COLUMNS).eq('user_id', userId),
  ]);
  return {
    settings: parseSettings(check(profile).settings),
    ideas: check(ideas)
      .map(rowToIdea)
      .filter((i): i is Idea => !!i),
    log: check(log)
      .map(rowToLog)
      .filter((e): e is LogEntry => !!e),
  };
}

export async function insertIdea(
  db: SupabaseClient,
  userId: string,
  fields: { title: string; description?: string },
): Promise<Idea> {
  const colors = check(
    await db.from('ideas').select('color_index').eq('user_id', userId).is('deleted_at', null),
  ).map((r) => ({ colorIndex: Number(r.color_index) || 0 }));
  const idea = createIdea(fields.title.slice(0, 200), colors, { description: fields.description ?? '' });
  ok(await db.from('ideas').insert(ideaToRow(idea, userId)));
  return idea;
}

export async function setStillAlive(db: SupabaseClient, userId: string, ideaId: string, value: boolean) {
  ok(
    await db
      .from('ideas')
      .update({ still_alive: value, updated_at: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('id', ideaId),
  );
}

export async function findUserByTelegramChat(
  db: SupabaseClient,
  chatId: number,
): Promise<AgentProfile | null> {
  const { data } = await db
    .from('profiles')
    .select('id,timezone,telegram_chat_id')
    .eq('telegram_chat_id', chatId)
    .maybeSingle();
  return data ? { id: data.id as string, timezone: data.timezone as string, telegramChatId: chatId } : null;
}

/** Canjea un código de vinculación de un solo uso. Devuelve el usuario vinculado o null. */
export async function linkTelegramChat(
  db: SupabaseClient,
  code: string,
  chatId: number,
): Promise<string | null> {
  const { data } = await db
    .from('profiles')
    .select('id,telegram_link_expires_at')
    .eq('telegram_link_code', code)
    .maybeSingle();
  if (!data) return null;
  const expires = data.telegram_link_expires_at ? Date.parse(data.telegram_link_expires_at as string) : 0;
  if (expires < Date.now()) return null;

  // Un chat sólo puede estar vinculado a una cuenta.
  ok(await db.from('profiles').update({ telegram_chat_id: null }).eq('telegram_chat_id', chatId));
  ok(
    await db
      .from('profiles')
      .update({ telegram_chat_id: chatId, telegram_link_code: null, telegram_link_expires_at: null })
      .eq('id', data.id as string),
  );
  return data.id as string;
}

export async function listAgentProfiles(db: SupabaseClient): Promise<AgentProfile[]> {
  const rows = check(
    await db
      .from('profiles')
      .select('id,timezone,telegram_chat_id')
      .eq('agent_enabled', true)
      .not('telegram_chat_id', 'is', null),
  );
  return rows.map((r) => ({
    id: r.id as string,
    timezone: r.timezone as string,
    telegramChatId: Number(r.telegram_chat_id),
  }));
}

export async function findUserByCalendarToken(
  db: SupabaseClient,
  token: string,
): Promise<{ id: string; timezone: string } | null> {
  const { data } = await db.from('profiles').select('id,timezone').eq('calendar_token', token).maybeSingle();
  return data ? { id: data.id as string, timezone: data.timezone as string } : null;
}

export async function sentNotificationKeys(
  db: SupabaseClient,
  userId: string,
  keys: string[],
): Promise<Set<string>> {
  if (!keys.length) return new Set();
  const rows = check(
    await db.from('notifications').select('dedupe_key').eq('user_id', userId).in('dedupe_key', keys),
  );
  return new Set(rows.map((r) => r.dedupe_key as string));
}

export async function recordNotifications(
  db: SupabaseClient,
  userId: string,
  items: { key: string; kind: string; ideaId?: string; body: string }[],
) {
  if (!items.length) return;
  ok(
    await db.from('notifications').upsert(
      items.map((i) => ({
        user_id: userId,
        dedupe_key: i.key,
        kind: i.kind,
        idea_id: i.ideaId ?? null,
        body: i.body,
      })),
      { onConflict: 'user_id,dedupe_key', ignoreDuplicates: true },
    ),
  );
}

/** Borra los logs persistentes más antiguos que `days` días. Devuelve cuántos se borraron. */
export async function pruneServerLogs(db: SupabaseClient, days: number): Promise<number> {
  const cutoff = new Date(Date.now() - days * 864e5).toISOString();
  const { count, error } = await db.from('server_logs').delete({ count: 'exact' }).lt('created_at', cutoff);
  if (error) throw error;
  return count ?? 0;
}
