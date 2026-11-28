import { HttpError, json, route } from '../server/http.js';
import { log } from '../server/log.js';
import { requireUser } from '../server/supabase.js';
import { MAX_AUDIO_BYTES, transcribeIdea } from '../server/transcription.js';

/** POST /api/transcribe — cuerpo: el audio grabado (Content-Type audio/*). Requiere sesión. */
export const POST = route('/api/transcribe', async (req) => {
  await requireUser(req);
  const length = Number(req.headers.get('content-length') ?? 0);
  if (length > MAX_AUDIO_BYTES) {
    log.warn('transcribe.too_large', { bytes: length });
    throw new HttpError(413, 'La grabación es demasiado larga.');
  }
  const audio = new Uint8Array(await req.arrayBuffer());
  const result = await transcribeIdea(audio, req.headers.get('content-type') ?? '');
  return json(result);
});
