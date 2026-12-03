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
  // 404/405 sin JSON: el servidor no tiene el endpoint (típico con `pnpm run dev`, que sólo sirve la web).
  if (!body && (response.status === 404 || response.status === 405)) {
    throw new Error(
      import.meta.env.DEV
        ? 'Las funciones de servidor no están activas en local. Arranca la app con «npx vercel dev» en lugar de «pnpm run dev».'
        : 'El servicio de transcripción no está disponible en este momento.',
    );
  }
  if (!response.ok || !body) throw new Error(body?.error ?? 'No se pudo transcribir el audio.');
  return {
    transcript: body.transcript ?? '',
    title: body.title ?? '',
    description: body.description ?? '',
  };
}
