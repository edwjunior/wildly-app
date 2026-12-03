import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env } from './env.js';
import { HttpError } from './http.js';
import { log } from './log.js';

/**
 * Transcripción de notas de voz con la API de Gemini (capa gratuita de Google AI Studio).
 * Devuelve la transcripción literal y, a partir de ella, un título y una descripción.
 */

export const MAX_AUDIO_BYTES = 4 * 1024 * 1024;

export interface TranscribedIdea {
  transcript: string;
  title: string;
  description: string;
}

/** Tipos que acepta Gemini, a partir de lo que graban los navegadores y Telegram. */
const MIME_MAP: Record<string, string> = {
  'audio/webm': 'audio/webm',
  'video/webm': 'audio/webm',
  'audio/ogg': 'audio/ogg',
  'audio/opus': 'audio/opus',
  'audio/mp4': 'audio/m4a',
  'audio/m4a': 'audio/m4a',
  'audio/x-m4a': 'audio/m4a',
  'audio/aac': 'audio/aac',
  'audio/mpeg': 'audio/mpeg',
  'audio/mp3': 'audio/mp3',
  'audio/wav': 'audio/wav',
  'audio/x-wav': 'audio/wav',
};

export function normalizeAudioMime(contentType: string): string | null {
  const base = contentType.split(';')[0]?.trim().toLowerCase() ?? '';
  return MIME_MAP[base] ?? null;
}

const PROMPT = `Eres el asistente de captura de una app personal de ideas. El audio es una nota de voz en la que la persona cuenta una idea (normalmente en español).

1. "transcript": transcribe literalmente lo que se dice, en el idioma original, con puntuación correcta. Quita muletillas y repeticiones evidentes, pero no cambies el sentido.
2. "title": un título breve (máximo 80 caracteres) que nombre la idea. Sin punto final.
3. "description": de 1 a 3 frases que resuman qué es la idea y para quién, usando sólo lo que se dice en el audio. No inventes detalles.

Si el audio no contiene voz inteligible, devuelve los tres campos vacíos.`;

const ResultSchema = z.object({
  transcript: z.string().default(''),
  title: z.string().default(''),
  description: z.string().default(''),
});

/** Errores transitorios de Gemini: saturación (503), fallos internos o de red. */
const TRANSIENT = new Set([500, 502, 503, 504]);
const MAX_TOTAL_MS = 40_000;
const RETRY_DELAY_MS = 1000;

export function errorStatus(error: unknown): number | null {
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === 'number' ? status : null;
}

export interface FallbackOptions {
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  maxTotalMs?: number;
}

/**
 * Prueba los modelos en orden:
 * - saturado o fallo interno/de red (5xx, sin estado): reintenta una vez tras una breve espera
 *   y, si sigue fallando, pasa al siguiente modelo;
 * - sin cuota (429) o modelo inexistente (404): pasa directamente al siguiente;
 * - cualquier otro error (p. ej. 400, audio no válido): se lanza sin reintentar.
 * Nunca supera `maxTotalMs` en total, para no agotar el tiempo de la función.
 */
export async function withModelFallback<T>(
  models: readonly string[],
  call: (model: string) => Promise<T>,
  {
    sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
    now = Date.now,
    maxTotalMs = MAX_TOTAL_MS,
  }: FallbackOptions = {},
): Promise<{ result: T; model: string; attempts: number }> {
  const deadline = now() + maxTotalMs;
  let attempts = 0;
  let lastError: unknown = new Error('No hay modelos de transcripción configurados.');

  for (const model of models) {
    for (let retry = 0; retry < 2; retry++) {
      if (attempts > 0 && now() >= deadline) throw lastError;
      attempts++;
      try {
        return { result: await call(model), model, attempts };
      } catch (error) {
        lastError = error;
        const status = errorStatus(error);
        log.warn('transcribe.attempt_failed', {
          model,
          attempt: attempts,
          status,
          reason: error instanceof Error ? error.message.slice(0, 300) : String(error),
        });
        if (status === 404 || status === 429) break;
        if (status !== null && !TRANSIENT.has(status)) throw error;
        if (retry === 0) await sleep(RETRY_DELAY_MS);
      }
    }
  }
  throw lastError;
}

export async function transcribeIdea(audio: Uint8Array, contentType: string): Promise<TranscribedIdea> {
  const mimeType = normalizeAudioMime(contentType);
  const models = env.geminiModels();
  const meta = { contentType: contentType.split(';')[0], bytes: audio.byteLength };
  if (!mimeType) {
    log.warn('transcribe.unsupported_format', meta);
    throw new HttpError(415, 'Formato de audio no compatible.');
  }
  if (audio.byteLength > MAX_AUDIO_BYTES) throw new HttpError(413, 'La grabación es demasiado larga.');
  if (audio.byteLength < 512) throw new HttpError(400, 'La grabación está vacía.');

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey() });
  const data = Buffer.from(audio).toString('base64');
  const started = Date.now();
  let text: string | undefined;
  try {
    const {
      result: response,
      model,
      attempts,
    } = await withModelFallback(models, (model) =>
      ai.models.generateContent({
        model,
        contents: [{ role: 'user', parts: [{ inlineData: { mimeType, data } }, { text: PROMPT }] }],
        config: {
          responseMimeType: 'application/json',
          responseJsonSchema: {
            type: 'object',
            properties: {
              transcript: { type: 'string' },
              title: { type: 'string' },
              description: { type: 'string' },
            },
            required: ['transcript', 'title', 'description'],
          },
        },
      }),
    );
    text = response.text;
    log.info('transcribe.gemini', {
      ...meta,
      model,
      attempts,
      durationMs: Date.now() - started,
      finishReason: response.candidates?.[0]?.finishReason ?? null,
      promptTokens: response.usageMetadata?.promptTokenCount ?? null,
      outputTokens: response.usageMetadata?.candidatesTokenCount ?? null,
    });
  } catch (error) {
    const status = errorStatus(error);
    log.error('transcribe.gemini_failed', {
      ...meta,
      models,
      status,
      durationMs: Date.now() - started,
      err: error,
    });
    throw new HttpError(
      502,
      status === 429
        ? 'Se ha agotado la cuota gratuita de transcripción por ahora. Inténtalo más tarde.'
        : 'El servicio de transcripción está saturado ahora mismo. Vuelve a intentarlo en un momento.',
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text ?? '');
  } catch {
    log.error('transcribe.invalid_json', { ...meta, responseChars: text?.length ?? 0 });
    throw new HttpError(502, 'La transcripción llegó con un formato inesperado.');
  }
  const result = ResultSchema.parse(parsed);
  log.info('transcribe.done', { ...meta, chars: result.transcript.length, empty: !result.title.trim() });
  return {
    transcript: result.transcript.trim(),
    title: result.title.trim().slice(0, 120),
    description: result.description.trim(),
  };
}
