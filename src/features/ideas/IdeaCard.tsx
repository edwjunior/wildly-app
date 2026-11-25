import { ideaPath, openIdea } from '@/app/router';
import { Pill } from '@/components/ui/Pill';
import { ScoreRing } from '@/components/ui/ScoreRing';
import { STATUS_LABELS } from '@/domain/constants';
import { getCoolingStatus, ideaColor, type CoolingStatus } from '@/domain/ideas';
import type { WeeklyPlan } from '@/domain/planner';
import { computeScore, getVerdict } from '@/domain/scoring';
import type { Idea, Settings } from '@/domain/types';
import { formatSlots } from '@/lib/format';
import { colorVar } from '@/lib/style';
import { RatingBars } from './RatingBars';
import styles from './IdeaCard.module.css';

interface IdeaCardProps {
  idea: Idea;
  plan: WeeklyPlan;
  settings: Settings;
}

export function IdeaCard({ idea, plan, settings }: IdeaCardProps) {
  const score = computeScore(idea.ratings, settings.weights);
  const verdict = getVerdict(idea, settings);
  const allocation = plan.allocation.find((a) => a.idea.id === idea.id);
  const queued = plan.queue.some((q) => q.id === idea.id);

  return (
    <article
      className={styles.card}
      style={colorVar(idea.status === 'project' ? ideaColor(idea) : undefined)}
    >
      <div className={styles.top}>
        <div className={styles.text}>
          <h3 className={styles.title}>
            {/* Enlace "estirado": toda la tarjeta es pulsable, pero sigue siendo un enlace accesible. */}
            <a
              className={styles.link}
              href={`#${ideaPath(idea.id)}`}
              onClick={(e) => {
                e.preventDefault();
                openIdea(idea.id);
              }}
            >
              {idea.title || 'Sin título'}
            </a>
          </h3>
          {idea.description && <p className={styles.desc}>{idea.description}</p>}
        </div>
        <ScoreRing score={score} tone={verdict.tone} size={48} />
      </div>

      <div className={styles.row}>
        <Pill tone="ink">{STATUS_LABELS[idea.status]}</Pill>
        <Pill tone={verdict.tone}>{verdict.title}</Pill>
        <CoolingPill status={getCoolingStatus(idea, settings)} />
        {allocation && <Pill>{formatSlots(allocation.slots)} / semana</Pill>}
        {queued && <Pill tone="warn">En cola, sin horas</Pill>}
      </div>

      <div className={styles.bottom}>
        <RatingBars ratings={idea.ratings} />
        <p className={styles.step}>
          {idea.firstStep ? (
            <>
              <b>Primer paso: </b>
              {idea.firstStep}
            </>
          ) : (
            'Sin primer paso'
          )}
        </p>
      </div>
    </article>
  );
}

function CoolingPill({ status }: { status: CoolingStatus }) {
  if (!status) return null;
  switch (status.kind) {
    case 'alive':
      return <Pill tone="good">Sigue viva</Pill>;
    case 'due':
      return <Pill tone="warn">Hace {status.age} días: ¿sigue viva?</Pill>;
    case 'resting':
      return <Pill>Reposando · {status.age} d</Pill>;
  }
}
