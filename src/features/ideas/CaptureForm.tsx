import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import styles from './CaptureForm.module.css';

interface CaptureFormProps {
  onCreate: (title: string) => void;
  /** Si se pasa, muestra el botón de dictar por voz. */
  onVoice?: () => void;
}

/** Captura rápida: escribir la idea y soltarla, sin filtrarla todavía. */
export function CaptureForm({ onCreate, onVoice }: CaptureFormProps) {
  const [title, setTitle] = useState('');

  return (
    <form
      className={styles.capture}
      onSubmit={(e) => {
        e.preventDefault();
        const value = title;
        setTitle('');
        onCreate(value);
      }}
    >
      <input
        className={styles.input}
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Escribe una idea o díctala"
        autoComplete="off"
        enterKeyHint="done"
        aria-label="Nueva idea"
      />
      {onVoice && !title.trim() ? (
        <Button className={styles.mic} variant="primary" onClick={onVoice} aria-label="Dictar idea por voz">
          <MicIcon />
        </Button>
      ) : (
        <Button type="submit" variant="primary" disabled={!title.trim()}>
          Añadir
        </Button>
      )}
    </form>
  );
}

function MicIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
      <path
        d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
