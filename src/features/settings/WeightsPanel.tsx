import { NumberField } from '@/components/ui/Form';
import { Panel } from '@/components/ui/Panel';
import { CRITERIA, LIMITS } from '@/domain/constants';
import { useAppActions, useSettings } from '@/store/hooks';
import styles from './Settings.module.css';

export function WeightsPanel() {
  const { weights } = useSettings();
  const { updateSettings } = useAppActions();

  return (
    <Panel title="Importancia de cada criterio">
      <p className="muted small">De 0 a 5. Un 0 hace que ese criterio no cuente en la puntuación.</p>
      {CRITERIA.map((c) => (
        <div key={c.key} className={styles.row}>
          <label htmlFor={`weight-${c.key}`}>
            {c.label}
            <small>{c.question}</small>
          </label>
          <NumberField
            id={`weight-${c.key}`}
            {...LIMITS.weight}
            integer
            value={weights[c.key]}
            onValueChange={(v) => updateSettings({ weights: { ...weights, [c.key]: v } })}
          />
        </div>
      ))}
    </Panel>
  );
}
