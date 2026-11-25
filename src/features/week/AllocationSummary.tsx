import { Panel } from '@/components/ui/Panel';
import { ideaColor } from '@/domain/ideas';
import type { WeeklyPlan } from '@/domain/planner';
import { formatSlots, plural } from '@/lib/format';
import { colorVar } from '@/lib/style';
import styles from './AllocationSummary.module.css';

export function AllocationSummary({ plan }: { plan: WeeklyPlan }) {
  const total = plan.availableSlots;
  const count = plan.allocation.length;

  return (
    <Panel
      title={`Reparto de ${formatSlots(total)} entre ${count} ${plural(count, 'proyecto', 'proyectos')}`}
    >
      <div className={styles.bar} role="img" aria-label="Reparto de horas por proyecto">
        {plan.allocation.map((a) => (
          <span
            key={a.idea.id}
            style={{ flex: `${a.slots} 1 0`, background: ideaColor(a.idea) }}
            title={`${a.idea.title}: ${formatSlots(a.slots)}`}
          />
        ))}
      </div>
      <ul className={styles.legend}>
        {plan.allocation.map((a) => (
          <li key={a.idea.id} style={colorVar(ideaColor(a.idea))}>
            <i className={styles.dot} />
            <b>{a.idea.title}</b>
            <span className="muted num">
              {formatSlots(a.slots)} · {total ? Math.round((a.slots / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
