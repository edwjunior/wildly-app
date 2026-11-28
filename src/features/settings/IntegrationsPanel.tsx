import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { Field, TextInput } from '@/components/ui/Form';
import { Panel } from '@/components/ui/Panel';
import { calendarUrl, profileApi, type Profile } from '@/services/profile';
import { telegramBotUsername } from '@/services/supabase';
import { reportError } from '@/services/telemetry';
import { useAppActions, useSettings } from '@/store/hooks';
import { useSessionStore } from '@/store/sessionStore';
import styles from './Settings.module.css';

/** Avisos por Telegram y calendario. Sólo con sesión iniciada. */
export function IntegrationsPanels() {
  const userId = useSessionStore((s) => (s.auth === 'signedIn' ? s.user?.id : undefined));
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(
    () =>
      userId
        ? profileApi.get(userId).then(
            (p) => {
              setProfile(p);
              setError('');
            },
            (error: unknown) => {
              reportError(error, 'profile.load');
              setError('No se pudo cargar la configuración de tu cuenta.');
            },
          )
        : Promise.resolve(),
    [userId],
  );

  useEffect(() => {
    void reload();
    // Al volver de Telegram, refrescamos para mostrar el chat ya conectado.
    const onVisible = () => document.visibilityState === 'visible' && void reload();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [reload]);

  if (!userId) return null;
  if (!profile) {
    return (
      <Panel title="Avisos y calendario">
        <p className="muted small">{error || 'Cargando…'}</p>
      </Panel>
    );
  }

  return (
    <>
      <TelegramPanel userId={userId} profile={profile} onChange={reload} />
      <CalendarPanel userId={userId} profile={profile} onChange={reload} />
    </>
  );
}

interface PanelProps {
  userId: string;
  profile: Profile;
  onChange: () => Promise<void>;
}

function TelegramPanel({ userId, profile, onChange }: PanelProps) {
  const [message, setMessage] = useState('');

  if (!telegramBotUsername) {
    return (
      <Panel title="Avisos por Telegram">
        <p className="muted small">El bot de Telegram no está configurado en este despliegue.</p>
      </Panel>
    );
  }

  const connect = async () => {
    try {
      const link = await profileApi.createTelegramLink(userId, telegramBotUsername);
      window.open(link, '_blank', 'noopener');
      setMessage(
        'Pulsa «Iniciar» en Telegram. Cuando vuelvas aquí aparecerá como conectado (el enlace caduca en 15 minutos).',
      );
    } catch (error) {
      reportError(error, 'telegram.link');
      setMessage('No se pudo generar el enlace. Inténtalo de nuevo.');
    }
  };

  return (
    <Panel title="Avisos por Telegram">
      <p className="muted small">
        Cada mañana te escribe con los bloques del día, ideas que conviene revisar y preguntas para
        detallarlas. También puedes mandarle ideas por texto o nota de voz.
      </p>
      {profile.telegramLinked ? (
        <>
          <p>
            <b>Conectado</b> con @{telegramBotUsername}
          </p>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={profile.agentEnabled}
              onChange={(e) => {
                void profileApi.setAgentEnabled(userId, e.target.checked).then(onChange);
              }}
            />
            Recibir los avisos diarios del agente
          </label>
          <div className={styles.actions}>
            <ConfirmButton
              size="sm"
              confirmLabel="Pulsa otra vez para desconectar"
              onConfirm={() => void profileApi.unlinkTelegram().then(onChange)}
            >
              Desconectar Telegram
            </ConfirmButton>
          </div>
        </>
      ) : (
        <div className={styles.actions}>
          <Button variant="primary" onClick={() => void connect()}>
            Conectar Telegram
          </Button>
          <Button onClick={() => void onChange()}>Comprobar</Button>
        </div>
      )}
      {message && !profile.telegramLinked && <p className="muted small">{message}</p>}
    </Panel>
  );
}

function CalendarPanel({ userId, profile, onChange }: PanelProps) {
  const settings = useSettings();
  const { updateSettings } = useAppActions();
  const [message, setMessage] = useState('');
  const url = profile.calendarToken ? calendarUrl(profile.calendarToken) : null;

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setMessage('Enlace copiado.');
    } catch {
      setMessage('Selecciona el enlace y cópialo a mano.');
    }
  };

  return (
    <Panel title="Calendario">
      <p className="muted small">
        Tus bloques de esta semana y la siguiente, con aviso 10 minutos antes, en Google Calendar o Apple
        Calendar. Es un enlace privado: no lo compartas.
      </p>
      <Field
        label="Hora de inicio de los bloques"
        htmlFor="block-start"
        hint="Los bloques de cada día se colocan seguidos a partir de esta hora."
      >
        <TextInput
          id="block-start"
          type="time"
          step={900}
          value={settings.blockStartTime}
          onChange={(e) => {
            if (/^\d{2}:\d{2}$/.test(e.target.value)) updateSettings({ blockStartTime: e.target.value });
          }}
        />
      </Field>
      {url ? (
        <>
          <TextInput
            readOnly
            value={url}
            aria-label="Enlace del calendario"
            onFocus={(e) => e.target.select()}
          />
          <div className={styles.actions}>
            <Button onClick={() => void copy()}>Copiar enlace</Button>
            <a className={styles.link} href={url.replace(/^https?:/, 'webcal:')}>
              Añadir a Apple Calendar
            </a>
            <ConfirmButton
              size="sm"
              confirmLabel="El enlace anterior dejará de funcionar"
              onConfirm={() => void profileApi.regenerateCalendarToken(userId).then(onChange)}
            >
              Regenerar
            </ConfirmButton>
          </div>
          <p className="muted small">
            En Google Calendar: Otros calendarios → «+» → Desde URL, y pega el enlace. Google lo actualiza
            cada pocas horas.
          </p>
        </>
      ) : (
        <div className={styles.actions}>
          <Button
            variant="primary"
            onClick={() =>
              void profileApi
                .regenerateCalendarToken(userId)
                .then(onChange)
                .catch(() => setMessage('No se pudo crear el enlace.'))
            }
          >
            Crear enlace de calendario
          </Button>
        </div>
      )}
      {message && <p className="muted small">{message}</p>}
    </Panel>
  );
}
