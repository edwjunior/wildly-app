import { HttpError, handle, json } from '../server/http.js';
import { requireUser } from '../server/supabase.js';
import { MAX_AUDIO_BYTES, transcribeIdea } from '../server/transcription.js';

/** POST /api/transcribe — cuerpo: el audio grabado (Content-Type audio/*). Requiere sesión. */
export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    await requireUser(req);
    const length = Number(req.headers.get('content-length') ?? 0);
    if (length > MAX_AUDIO_BYTES) throw new HttpError(413, 'La grabación es demasiado larga.');
    const audio = new Uint8Array(await req.arrayBuffer());
    const result = await transcribeIdea(audio, req.headers.get('content-type') ?? '');
    return json(result);
  });
}
