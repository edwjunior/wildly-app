import { STATUS_LABELS } from '@/domain/constants';
import { IDEA_STATUSES, type IdeaStatus } from '@/domain/types';
import styles from './StatusFilters.module.css';

export type StatusFilter = IdeaStatus | 'all';

const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'Todas' },
  ...IDEA_STATUSES.map((s) => ({ key: s, label: STATUS_LABELS[s] })),
];

interface StatusFiltersProps {
  value: StatusFilter;
  counts: Record<StatusFilter, number>;
  onChange: (value: StatusFilter) => void;
}

export function StatusFilters({ value, counts, onChange }: StatusFiltersProps) {
  return (
    <div className={styles.filters} role="group" aria-label="Filtrar por estado">
      {FILTERS.map((f) => (
        <button
          key={f.key}
          type="button"
          className={styles.chip}
          aria-pressed={value === f.key}
          onClick={() => onChange(f.key)}
        >
          {f.label}
          <b>{counts[f.key]}</b>
        </button>
      ))}
    </div>
  );
}
