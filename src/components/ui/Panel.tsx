import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import styles from './Panel.module.css';

interface PanelProps {
  title?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Panel({ title, className, children }: PanelProps) {
  return (
    <section className={cx(styles.panel, className)}>
      {title && <h2 className={styles.title}>{title}</h2>}
      {children}
    </section>
  );
}
