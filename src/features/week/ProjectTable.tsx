import { Pill } from '@/components/ui/Pill';
import { ideaColor } from '@/domain/ideas';
import { totalHoursFor, weekHoursFor } from '@/domain/log';
import { ideaWeight, type WeeklyPlan } from '@/domain/planner';
import { formatHours, formatSlots } from '@/lib/format';
import { colorVar } from '@/lib/style';
import { useLog, useSettings } from '@/store/hooks';
import styles from './ProjectTable.module.css';

export function ProjectTable({ plan, weekKey }: { plan: WeeklyPlan; weekKey: string }) {
  const log = useLog();
  const settings = useSettings();
  const total = plan.availableSlots;
  if (plan.allocation.length === 0 && plan.queue.length === 0) return null;

  return (
    <section className={styles.section}>
      <h2 className={styles.title}>Detalle por proyecto</h2>
      <div className={styles.wrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Proyecto</th>
              <th className={styles.r}>Peso</th>
              <th className={styles.r}>% del tiempo</th>
              <th className={styles.r}>Horas / semana</th>
              <th>Esta semana</th>
              <th className={styles.r}>Total dedicado</th>
            </tr>
          </thead>
          <tbody>
            {plan.allocation.map(({ idea, weight, slots }) => {
              const done = weekHoursFor(log, weekKey, idea.id);
              const pct = slots ? Math.min(100, (done / (slots / 2)) * 100) : 0;
              return (
                <tr key={idea.id} style={colorVar(ideaColor(idea))}>
                  <td>
                    <span className={styles.name}>
                      <i className={styles.dot} />
                      {idea.title}
                    </span>
                  </td>
                  <td className={styles.r}>{Math.round(weight)}</td>
                  <td className={styles.r}>{total ? `${Math.round((slots / total) * 100)}%` : '–'}</td>
                  <td className={styles.r}>{formatSlots(slots)}</td>
                  <td>
                    <div className={styles.progress} title={`${formatHours(done)} de ${formatSlots(slots)}`}>
                      <i style={{ width: `${pct}%` }} />
                    </div>
                    <span className="muted small num">{formatHours(done)} hechas</span>
                  </td>
                  <td className={styles.r}>{formatHours(totalHoursFor(log, idea.id))}</td>
                </tr>
              );
            })}
            {plan.queue.map((idea) => (
              <tr key={idea.id}>
                <td>
                  {idea.title} <Pill tone="warn">En cola</Pill>
                </td>
                <td className={styles.r}>{Math.round(ideaWeight(idea, settings))}</td>
                <td className={styles.r}>0%</td>
                <td className={styles.r}>0 h</td>
                <td className="muted small">Sin horas esta semana</td>
                <td className={styles.r}>{formatHours(totalHoursFor(log, idea.id))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
