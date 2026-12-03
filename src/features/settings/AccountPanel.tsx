import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Field, TextInput } from '@/components/ui/Form';
import { Panel } from '@/components/ui/Panel';
import { sendLoginCode, signOut, verifyLoginCode } from '@/services/auth';
import { useSessionStore, type SyncStatus } from '@/store/sessionStore';
import styles from './Settings.module.css';

const SYNC_LABELS: Record<SyncStatus, string> = {
  idle: 'Preparando la sincronización…',
  syncing: 'Sincronizando…',
  synced: 'Todo sincronizado.',
  offline: 'Sin conexión. Los cambios se enviarán al recuperarla.',
  error: 'No se pudo sincronizar. Se reintentará automáticamente.',
};

export function AccountPanel() {
  const { auth, user, sync, syncError } = useSessionStore();

  if (auth === 'disabled') {
    return (
      <Panel title="Cuenta y sincronización">
        <p className="muted small">
          Este despliegue no tiene Supabase configurado: tus datos se guardan sólo en este dispositivo y no
          hay avisos ni dictado por voz.
        </p>
      </Panel>
    );
  }

  if (auth === 'signedIn' && user) {
    return (
      <Panel title="Cuenta y sincronización">
        <p>
          Sesión iniciada como <b>{user.email}</b>
        </p>
        <p className="muted small" role="status">
          {SYNC_LABELS[sync]}
        </p>
        {sync === 'error' && syncError && <p className="small">Detalle: {syncError}</p>}
        <div className={styles.actions}>
          <Button onClick={() => void signOut()}>Cerrar sesión</Button>
        </div>
      </Panel>
    );
  }

  return (
    <Panel title="Cuenta y sincronización">
      <p className="muted small">
        Inicia sesión para tener tus ideas en el móvil y en el ordenador, dictarlas por voz y recibir avisos.
        Lo que ya tienes en este dispositivo se sube a tu cuenta.
      </p>
      {auth === 'loading' ? <p className="muted small">Comprobando la sesión…</p> : <LoginForm />}
    </Panel>
  );
}

function LoginForm() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMessage('');
    try {
      await fn();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Algo ha fallado. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  if (step === 'email') {
    return (
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await sendLoginCode(email.trim());
            setStep('code');
          });
        }}
      >
        <Field label="Email" htmlFor="login-email">
          <TextInput
            id="login-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <div className={styles.actions}>
          <Button type="submit" variant="primary" disabled={busy || !email.trim()}>
            Enviarme un código
          </Button>
        </div>
        {message && <p role="alert">{message}</p>}
      </form>
    );
  }

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => verifyLoginCode(email.trim(), code.trim()));
      }}
    >
      <p className="small">
        Te hemos enviado un código a <b>{email}</b>. Escríbelo aquí (funciona también con la app instalada).
      </p>
      <Field label="Código" htmlFor="login-code">
        <TextInput
          id="login-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6,10}"
          required
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        />
      </Field>
      <div className={styles.actions}>
        <Button type="submit" variant="primary" disabled={busy || code.length < 6}>
          Entrar
        </Button>
        <Button variant="ghost" onClick={() => setStep('email')}>
          Cambiar email
        </Button>
      </div>
      {message && <p role="alert">{message}</p>}
    </form>
  );
}
