import { z } from 'zod';
import { buildWeeklyPlan } from '../src/domain/planner.js';
import { formatSlots } from '../src/lib/format.js';
import { todayLines } from './agent/rules.js';
import { env } from './env.js';
import { HttpError } from './http.js';
import { log } from './log.js';
import { findUserByTelegramChat, insertIdea, linkTelegramChat, loadUserData, setStillAlive } from './repo.js';
import { adminClient } from './supabase.js';
import {
  answerCallbackQuery,
  downloadFile,
  editMessageText,
  escapeHtml,
  sendChatAction,
  sendMessage,
} from './telegram.js';
import { zonedNow } from './time.js';
import { MAX_AUDIO_BYTES, transcribeIdea } from './transcription.js';

/**
 * Bot de Telegram: captura ideas por texto o nota de voz, responde a /hoy y /semana
 * y recoge las respuestas a los avisos del agente (botones).
 */

const MediaSchema = z.object({
  file_id: z.string(),
  file_size: z.number().optional(),
  mime_type: z.string().optional(),
  duration: z.number().optional(),
});

const UpdateSchema = z.object({
  message: z
    .object({
      chat: z.object({ id: z.number(), type: z.string() }),
      text: z.string().optional(),
      voice: MediaSchema.optional(),
      audio: MediaSchema.optional(),
    })
    .optional(),
  callback_query: z
    .object({
      id: z.string(),
      data: z.string().optional(),
      message: z
        .object({ message_id: z.number(), chat: z.object({ id: z.number() }), text: z.string().optional() })
        .optional(),
    })
    .optional(),
});

const MAX_VOICE_SECONDS = 5 * 60;

const HELP = `<b>Qué puedo hacer</b>
• Escríbeme una idea o mándame una nota de voz y la guardo en tu bandeja.
• /hoy: los bloques de hoy.
• /semana: el reparto de horas de esta semana.
Cada mañana te mando los avisos que tocan.`;

/** Separa un texto libre en título (primera línea, acotada) y descripción (el resto). */
export function splitIdeaText(text: string): { title: string; description: string } {
  const clean = text.trim();
  const [first = '', ...rest] = clean.split('\n');
  let title = first.trim();
  let description = rest.join('\n').trim();
  if (title.length > 100) {
    const cut = title.lastIndexOf(' ', 90);
    title = `${title.slice(0, cut > 40 ? cut : 90).trim()}…`;
    description = clean;
  }
  return { title, description };
}

function appLink(label = 'Abrir Wildly') {
  return `<a href="${escapeHtml(env.appUrl())}">${label}</a>`;
}

