import { CRITERIA } from '@/domain/constants';
import type { Ratings } from '@/domain/types';
import { cx } from '@/lib/cx';
import styles from './RatingBars.module.css';

/** Mini gráfico de barras con la valoración de cada criterio. */
export function RatingBars({ ratings }: { ratings: Ratings }) {
  return (
    <div className={styles.bars} aria-hidden="true">
      {CRITERIA.map((c) => {
        const value = ratings[c.key];
        return (
          <i
            key={c.key}
            className={cx(styles.bar, !value && styles.empty)}
            style={{ height: `${value ? Math.max(15, value * 20) : 12}%` }}
            title={`${c.label}: ${value ? `${value}/5` : 'sin puntuar'}`}
          />
        );
      })}
    </div>
  );
}
