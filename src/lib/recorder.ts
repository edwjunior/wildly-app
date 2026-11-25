/** Grabación de audio con MediaRecorder (Chrome/Android graba WebM; Safari/iOS, MP4). */

const PREFERRED_TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'];

export interface Recording {
  /** Detiene la grabación y devuelve el audio. */
  stop: () => Promise<Blob>;
  /** Detiene la grabación y descarta el audio. */
  cancel: () => void;
}

export function isRecordingSupported(): boolean {
  return typeof window !== 'undefined' && 'MediaRecorder' in window && !!navigator.mediaDevices?.getUserMedia;
}

export async function startRecording(): Promise<Recording> {
  if (!window.isSecureContext) throw new Error('insecure-context');
  if (!isRecordingSupported()) throw new Error('unsupported');

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
  });
  const mimeType = PREFERRED_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
  const recorder = new MediaRecorder(stream, {
    ...(mimeType ? { mimeType } : {}),
    audioBitsPerSecond: 32_000,
  });
  const chunks: Blob[] = [];
  recorder.addEventListener('dataavailable', (e) => {
    if (e.data.size) chunks.push(e.data);
  });

  const finished = new Promise<Blob>((resolve) => {
    recorder.addEventListener('stop', () => {
      stream.getTracks().forEach((t) => t.stop());
      resolve(new Blob(chunks, { type: recorder.mimeType || mimeType || 'audio/webm' }));
    });
  });
  recorder.start(1000);

  return {
    stop: () => {
      if (recorder.state !== 'inactive') recorder.stop();
      return finished;
    },
    cancel: () => {
      if (recorder.state !== 'inactive') recorder.stop();
      chunks.length = 0;
    },
  };
}

/** Mensaje comprensible para los errores típicos al pedir el micrófono. */
export function microphoneErrorMessage(error: unknown): string {
  const name = error instanceof Error ? error.name : '';
  const message = error instanceof Error ? error.message : '';
  if (message === 'insecure-context') return 'La grabación necesita una conexión segura (HTTPS).';
  if (message === 'unsupported') return 'Este navegador no permite grabar audio.';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'No hay permiso para usar el micrófono. Actívalo en los ajustes del navegador y vuelve a intentarlo.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return 'No se ha encontrado ningún micrófono.';
  if (name === 'NotReadableError') return 'El micrófono está siendo usado por otra app.';
  return 'No se pudo empezar a grabar.';
}
