import { useState } from 'react';
import { navigate, viewPath } from '@/app/router';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { REVIEW_BLOCK_ID } from '@/domain/constants';
import { addDays, startOfWeek, toDateKey } from '@/lib/dates';
import { useSettings, useWeeklyPlan } from '@/store/hooks';
import { AllocationSummary } from './AllocationSummary';
import { DayColumn, type DayBlock } from './DayColumn';
import { ProjectTable } from './ProjectTable';
import { WeekHeader } from './WeekHeader';
import styles from './WeekView.module.css';

export function WeekView() {
  const [offset, setOffset] = useState(0);
  const plan = useWeeklyPlan();
  const settings = useSettings();

  const monday = startOfWeek(offset);
  const weekKey = toDateKey(monday);
  const todayKey = toDateKey(new Date());

  const blocksForDay = (day: number): DayBlock[] => [
    ...(plan.review.day === day && plan.review.slots > 0
      ? [{ ideaId: REVIEW_BLOCK_ID, slots: plan.review.slots }]
      : []),
    ...plan.blocks.filter((b) => b.day === day),
  ];

  return (
    <section>
      <WeekHeader offset={offset} monday={monday} onChange={setOffset} />

      {plan.allocation.length === 0 ? (
        <EmptyState>
          <p>Aún no hay proyectos activos, así que no hay nada que repartir.</p>
          <p className="small">
            Puntúa tus ideas, pasa a Proyecto las que lo merezcan y aquí aparecerá tu semana.
          </p>
          <Button variant="primary" onClick={() => navigate(viewPath('ideas'), { replace: true })}>
            Ir a mis ideas
          </Button>
        </EmptyState>
      ) : (
        <AllocationSummary plan={plan} />
      )}

      <div className={styles.week}>
        {settings.hoursPerDay.map((hours, day) => {
          const date = addDays(monday, day);
          return (
            <DayColumn
              key={day}
              day={day}
              date={date}
              isToday={toDateKey(date) === todayKey}
              capacityHours={hours}
              blocks={blocksForDay(day)}
              weekKey={weekKey}
            />
          );
        })}
      </div>

      <ProjectTable plan={plan} weekKey={weekKey} />

      <p className="muted small">
        El plan se calcula con tus ideas y ajustes actuales. Marca cada bloque cuando lo hagas para ir sumando
        horas dedicadas.
      </p>
    </section>
  );
}
