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

export async function transcribeIdea(audio: Uint8Array, contentType: string): Promise<TranscribedIdea> {
  const mimeType = normalizeAudioMime(contentType);
  const meta = { contentType: contentType.split(';')[0], bytes: audio.byteLength, model: env.geminiModel() };
  if (!mimeType) {
    log.warn('transcribe.unsupported_format', meta);
    throw new HttpError(415, 'Formato de audio no compatible.');
  }
  if (audio.byteLength > MAX_AUDIO_BYTES) throw new HttpError(413, 'La grabación es demasiado larga.');
  if (audio.byteLength < 512) throw new HttpError(400, 'La grabación está vacía.');

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey() });
  const started = Date.now();
  let text: string | undefined;
  try {
    const response = await ai.models.generateContent({
      model: env.geminiModel(),
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { mimeType, data: Buffer.from(audio).toString('base64') } },
            { text: PROMPT },
          ],
        },
      ],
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
    });
    text = response.text;
    log.info('transcribe.gemini', {
      ...meta,
      durationMs: Date.now() - started,
      finishReason: response.candidates?.[0]?.finishReason ?? null,
      promptTokens: response.usageMetadata?.promptTokenCount ?? null,
      outputTokens: response.usageMetadata?.candidatesTokenCount ?? null,
    });
  } catch (error) {
    log.error('transcribe.gemini_failed', { ...meta, durationMs: Date.now() - started, err: error });
    throw new HttpError(
      502,
      'El servicio de transcripción no está disponible ahora. Inténtalo en un momento.',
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
  log.info('transcribe.done', {
    ...meta,
    chars: result.transcript.length,
    empty: !result.title.trim(),
  });
  return {
    transcript: result.transcript.trim(),
    title: result.title.trim().slice(0, 120),
    description: result.description.trim(),
  };
}
