import { useState } from 'react';
import { Button, buttonClass } from '@/components/ui/Button';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { TextArea } from '@/components/ui/Form';
import { Panel } from '@/components/ui/Panel';
import { toDateKey } from '@/lib/dates';
import { useAppActions, useAppData } from '@/store/hooks';
import styles from './Settings.module.css';

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export function DataPanel() {
  const data = useAppData();
  const { importData, resetAll } = useAppActions();
  const [pasted, setPasted] = useState('');
  const [message, setMessage] = useState('');

  const serialize = () => JSON.stringify(data, null, 2);

  const importText = (text: string) => {
    try {
      importData(JSON.parse(text));
      setPasted('');
      setMessage('Copia importada.');
    } catch {
      setMessage('No se pudo importar: el contenido no es una copia válida.');
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([serialize()], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `wildly-copia-${toDateKey(new Date())}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Copia descargada.');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(serialize());
      setMessage('Copia copiada al portapapeles.');
    } catch {
      setMessage('Tu navegador no permite copiar automáticamente. Usa «Descargar copia».');
    }
  };

  return (
    <Panel title="Tus datos">
      <p className="muted small">
        Se guardan solos en este dispositivo. Descarga una copia de vez en cuando o úsala para pasar tus ideas
        a otro dispositivo.
      </p>
      <div className={styles.actions}>
        <Button onClick={download}>Descargar copia</Button>
        <Button onClick={() => void copy()}>Copiar al portapapeles</Button>
        <label className={buttonClass()}>
          Importar archivo
          <input
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              if (file.size > MAX_IMPORT_BYTES) {
                setMessage('El archivo es demasiado grande para ser una copia.');
                return;
              }
              void file.text().then(importText);
            }}
          />
        </label>
      </div>
      <TextArea
        rows={3}
        value={pasted}
        onChange={(e) => setPasted(e.target.value)}
        placeholder="…o pega aquí el texto de una copia"
        aria-label="Importar copia desde texto"
      />
      <div className={styles.actions}>
        <Button onClick={() => importText(pasted)} disabled={!pasted.trim()}>
          Importar texto
        </Button>
        <ConfirmButton
          confirmLabel="Pulsa otra vez para borrar todo"
          onConfirm={() => {
            resetAll();
            setMessage('Datos borrados.');
          }}
        >
          Borrar todo
        </ConfirmButton>
      </div>
      <p className="muted small" role="status">
        {message}
      </p>
    </Panel>
  );
}
