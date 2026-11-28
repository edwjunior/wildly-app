import type { SupabaseClient } from '@supabase/supabase-js';
import { detailQuestions, weeklyReview } from '../ai.js';
import { env } from '../env.js';
import {
  listAgentProfiles,
  loadUserData,
  pruneServerLogs,
  recordNotifications,
  sentNotificationKeys,
  type AgentProfile,
} from '../repo.js';
import { currentLogger } from '../log.js';
import { escapeHtml, sendMessage } from '../telegram.js';
import { zonedNow } from '../time.js';
import { buildAgentItems, type AgentItem } from './rules.js';

/**
 * Ejecución diaria del agente (Vercel Cron): para cada usuario con Telegram conectado,
 * calcula los avisos pendientes, los enriquece con Claude cuando procede y los envía.
 */

export interface AgentRunSummary {
  users: number;
  sent: number;
  errors: number;
  preview?: { userId: string; items: Pick<AgentItem, 'key' | 'title' | 'body'>[] }[];
}

/** Orden dentro del resumen diario. */
const DIGEST_ORDER: AgentItem['kind'][] = ['today', 'weekly', 'first-step', 'stale', 'unrated', 'detail'];

async function enrich(item: AgentItem): Promise<AgentItem> {
  if (!item.enrich) return item;
  const text =
    item.enrich.type === 'detail'
      ? await detailQuestions(item.enrich.idea)
      : await weeklyReview(item.enrich.input);
  if (!text) return item;
  // En el balance semanal, la IA complementa los números en lugar de sustituirlos.
  return { ...item, body: item.enrich.type === 'weekly' ? `${item.body}\n\n${text}` : text };
}

function section(item: AgentItem): string {
  return `<b>${escapeHtml(item.title)}</b>\n${escapeHtml(item.body)}`;
}

const LOG_RETENTION_DAYS = 30;

async function runForUser(db: SupabaseClient, profile: AgentProfile, now: Date, dryRun: boolean) {
  const userLog = currentLogger().child({ userId: profile.id });
  const started = Date.now();
  const localNow = zonedNow(profile.timezone, now);
  const data = await loadUserData(db, profile.id);
  const candidates = buildAgentItems(data, localNow);
  const sent = await sentNotificationKeys(
    db,
    profile.id,
    candidates.map((c) => c.key),
  );
  const fresh = candidates.filter((c) => !sent.has(c.key));
  const kinds = (list: AgentItem[]) =>
    list.reduce<Record<string, number>>((acc, i) => ({ ...acc, [i.kind]: (acc[i.kind] ?? 0) + 1 }), {});
  if (dryRun) {
    userLog.info('agent.user_preview', { candidates: candidates.length, fresh: kinds(fresh) });
    return { sent: 0, items: fresh };
  }

  const items: AgentItem[] = [];
  for (const item of fresh) items.push(await enrich(item));

  const appLink = `\n\n<a href="${escapeHtml(env.appUrl())}">Abrir Wildly</a>`;
  let count = 0;

  const digest = items
    .filter((i) => !i.buttons)
    .sort((a, b) => DIGEST_ORDER.indexOf(a.kind) - DIGEST_ORDER.indexOf(b.kind));
  if (digest.length) {
    await sendMessage(profile.telegramChatId, digest.map(section).join('\n\n') + appLink);
    await recordNotifications(
      db,
      profile.id,
      digest.map((i) => ({ key: i.key, kind: i.kind, ideaId: i.ideaId, body: i.body })),
    );
    count += digest.length;
  }

  // Los avisos con botones van en mensajes propios para poder responder a cada uno.
  for (const item of items.filter((i) => i.buttons)) {
    await sendMessage(profile.telegramChatId, section(item), [
      (item.buttons ?? []).map((b) => ({ text: b.text, callback_data: b.data })),
    ]);
    await recordNotifications(db, profile.id, [
      { key: item.key, kind: item.kind, ideaId: item.ideaId, body: item.body },
    ]);
    count++;
  }
  userLog.info('agent.user_done', {
    timezone: profile.timezone,
    candidates: candidates.length,
    alreadySent: sent.size,
    sentKinds: kinds(items),
    sent: count,
    durationMs: Date.now() - started,
  });
  return { sent: count, items };
}

export async function runAgent(
  db: SupabaseClient,
  { now = new Date(), dryRun = false }: { now?: Date; dryRun?: boolean } = {},
): Promise<AgentRunSummary> {
  const logger = currentLogger();
  const started = Date.now();
  const profiles = await listAgentProfiles(db);
  const summary: AgentRunSummary = {
    users: profiles.length,
    sent: 0,
    errors: 0,
    preview: dryRun ? [] : undefined,
  };

  for (const profile of profiles) {
    try {
      const result = await runForUser(db, profile, now, dryRun);
      summary.sent += result.sent;
      summary.preview?.push({
        userId: profile.id,
        items: result.items.map(({ key, title, body }) => ({ key, title, body })),
      });
    } catch (error) {
      summary.errors++;
      logger.error('agent.user_failed', { userId: profile.id, err: error });
    }
  }

  let prunedLogs = 0;
  if (!dryRun) {
    try {
      prunedLogs = await pruneServerLogs(db, LOG_RETENTION_DAYS);
    } catch (error) {
      logger.warn('agent.prune_logs_failed', { err: error });
    }
  }

  logger.info('agent.run', {
    persist: !dryRun,
    dryRun,
    users: summary.users,
    sent: summary.sent,
    errors: summary.errors,
    prunedLogs,
    durationMs: Date.now() - started,
  });
  return summary;
}
