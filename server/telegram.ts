import { env } from './env.js';
import { log } from './log.js';

/** Cliente mínimo de la Bot API de Telegram. */

const API = 'https://api.telegram.org';

export interface InlineButton {
  text: string;
  callback_data?: string;
  url?: string;
}

async function call<T>(method: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${API}/bot${env.telegramBotToken()}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => ({ ok: false }))) as {
    ok: boolean;
    result: T;
    description?: string;
    error_code?: number;
  };
  if (!payload.ok) {
    // El token del bot va en la URL: nunca se loguea la URL, sólo el método y la respuesta.
    log.error('telegram.api_error', {
      method,
      status: response.status,
      errorCode: payload.error_code ?? null,
      reason: payload.description ?? null,
    });
    throw new Error(`Telegram ${method}: ${payload.description ?? response.status}`);
  }
  return payload.result;
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function sendMessage(chatId: number, html: string, keyboard?: InlineButton[][]) {
  return call<{ message_id: number }>('sendMessage', {
    chat_id: chatId,
    text: html,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    ...(keyboard ? { reply_markup: { inline_keyboard: keyboard } } : {}),
  });
}

export function editMessageText(chatId: number, messageId: number, html: string) {
  return call('editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text: html,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
  });
}

export function answerCallbackQuery(id: string, text?: string) {
  return call('answerCallbackQuery', { callback_query_id: id, ...(text ? { text } : {}) });
}

export function sendChatAction(chatId: number, action: 'typing') {
  return call('sendChatAction', { chat_id: chatId, action }).catch(() => undefined);
}

/** Descarga un archivo enviado al bot (p. ej. una nota de voz). */
export async function downloadFile(fileId: string, maxBytes: number): Promise<Uint8Array> {
  const file = await call<{ file_path?: string; file_size?: number }>('getFile', { file_id: fileId });
  if (!file.file_path) throw new Error('Telegram no devolvió la ruta del archivo');
  if (file.file_size && file.file_size > maxBytes) throw new Error('Archivo demasiado grande');
  const response = await fetch(`${API}/file/bot${env.telegramBotToken()}/${file.file_path}`);
  if (!response.ok) throw new Error(`No se pudo descargar el archivo (${response.status})`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > maxBytes) throw new Error('Archivo demasiado grande');
  return bytes;
}
