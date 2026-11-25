import { cx } from '@/lib/cx';
import styles from './ChoiceGroup.module.css';

export interface ChoiceOption<T> {
  value: T;
  label: string;
  ariaLabel?: string;
}

interface ChoiceGroupProps<T> {
  options: readonly ChoiceOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  ariaLabel: string;
  /** segmented: pestañas compactas · grid: casillas iguales en fila · pills: botones que saltan de línea */
  variant?: 'segmented' | 'grid' | 'pills';
  className?: string;
}

/** Grupo de opciones excluyentes (radiogroup) con aspecto de botones. */
export function ChoiceGroup<T extends string | number | boolean>({
  options,
  value,
  onChange,
  ariaLabel,
  variant = 'pills',
  className,
}: ChoiceGroupProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cx(styles.group, styles[variant], className)}
      style={variant === 'grid' ? { gridTemplateColumns: `repeat(${options.length}, 1fr)` } : undefined}
    >
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          aria-label={option.ariaLabel}
          className={styles.option}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
