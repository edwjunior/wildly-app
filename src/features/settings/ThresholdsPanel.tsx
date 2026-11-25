import { NumberField } from '@/components/ui/Form';
import { Panel } from '@/components/ui/Panel';
import { LIMITS } from '@/domain/constants';
import type { Settings } from '@/domain/types';
import { useAppActions, useSettings } from '@/store/hooks';
import styles from './Settings.module.css';

type NumericKey = 'projectThreshold' | 'discardThreshold' | 'coolingDays';

const ROWS: { key: NumericKey; label: string; hint: string; limits: { min: number; max: number } }[] = [
  {
    key: 'projectThreshold',
    label: 'Candidata a proyecto desde',
    hint: 'Puntuación de 0 a 100',
    limits: LIMITS.threshold,
  },
  {
    key: 'discardThreshold',
    label: 'Pasajera por debajo de',
    hint: 'Puntuación de 0 a 100',
    limits: LIMITS.threshold,
  },
  {
    key: 'coolingDays',
    label: 'Días de enfriamiento',
    hint: 'Cuánto reposa una idea antes de preguntarte si sigue viva',
    limits: LIMITS.coolingDays,
  },
];

export function ThresholdsPanel() {
  const settings = useSettings();
  const { updateSettings } = useAppActions();

  return (
    <Panel title="Cuándo es proyecto y cuándo es pasajera">
      {ROWS.map((row) => (
        <div key={row.key} className={styles.row}>
          <label htmlFor={`threshold-${row.key}`}>
            {row.label}
            <small>{row.hint}</small>
          </label>
          <NumberField
            id={`threshold-${row.key}`}
            {...row.limits}
            integer
            value={settings[row.key]}
            onValueChange={(v) => updateSettings({ [row.key]: v } as Partial<Settings>)}
          />
        </div>
      ))}
    </Panel>
  );
}
