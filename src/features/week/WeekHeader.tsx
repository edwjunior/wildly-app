import { Button } from '@/components/ui/Button';
import { addDays, formatDate } from '@/lib/dates';
import styles from './WeekHeader.module.css';

interface WeekHeaderProps {
  offset: number;
  monday: Date;
  onChange: (offset: number) => void;
}

function weekTitle(offset: number, monday: Date): string {
  if (offset === 0) return 'Esta semana';
  if (offset === 1) return 'Semana que viene';
  if (offset === -1) return 'Semana pasada';
  return `Semana del ${formatDate(monday, { day: 'numeric', month: 'short' })}`;
}

export function WeekHeader({ offset, monday, onChange }: WeekHeaderProps) {
  const sunday = addDays(monday, 6);
  const range = `${formatDate(monday, { day: 'numeric', month: 'short' })} – ${formatDate(sunday, { day: 'numeric', month: 'short', year: 'numeric' })}`;

  return (
    <div className={styles.bar}>
      <div className={styles.heading}>
        <h2 className={styles.title}>{weekTitle(offset, monday)}</h2>
        <span className="muted small">{range}</span>
      </div>
      <div className={styles.nav}>
        <Button size="sm" aria-label="Semana anterior" onClick={() => onChange(offset - 1)}>
          ‹ Anterior
        </Button>
        <Button size="sm" onClick={() => onChange(0)} disabled={offset === 0}>
          Hoy
        </Button>
        <Button size="sm" aria-label="Semana siguiente" onClick={() => onChange(offset + 1)}>
          Siguiente ›
        </Button>
      </div>
    </div>
  );
}
