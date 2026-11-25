import { Field, NumberField, Select } from '@/components/ui/Form';
import { Panel } from '@/components/ui/Panel';
import { DAY_NAMES, DAY_SHORT_NAMES, LIMITS } from '@/domain/constants';
import { weeklyCapacitySlots } from '@/domain/planner';
import { formatSlots } from '@/lib/format';
import { useAppActions, useSettings } from '@/store/hooks';
import styles from './Settings.module.css';

export function TimePanel() {
  const settings = useSettings();
  const { updateSettings } = useAppActions();
  const { hoursPerDay, review } = settings;

  return (
    <Panel title="Tu tiempo semanal">
      <p className="muted small">
        Horas que puedes dedicar a tus ideas cada día. Es el total que se reparte entre tus proyectos.
      </p>
      <div className={styles.days}>
        {DAY_SHORT_NAMES.map((name, day) => (
          <label key={name} htmlFor={`hours-${day}`}>
            {name}
            <NumberField
              id={`hours-${day}`}
              {...LIMITS.hoursPerDay}
              value={hoursPerDay[day] ?? 0}
              onValueChange={(v) =>
                updateSettings({ hoursPerDay: hoursPerDay.map((h, i) => (i === day ? v : h)) })
              }
            />
          </label>
        ))}
      </div>
      <p>
        Total: <b className="num">{formatSlots(weeklyCapacitySlots(settings))}</b>
      </p>
      <div className={styles.two}>
        <Field label="Revisión de ideas (horas)" htmlFor="review-hours">
          <NumberField
            id="review-hours"
            {...LIMITS.reviewHours}
            value={review.hours}
            onValueChange={(hours) => updateSettings({ review: { ...review, hours } })}
          />
        </Field>
        <Field label="Día de la revisión" htmlFor="review-day">
          <Select
            id="review-day"
            value={review.day}
            onChange={(e) => updateSettings({ review: { ...review, day: Number(e.target.value) } })}
          >
            {DAY_NAMES.map((name, day) => (
              <option key={name} value={day}>
                {name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <p className="muted small">Un hueco fijo para puntuar la bandeja y decidir qué sigue viva.</p>
    </Panel>
  );
}
