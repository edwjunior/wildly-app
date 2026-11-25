import { navigate, viewPath, VIEW_SLUGS, type View } from '@/app/router';
import { weeklyCapacitySlots } from '@/domain/planner';
import { formatSlots, plural } from '@/lib/format';
import { cx } from '@/lib/cx';
import { useIdeas, useSettings } from '@/store/hooks';
import { useSessionStore, type SyncStatus } from '@/store/sessionStore';
import styles from './AppHeader.module.css';

const TABS: { view: View; label: string }[] = [
  { view: 'ideas', label: 'Ideas' },
  { view: 'week', label: 'Semana' },
  { view: 'settings', label: 'Ajustes' },
];

const SYNC_TEXT: Record<SyncStatus, string> = {
  idle: '',
  syncing: 'Sincronizando…',
  synced: 'Sincronizado',
  offline: 'Sin conexión',
  error: 'Error de sincronización',
};

function SyncBadge() {
  const signedIn = useSessionStore((s) => s.auth === 'signedIn');
  const sync = useSessionStore((s) => s.sync);
  if (!signedIn || !SYNC_TEXT[sync]) return null;
  return (
    <span className={cx(styles.sync, (sync === 'offline' || sync === 'error') && styles.syncWarn)}>
      {' · '}
      {SYNC_TEXT[sync]}
    </span>
  );
}

export function AppHeader({ view }: { view: View }) {
  const ideas = useIdeas();
  const settings = useSettings();
  const active = ideas.filter((i) => i.status === 'project').length;
  const inbox = ideas.filter((i) => i.status === 'inbox').length;

  return (
    <header className={styles.top}>
      <div>
        <h1 className={styles.title}>Organizador de ideas</h1>
        <p className={styles.summary}>
          {active} {plural(active, 'proyecto activo', 'proyectos activos')} · {inbox} en la bandeja ·{' '}
          {formatSlots(weeklyCapacitySlots(settings))} por semana para tus ideas
          <SyncBadge />
        </p>
      </div>
      <nav className={styles.tabs} aria-label="Vistas">
        {TABS.map((tab) => (
          <a
            key={tab.view}
            href={`#/${VIEW_SLUGS[tab.view]}`}
            className={styles.tab}
            aria-current={tab.view === view ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              navigate(viewPath(tab.view), { replace: true });
              window.scrollTo({ top: 0 });
            }}
          >
            {tab.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
