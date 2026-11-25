import { getAccessToken } from './auth';

export interface TranscribedIdea {
  transcript: string;
  title: string;
  description: string;
}

/** Envía una grabación a /api/transcribe y devuelve la idea transcrita. */
export async function transcribeAudio(audio: Blob): Promise<TranscribedIdea> {
  const token = await getAccessToken();
  if (!token) throw new Error('Inicia sesión en Ajustes para usar la voz.');

  const response = await fetch('/api/transcribe', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': audio.type.split(';')[0] || 'audio/webm',
    },
    body: audio,
  });
  const body = (await response.json().catch(() => null)) as
    (Partial<TranscribedIdea> & { error?: string }) | null;
  if (!response.ok || !body) throw new Error(body?.error ?? 'No se pudo transcribir el audio.');
  return {
    transcript: body.transcript ?? '',
    title: body.title ?? '',
    description: body.description ?? '',
  };
}
