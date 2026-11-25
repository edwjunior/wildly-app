import type { Tone } from '@/domain/types';
import styles from './ScoreRing.module.css';

interface ScoreRingProps {
  score: number | null;
  tone: Tone;
  size?: number;
}

/** Anillo con la puntuación 0-100 de una idea. */
export function ScoreRing({ score, tone, size = 48 }: ScoreRingProps) {
  const large = size > 60;
  const r = size / 2 - 4;
  const circumference = 2 * Math.PI * r;
  const center = size / 2;
  const strokeWidth = large ? 6 : 4;

  return (
    <svg
      className={styles.ring}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={score === null ? 'Sin puntuación' : `Puntuación ${score} de 100`}
    >
      <circle className={styles.track} cx={center} cy={center} r={r} fill="none" strokeWidth={strokeWidth} />
      {score !== null && (
        <circle
          className={styles[tone]}
          cx={center}
          cy={center}
          r={r}
          fill="none"
          strokeWidth={strokeWidth}
          strokeDasharray={`${(circumference * score) / 100} ${circumference}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${center} ${center})`}
        />
      )}
      <text
        className={styles.label}
        x={center}
        y={center}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={large ? 22 : 14}
      >
        {score === null ? '–' : score}
      </text>
    </svg>
  );
}
