import { AppHeader } from '@/components/layout/AppHeader';
import { IdeaModal } from '@/features/idea-detail/IdeaModal';
import { IdeasView } from '@/features/ideas/IdeasView';
import { SettingsView } from '@/features/settings/SettingsView';
import { WeekView } from '@/features/week/WeekView';
import { useRoute, type View } from './router';
import styles from './App.module.css';

/** Registro de vistas: para añadir una nueva, créala en features/ y añádela aquí y en router.ts. */
const VIEWS: Record<View, () => React.JSX.Element> = {
  ideas: IdeasView,
  week: WeekView,
  settings: SettingsView,
};

export function App() {
  const route = useRoute();
  const CurrentView = VIEWS[route.view];

  return (
    <div className={styles.app}>
      <AppHeader view={route.view} />
      <main>
        <CurrentView />
      </main>
      <IdeaModal ideaId={route.ideaId} />
    </div>
  );
}
