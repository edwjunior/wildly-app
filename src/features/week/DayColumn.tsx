import { DAY_SHORT_NAMES, REVIEW_BLOCK_ID } from '@/domain/constants';
import { ideaColor } from '@/domain/ideas';
import { blockKey } from '@/domain/log';
import { toSlots } from '@/domain/planner';
import { cx } from '@/lib/cx';
import { formatSlots } from '@/lib/format';
import { colorVar } from '@/lib/style';
import { useAppStore } from '@/store/appStore';
import { useAppActions, useIdea } from '@/store/hooks';
import styles from './DayColumn.module.css';

export interface DayBlock {
  ideaId: string;
  slots: number;
}

interface DayColumnProps {
  day: number;
  date: Date;
  isToday: boolean;
  capacityHours: number;
  blocks: DayBlock[];
  weekKey: string;
}

export function DayColumn({ day, date, isToday, capacityHours, blocks, weekKey }: DayColumnProps) {
  const capacity = toSlots(capacityHours);

  return (
    <div className={cx(styles.day, isToday && styles.today)} aria-current={isToday ? 'date' : undefined}>
      <div className={styles.head}>
        <b>
          {DAY_SHORT_NAMES[day]} {date.getDate()}
        </b>
        <span className="muted small num">{capacity ? formatSlots(capacity) : 'libre'}</span>
      </div>
      {blocks.length > 0 ? (
        blocks.map((block) => <BlockItem key={block.ideaId} block={block} day={day} weekKey={weekKey} />)
      ) : (
        <p className="muted small">{capacity ? 'Sin bloques' : 'Día libre'}</p>
      )}
    </div>
  );
}

function BlockItem({ block, day, weekKey }: { block: DayBlock; day: number; weekKey: string }) {
  const isReview = block.ideaId === REVIEW_BLOCK_ID;
  const idea = useIdea(isReview ? null : block.ideaId);
  const key = blockKey(weekKey, day, block.ideaId);
  const done = useAppStore((s) => s.data.log.some((e) => e.key === key));
  const { setBlockDone } = useAppActions();

  if (!isReview && !idea) return null;
  const title = isReview ? 'Revisión de ideas' : (idea?.title ?? '');

  return (
    <label
      className={cx(styles.block, isReview && styles.review, done && styles.done)}
      style={colorVar(idea ? ideaColor(idea) : undefined)}
    >
      <input
        type="checkbox"
        checked={done}
        aria-label={`Hecho: ${title}`}
        onChange={(e) =>
          setBlockDone({ key, weekKey, day, ideaId: block.ideaId, hours: block.slots / 2 }, e.target.checked)
        }
      />
      <span>
        <span className={styles.blockTitle}>{title}</span>
        <span className="muted small num">
          {formatSlots(block.slots)}
          {isReview && ' · puntuar la bandeja'}
        </span>
      </span>
    </label>
  );
}
