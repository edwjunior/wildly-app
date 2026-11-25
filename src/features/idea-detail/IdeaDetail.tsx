import { Button } from '@/components/ui/Button';
import { ChoiceGroup, type ChoiceOption } from '@/components/ui/ChoiceGroup';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { Field, TextArea, TextInput } from '@/components/ui/Form';
import { STATUS_LABELS } from '@/domain/constants';
import { totalHoursFor } from '@/domain/log';
import { IDEA_STATUSES, type Idea, type IdeaStatus } from '@/domain/types';
import { formatDate } from '@/lib/dates';
import { formatHours } from '@/lib/format';
import type { IdeaPatch } from '@/store/appStore';
import { useAppActions, useLog } from '@/store/hooks';
import { CriteriaPanel } from './CriteriaPanel';
import { VerdictPanel } from './VerdictPanel';
import styles from './IdeaDetail.module.css';

const STATUS_OPTIONS: ChoiceOption<IdeaStatus>[] = IDEA_STATUSES.map((s) => ({
  value: s,
  label: STATUS_LABELS[s],
}));

const PRIORITY_OPTIONS: ChoiceOption<number>[] = [0, 1, 2, 3, 4, 5].map((n) => ({
  value: n,
  label: n === 0 ? 'Automática' : String(n),
}));

interface IdeaDetailProps {
  idea: Idea;
  onClose: () => void;
}

export function IdeaDetail({ idea, onClose }: IdeaDetailProps) {
  const { updateIdea, deleteIdea } = useAppActions();
  const log = useLog();
  const patch = (p: IdeaPatch) => updateIdea(idea.id, p);

  return (
    <div className={styles.inner}>
      <div className={styles.head}>
        <ChoiceGroup
          variant="segmented"
          className={styles.status}
          ariaLabel="Estado de la idea"
          options={STATUS_OPTIONS}
          value={idea.status}
          onChange={(status) => patch({ status })}
        />
        <Button onClick={onClose} data-autofocus>
          Cerrar
        </Button>
      </div>

      <input
        className={styles.title}
        type="text"
        value={idea.title}
        onChange={(e) => patch({ title: e.target.value })}
        aria-label="Título de la idea"
      />
      <TextArea
        rows={3}
        value={idea.description}
        onChange={(e) => patch({ description: e.target.value })}
        placeholder="Describe la idea en 2 o 3 frases: qué es y para quién."
        aria-label="Descripción"
      />

      <VerdictPanel idea={idea} onStillAliveChange={(stillAlive) => patch({ stillAlive })} />

      <CriteriaPanel idea={idea} />

      <Field
        label="Tu prioridad"
        hint="Opcional. De 1 (baja) a 5 (máxima). Si la fijas, cuenta para el reparto de horas según lo que elijas en Ajustes."
      >
        <ChoiceGroup
          ariaLabel="Tu prioridad"
          options={PRIORITY_OPTIONS}
          value={idea.priority}
          onChange={(priority) => patch({ priority })}
        />
      </Field>

      <Field
        label="Primer paso concreto"
        htmlFor="idea-first-step"
        hint="Si no puedes escribirlo en una frase, todavía es una idea, no un proyecto."
      >
        <TextInput
          id="idea-first-step"
          value={idea.firstStep}
          onChange={(e) => patch({ firstStep: e.target.value })}
          placeholder="Algo que puedas hacer en menos de una hora"
        />
      </Field>

      <Field label="Notas" htmlFor="idea-notes">
        <TextArea
          id="idea-notes"
          rows={4}
          value={idea.notes}
          onChange={(e) => patch({ notes: e.target.value })}
          placeholder="Dudas, enlaces, qué te falta para empezar…"
        />
      </Field>

      <div className={styles.foot}>
        <span className="muted small">
          Apuntada el{' '}
          {formatDate(new Date(idea.createdAt), { day: 'numeric', month: 'long', year: 'numeric' })} · Horas
          dedicadas: {formatHours(totalHoursFor(log, idea.id))}
        </span>
        <ConfirmButton
          size="sm"
          confirmLabel="Pulsa otra vez para eliminar"
          onConfirm={() => deleteIdea(idea.id)}
        >
          Eliminar idea
        </ConfirmButton>
      </div>
    </div>
  );
}
