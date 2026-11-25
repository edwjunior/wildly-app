import { ChoiceGroup } from '@/components/ui/ChoiceGroup';
import { Panel } from '@/components/ui/Panel';
import { CRITERIA } from '@/domain/constants';
import type { Idea } from '@/domain/types';
import { useAppActions, useSettings } from '@/store/hooks';
import styles from './CriteriaPanel.module.css';

const SCALE = [1, 2, 3, 4, 5] as const;

export function CriteriaPanel({ idea }: { idea: Idea }) {
  const { weights } = useSettings();
  const { rateIdea } = useAppActions();

  return (
    <Panel title="Puntúa de 1 a 5">
      {CRITERIA.map((c) => (
        <div key={c.key} className={styles.criterion}>
          <div className={styles.head}>
            <b>{c.label}</b>
            <span className="muted small">Peso {weights[c.key]}</span>
          </div>
          <p className="muted small">{c.question}</p>
          <ChoiceGroup
            variant="grid"
            ariaLabel={c.label}
            options={SCALE.map((n) => ({ value: n, label: String(n), ariaLabel: `${c.label} ${n}` }))}
            value={idea.ratings[c.key] || null}
            onChange={(n) => rateIdea(idea.id, c.key, n)}
          />
          <div className={styles.scale}>
            <span>{c.low}</span>
            <span>{c.high}</span>
          </div>
        </div>
      ))}
    </Panel>
  );
}
