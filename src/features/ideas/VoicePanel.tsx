import { useEffect, useRef, useState } from 'react';
import { navigate, viewPath } from '@/app/router';
import { Button } from '@/components/ui/Button';
import { Field, TextArea, TextInput } from '@/components/ui/Form';
import { microphoneErrorMessage, startRecording, type Recording } from '@/lib/recorder';
import { transcribeAudio, type TranscribedIdea } from '@/services/api';
import { useSessionStore } from '@/store/sessionStore';
import styles from './VoicePanel.module.css';

const MAX_SECONDS = 180;

type State =
  | { kind: 'starting' }
  | { kind: 'recording' }
  | { kind: 'transcribing' }
  | { kind: 'review'; result: TranscribedIdea }
  /** `audio`: grabación ya hecha que se puede reenviar sin volver a grabar. */
  | { kind: 'error'; message: string; audio?: Blob };

interface VoicePanelProps {
  onSave: (title: string, description: string) => void;
  onClose: () => void;
  onRetry: () => void;
}

/** Dictar una idea: graba, transcribe en el servidor y deja revisar el resultado antes de guardarlo. */
export function VoicePanel({ onSave, onClose, onRetry }: VoicePanelProps) {
  const signedIn = useSessionStore((s) => s.auth === 'signedIn');
  if (!signedIn) {
    return (
      <div className={styles.panel} role="region" aria-label="Dictar idea">
        <p>Para dictar ideas necesitas iniciar sesión: la transcripción se hace en el servidor.</p>
        <div className={styles.actions}>
          <Button variant="primary" onClick={() => navigate(viewPath('settings'), { replace: true })}>
            Ir a Ajustes
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      </div>
    );
  }
  return <Recorder onSave={onSave} onClose={onClose} onRetry={onRetry} />;
}

function Recorder({ onSave, onClose, onRetry }: VoicePanelProps) {
  const [state, setState] = useState<State>({ kind: 'starting' });
  const [seconds, setSeconds] = useState(0);
  const recording = useRef<Recording | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    let cancelled = false;
    startRecording()
      .then((r) => {
        if (cancelled) return r.cancel();
        recording.current = r;
        setState({ kind: 'recording' });
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ kind: 'error', message: microphoneErrorMessage(error) });
      });
    return () => {
      cancelled = true;
      recording.current?.cancel();
      recording.current = null;
    };
  }, []);

  const transcribe = async (audio: Blob) => {
    setState({ kind: 'transcribing' });
    try {
      const result = await transcribeAudio(audio);
      if (!result.title) {
        setState({ kind: 'error', message: 'No se ha entendido nada en la grabación. Prueba otra vez.' });
        return;
      }
      setTitle(result.title);
      setDescription(result.description);
      setState({ kind: 'review', result });
    } catch (error) {
      // Se conserva la grabación para reintentar sin tener que volver a hablar.
      setState({
        kind: 'error',
        message: error instanceof Error ? error.message : 'No se pudo transcribir.',
        audio,
      });
    }
  };

  const stop = async () => {
    const r = recording.current;
    if (!r) return;
    recording.current = null;
    setState({ kind: 'transcribing' });
    await transcribe(await r.stop());
  };

  const stopRef = useRef(stop);
  useEffect(() => {
    stopRef.current = stop;
  });

  useEffect(() => {
    if (state.kind !== 'recording') return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000);
      setSeconds(elapsed);
      if (elapsed >= MAX_SECONDS) void stopRef.current();
    }, 250);
    return () => window.clearInterval(timer);
  }, [state.kind]);

  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <div className={styles.panel} role="region" aria-label="Dictar idea">
      {(state.kind === 'starting' || state.kind === 'recording') && (
        <div className={styles.recording}>
          <button
            type="button"
            className={styles.stop}
            onClick={() => void stop()}
            disabled={state.kind !== 'recording'}
            aria-label="Terminar grabación"
          >
            <span aria-hidden="true" />
          </button>
          <div>
            <p className={styles.live}>
              <i aria-hidden="true" /> {state.kind === 'recording' ? 'Grabando' : 'Preparando el micrófono…'}
              <span className="num"> {time}</span>
            </p>
            <p className="muted small">Cuenta la idea con tus palabras. Pulsa el botón para terminar.</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancelar
          </Button>
        </div>
      )}

      {state.kind === 'transcribing' && (
        <p className={styles.working} role="status">
          Transcribiendo…
        </p>
      )}

      {state.kind === 'review' && (
        <form
          className={styles.review}
          onSubmit={(e) => {
            e.preventDefault();
            if (title.trim()) onSave(title, description);
          }}
        >
          <Field label="Título" htmlFor="voice-title">
            <TextInput id="voice-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </Field>
          <Field label="Descripción" htmlFor="voice-description">
            <TextArea
              id="voice-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          {state.result.transcript && (
            <details className="small muted">
              <summary>Transcripción completa</summary>
              <p className={styles.transcript}>{state.result.transcript}</p>
            </details>
          )}
          <div className={styles.actions}>
            <Button type="submit" variant="primary" disabled={!title.trim()}>
              Guardar idea
            </Button>
            <Button onClick={onRetry}>Volver a grabar</Button>
            <Button variant="ghost" onClick={onClose}>
              Descartar
            </Button>
          </div>
        </form>
      )}

      {state.kind === 'error' && (
        <>
          <p role="alert">{state.message}</p>
          <div className={styles.actions}>
            {state.audio ? (
              <>
                <Button variant="primary" onClick={() => void transcribe(state.audio!)}>
                  Reintentar transcripción
                </Button>
                <Button onClick={onRetry}>Volver a grabar</Button>
              </>
            ) : (
              <Button variant="primary" onClick={onRetry}>
                Intentar de nuevo
              </Button>
            )}
            <Button variant="ghost" onClick={onClose}>
              Cerrar
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
