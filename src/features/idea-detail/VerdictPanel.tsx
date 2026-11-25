import { ChoiceGroup } from '@/components/ui/ChoiceGroup';
import { Field } from '@/components/ui/Form';
import { Panel } from '@/components/ui/Panel';
import { ScoreRing } from '@/components/ui/ScoreRing';
import { isCoolingQuestionOpen } from '@/domain/ideas';
import { ageInDays, computeScore, getVerdict } from '@/domain/scoring';
import type { Idea } from '@/domain/types';
import { plural } from '@/lib/format';
import { useSettings, useWeeklyPlan } from '@/store/hooks';
import styles from './VerdictPanel.module.css';

interface VerdictPanelProps {
  idea: Idea;
  onStillAliveChange: (value: boolean | null) => void;
}

export function VerdictPanel({ idea, onStillAliveChange }: VerdictPanelProps) {
  const settings = useSettings();
  const plan = useWeeklyPlan();
  const score = computeScore(idea.ratings, settings.weights);
  const verdict = getVerdict(idea, settings);
  const queued = plan.queue.some((q) => q.id === idea.id);
  const age = ageInDays(idea);
  const daysLeft = settings.coolingDays - age;

  return (
    <Panel title="Veredicto">
      <div className={styles.verdict}>
        <ScoreRing score={score} tone={verdict.tone} size={72} />
        <div>
          <p className={styles.verdictTitle}>{verdict.title}</p>
          <p className="muted">{verdict.detail}</p>
        </div>
      </div>

      {queued && (
        <p className={styles.note}>
          Está en cola: ya tienes {settings.maxActive} proyectos con mayor peso y esta idea no recibe horas.
          Sube el máximo en Ajustes o pausa otro proyecto.
        </p>
      )}

      <Field label="Prueba de enfriamiento">
        {isCoolingQuestionOpen(idea, settings) ? (
          <>
            <p className="muted small">
              Han pasado {age} {plural(age, 'día', 'días')} desde que la apuntaste. ¿Sigues pensando en ella?
            </p>
            <ChoiceGroup
              ariaLabel="¿Sigues pensando en ella?"
              options={[
                { value: true, label: 'Sí, sigue viva' },
                { value: false, label: 'No, ya se me pasó' },
              ]}
              value={idea.stillAlive}
              onChange={(v) => onStillAliveChange(idea.stillAlive === v ? null : v)}
            />
          </>
        ) : (
          <p className="muted small">
            Déjala reposar. Dentro de {daysLeft} {plural(daysLeft, 'día', 'días')} te preguntaré si sigues
            pensando en ella. Las ideas pasajeras suelen apagarse solas.
          </p>
        )}
      </Field>
    </Panel>
  );
}
