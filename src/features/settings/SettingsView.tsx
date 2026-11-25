import { AccountPanel } from './AccountPanel';
import { AllocationPanel } from './AllocationPanel';
import { DataPanel } from './DataPanel';
import { IntegrationsPanels } from './IntegrationsPanel';
import { ThresholdsPanel } from './ThresholdsPanel';
import { TimePanel } from './TimePanel';
import { WeightsPanel } from './WeightsPanel';
import styles from './Settings.module.css';

export function SettingsView() {
  return (
    <section className={styles.grid}>
      <AccountPanel />
      <IntegrationsPanels />
      <TimePanel />
      <AllocationPanel />
      <WeightsPanel />
      <ThresholdsPanel />
      <DataPanel />
    </section>
  );
}
