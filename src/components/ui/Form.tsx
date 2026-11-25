import {
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { clamp } from '@/lib/format';
import { cx } from '@/lib/cx';
import styles from './Form.module.css';

interface FieldProps {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  children: ReactNode;
}

/** Etiqueta + control + texto de ayuda. */
export function Field({ label, htmlFor, hint, children }: FieldProps) {
  return (
    <div className={styles.field}>
      {htmlFor ? (
        <label className={styles.label} htmlFor={htmlFor}>
          {label}
        </label>
      ) : (
        <span className={styles.label}>{label}</span>
      )}
      {children}
      {hint && <p className="muted small">{hint}</p>}
    </div>
  );
}

export function TextInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input type="text" className={cx(styles.input, className)} {...rest} />;
}

export function TextArea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(styles.input, styles.textarea, className)} {...rest} />;
}

export function Select({ className, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cx(styles.input, className)} {...rest} />;
}

interface NumberFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'min' | 'max' | 'type' | 'step'
> {
  value: number;
  min: number;
  max: number;
  step?: number;
  integer?: boolean;
  onValueChange: (value: number) => void;
}

/**
 * Campo numérico que deja escribir libremente (incluso vaciarlo) y sólo guarda valores válidos,
 * ya acotados entre min y max. Admite coma decimal.
 */
export function NumberField({
  value,
  min,
  max,
  step = 1,
  integer = false,
  onValueChange,
  className,
  onFocus,
  onBlur,
  ...rest
}: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      {...rest}
      type="number"
      inputMode={integer ? 'numeric' : 'decimal'}
      min={min}
      max={max}
      step={step}
      className={cx(styles.input, styles.number, className)}
      value={draft ?? String(value)}
      onFocus={(e) => {
        setDraft(String(value));
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setDraft(null);
        onBlur?.(e);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        const parsed = Number.parseFloat(raw.replace(',', '.'));
        if (Number.isNaN(parsed)) return;
        onValueChange(clamp(integer ? Math.round(parsed) : parsed, min, max));
      }}
    />
  );
}