export async function handleUpdate(raw: unknown): Promise<void> {
  const update = UpdateSchema.safeParse(raw);
  if (!update.success) {
    log.warn('telegram.invalid_update');
    return;
  }
  const { message, callback_query: callback } = update.data;
  log.info('telegram.update', {
    type: callback
      ? 'callback'
      : message?.voice || message?.audio
        ? 'voice'
        : message?.text?.startsWith('/')
          ? 'command'
          : message?.text
            ? 'text'
            : 'other',
    chatType: message?.chat.type ?? null,
  });
  const db = adminClient();

  if (callback) {
    const chatId = callback.message?.chat.id;
    const match = /^alive:([^:]{1,64}):([01])$/.exec(callback.data ?? '');
    if (!chatId || !match) {
      await answerCallbackQuery(callback.id);
      return;
    }
    const user = await findUserByTelegramChat(db, chatId);
    if (!user) {
      await answerCallbackQuery(callback.id, 'Este chat ya no está conectado.');
      return;
    }
    const alive = match[2] === '1';
    log.set({ userId: user.id });
    await setStillAlive(db, user.id, match[1]!, alive);
    log.info('telegram.still_alive', { ideaId: match[1], alive });
    await answerCallbackQuery(callback.id, 'Anotado');
    if (callback.message) {
      const note = alive ? '✅ Sigue viva. Puntúala cuando puedas.' : '🍂 Anotado: era pasajera.';
      await editMessageText(
        chatId,
        callback.message.message_id,
        `${escapeHtml(callback.message.text ?? '')}\n\n${note}`,
      );
    }
    return;
  }

  if (!message || message.chat.type !== 'private') return;
  const chatId = message.chat.id;
  const text = message.text?.trim() ?? '';

  if (text.startsWith('/start')) {
    const code = text.split(/\s+/)[1];
    if (code && /^[a-f0-9]{16,128}$/i.test(code)) {
      const userId = await linkTelegramChat(db, code, chatId);
      if (userId) {
        log.set({ userId });
        log.info('telegram.linked', { persist: true });
      } else log.warn('telegram.link_rejected', { reason: 'código caducado o inexistente' });
      await sendMessage(
        chatId,
        userId
          ? `✅ <b>Telegram conectado con Wildly.</b>\n\n${HELP}`
          : 'El enlace ha caducado o ya se usó. Genera uno nuevo en Wildly → Ajustes → Avisos por Telegram.',
      );
      return;
    }
  }

  const user = await findUserByTelegramChat(db, chatId);
  if (!user) {
    log.info('telegram.unlinked_chat');
    await sendMessage(
      chatId,
      'Este chat no está conectado a ninguna cuenta. Abre Wildly → Ajustes → Avisos por Telegram → <b>Conectar</b>.',
    );
    return;
  }

  log.set({ userId: user.id });

  if (text.startsWith('/')) {
    const command = text.split(/[\s@]/)[0]?.toLowerCase();
    log.info('telegram.command', { command });
    const data = await loadUserData(db, user.id);
    const now = zonedNow(user.timezone);
    if (command === '/hoy') {
      const lines = todayLines(data, now);
      await sendMessage(
        chatId,
        lines.length
          ? `<b>Hoy toca</b>\n${lines.map((l) => `• ${escapeHtml(l)}`).join('\n')}`
          : 'Hoy no tienes bloques en la agenda.',
      );
    } else if (command === '/semana') {
      const plan = buildWeeklyPlan(data.ideas, data.settings);
      await sendMessage(
        chatId,
        plan.allocation.length
          ? `<b>Reparto de ${formatSlots(plan.availableSlots)} esta semana</b>\n${plan.allocation
              .map((a) => `• ${escapeHtml(a.idea.title)}: ${formatSlots(a.slots)}`)
              .join('\n')}${plan.queue.length ? `\nEn cola, sin horas: ${plan.queue.length}` : ''}`
          : 'No tienes proyectos activos esta semana.',
      );
    } else {
      await sendMessage(chatId, HELP);
    }
    return;
  }

  const media = message.voice ?? message.audio;
  if (media) {
    if ((media.duration ?? 0) > MAX_VOICE_SECONDS) {
      await sendMessage(chatId, 'La nota es demasiado larga. Mándamela en trozos de menos de 5 minutos.');
      return;
    }
    await sendChatAction(chatId, 'typing');
    let result;
    try {
      const audio = await downloadFile(media.file_id, MAX_AUDIO_BYTES);
      result = await transcribeIdea(audio, media.mime_type ?? 'audio/ogg');
    } catch (error) {
      log.warn('telegram.voice_failed', { durationSec: media.duration ?? null, err: error });
      await sendMessage(
        chatId,
        error instanceof HttpError
          ? escapeHtml(error.message)
          : 'No he podido procesar el audio. Inténtalo de nuevo.',
      );
      return;
    }
    if (!result.title) {
      await sendMessage(chatId, 'No he entendido el audio. ¿Me lo repites?');
      return;
    }
    const idea = await insertIdea(db, user.id, { title: result.title, description: result.description });
    log.info('telegram.idea_created', {
      source: 'voice',
      ideaId: idea.id,
      durationSec: media.duration ?? null,
    });
    await sendMessage(
      chatId,
      `💡 Guardada en tu bandeja: <b>${escapeHtml(result.title)}</b>\n${escapeHtml(result.description)}\n\n<i>${escapeHtml(
        result.transcript.slice(0, 1500),
      )}</i>\n\n${appLink('Puntuarla en Wildly')}`,
    );
    return;
  }

  if (text) {
    const idea = await insertIdea(db, user.id, splitIdeaText(text));
    log.info('telegram.idea_created', { source: 'text', ideaId: idea.id });
    await sendMessage(
      chatId,
      `💡 Guardada en tu bandeja: <b>${escapeHtml(idea.title)}</b>\n${appLink('Puntuarla en Wildly')}`,
    );
  }
}
