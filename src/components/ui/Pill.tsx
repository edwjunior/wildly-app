import type { ReactNode } from 'react';
import type { Tone } from '@/domain/types';
import { cx } from '@/lib/cx';
import styles from './Pill.module.css';

interface PillProps {
  tone?: Tone | 'ink';
  children: ReactNode;
}

export function Pill({ tone = 'neutral', children }: PillProps) {
  return <span className={cx(styles.pill, tone !== 'neutral' && styles[tone])}>{children}</span>;
}
